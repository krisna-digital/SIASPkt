# SECURITY — Model Keamanan

Dokumen ini menjelaskan bagaimana SIAS Desa Pekutatan melindungi akun, data surat, dokumen, dan tanda tangan Perbekel.

---

## 1. Prinsip dasar

1. **Tidak ada pendaftaran publik.** Akun hanya dibuat Perbekel (staf) atau lewat token bootstrap sekali pakai (Perbekel pertama).
2. **Service role key tidak pernah menyentuh browser.** Semua mutasi berjalan di Edge Functions.
3. **RLS aktif di semua tabel.** Pengguna hanya membaca data yang menjadi haknya.
4. **Bucket privat.** Dokumen diakses lewat signed URL berumur pendek.
5. **Tanda tangan hanya untuk Perbekel.** Staf tidak dapat melihat, mengunggah, atau menggantinya.
6. **Cetak langsung bukan persetujuan.** Status tetap `printed_pending_approval`.
7. **Versi bertanda tangan tidak menimpa draf.** Setiap persetujuan membuat baris `letter_versions` baru.

---

## 2. Peran & matriks akses

| Objek / aksi | Staf | Perbekel |
| --- | --- | --- |
| Login | ya | ya |
| Melihat surat sendiri | ya | ya |
| Melihat seluruh surat | tidak | ya |
| Membuat SPT/Izin | ya | tidak (UI staf) |
| Mengajukan persetujuan | ya | — |
| Mencetak langsung | ya | — |
| Menyetujui / menolak | tidak | ya |
| Melihat tanda tangan | tidak | ya |
| Mengunggah tanda tangan | tidak | ya |
| Mengelola pegawai | tidak | ya |
| Mengelola template | baca | baca + unggah/aktifkan |
| Laporan | tidak | ya |
| Log aktivitas | tidak | ya |
| Pengaturan desa | baca | ubah |

Pembatasan ditegakkan **tiga lapis**: route guard UI, RLS database, dan pengecekan peran di Edge Functions (`requireStaff`, `requirePerbekel`).

---

## 3. Autentikasi

- Supabase Auth (email + password), `flowType: 'pkce'`.
- Sesi disimpan di browser (`persistSession`, `autoRefreshToken`).
- **Sign up publik dinonaktifkan** (`config.toml` dan Dashboard).
- Akun staf dibuat `manage-employee` dengan `email_confirm: true`; password awal disampaikan langsung oleh Perbekel.
- Akun nonaktif (`profiles.is_active = false`) ditolak saat login **dan** oleh `requireUser` di setiap Edge Function.
- Reset password memakai email Supabase dengan redirect `/reset-password`.
- Ubah password sendiri mewajibkan verifikasi password lama (`changeOwnPassword`).

### Token bootstrap Perbekel

- `bootstrap-perbekel` tidak memerlukan JWT, tetapi mewajibkan `BOOTSTRAP_TOKEN` minimal 32 karakter.
- Perbandingan token memakai **waktu tetap** (`safeEqual`) untuk mengurangi timing attack.
- Aktivasi hanya berhasil bila belum ada profil `perbekel`; RPC memakai advisory lock.
- Jika pembuatan profil gagal, auth user yang terlanjur dibuat dihapus (rollback).
- **Rotasi token segera setelah aktivasi.**

---

## 4. Otorisasi di Edge Functions

Setiap fungsi memanggil salah satu:

| Helper | Syarat |
| --- | --- |
| `requireUser` | JWT valid + profil ada + `is_active` |
| `requireStaff` | `requireUser` + role `staff` + punya `employee_id` |
| `requirePerbekel` | `requireUser` + role `perbekel` |

Peran **selalu** dibaca ulang dari database (service role), bukan dari klaim JWT atau metadata yang dapat dipalsukan.

Fungsi yang memakai `requirePerbekel`: `manage-employee`, `approve-letter`, `reject-letter`, `manage-template`, `manage-signature`, `update-settings`.
Fungsi yang memakai `requireStaff`: `create-letter`.
Fungsi yang memakai `requireUser`: `get-document-url`, `convert-document`.

`bootstrap-perbekel` dan `health` memakai `verify_jwt = false`; keduanya tidak melakukan mutasi data sensitif tanpa token/kondisi khusus.

---

## 5. Row Level Security

Lihat detail policy di [DATABASE.md](DATABASE.md#5-row-level-security).

Poin penting:

- **Tidak ada** policy insert/update/delete untuk `letters`, `letter_versions`, `letter_approvals`, `letter_templates`, `signature_versions`, atau `activity_logs` bagi pengguna biasa. Semua perubahan lewat RPC `security definer` yang hanya dapat dieksekusi service role.
- `signature_versions` hanya dapat dibaca Perbekel.
- `activity_logs` hanya dapat dibaca Perbekel.
- `print_logs` insert dibatasi `print_type = 'reprint'` dan `printed_by = auth.uid()`.
- `notifications` hanya dapat diubah pemiliknya dan hanya kolom `is_read`.

RPC `create_letter_atomic`, `approve_letter_atomic`, `reject_letter_atomic`, `activate_*`, dan `bootstrap_perbekel_atomic` mencabut hak dari `public`, `anon`, dan `authenticated`, lalu hanya memberi `service_role`.

---

## 6. Isolasi service role

- Service role key hanya ada di:
  - `.env.local` (gitignored) untuk script lokal,
  - Supabase Secrets untuk Edge Functions.
- Tidak ada variabel berprefix `VITE_` untuk service role.
- `.gitignore` mengecualikan `.env`, `.env.local`, `supabase/.env`.
- Script seed/verify membaca `SUPABASE_SERVICE_ROLE_KEY` dari environment, bukan hardcode.
- Sebelum rilis, periksa bundle:

  ```bash
  grep -r "service_role" dist/ || echo "aman"
  ```

- Jangan pernah menempelkan service role key ke tiket, chat, atau tangkapan layar.

---

## 7. Storage & dokumen

| Bucket | Akses baca | Akses tulis |
| --- | --- | --- |
| `templates` | semua pengguna terautentikasi | service role |
| `signatures` | Perbekel saja | service role |
| `letters` | pembuat surat atau Perbekel | service role |

- Semua bucket **privat**; tidak ada URL publik permanen.
- Unduhan memakai signed URL 300 detik.
- Path surat diawali `letter_id`; policy memverifikasi kepemilikan lewat `split_part(name, '/', 1)`.
- Nama file memakai suffix acak untuk menghindari tabrakan/tebakan.
- Validasi unggahan:
  - DOCX: ZIP valid, ukuran ≤ batas, placeholder & marker wajib.
  - PNG: signature magic bytes diperiksa (`isPng`), ukuran ≤ 2 MB.
- Konversi PDF tidak memakai screenshot HTML; hanya DOCX → PDF di server.

---

## 8. Integritas alur surat

- Persetujuan mengunci baris (`select ... for update`) sehingga dua Perbekel tidak dapat menyetujui bersamaan.
- Hanya status `pending_approval` / `printed_pending_approval` yang dapat diproses; selain itu `409`.
- Penolakan wajib alasan ≥ 5 karakter.
- `approved_by` diisi dari profil pemanggil, bukan dari body request.
- `letter_versions` baru selalu ditambahkan; draf tidak diubah.
- File DOCX bertanda tangan diunggah **sebelum** RPC; bila RPC gagal, file dihapus.
- `create-letter` memakai `p_letter_id` eksplisit agar file dan baris database konsisten.

---

## 9. Audit & monitoring

- `activity_logs` mencatat: pembuatan surat, cetak langsung, persetujuan, penolakan, unggah/aktivasi template, unggah/aktivasi tanda tangan, perubahan pegawai, perubahan pengaturan, bootstrap, dan pembuatan PDF.
- `letter_approvals` menyimpan keputusan beserta catatan.
- `print_logs` membedakan `direct` (server) dan `reprint` (pengguna).
- Log tidak boleh menggagalkan aksi utama (`logActivity` menangkap error).
- Dashboard Supabase → **Edge Functions → Logs** untuk error runtime; **Auth → Logs** untuk percobaan login.

### Sinyal yang perlu dipantau

- Lonjakan `401`/`403` pada Edge Functions.
- Banyak `bootstrap-perbekel` gagal (percobaan token).
- Unggahan template/tanda tangan di luar jam kerja.
- Perubahan `signature_enabled` yang tidak terduga.
- Akses `get-document-url` berulang dalam waktu singkat.

---

## 10. Ancaman & mitigasi

| Ancaman | Mitigasi |
| --- | --- |
| **IDOR** (akses surat orang lain) | RLS pada `letters`, `letter_versions`, storage; `get-document-url` memakai klien pengguna (RLS berlaku). |
| **Privilege escalation** | Peran dibaca ulang dari DB; `requirePerbekel` di semua fungsi sensitif. |
| **Pemalsuan `approved_by`** | Diisi dari sesi, bukan body. |
| **Membaca tanda tangan** | Bucket privat + policy Perbekel + signed URL. |
| **Menimpa dokumen sah** | Versi baru per persetujuan; path unik. |
| **XSS** | React meng-escape output; tidak memakai `dangerouslySetInnerHTML` untuk data pengguna. |
| **CSRF** | API memakai header `Authorization` (bukan cookie otomatis); CORS dibatasi `APP_ORIGIN`. |
| **SQL injection** | Supabase client memakai parameter binding; filter pencarian dibersihkan (`sanitizeSearch`). |
| **SSRF** | URL konverter (Gotenberg/CloudConvert) hanya dari rahasia server, bukan input pengguna. |
| **Zip bomb / DOCX rusak** | Batas ukuran + validasi ZIP + penanganan error. |
| **Brute force login** | Rate limit bawaan Supabase Auth; pesan error tidak membocorkan apakah email terdaftar. |
| **Token bootstrap bocor** | Sekali pakai, advisory lock, rotasi setelah aktivasi. |
| **Kebocoran service role** | Hanya di secrets; rotasi dan deploy ulang bila dicurigai. |
| **Cache dokumen** | Signed URL berumur pendek; `Cache-Control: no-store` pada respons fungsi. |

---

## 11. Header & hardening yang disarankan

Tambahkan di hosting (contoh Nginx):

```nginx
add_header X-Content-Type-Options nosniff always;
add_header X-Frame-Options DENY always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
```

Contoh CSP (sesuaikan bila menambah domain):

```
default-src 'self';
img-src 'self' data: blob: https://<ref>.supabase.co;
style-src 'self' 'unsafe-inline';
font-src 'self' data:;
script-src 'self';
connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co;
frame-src 'self' blob:;
```

Catatan: pratinjau DOCX memakai `blob:` dan `docx-preview` menyisipkan style, sehingga `style-src` biasanya perlu `'unsafe-inline'`.

---

## 12. Rotasi & tanggap insiden

### Rotasi rutin

| Rahasia | Frekuensi |
| --- | --- |
| `BOOTSTRAP_TOKEN` | Setelah aktivasi Perbekel; setiap 6–12 bulan. |
| `CLOUDCONVERT_API_KEY` | Sesuai kebijakan penyedia. |
| Password pegawai | Saat pegawai keluar atau dicurigai. |

### Jika service role key bocor

1. Dashboard Supabase → **Settings → API → Rotate** service role (atau buat kunci baru).
2. Perbarui `SUPABASE_SERVICE_ROLE_KEY` di Supabase Secrets dan `.env.local`.
3. Deploy ulang seluruh Edge Functions.
4. Periksa `activity_logs`, log Auth, dan log fungsi untuk aktivitas mencurigakan.
5. Rotasi `BOOTSTRAP_TOKEN` dan pertimbangkan reset password akun terkait.

### Jika akun pegawai disalahgunakan

1. Nonaktifkan akun lewat **Manajemen Pegawai** (bukan hapus, agar riwayat surat tetap utuh).
2. Reset password.
3. Periksa surat yang dibuat dan log aktivitas.

---

## 13. Checklist keamanan rilis

- [ ] `VITE_DEMO_MODE=false`.
- [ ] Sign up publik nonaktif.
- [ ] Redirect URL hanya domain resmi.
- [ ] `APP_ORIGIN` dibatasi ke domain resmi.
- [ ] `BOOTSTRAP_TOKEN` acak ≥ 32 karakter dan sudah dirotasi setelah setup.
- [ ] Service role tidak ada di bundle/repo.
- [ ] Semua bucket privat.
- [ ] `signature_enabled` dan tanda tangan aktif sebelum go-live.
- [ ] RLS diuji: staf tidak bisa membaca surat/tanda tangan orang lain.
- [ ] Edge Functions menolak request tanpa JWT (kecuali bootstrap/health).
- [ ] Log aktivitas mencatat aksi penting.
- [ ] Backup database dijadwalkan.
- [ ] Kontak penanggung jawab insiden ditetapkan.

---

## 14. Batasan yang diketahui

- Tanda tangan PNG **bukan** tanda tangan elektronik tersertifikasi (TTE/PSrE). Aplikasi tidak mengklaim keabsahan kriptografis.
- Tidak ada MFA. Dapat ditambahkan lewat Supabase Auth bila diperlukan.
- Tidak ada pembatasan laju khusus di Edge Functions selain kuota platform. Untuk beban tinggi, tambahkan rate limit di reverse proxy.
- Log aktivitas disimpan di database yang sama; untuk retensi jangka panjang, ekspor berkala.
- `xlsx` dipakai **hanya untuk menulis** laporan ekspor (bukan membaca unggahan pengguna), dan dipasang dari CDN resmi SheetJS 0.20.3 untuk menghindari kerentanan versi npm. `npm audit` saat ini melaporkan 0 kerentanan.
