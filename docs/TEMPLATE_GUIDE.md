# TEMPLATE_GUIDE — Template DOCX & Tanda Tangan

Panduan mengelola template surat agar kop, logo, font, margin, tabel, dan posisi tanda tangan tetap sesuai dokumen resmi Desa Pekutatan.

---

## 1. File sumber

| File | Isi |
| --- | --- |
| `assets/source/template-spt-original.docx` | Dokumen asli: **dua surat dalam satu section** (halaman 1 SPT, halaman 2 Surat Ijin/Dinas Keluar Kantor). |
| `public/templates/spt.docx` | Hasil pemisahan halaman 1. |
| `public/templates/izin.docx` | Hasil pemisahan halaman 2. |

Pemisahan dilakukan pada judul `SURAT IJIN/DINAS KELUAR KANTOR`. Proses ini **tidak** mengubah header (kop + logo), margin, font, tabel, atau `sectPr`.

Membangun ulang template:

```bash
npm run templates:build
```

Script mencetak placeholder, status header, baris nomor, dan marker TTD untuk tiap file. Jika ada yang hilang, exit code ≠ 0.

---

## 2. Placeholder yang wajib ada

Placeholder ditulis dengan kurung kurawal tunggal, mis. `{nama_pegawai}`.

### SPT (`spt.docx`)

| Placeholder | Sumber data |
| --- | --- |
| `{nomor_surat}` | Pola nomor + tahun (mis. `Nomor : 800/            /X/2026`) |
| `{nama_pegawai}` | Nama pegawai |
| `{jabatan}` | Jabatan |
| `{acara_kegiatan}` | Nama acara/kegiatan |
| `{tempat_kegiatan}` | Tempat kegiatan |
| `{hari_tanggal_kegiatan}` | Mis. `Rabu, 2 Desember 2026` |
| `{jam_kegiatan}` | Mis. `09.00 – 12.00 WITA` |
| `{keperluan}` | Keperluan |
| `{nopol_kendaraan}` | Nomor polisi (boleh kosong) |
| `{tanggal_surat}` | Mis. `2 Desember 2026` |

### Izin (`izin.docx`)

| Placeholder | Sumber data |
| --- | --- |
| `{nomor_surat}` | Pola nomor + tahun |
| `{nama_pegawai}` | Nama pegawai |
| `{nip_pegawai}` | NIP pegawai |
| `{keperluan}` | Keperluan |
| `{jam_keluar}` | Mis. `09.00` |
| `{jam_datang}` | Mis. `12.00` |
| `{tanggal_surat}` | Mis. `2 Desember 2026` |

`{nomor_surat}` sengaja mempertahankan ruang kosong untuk nomor urut yang ditulis tangan. Hanya **tahun** yang diisi otomatis dari tanggal surat.

Nilai yang kosong dirender sebagai string kosong (`nullGetter`), bukan `undefined`.

---

## 3. Marker tanda tangan `[[TTD]]`

Tanda tangan tidak memakai placeholder Docxtemplater biasa. Di dalam **text box tanda tangan asli**, tepat di antara baris:

```
Perbekel Desa Pekutatan
        ← [[TTD]] (paragraf kecil, font 1 pt)
I GEDE SILAGUNADA
```

dipasang marker `[[TTD]]`. Saat dokumen dirender:

| Kondisi | Hasil |
| --- | --- |
| Belum disetujui | Marker diganti **4 paragraf kosong** (ruang tanda tangan tetap ada). |
| Disetujui | Marker diganti **gambar PNG** Perbekel, diskalakan maksimal **160 × 56 px**, di atas `I GEDE SILAGUNADA`. |

Mengapa marker, bukan placeholder gambar biasa?

- Ruang tanda tangan pada template asli berupa **VML text box**. Menyisipkan gambar melalui modul gambar Docxtemplater merusak text box.
- Marker kecil di dalam text box memungkinkan penggantian paragraf secara langsung dengan DrawingML (`<w:drawing>`) tanpa menggeser tata letak.
- Logika ini sama di browser (`src/utils/docxRenderer.js`) dan server (`supabase/functions/_shared/docx.ts`).

> Jangan menghapus, memindahkan, atau mengubah teks `[[TTD]]`. Jika ruang tanda tangan diubah, jalankan ulang `npm run templates:build` dari file asli.

---

## 4. Mengedit template di Word

1. Buka `public/templates/spt.docx` atau `izin.docx` di Microsoft Word.
2. Edit **hanya teks isi** (bukan header kop, logo, margin, atau ukuran halaman).
3. Pertahankan placeholder persis seperti daftar di atas, termasuk garis bawah `_`.
4. Jangan memecah placeholder menjadi beberapa format (mis. sebagian *bold*). Jika perlu menebalkan, pilih seluruh placeholder sekaligus.
5. Pastikan `[[TTD]]` tetap berada di antara `Perbekel Desa Pekutatan` dan `I GEDE SILAGUNADA`.
6. Simpan sebagai **.docx** (bukan .doc).
7. Unggah lewat aplikasi: **Perbekel → Template → Unggah Template**.

### Font Bali Simbar

Dokumen memakai font **Bali Simbar** untuk teks berbahasa Bali pada kop. Agar tampilan di Word sesuai:

1. Pasang `public/assets/fonts/balisdb.ttf` dan `balisdbl.ttf` di Windows (klik dua kali → Install).
2. Pratinjau di aplikasi sudah memuat font ini sebagai `Bali Simbar DJ`; tidak perlu instal untuk melihat pratinjau browser.
3. Saat mencetak dari Word di komputer lain, font harus terpasang di komputer tersebut, atau gunakan PDF hasil konversi server.

---

## 5. Alur unggah melalui aplikasi

Menu **Perbekel → Template** menyediakan dua cara:

### A. Pisahkan template asli (disarankan)

1. Pilih **Pisahkan Template**.
2. Unggah dokumen asli dua halaman.
3. Aplikasi memisahkan menjadi SPT dan Izin, menganalisis placeholder, dan menampilkan hasil.
4. Unggah/aktifkan masing-masing.

### B. Unggah per jenis

1. Pilih jenis (SPT / Izin).
2. Unggah `.docx` yang sudah siap.
3. Server memvalidasi:
   - ekstensi/MIME DOCX,
   - ukuran ≤ 10 MB,
   - arsip ZIP valid,
   - seluruh placeholder wajib ada,
   - marker `[[TTD]]` ada,
   - `word/header1.xml` (kop) ada.
4. Jika valid, file diunggah ke bucket privat dan versi baru diaktifkan otomatis.
5. Versi lama tetap tersimpan sebagai riwayat dan dapat diaktifkan kembali.

Kegagalan aktivasi akan menghapus file yang baru diunggah (rollback).

---

## 6. Seed & verifikasi

```bash
npm run seed
npm run templates:verify
```

`seed` mengunggah `public/templates/*.docx` bila belum ada template aktif (atau dengan `--force`). `verify` memeriksa:

- bucket `templates`, `signatures`, `letters` ada dan privat,
- jenis surat `spt`/`izin` ada,
- pengaturan awal ada,
- template aktif dapat diunduh,
- placeholder wajib lengkap,
- header kop ada,
- marker `[[TTD]]` ada.

### Contoh render untuk pemeriksaan visual

```bash
npm run samples:render
# dengan tanda tangan:
npm run samples:render -- --signature tmp/ttd.png
```

Hasil ditulis ke `tmp/sample-*.docx` (gitignored). Buka di Word/LibreOffice untuk memastikan dokumen tetap satu halaman dan tanda tangan berada di atas `I GEDE SILAGUNADA`.

---

## 7. Aturan validasi (server)

Dari `supabase/functions/manage-template/index.ts` dan `_shared/docx.ts`:

| Aturan | Nilai |
| --- | --- |
| Format | `.docx` / MIME wordprocessingml |
| Ukuran maks | `TEMPLATE_MAX_BYTES` (default 10 MB) |
| Struktur | ZIP valid, `word/document.xml` ada |
| Placeholder | Semua `REQUIRED_PLACEHOLDERS[type]` |
| Marker | `[[TTD]]` |
| Header | `word/header1.xml` |

Pesan kesalahan menyebutkan placeholder yang hilang agar mudah diperbaiki.

---

## 8. Format data yang diisi

| Data | Aturan |
| --- | --- |
| Tanggal panjang | `2 Desember 2026` (zona `Asia/Makassar`) |
| Hari + tanggal | `Rabu, 2 Desember 2026` |
| Jam | `09.00` (titik, bukan titik dua) |
| Rentang jam | `09.00 – 12.00 WITA` |
| Nomor surat | `{tahun}` diganti tahun tanggal surat |
| NIP kosong | string kosong |

Jika perlu mengubah format, ubah `src/utils/date.js` (klien) **dan** `supabase/functions/_shared/dates.ts` (server) agar konsisten.

---

## 9. Tanda tangan PNG

### Persyaratan

- Format **PNG** (transparan disarankan).
- Maksimal **2 MB** (`SIGNATURE_MAX_BYTES`).
- Latar transparan/putih bersih; hindari bayangan gelap.
- Rasio lanskap, mis. 600 × 240 px.
- Hanya Perbekel yang dapat mengunggah dan melihat.

### Perilaku

- Unggah membuat versi baru dan langsung mengaktifkannya.
- `signature_enabled` otomatis `true` setelah unggah.
- Persetujuan surat **ditolak** bila `signature_enabled = false` atau belum ada tanda tangan aktif.
- Tanda tangan diskalakan agar muat 160 × 56 px tanpa distorsi.
- Tanda tangan **tidak** memberi sertifikasi TTE/PSrE. Ini hanya gambar tanda tangan basah yang didigitalkan.

### Mengganti tanda tangan

Unggah versi baru. Surat yang sudah disetujui **tidak berubah** karena versi dokumennya menyimpan `signature_version_id` sendiri. Surat baru akan memakai tanda tangan aktif terbaru.

---

## 10. Pemecahan masalah

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| `Template ... belum lengkap` | Placeholder hilang/berubah ejaan | Perbaiki di Word, unggah ulang. |
| `marker [[TTD]] belum ada` | Marker terhapus/berpindah | Jalankan `npm run templates:build` dari file asli, atau tambahkan marker manual. |
| Tanda tangan tidak muncul | `signature_enabled=false` / belum ada versi aktif | Unggah/aktifkan tanda tangan. |
| Tanda tangan menutupi nama | Ukuran/posisi marker berubah | Pastikan marker tepat di atas `I GEDE SILAGUNADA`; jangan ubah text box. |
| Kop hilang | Header terhapus saat edit | Bangun ulang dari `assets/source/template-spt-original.docx`. |
| Font Bali berubah | Font tidak terpasang | Instal `balisdb.ttf`/`balisdbl.ttf`. |
| Surat jadi 2 halaman | Teks terlalu panjang / margin berubah | Perpendek teks, jangan ubah margin; cek di Word. |
| DOCX rusak saat dibuka | Edit tidak tersimpan sebagai DOCX, atau gambar disisipkan manual | Gunakan unggahan melalui aplikasi, jangan menyisipkan gambar TTD manual. |

---

## 11. Checklist sebelum mengaktifkan template baru

- [ ] `npm run templates:build` (bila dari file asli) sukses.
- [ ] `npm run templates:verify` lolos setelah unggah.
- [ ] Kop, logo, dan font Bali tampil benar.
- [ ] Semua placeholder terisi pada pratinjau.
- [ ] `[[TTD]]` berada di atas `I GEDE SILAGUNADA`.
- [ ] Dokumen tetap **1 halaman**.
- [ ] Pratinjau tanpa TTD menampilkan ruang kosong yang wajar.
- [ ] Pratinjau dengan TTD menampilkan tanda tangan tanpa menutupi nama.
- [ ] Cetak/ekspor PDF diperiksa sekali di Word/Ghostscript.
