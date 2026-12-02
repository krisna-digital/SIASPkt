# SETUP — Instalasi & Konfigurasi

Panduan ini menjelaskan cara menyiapkan SIAS Desa Pekutatan dari nol: mode demo, proyek Supabase, migrasi database, Edge Functions, sampai akun Perbekel pertama.

---

## 1. Prasyarat

| Perangkat | Versi minimum | Catatan |
| --- | --- | --- |
| Node.js | 20.19+ atau 22.12+ | Vite 8 membutuhkan Node modern. |
| npm | 10+ | Ikut terpasang dengan Node. |
| Supabase CLI | terbaru | `npm i -g supabase` atau `npx supabase`. |
| Deno (opsional) | 2.x | Untuk `deno check` Edge Functions. Bisa via `npx -y deno@2.1.4`. |
| Akun Supabase | — | Proyek baru (region terdekat: Singapore). |
| Git | opsional | Repositori belum diinisialisasi. |

Untuk mode demo, hanya Node.js yang dibutuhkan.

---

## 2. Instalasi dependensi

```bash
npm install
```

> Paket `xlsx` dipasang dari CDN resmi SheetJS (`xlsx-0.20.3.tgz`), bukan dari registry npm, karena versi npm (0.18.5) memiliki kerentanan yang belum diperbaiki. `npm ci` pada server build memerlukan akses ke `cdn.sheetjs.com`. Jika lingkungan build tidak dapat mengakses CDN, gunakan mirror internal untuk tarball tersebut.

---

## 3. Mode demo (tanpa Supabase)

1. Buat `.env.local`:

   ```env
   VITE_DEMO_MODE=true
   ```

2. Jalankan:

   ```bash
   npm run dev
   ```

3. Buka `http://localhost:5173`. Di halaman login, gunakan tombol **Masuk sebagai Perbekel** / **Masuk sebagai Staf**.

Catatan mode demo:

- Tidak ada password. Login memakai tombol peran.
- Data disimpan di `localStorage` dengan kunci `sias-demo-store-v1` dan `sias-demo-role-v1`.
- Menghapus kunci `sias-demo-store-v1` lalu memuat ulang akan mengembalikan data contoh.
- Tanda tangan demo digambar di kanvas dan diberi label **contoh mode demo**.
- Konversi PDF tidak tersedia; unduhan jatuh ke DOCX.
- **Jangan set `VITE_DEMO_MODE=true` di produksi.**

---

## 4. Membuat proyek Supabase

1. Masuk ke [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
2. Simpan:
   - **Project URL** → `VITE_SUPABASE_URL` dan `SUPABASE_URL`
   - **anon public key** → `VITE_SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (hanya server, jangan pernah ke frontend)
3. Region disarankan **Southeast Asia (Singapore)** untuk latensi Bali.

### Nonaktifkan pendaftaran publik

Dashboard → **Authentication → Providers → Email**:

- Matikan **Enable sign ups**.
- Pastikan **Confirm email** sesuai kebijakan (disarankan aktif untuk produksi).
- Isi **Site URL** dengan domain aplikasi, mis. `https://sias.pekutatan.desa.id`.
- Tambahkan **Redirect URLs**: `https://<domain>/reset-password`.

Akun hanya dibuat oleh Perbekel melalui Edge Function `manage-employee` (memakai service role), sehingga pendaftaran publik tidak diperlukan.

---

## 5. Variabel lingkungan

Salin contoh:

```bash
cp .env.example .env.local
```

### Frontend (prefix `VITE_`, aman di browser)

| Variabel | Wajib | Contoh | Keterangan |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | ya | `https://abcd.supabase.co` | URL proyek. |
| `VITE_SUPABASE_ANON_KEY` | ya | `eyJhbGci...` | Anon key (RLS tetap berlaku). |
| `VITE_APP_NAME` | tidak | `SIAS Desa Pekutatan` | Nama tampilan. |
| `VITE_APP_ORIGIN` | tidak | `https://sias.pekutatan.desa.id` | Origin aplikasi. |
| `VITE_DEMO_MODE` | ya | `false` | `true` hanya untuk demo. |

### Backend / script (tanpa prefix `VITE_`, **rahasia**)

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `SUPABASE_URL` | ya | URL proyek untuk script & fungsi lokal. |
| `SUPABASE_SERVICE_ROLE_KEY` | ya | Service role. Jangan commit, jangan ke browser. |
| `BOOTSTRAP_TOKEN` | ya | Token sekali pakai membuat Perbekel pertama (min. 32 karakter acak). |
| `APP_ORIGIN` | produksi | Origin yang diizinkan memanggil Edge Functions (pisahkan koma). |
| `PDF_CONVERTER` | tidak | `none` (default), `cloudconvert`, atau `gotenberg`. |
| `CLOUDCONVERT_API_KEY` | jika CloudConvert | API key CloudConvert. |
| `CLOUDCONVERT_SANDBOX` | tidak | `true` untuk sandbox CloudConvert. |
| `GOTENBERG_URL` | jika Gotenberg | URL instance Gotenberg. |
| `GOTENBERG_USERNAME` / `GOTENBERG_PASSWORD` | tidak | Basic auth Gotenberg. |
| `SIGNATURE_MAX_BYTES` | tidak | Default `2097152` (2 MB). |
| `TEMPLATE_MAX_BYTES` | tidak | Default `10485760` (10 MB). |

Membuat token acak:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

> `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` otomatis disuntikkan oleh Supabase pada Edge Functions yang di-hosting. Untuk `supabase functions serve` lokal, sediakan lewat `--env-file`.

---

## 6. Migrasi database

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push
```

Migrasi yang dijalankan berurutan:

1. `20261202000000_init.sql` — enum, tabel, indeks, trigger, RLS, hak akses, bucket storage, realtime, dan RPC atomik.
2. `20261202000001_seed_defaults.sql` — jenis surat SPT/Izin, pengaturan awal, dan RPC bootstrap Perbekel.

Yang dibuat otomatis:

- Bucket privat `templates`, `signatures`, `letters`.
- Kebijakan storage sesuai peran.
- Publikasi realtime untuk `letters` dan `notifications`.

Detail skema: **[DATABASE.md](DATABASE.md)**.

### Alternatif: SQL Editor

Jika CLI tidak tersedia, buka **SQL Editor** lalu jalankan isi kedua file migrasi **secara berurutan**. Jangan mengubah urutan.

---

## 7. Deploy Edge Functions

```bash
npx supabase functions deploy
```

`supabase/config.toml` mengatur:

- `bootstrap-perbekel` dan `health` → `verify_jwt = false` (memiliki proteksi sendiri).
- Fungsi lain → `verify_jwt = true`.

> Kode bersama di `supabase/functions/_shared/` memakai specifier `npm:` eksplisit (mis. `npm:pizzip@3.2.0`), sehingga deploy tidak bergantung pada import map. `deno.json` hanya membantu pemeriksaan tipe lokal.

### Atur rahasia fungsi

```bash
npx supabase secrets set \
  BOOTSTRAP_TOKEN="<token-min-32-karakter>" \
  APP_ORIGIN="https://sias.pekutatan.desa.id" \
  PDF_CONVERTER="none"
```

Jika memakai CloudConvert:

```bash
npx supabase secrets set PDF_CONVERTER=cloudconvert CLOUDCONVERT_API_KEY="<key>"
```

Jika memakai Gotenberg:

```bash
npx supabase secrets set PDF_CONVERTER=gotenberg GOTENBERG_URL="https://gotenberg.internal"
```

Daftar rahasia:

```bash
npx supabase secrets list
```

> Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY` di `.env` frontend atau kode yang dikirim ke browser.

---

## 8. Seed template & data awal

```bash
npm run seed
```

Script akan:

1. Memastikan bucket `templates`, `signatures`, `letters` ada dan **privat**.
2. Menyiapkan jenis surat `spt` dan `izin`.
3. Menyiapkan pengaturan default tanpa menimpa nilai yang sudah diubah.
4. Mengunggah `public/templates/spt.docx` dan `izin.docx` sebagai versi aktif (melewati jika sudah ada).

Verifikasi:

```bash
npm run templates:verify
```

Output yang diharapkan: bucket privat, template aktif, header kop, dan marker `[[TTD]]` semuanya OK.

Opsi memaksa unggah ulang template:

```bash
node --env-file=.env.local scripts/seed-templates.mjs --force
```

---

## 9. Membuat akun Perbekel pertama

1. Jalankan aplikasi (`npm run dev` atau domain produksi).
2. Buka `/setup`.
3. Masukkan:
   - **Token aktivasi** = `BOOTSTRAP_TOKEN`.
   - Nama lengkap, email, dan password (min. 8 karakter).
4. Setelah berhasil, halaman setup menolak aktivasi berikutnya.

Akun staf **tidak** dibuat di sini. Perbekel membuatnya lewat menu **Manajemen Pegawai**.

> Jika `BOOTSTRAP_TOKEN` bocor sebelum dipakai, segera ganti rahasianya: `npx supabase secrets set BOOTSTRAP_TOKEN="<token-baru>"`.

---

## 10. Menjalankan aplikasi

```bash
npm run dev      # pengembangan
npm run build    # produksi -> dist/
npm run preview  # pratinjau build
```

Buka `http://localhost:5173`.

---

## 11. Pengembangan Supabase lokal (opsional)

Membutuhkan Docker Desktop.

```bash
npx supabase start
npx supabase db reset          # jalankan semua migrasi dari awal
```

Buat `supabase/.env` untuk fungsi lokal:

```env
# Ganti dengan token acak >= 32 karakter (jangan pakai contoh ini di produksi)
BOOTSTRAP_TOKEN=<token-lokal-acak-min-32-karakter>
APP_ORIGIN=http://localhost:5173
PDF_CONVERTER=none
```

Jalankan fungsi:

```bash
npx supabase functions serve --env-file supabase/.env
```

Lalu isi `.env.local` frontend dengan URL/anon key lokal yang dicetak `supabase start`.

---

## 12. Pemeriksaan tipe Edge Functions

```bash
$files = Get-ChildItem -Path supabase/functions -Recurse -Filter index.ts | ForEach-Object { $_.FullName }
npx -y deno@2.1.4 check --config supabase/functions/deno.json @files
```

Semua fungsi harus lolos tanpa error.

---

## 13. Pemecahan masalah

| Gejala | Penyebab umum | Solusi |
| --- | --- | --- |
| `Supabase belum dikonfigurasi` | `.env.local` kosong / placeholder | Isi `VITE_SUPABASE_URL` & anon key, restart `npm run dev`. |
| Login selalu gagal | User dibuat tanpa profil, atau nonaktif | Buat lewat menu Pegawai; pastikan `profiles.is_active = true`. |
| `Template ... belum tersedia` | Belum `npm run seed` / template nonaktif | Jalankan seed atau unggah via menu Template. |
| `Template ... belum lengkap` | Placeholder/marker hilang | Lihat [TEMPLATE_GUIDE.md](TEMPLATE_GUIDE.md). |
| Persetujuan gagal: tanda tangan nonaktif | `signature_enabled = false` | Aktifkan di menu Tanda Tangan / Pengaturan. |
| PDF gagal | `PDF_CONVERTER=none` atau kredensial salah | Unduh DOCX, atau konfigurasikan konverter. |
| `CORS` / fungsi menolak origin | `APP_ORIGIN` tidak cocok | Set ulang rahasia `APP_ORIGIN`. |
| Upload template 413 | Melebihi batas bucket | Maks. 10 MB; periksa `TEMPLATE_MAX_BYTES`. |
| Realtime tidak jalan | Publikasi belum ada | Jalankan ulang migrasi; cek `supabase_realtime`. |

---

## 14. Checklist setelah setup

- [ ] `npm run build` sukses.
- [ ] Migrasi `db push` sukses.
- [ ] Semua Edge Functions terdeploy.
- [ ] `BOOTSTRAP_TOKEN` dan `APP_ORIGIN` terpasang sebagai rahasia.
- [ ] `npm run seed` dan `npm run templates:verify` lolos.
- [ ] Akun Perbekel dibuat via `/setup`.
- [ ] Tanda tangan PNG diunggah dan `signature_enabled = true`.
- [ ] Satu SPT dibuat, disetujui, dan DOCX bertanda tangan dapat diunduh.
- [ ] Sign up publik nonaktif di Dashboard Auth.
