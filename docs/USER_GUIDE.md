# USER_GUIDE — Panduan Pengguna

Panduan pemakaian SIAS Desa Pekutatan untuk **Staf/Perangkat Desa** dan **Perbekel**.

---

## 1. Masuk ke aplikasi

1. Buka alamat aplikasi, mis. `https://sias.pekutatan.desa.id`.
2. Masukkan **email** dan **password** yang diberikan Perbekel.
3. Tekan **Masuk**.

Tidak ada menu daftar. Jika lupa password:

1. Klik **Lupa password?**
2. Masukkan email, kirim tautan reset.
3. Buka tautan dari email, lalu buat password baru (minimal 8 karakter).

Jika akun dinonaktifkan, hubungi Perbekel.

### Mode demo

Jika aplikasi dijalankan dengan `VITE_DEMO_MODE=true`, halaman login menampilkan tombol **Masuk sebagai Perbekel** dan **Masuk sebagai Staf**. Tidak ada password; data hanya contoh dan tidak tersimpan di server.

---

## 2. Peran

| Peran | Dapat melakukan |
| --- | --- |
| **Staf** | Membuat SPT/Izin, mengajukan persetujuan, mencetak langsung, mengunduh dokumen, melihat riwayat sendiri, mengubah password. |
| **Perbekel** | Semua yang dilihat staf (seluruh surat), menyetujui/menolak, mengelola pegawai, template, tanda tangan, laporan, log aktivitas, dan pengaturan. |

Staf **hanya** melihat surat yang ia buat. Perbekel melihat seluruh surat desa.

---

## 3. Alur surat

```
Staf membuat surat
   ├─ Kirim Permohonan  → Menunggu Persetujuan ─┐
   └─ Cetak Langsung    → Cetak Langsung ───────┤
                                                ▼
                                     Perbekel memeriksa
                                       ├─ Setujui → Disetujui (versi bertanda tangan)
                                       └─ Tolak   → Ditolak (alasan)
```

| Status | Arti |
| --- | --- |
| **Menunggu Persetujuan** | Sudah diajukan, menunggu Perbekel. |
| **Cetak Langsung** | Sudah dicetak staf tanpa tanda tangan; **belum** disetujui. |
| **Disetujui** | Disetujui dan ditandatangani Perbekel. |
| **Ditolak** | Ditolak; alasan terlihat di detail surat. |

> **Cetak langsung bukan persetujuan.** Surat tetap masuk daftar pemeriksaan Perbekel.

---

## 4. Panduan Staf

### 4.1 Membuat Surat Perintah Tugas (SPT)

1. Menu **Buat SPT**.
2. Isi:
   - **Acara/kegiatan** (wajib, minimal 3 karakter)
   - **Tempat kegiatan** (wajib)
   - **Tanggal kegiatan** (wajib)
   - **Jam mulai / selesai** (opsional; jam selesai harus setelah jam mulai)
   - **Keperluan** (wajib)
   - **Nomor polisi kendaraan** (opsional)
   - **Tanggal surat** (wajib)
3. Periksa pratinjau di samping/bawah formulir.
4. Pilih salah satu:
   - **Kirim Permohonan** → status *Menunggu Persetujuan*.
   - **Cetak Langsung** → konfirmasi, lalu dokumen tanpa tanda tangan diunduh; status *Cetak Langsung*.

### 4.2 Membuat Surat Ijin/Dinas Keluar Kantor

1. Menu **Buat Izin Keluar**.
2. Isi:
   - **Keperluan** (wajib)
   - **Jam keluar** (wajib)
   - **Jam datang** (opsional; harus setelah jam keluar)
   - **Tempat tujuan / kegiatan** (opsional)
   - **Tanggal surat** (wajib)
3. Pratinjau, lalu **Kirim Permohonan** atau **Cetak Langsung**.

### 4.3 Nomor surat

Format nomor mengikuti pengaturan desa:

```
Nomor : 800/            /X/2026
```

- **Tahun** terisi otomatis dari tanggal surat.
- **Nomor urut dibiarkan kosong** untuk ditulis tangan.
- Perbekel dapat mengubah pola di menu **Pengaturan**.

### 4.4 Pratinjau dan unduhan

- Pratinjau memakai template resmi (kop, logo, font, tabel).
- Tombol **DOCX** mengunduh dokumen Word.
- Tombol **PDF** mengunduh PDF bila konverter tersedia; jika belum, aplikasi otomatis mengunduh DOCX.
- Untuk hasil cetak penuh, gunakan DOCX/PDF, bukan pratinjau ringkas.

### 4.5 Riwayat surat

Menu **Riwayat Surat** menampilkan surat milik Anda. Gunakan filter status, jenis, bulan, atau pencarian. Klik surat untuk melihat detail, unduh dokumen, dan melihat alasan penolakan.

### 4.6 Mencatat cetak ulang

Pada detail surat, tombol **Catat cetak ulang** mencatat bahwa surat dicetak lagi. Ini hanya untuk arsip, bukan persetujuan.

### 4.7 Profil & password

Menu **Profil & Password**:

- Lihat nama, jabatan, NIP, dan email.
- Ubah password (wajib memasukkan password saat ini).

---

## 5. Panduan Perbekel

### 5.1 Melihat dan memproses surat

1. Menu **Surat & Persetujuan** (badge menunjukkan jumlah yang menunggu).
2. Gunakan tab status dan filter.
3. Klik surat untuk membuka detail dan pratinjau.
4. Pilih:
   - **Setujui & tanda tangani** → tambahkan catatan (opsional) → konfirmasi.
   - **Tolak permohonan** → tulis alasan (wajib, minimal 5 karakter) → konfirmasi.

Saat disetujui:

- Sistem membuat **versi baru** bertanda tangan.
- Versi draf tetap tersimpan.
- Staf menerima notifikasi.

Saat ditolak:

- Status menjadi **Ditolak**.
- Alasan tampil ke staf.
- Surat yang ditolak tidak dapat disetujui; staf harus mengajukan surat baru.

### 5.2 Tanda tangan

Menu **Tanda Tangan**:

1. Unggah file **PNG** (maks. 2 MB, latar transparan disarankan).
2. Sistem menyimpan versi baru dan mengaktifkannya.
3. Pratinjau menunjukkan posisi tanda tangan di atas **I GEDE SILAGUNADA**.
4. Gunakan sakelar untuk mengaktifkan/menonaktifkan pembubuhan tanda tangan.

Catatan:

- Persetujuan **gagal** bila tanda tangan nonaktif atau belum ada.
- Mengganti tanda tangan tidak mengubah surat yang sudah disetujui.
- Tanda tangan ini adalah gambar digital, **bukan** sertifikasi TTE.

### 5.3 Manajemen pegawai

Menu **Pegawai**:

- **Tambah pegawai**: nama, jabatan, NIP (opsional), alamat (opsional), email, password awal.
- **Edit**: ubah data pegawai.
- **Nonaktifkan/Aktifkan**: akun nonaktif tidak bisa masuk; surat lama tetap tersimpan.
- **Atur ulang password**: tetapkan password baru dan sampaikan secara aman.

Tidak ada pendaftaran publik. Semua akun staf dibuat di sini.

### 5.4 Template surat

Menu **Template Surat**:

1. **Pisahkan Template** — unggah dokumen asli dua halaman; aplikasi memisahkan menjadi SPT dan Izin.
2. **Unggah per jenis** — unggah `.docx` yang sudah siap.
3. Sistem memvalidasi placeholder, marker `[[TTD]]`, dan kop.
4. Versi baru langsung aktif; versi lama tersimpan di riwayat dan dapat diaktifkan kembali.
5. Tombol unduh tersedia untuk memeriksa template.

Panduan teknis: [TEMPLATE_GUIDE.md](TEMPLATE_GUIDE.md).

### 5.5 Laporan

Menu **Laporan**:

- Filter tahun, jenis, status, dan pegawai.
- Ringkasan: total, disetujui, ditolak, menunggu, cetak langsung, SPT, Izin.
- Rekap per bulan dan per pegawai.
- **Ekspor Excel** menghasilkan dua sheet: *Ringkasan* dan *Daftar Surat*.

### 5.6 Log aktivitas

Menu **Log Aktivitas** menampilkan jejak aksi: pembuatan surat, cetak langsung, persetujuan, penolakan, perubahan pegawai, template, tanda tangan, pengaturan, dan pembuatan PDF. Gunakan filter aksi/jenis atau pencarian.

### 5.7 Pengaturan

Menu **Pengaturan**:

- **Identitas desa**: pemerintah, kecamatan, desa, alamat, nama Perbekel, kode pos.
- **Pola nomor surat**: harus memuat `{tahun}`.
- **Tanda tangan aktif**: sakelar.
- Pratinjau nomor surat tampil saat mengetik.

Perubahan berlaku untuk surat **baru**; surat lama tidak berubah.

### 5.8 Notifikasi

Ikon lonceng di topbar menampilkan notifikasi:

- Surat baru menunggu persetujuan (Perbekel).
- Cetak langsung perlu pemeriksaan (Perbekel).
- Surat disetujui/ditolak (Staf).

Klik notifikasi untuk membuka surat terkait. Gunakan **Tandai semua dibaca** untuk membersihkan.

---

## 6. Status & tindakan yang tersedia

| Status | Staf | Perbekel |
| --- | --- | --- |
| Menunggu Persetujuan | Lihat, unduh draf, catat cetak ulang | Setujui, tolak |
| Cetak Langsung | Lihat, unduh draf, catat cetak ulang | Setujui, tolak |
| Disetujui | Lihat, unduh versi bertanda tangan | Lihat, unduh |
| Ditolak | Lihat alasan, unduh draf | Lihat |

---

## 7. Pertanyaan umum

**Apakah cetak langsung otomatis disetujui?**
Tidak. Statusnya *Cetak Langsung* dan tetap menunggu pemeriksaan Perbekel.

**Mengapa nomor surat kosong?**
Nomor urut memang dikosongkan untuk ditulis tangan. Hanya tahun yang diisi otomatis.

**Mengapa PDF tidak bisa diunduh?**
Konverter PDF mungkin belum dikonfigurasi. Aplikasi akan mengunduh DOCX sebagai gantinya. Hubungi administrator.

**Mengapa tombol Setujui gagal?**
Kemungkinan tanda tangan belum diunggah atau dinonaktifkan. Unggah/aktifkan di menu **Tanda Tangan**.

**Apakah staf bisa melihat tanda tangan Perbekel?**
Tidak. Hanya Perbekel yang dapat mengakses berkas tanda tangan.

**Apakah surat yang sudah disetujui bisa diubah?**
Tidak. Versi bertanda tangan bersifat tetap. Jika ada kesalahan, buat surat baru.

**Bagaimana jika pegawai keluar?**
Nonaktifkan akunnya. Jangan hapus, agar riwayat surat tetap utuh.

**Di mana data disimpan?**
Pada proyek Supabase desa (database + storage privat). Mode demo menyimpan di browser.

**Apakah aplikasi bisa dipakai di ponsel?**
Ya. Antarmuka mobile-first, diuji pada lebar 320–1920 px.

**Apakah tanda tangan sah secara hukum?**
Ini adalah gambar tanda tangan basah yang didigitalkan, bukan tanda tangan elektronik tersertifikasi (TTE/PSrE). Aplikasi tidak mengklaim sertifikasi.

---

## 8. Kesalahan umum

| Pesan / gejala | Solusi |
| --- | --- |
| `Email atau password salah` | Periksa ejaan; gunakan lupa password. |
| `Akun Anda dinonaktifkan` | Hubungi Perbekel untuk mengaktifkan. |
| `Template ... belum tersedia` | Perbekel perlu mengunggah template. |
| `Template ... belum lengkap` | Template kehilangan placeholder/marker; lihat panduan template. |
| `Surat ini sudah diproses` | Surat sudah disetujui/ditolak; muat ulang halaman. |
| `Tanda tangan ... belum aktif` | Unggah tanda tangan di menu Tanda Tangan. |
| `Sesi tidak valid` | Sesi berakhir; masuk kembali. |
| Pratinjau lambat | Gunakan tombol unduh DOCX; pratinjau dibuat di perangkat. |
| Tabel terpotong di ponsel | Geser tabel secara horizontal (khusus laporan). |

---

## 9. Tips penggunaan

- Isi keperluan secara ringkas dan jelas; teks panjang dapat membuat surat menjadi dua halaman.
- Periksa pratinjau sebelum mengajukan.
- Gunakan filter tanggal/tahun di laporan agar cepat.
- Cetak dari DOCX/PDF, bukan dari pratinjau browser.
- Simpan password di pengelola password; jangan berbagi akun.
- Perbekel sebaiknya mengganti tanda tangan bila ada pergantian pejabat.
