# SIAS Desa Pekutatan

**Sistem Informasi Administrasi Surat Desa Pekutatan** — aplikasi web untuk membuat, memverifikasi, dan mengarsipkan **Surat Perintah Tugas (SPT)** serta **Surat Ijin/Dinas Keluar Kantor** secara digital.

Aplikasi mempertahankan tata letak surat asli Desa Pekutatan (kop surat, logo, font Bali Simbar, margin, tabel, dan posisi tanda tangan), lalu menambahkan alur persetujuan Perbekel dengan tanda tangan PNG.

---

## Fitur utama

| Area | Kemampuan |
| --- | --- |
| **Staf** | Membuat SPT/Izin, pratinjau DOCX, mengajukan persetujuan atau mencetak langsung, mengunduh DOCX/PDF, riwayat surat pribadi, ubah password. |
| **Perbekel** | Melihat seluruh surat, menyetujui/menolak, mengelola pegawai, template, tanda tangan, laporan, log aktivitas, dan pengaturan desa. |
| **Dokumen** | Template DOCX asli, pengisian placeholder, tanda tangan PNG di atas `I GEDE SILAGUNADA`, versi bertanda tangan tidak pernah menimpa versi draf. |
| **Keamanan** | Tanpa pendaftaran publik, RLS Supabase, bucket privat, mutasi lewat Edge Functions, service role hanya di server. |
| **Antarmuka** | Mobile-first (320–1920 px), GSAP + Motion + Lenis, dukungan `prefers-reduced-motion`, target sentuh ≥ 44 px. |
| **Mode demo** | Menjalankan seluruh UI tanpa Supabase, dengan data contoh dan tanda tangan contoh berlabel. |

---

## Tumpukan teknologi

- **Frontend:** React 19, Vite 8, React Router 7
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions/Deno)
- **Dokumen:** Docxtemplater + PizZip (DOCX), docx-preview (pratinjau), konversi PDF di server (CloudConvert/Gotenberg)
- **Animasi:** GSAP, Motion, Lenis
- **Validasi:** Zod (frontend) + validasi ketat di Edge Functions
- **Laporan:** ekspor XLSX

---

## Mulai cepat (mode demo, tanpa backend)

```bash
npm install
# .env.local
#   VITE_DEMO_MODE=true
npm run dev
```

Buka `http://localhost:5173`, lalu pilih **Masuk sebagai Perbekel** atau **Masuk sebagai Staf** pada panel demo. Tidak ada password pada mode ini.

> Mode demo **hanya untuk mencoba tampilan**. Jangan pernah mengaktifkannya di produksi.

---

## Mulai cepat (Supabase)

```bash
npm install
cp .env.example .env.local        # isi URL, anon key, service role, token bootstrap
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push              # migrasi skema + seed awal
npx supabase functions deploy     # deploy seluruh Edge Functions
npx supabase secrets set --env-file .env.local
npm run seed                      # unggah template aktif + verifikasi data awal
npm run dev
```

Langkah lengkap ada di **[docs/DEPLOY_STEP_BY_STEP.md](docs/DEPLOY_STEP_BY_STEP.md)**.

---

## Struktur proyek

```
.
├─ assets/source/           # DOCX asli (dua surat dalam satu file)
├─ public/
│  ├─ assets/               # logo resmi + font Bali Simbar
│  └─ templates/            # spt.docx & izin.docx hasil pemisahan
├─ scripts/
│  ├─ build-templates.mjs   # pisahkan template asli -> public/templates
│  ├─ render-samples.mjs    # render contoh DOCX (draf/bertanda tangan)
│  ├─ seed-templates.mjs    # seed Supabase (jenis surat, setting, template)
│  └─ verify-templates.mjs  # verifikasi bucket, setting, placeholder
├─ src/
│  ├─ components/           # UI, layout, sistem (guard, error boundary)
│  ├─ contexts/             # Auth & Settings
│  ├─ hooks/                # useDocument (pratinjau/unduh)
│  ├─ pages/                # auth, staff, perbekel, shared
│  ├─ services/
│  │  ├─ api/               # facade + modul Supabase asli
│  │  ├─ demo/              # backend demo lokal
│  │  └─ supabase/          # klien Supabase
│  ├─ styles/               # tokens, base, components, layout, pages
│  └─ utils/                # docx renderer, splitter, tanggal, validasi
└─ supabase/
   ├─ migrations/           # skema, RLS, storage, RPC atomik
   ├─ functions/            # Edge Functions + _shared
   └─ config.toml
```

---

## Perintah npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan Vite (`:5173`). |
| `npm run build` | Build produksi ke `dist/`. |
| `npm run preview` | Pratinjau hasil build. |
| `npm run templates:build` | Pisahkan DOCX asli menjadi `public/templates/spt.docx` dan `izin.docx`. |
| `npm run seed` | Seed Supabase: jenis surat, pengaturan, template aktif. |
| `npm run templates:verify` | Periksa bucket privat, setting, dan placeholder template aktif. |
| `npm run samples:render` | Render contoh DOCX ke `tmp/` untuk pemeriksaan visual. |

---

## Dokumentasi

| Dokumen | Isi |
| --- | --- |
| [docs/DEPLOY_STEP_BY_STEP.md](docs/DEPLOY_STEP_BY_STEP.md) | **Panduan deploy Supabase langkah-demi-langkah (mulai di sini).** |
| [docs/SETUP.md](docs/SETUP.md) | Prasyarat, konfigurasi env, migrasi, deploy fungsi, bootstrap Perbekel. |
| [docs/DATABASE.md](docs/DATABASE.md) | Skema tabel, enum, RLS, storage, RPC atomik, realtime. |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Build, hosting SPA, deploy Supabase, konverter PDF, checklist rilis. |
| [docs/TEMPLATE_GUIDE.md](docs/TEMPLATE_GUIDE.md) | Placeholder, marker TTD, pemisahan template, unggah, verifikasi. |
| [docs/SECURITY.md](docs/SECURITY.md) | Model ancaman, peran, RLS, rahasia, audit, rotasi. |
| [docs/MOBILE_DESIGN.md](docs/MOBILE_DESIGN.md) | Breakpoint, target sentuh, safe-area, tabel, animasi. |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Panduan pemakaian untuk Staf dan Perbekel. |

---

## Alur status surat

```
                 ┌──────────────────────┐
  Ajukan ───────▶│  pending_approval    │──┐
                 └──────────────────────┘  │
                                           ├─▶ approved  (versi bertanda tangan)
  Cetak langsung ┌──────────────────────┐  │
  ──────────────▶│printed_pending_...   │──┤
                 └──────────────────────┘  │
                                           └─▶ rejected  (alasan wajib)
```

- **Cetak langsung tidak dihitung sebagai persetujuan.** Surat tetap masuk daftar pemeriksaan Perbekel.
- Persetujuan selalu membuat **versi baru** bertanda tangan; versi draf tidak ditimpa.
- Penolakan wajib menyertakan alasan (minimal 5 karakter).

---

## Lisensi & kepemilikan

Dibuat untuk **Pemerintah Desa Pekutatan, Kecamatan Pekutatan, Kabupaten Jembrana**. Template surat, logo, dan font Bali Simbar berasal dari dokumen resmi desa; gunakan hanya untuk keperluan administrasi desa.
