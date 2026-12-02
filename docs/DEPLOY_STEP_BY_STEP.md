# DEPLOY STEP-BY-STEP — Supabase & Aplikasi

Panduan ini urut dari nol sampai aplikasi live. Semua perintah memakai **PowerShell (Windows)** dan dijalankan dari folder proyek `SuratSPT`.

> Ringkasnya: buat proyek → isi `.env.local` → migrasi → deploy fungsi → set secrets → seed → aktivasi Perbekel → deploy frontend.

---

## 0. Yang perlu disiapkan

| Kebutuhan | Keterangan |
| --- | --- |
| Node.js 20.19+ / 22.12+ | Cek: `node -v` |
| Akun Supabase | https://supabase.com/dashboard |
| Supabase CLI | Tidak perlu install global; pakai `npx supabase` |
| Domain (produksi) | Mis. `sias.pekutatan.desa.id` (boleh menyusul) |
| Git (opsional) | Untuk menghubungkan ke Netlify/Vercel |

Cek Node:

```powershell
node -v
npm -v
```

---

## 1. Buat proyek Supabase

1. Buka https://supabase.com/dashboard → **New project**.
2. Isi:
   - **Name**: `sias-desa-pekutatan`
   - **Database Password**: simpan di pengelola password (bukan untuk aplikasi).
   - **Region**: **Southeast Asia (Singapore)**.
3. Tunggu ±2 menit sampai proyek siap.

### Simpan 3 nilai ini

Buka **Project Settings → API**:

| Nilai | Dipakai untuk | Contoh |
| --- | --- | --- |
| **Project URL** | `VITE_SUPABASE_URL`, `SUPABASE_URL` | `https://abcdxyz.supabase.co` |
| **anon public key** | `VITE_SUPABASE_ANON_KEY` | `eyJhbGci...` |
| **service_role key** | `SUPABASE_SERVICE_ROLE_KEY` (server saja) | `eyJhbGci...` |

> **Penting:** `service_role` tidak boleh masuk frontend, repo, atau screenshot. Hanya untuk `.env.local` dan Supabase Secrets.

### Catat Project Ref

Project ref adalah bagian sebelum `.supabase.co`, mis. `abcdxyz`.

---

## 2. Atur Authentication (SEBELUM go-live)

Dashboard → **Authentication**:

### 2.1 Providers → Email

- **Enable sign ups** → **OFF** (wajib; aplikasi tidak punya pendaftaran publik).
- **Confirm email** → bebas; disarankan **ON** untuk produksi.
- **Secure email change** → ON.

### 2.2 URL Configuration

- **Site URL**: `http://localhost:5173` (sementara) atau `https://sias.pekutatan.desa.id` (produksi).
- **Redirect URLs**: tambahkan
  - `http://localhost:5173/reset-password`
  - `https://sias.pekutatan.desa.id/reset-password` (saat produksi)

### 2.3 Email / SMTP (produksi)

Reset password memakai email. Untuk produksi, atur **Custom SMTP** (mis. Gmail SMTP, SendGrid, Resend) agar tidak kena batas email bawaan Supabase.

> Checkpoint: sign up sudah OFF, Site URL & redirect sudah benar.

---

## 3. Siapkan `.env.local`

Salin contoh:

```powershell
Copy-Item .env.example .env.local
```

Buka `.env.local`, isi:

```env
# FRONTEND
VITE_SUPABASE_URL=https://<REF>.supabase.co
VITE_SUPABASE_ANON_KEY=<ANON_KEY>
VITE_APP_NAME=SIAS Desa Pekutatan
VITE_APP_ORIGIN=http://localhost:5173
VITE_DEMO_MODE=false

# BACKEND (rahasia)
SUPABASE_URL=https://<REF>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY>

# Token aktivasi Perbekel pertama (min. 32 karakter)
BOOTSTRAP_TOKEN=<token-acak>

# PDF (boleh none dulu)
PDF_CONVERTER=none
CLOUDCONVERT_API_KEY=
CLOUDCONVERT_SANDBOX=false
GOTENBERG_URL=
GOTENBERG_USERNAME=
GOTENBERG_PASSWORD=

APP_ORIGIN=http://localhost:5173

SIGNATURE_MAX_BYTES=2097152
TEMPLATE_MAX_BYTES=10485760
```

Buat token acak:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Salin hasilnya ke `BOOTSTRAP_TOKEN` (dan nanti ke Supabase Secrets — harus **sama persis**).

> `.env.local` sudah masuk `.gitignore`. Jangan commit.

---

## 4. Install dependensi

```powershell
npm install
```

> `xlsx` diambil dari CDN resmi SheetJS (`cdn.sheetjs.com`). Pastikan server build punya akses internet ke CDN tersebut.

---

## 5. Login & hubungkan proyek

```powershell
npx supabase login
npx supabase link --project-ref <REF>
```

- `login` membuka browser untuk otorisasi.
- `link` menanyakan database password proyek (yang dibuat di langkah 1).

Cek koneksi:

```powershell
npx supabase projects list
```

> Jika CLI mengeluh soal `project_id`, buka `supabase/config.toml` dan samakan `project_id` dengan `<REF>` (opsional; yang menentukan adalah `--project-ref`).

---

## 6. Jalankan migrasi database

```powershell
npx supabase db push
```

Ini menjalankan berurutan:

1. `20261202000000_init.sql` — enum, tabel, indeks, trigger, RLS, hak akses, bucket privat `templates`/`signatures`/`letters`, realtime, dan RPC atomik.
2. `20261202000001_seed_defaults.sql` — jenis surat SPT/Izin, pengaturan awal, RPC bootstrap Perbekel.

### Alternatif tanpa CLI (SQL Editor)

Buka **SQL Editor**, lalu jalankan isi kedua file **berurutan**:

1. `supabase/migrations/20261202000000_init.sql`
2. `supabase/migrations/20261202000001_seed_defaults.sql`

Jangan mengubah urutan.

### Verifikasi cepat

Dashboard → **Table Editor** → pastikan tabel `letters`, `profiles`, `letter_templates`, `settings` ada.
Dashboard → **Storage** → pastikan bucket `templates`, `signatures`, `letters` ada dan **Private**.

> Checkpoint: tidak ada error saat `db push`.

---

## 7. Deploy Edge Functions

```powershell
npx supabase functions deploy
```

Yang terdeploy (11 fungsi):

| Fungsi | JWT | Kegunaan |
| --- | --- | --- |
| `bootstrap-perbekel` | tidak | Aktivasi Perbekel pertama (token). |
| `health` | tidak | Cek kesehatan. |
| `manage-employee` | ya | Buat/ubah/nonaktifkan pegawai, reset password. |
| `create-letter` | ya | Render DOCX + simpan surat. |
| `approve-letter` | ya | Render DOCX bertanda tangan + setujui. |
| `reject-letter` | ya | Tolak dengan alasan. |
| `manage-template` | ya | Unggah/aktifkan template. |
| `manage-signature` | ya | Unggah/aktifkan tanda tangan. |
| `update-settings` | ya | Ubah pengaturan desa. |
| `get-document-url` | ya | Signed URL dokumen. |
| `convert-document` | ya | Konversi PDF ulang. |

`verify_jwt` diambil dari `supabase/config.toml` (bootstrap & health = `false`, sisanya `true`).

Deploy satu fungsi saat iterasi:

```powershell
npx supabase functions deploy create-letter
```

> Checkpoint: Dashboard → **Edge Functions** menampilkan 11 fungsi berstatus aktif.

---

## 8. Set secrets fungsi

Jalankan (ganti nilainya):

```powershell
npx supabase secrets set `
  BOOTSTRAP_TOKEN="<token-yang-sama-dengan-.env.local>" `
  APP_ORIGIN="http://localhost:5173" `
  PDF_CONVERTER="none"
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` **otomatis** disediakan platform — tidak perlu di-set manual.

### Jika memakai CloudConvert

```powershell
npx supabase secrets set PDF_CONVERTER=cloudconvert CLOUDCONVERT_API_KEY="<key>"
# uji coba:
npx supabase secrets set CLOUDCONVERT_SANDBOX=true
```

### Jika memakai Gotenberg

```powershell
npx supabase secrets set PDF_CONVERTER=gotenberg GOTENBERG_URL="https://gotenberg.internal"
```

Cek daftar secrets:

```powershell
npx supabase secrets list
```

> `APP_ORIGIN` harus **persis** origin frontend (skema + host, tanpa trailing slash). Boleh lebih dari satu, pisahkan koma.

---

## 9. Seed data awal & verifikasi

```powershell
npm run seed
npm run templates:verify
```

`npm run seed` akan:

1. Memastikan bucket `templates`, `signatures`, `letters` ada dan privat.
2. Menyiapkan jenis surat `spt` dan `izin`.
3. Menyiapkan pengaturan default **tanpa menimpa** nilai yang sudah diubah.
4. Mengunggah `public/templates/spt.docx` dan `izin.docx` sebagai versi aktif.

`npm run templates:verify` memeriksa bucket, jenis surat, pengaturan, template aktif, placeholder, header kop, dan marker `[[TTD]]`.

Output akhir yang benar:

```
✓ Semua pemeriksaan lolos.
```

Paksa unggah ulang template:

```powershell
node --env-file=.env.local scripts/seed-templates.mjs --force
```

---

## 10. Jalankan aplikasi & aktivasi Perbekel

```powershell
npm run dev
```

Buka `http://localhost:5173`.

1. Klik **Aktivasi** / buka `http://localhost:5173/setup`.
2. Isi:
   - **Token aktivasi** = `BOOTSTRAP_TOKEN`
   - **Nama lengkap Perbekel**
   - **Email Perbekel**
   - **Password** (min. 8 karakter)
3. Klik **Aktifkan akun Perbekel**.

Setelah berhasil, halaman setup menolak aktivasi berikutnya.

> Checkpoint: login sebagai Perbekel berhasil.

### 10.1 Konfigurasi awal di aplikasi

Masuk sebagai Perbekel, lalu:

1. **Tanda Tangan** → unggah PNG (maks. 2 MB, latar transparan) → pastikan aktif.
2. **Template Surat** → pastikan SPT & Izin aktif, unduh untuk cek.
3. **Pengaturan** → periksa identitas desa & pola nomor `Nomor : 800/            /X/{tahun}`.
4. **Pegawai** → tambah akun staf pertama (email + password awal).

### 10.2 Uji alur end-to-end

1. Logout, login sebagai staf.
2. Buat **SPT** → **Kirim Permohonan**.
3. Logout, login Perbekel → **Surat & Persetujuan** → **Setujui & tanda tangani**.
4. Unduh DOCX/PDF → pastikan tanda tangan di atas `I GEDE SILAGUNADA`.
5. Ulangi untuk **Izin Keluar**, dan coba **Tolak** dengan alasan.
6. Coba **Cetak Langsung** → status harus `Cetak Langsung` dan tetap masuk daftar pemeriksaan.

---

## 11. Deploy frontend (produksi)

### 11.1 Build

Pastikan environment build berisi:

```env
VITE_SUPABASE_URL=https://<REF>.supabase.co
VITE_SUPABASE_ANON_KEY=<ANON_KEY>
VITE_APP_NAME=SIAS Desa Pekutatan
VITE_APP_ORIGIN=https://sias.pekutatan.desa.id
VITE_DEMO_MODE=false
```

Lalu:

```powershell
npm ci
npm run build
```

Hasil: folder `dist/`.

### 11.2 Netlify

1. Hubungkan repo.
2. **Build command**: `npm run build`
3. **Publish directory**: `dist`
4. Tambahkan environment variables `VITE_*` di Site settings.
5. Deploy. `public/_redirects` sudah menangani fallback SPA.

### 11.3 Vercel

1. Import repo, framework **Vite**, output `dist`.
2. Tambahkan environment variables `VITE_*`.
3. Tambahkan `vercel.json`:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### 11.4 Nginx (VPS)

```nginx
server {
    listen 443 ssl;
    server_name sias.pekutatan.desa.id;

    root /var/www/sias/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(?:js|css|woff2?|ttf|png|svg)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options DENY always;
}
```

---

## 12. Setelah domain aktif (WAJIB)

1. Perbarui CORS fungsi:

   ```powershell
   npx supabase secrets set APP_ORIGIN="https://sias.pekutatan.desa.id"
   ```

   Beberapa origin:

   ```powershell
   npx supabase secrets set APP_ORIGIN="https://sias.pekutatan.desa.id,https://www.sias.pekutatan.desa.id"
   ```

2. Dashboard → **Authentication → URL Configuration**:
   - **Site URL** = `https://sias.pekutatan.desa.id`
   - **Redirect URLs** += `https://sias.pekutatan.desa.id/reset-password`

3. Rotasi token bootstrap (karena sudah tidak dipakai):

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   npx supabase secrets set BOOTSTRAP_TOKEN="<token-baru>"
   ```

4. Pastikan `VITE_DEMO_MODE=false` pada build produksi.

---

## 13. Checklist go-live

- [ ] `npx supabase db push` sukses.
- [ ] 11 Edge Functions terdeploy.
- [ ] `BOOTSTRAP_TOKEN` & `APP_ORIGIN` terpasang sebagai secrets.
- [ ] `npm run seed` dan `npm run templates:verify` lolos.
- [ ] Akun Perbekel dibuat via `/setup`.
- [ ] Tanda tangan PNG aktif.
- [ ] Template SPT & Izin aktif, 1 halaman, kop benar.
- [ ] Staf dibuat dan bisa login.
- [ ] SPT/Izin dapat diajukan, disetujui, ditolak.
- [ ] DOCX bertanda tangan terunduh, TTD di atas `I GEDE SILAGUNADA`.
- [ ] Cetak langsung berstatus `Cetak Langsung` (bukan disetujui).
- [ ] Laporan XLSX terunduh.
- [ ] Notifikasi realtime muncul di dua jendela.
- [ ] Sign up publik OFF; redirect URL hanya domain resmi.
- [ ] Tidak ada `service_role` di bundle: `Select-String -Path dist\* -Pattern "service_role"` (harus kosong).
- [ ] Uji ponsel 360 px dan desktop 1366 px.

---

## 14. Troubleshooting

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| `Supabase belum dikonfigurasi` | `.env.local` kosong/placeholder | Isi `VITE_*`, restart `npm run dev`. |
| Login gagal terus | Profil tidak ada / nonaktif | Buat lewat menu Pegawai; cek `profiles.is_active`. |
| `/setup` bilang "Pemeriksaan status gagal" | `bootstrap-perbekel` belum deploy | Deploy fungsi; cek logs. |
| `Token aktivasi tidak valid` | Secrets ≠ `.env.local` | Samakan `BOOTSTRAP_TOKEN`, redeploy/secrets set. |
| `Template ... belum tersedia` | Belum seed | `npm run seed`. |
| `Template ... belum lengkap` | Placeholder/marker hilang | Lihat `docs/TEMPLATE_GUIDE.md`. |
| Persetujuan gagal | TTD nonaktif / belum ada | Unggah & aktifkan TTD. |
| `CORS` / origin ditolak | `APP_ORIGIN` tidak cocok | Set ulang secrets. |
| PDF gagal | `PDF_CONVERTER=none` / kredensial salah | Unduh DOCX atau atur konverter. |
| Upload template 413 | Melebihi 10 MB | Perkecil file / cek `TEMPLATE_MAX_BYTES`. |
| Realtime tidak jalan | Publikasi belum ada | Jalankan ulang migrasi; cek `supabase_realtime`. |
| `npm ci` gagal ambil xlsx | CDN diblokir | Izinkan `cdn.sheetjs.com` atau mirror internal. |

---

## 15. Perintah ringkas (salin-tempel)

```powershell
# 1) dependensi
npm install

# 2) hubungkan proyek
npx supabase login
npx supabase link --project-ref <REF>

# 3) database
npx supabase db push

# 4) fungsi
npx supabase functions deploy

# 5) secrets
npx supabase secrets set BOOTSTRAP_TOKEN="<token>" APP_ORIGIN="http://localhost:5173" PDF_CONVERTER="none"

# 6) data awal
npm run seed
npm run templates:verify

# 7) jalankan
npm run dev
```

Setelah live, jangan lupa langkah **12** (APP_ORIGIN domain, Site URL, rotasi token).
