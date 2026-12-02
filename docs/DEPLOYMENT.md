# DEPLOYMENT — Build, Hosting, dan Rilis

Panduan menerbitkan SIAS Desa Pekutatan ke produksi.

---

## 1. Ringkasan arsitektur produksi

```
Browser (SPA React)
   │  HTTPS
   ├─▶ Supabase Auth            (login, sesi, reset password)
   ├─▶ Supabase PostgREST       (baca data, RLS)
   ├─▶ Supabase Storage         (signed URL, privat)
   ├─▶ Supabase Realtime        (notifikasi & status surat)
   └─▶ Supabase Edge Functions  (semua mutasi, DOCX, PDF)
            │
            ├─▶ PostgreSQL + RPC atomik
            └─▶ Konverter PDF (CloudConvert / Gotenberg) — opsional
```

Frontend **tidak pernah** memegang service role key. Semua operasi tulis melewati Edge Functions.

---

## 2. Build produksi

```bash
npm ci
npm run build
```

Hasil ada di `dist/`. Ukuran acuan: ±1,1 MB JS utama (≈338 KB gzip) + chunk `docx-preview` dan `xlsx` yang dimuat terpisah.

Sebelum build, pastikan `.env.production` atau environment hosting berisi:

```env
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
VITE_APP_NAME=SIAS Desa Pekutatan
VITE_APP_ORIGIN=https://<domain>
VITE_DEMO_MODE=false
```

> `VITE_DEMO_MODE` **wajib** `false` di produksi.

---

## 3. Hosting frontend (SPA)

Aplikasi memakai React Router (`BrowserRouter`), sehingga server harus mengarahkan semua rute ke `index.html`.

### 3.1 Netlify

`public/_redirects` sudah disertakan:

```
/*    /index.html   200
```

Langkah:

1. Hubungkan repositori.
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Tambahkan environment variables `VITE_*`.
5. Deploy.

### 3.2 Vercel

Tambahkan `vercel.json`:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Atau pilih framework preset **Vite** dan atur output `dist`.

### 3.3 Cloudflare Pages

- Build command: `npm run build`
- Output directory: `dist`
- `_redirects` sudah menangani fallback SPA.

### 3.4 Nginx (VPS)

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

## 4. Deploy backend Supabase

### 4.1 Migrasi

```bash
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push
```

Jalankan **sekali** pada proyek baru. Untuk perubahan skema berikutnya, tambahkan file migrasi baru; jangan mengubah migrasi yang sudah diterapkan.

### 4.2 Edge Functions

```bash
npx supabase functions deploy
```

Fungsi yang dideploy:

| Fungsi | JWT | Kegunaan |
| --- | --- | --- |
| `bootstrap-perbekel` | tidak | Aktivasi Perbekel pertama (token). |
| `health` | tidak | Cek kesehatan layanan. |
| `manage-employee` | ya | CRUD akun pegawai. |
| `create-letter` | ya | Render DOCX + simpan surat. |
| `approve-letter` | ya | Render DOCX bertanda tangan + setujui. |
| `reject-letter` | ya | Tolak dengan alasan. |
| `manage-template` | ya | Unggah/aktifkan template. |
| `manage-signature` | ya | Unggah/aktifkan tanda tangan. |
| `update-settings` | ya | Ubah pengaturan desa. |
| `get-document-url` | ya | Signed URL dokumen. |
| `convert-document` | ya | Konversi PDF ulang. |

Deploy satu fungsi saja saat iterasi:

```bash
npx supabase functions deploy create-letter
```

### 4.3 Rahasia fungsi

```bash
npx supabase secrets set \
  BOOTSTRAP_TOKEN="<token-acak-min-32>" \
  APP_ORIGIN="https://<domain>" \
  PDF_CONVERTER="none"
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` disediakan otomatis oleh platform.

Periksa:

```bash
npx supabase secrets list
```

### 4.4 Seed data & template

```bash
npm run seed
npm run templates:verify
```

`npm run seed` membutuhkan `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di `.env.local` (lokal, tidak di-commit).

### 4.5 Aktivasi Perbekel

Buka `https://<domain>/setup` dan masukkan `BOOTSTRAP_TOKEN`. Setelah berhasil, hapus/rotasi token:

```bash
npx supabase secrets set BOOTSTRAP_TOKEN="$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")"
```

---

## 5. Konversi PDF (opsional)

DOCX selalu dibuat. PDF hanya dibuat bila konverter dikonfigurasi. Bila konversi gagal, surat **tetap** tersimpan dan `pdf_status = 'failed'`.

### 5.1 Tanpa PDF

```env
PDF_CONVERTER=none
```

Frontend otomatis mengunduh DOCX sebagai gantian.

### 5.2 CloudConvert

```bash
npx supabase secrets set \
  PDF_CONVERTER=cloudconvert \
  CLOUDCONVERT_API_KEY="<api-key>"
```

Untuk uji coba:

```bash
npx supabase secrets set CLOUDCONVERT_SANDBOX=true
```

Kuota dan biaya mengikuti akun CloudConvert. Konversi berjalan asinkron dengan polling maksimal ±120 detik.

### 5.3 Gotenberg

```bash
npx supabase secrets set \
  PDF_CONVERTER=gotenberg \
  GOTENBERG_URL="https://gotenberg.internal"
```

Jika instance memakai basic auth:

```bash
npx supabase secrets set GOTENBERG_USERNAME=user GOTENBERG_PASSWORD=rahasia
```

Gotenberg harus dapat dijangkau dari Edge Functions (URL publik atau tunnel). Jangan mengekspos Gotenberg tanpa autentikasi.

### 5.4 Konversi ulang manual

Jika PDF gagal, Perbekel/staf dapat menekan **Coba PDF lagi** pada detail surat; ini memanggil `convert-document`, yang mengunduh DOCX tersimpan lalu mengonversi ulang.

---

## 6. Domain, CORS, dan Auth

1. Arahkan domain (mis. `sias.pekutatan.desa.id`) ke hosting.
2. Pasang TLS (otomatis di Netlify/Vercel/Cloudflare).
3. Set `APP_ORIGIN` **persis** sama dengan origin frontend (termasuk skema, tanpa trailing slash):

   ```bash
   npx supabase secrets set APP_ORIGIN="https://sias.pekutatan.desa.id"
   ```

   Beberapa origin dipisahkan koma:

   ```bash
   npx supabase secrets set APP_ORIGIN="https://sias.pekutatan.desa.id,https://www.sias.pekutatan.desa.id"
   ```

4. Dashboard Supabase → **Authentication → URL Configuration**:
   - **Site URL**: `https://sias.pekutatan.desa.id`
   - **Redirect URLs**: `https://sias.pekutatan.desa.id/reset-password`
5. Pastikan **Enable sign ups** nonaktif.

---

## 7. Checklist pra-rilis

- [ ] `npm run build` sukses tanpa error.
- [ ] `VITE_DEMO_MODE=false` pada build produksi.
- [ ] Tidak ada service role key di bundle (`grep -r "service_role" dist/` kosong).
- [ ] Migrasi terbaru sudah `db push`.
- [ ] Semua Edge Functions terdeploy versi terbaru.
- [ ] `APP_ORIGIN` cocok dengan domain.
- [ ] `npm run templates:verify` lolos.
- [ ] Perbekel bisa login, membuat pegawai, mengunggah tanda tangan.
- [ ] Staf bisa membuat SPT & Izin, mengajukan, dan Perbekel menyetujui.
- [ ] DOCX bertanda tangan terunduh dan tanda tangan berada di atas `I GEDE SILAGUNADA`.
- [ ] Surat ditolak menampilkan alasan ke staf.
- [ ] Cetak langsung berstatus `printed_pending_approval` dan tidak dianggap disetujui.
- [ ] Laporan dapat diekspor (XLSX).
- [ ] Log aktivitas mencatat aksi penting.
- [ ] Realtime notifikasi bekerja di dua jendela browser.
- [ ] Uji di ponsel 360 px dan desktop 1366 px.

---

## 8. Pasca-rilis

### Monitoring

- `GET https://<ref>.supabase.co/functions/v1/health` → `{ ok: true }`.
- Dashboard Supabase → **Edge Functions → Logs** untuk error runtime.
- Dashboard → **Database → Query Performance** untuk query lambat.
- Pantau kuota storage (bucket `letters` tumbuh paling cepat).

### Backup

- Supabase Pro menyediakan backup harian otomatis. Untuk paket gratis, ekspor manual berkala:

  ```bash
  npx supabase db dump --data-only -f backup-data.sql
  ```

- Bucket storage tidak termasuk dump database. Salin objek penting secara berkala.

### Rotasi rahasia

| Rahasia | Kapan |
| --- | --- |
| `BOOTSTRAP_TOKEN` | Segera setelah Perbekel pertama dibuat. |
| `CLOUDCONVERT_API_KEY` | Berkala atau saat dicurigai bocor. |
| Service role key | Hanya bila ada indikasi kebocoran; mengganti memutus semua fungsi sampai di-deploy ulang. |
| Password pegawai | Saat pegawai keluar/dinonaktifkan. |

### Rollback

- **Frontend:** deploy ulang build sebelumnya (Netlify/Vercel menyimpan riwayat deploy).
- **Edge Functions:** checkout versi kode sebelumnya lalu `supabase functions deploy <nama>`.
- **Database:** migrasi bersifat maju (forward-only). Siapkan migrasi korektif; hindari `drop` langsung di produksi. Uji di proyek staging terlebih dahulu.

---

## 9. Staging yang disarankan

Gunakan dua proyek Supabase:

| Lingkungan | Proyek | Domain |
| --- | --- | --- |
| Staging | `sias-staging` | `staging.sias.pekutatan.desa.id` |
| Produksi | `sias-prod` | `sias.pekutatan.desa.id` |

Alur: uji migrasi + fungsi di staging → verifikasi alur surat → baru promosikan ke produksi.

---

## 10. Catatan performa

- Chunk `docx-preview` dan `xlsx` dimuat terpisah oleh Vite; halaman daftar tidak memuatnya.
- Pratinjau DOCX dibuat di klien dari template aktif. Pada jaringan lambat, gunakan tombol unduh.
- `fetchReportLetters` dibatasi 5000 baris; untuk arsip besar, tambahkan filter tanggal/tahun.
- Signed URL berlaku 300 detik; jangan menyimpan URL di cache publik.
