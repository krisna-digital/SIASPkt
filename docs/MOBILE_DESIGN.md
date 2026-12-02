# MOBILE_DESIGN — Desain Responsif & Aksesibilitas

SIAS Desa Pekutatan dirancang **mobile-first**: staf sering membuat surat dari ponsel, sementara Perbekel bekerja dari desktop. Dokumen ini menjelaskan aturan tata letak, target sentuh, dan cara mengujinya.

---

## 1. Prinsip

1. **Tidak ada overflow horizontal.** Halaman tidak boleh melebar melebihi viewport pada lebar berapa pun.
2. **Target sentuh ≥ 44 × 44 px** untuk kontrol interaktif pada layar ≤ 1023 px.
3. **Konten utama selalu terbaca** tanpa zoom, termasuk tabel.
4. **Navigasi konsisten:** sidebar di desktop, drawer di mobile.
5. **Hormati preferensi pengguna:** `prefers-reduced-motion` mematikan animasi.
6. **Aman dari notch:** gunakan `env(safe-area-inset-*)`.

---

## 2. Breakpoint yang diuji

| Lebar | Perangkat acuan | Perilaku |
| --- | --- | --- |
| 320 px | Ponsel kecil | Layout satu kolom, teks mengecil, tanpa scroll horizontal. |
| 360 px | Android umum | Sama, ruang napas lebih lega. |
| 375 px | iPhone SE/mini | Sama. |
| 390 px | iPhone 12–15 | Sama. |
| 430 px | iPhone Pro Max | Sama. |
| 768 px | Tablet potret | Grid dua kolom mulai muncul. |
| 1024 px | Tablet lanskap / laptop kecil | Sidebar desktop aktif. |
| 1366 px | Laptop umum | Konten maksimum `1320px`, terpusat. |
| 1920 px | Desktop lebar | Konten tetap terpusat, tidak melar. |

Breakpoint CSS utama:

| Media query | Efek |
| --- | --- |
| `max-width: 1023px` | Drawer mobile, target sentuh 44 px, sidebar disembunyikan. |
| `min-width: 1024px` | Sidebar tetap 276 px, konten bergeser. |
| `max-width: 639px` | Topbar 58 px, subjudul disembunyikan, tabel desktop → kartu. |
| `min-width: 640px` | Modal terpusat dengan radius penuh. |
| `max-width: 479px` | Penyesuaian jarak dan tombol tambahan. |
| `min-width: 900px` | Grid laporan dua kolom. |

---

## 3. Struktur tata letak

### Desktop (≥ 1024 px)

```
┌──────────────┬────────────────────────────────────┐
│ Sidebar 276  │ Topbar (judul, notifikasi, profil) │
│              ├────────────────────────────────────┤
│ Navigasi     │ Konten (max 1320px, padding clamp) │
│ Pengguna     │                                    │
└──────────────┴────────────────────────────────────┘
```

### Mobile (< 1024 px)

```
┌────────────────────────────────────┐
│ Topbar 58px  ☰   Judul   🔔  Avatar │
├────────────────────────────────────┤
│ Konten satu kolom                  │
│ padding clamp(14–32px)             │
└────────────────────────────────────┘
        ▲ Drawer dari kiri (overlay)
```

- Drawer menampilkan brand, navigasi, dan tombol keluar.
- Overlay menutup drawer saat diketuk; fokus kembali ke tombol pembuka.
- `--topbar-h` turun menjadi 58 px di bawah 640 px.

---

## 4. Target sentuh

Diterapkan pada `@media (max-width: 1023px)`:

| Elemen | Ukuran minimum |
| --- | --- |
| `.btn-sm` | tinggi 44 px |
| `.btn-icon.btn-sm` | 44 × 44 px |
| `.tab` | tinggi 44 px |
| `.page-btn` (paginasi) | 44 × 44 px |
| `.sidebar-link` | tinggi 46 px |
| `.sidebar-user .btn-icon` | 44 × 44 px |
| `.toast-close` | 44 × 44 px |
| `.modal-close` | 44 × 44 px |

Tombol utama (`.btn`) sudah memiliki `min-height: 44px` di semua ukuran.

**Jangan** mengecilkan tombol ikon di bawah 44 px pada layar sentuh, meskipun tampak lega.

---

## 5. Safe area

Token di `src/styles/tokens.css`:

```css
--safe-top: env(safe-area-inset-top, 0px);
--safe-right: env(safe-area-inset-right, 0px);
--safe-bottom: env(safe-area-inset-bottom, 0px);
--safe-left: env(safe-area-inset-left, 0px);
```

Dipakai pada:

- padding konten utama: `calc(48px + var(--safe-bottom))`
- auth layout: `calc(28px + var(--safe-top))` dan bawah
- topbar dan drawer

`<meta name="viewport" content="... viewport-fit=cover">` di `index.html` mengaktifkan safe area pada iOS.

---

## 6. Tipografi & jarak

- Font UI: **Inter Variable** (lokal, tanpa CDN).
- Judul memakai `clamp()` agar tidak terlalu besar di 320 px dan tidak terlalu kecil di desktop:

  ```css
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  ```

- Padding konten: `clamp(14px, 3vw, 32px)`.
- Lebar konten: `max-width: 1320px`, margin otomatis.
- Body memakai `overflow-x: hidden` sebagai jaring pengaman, tetapi setiap komponen tetap harus muat.

---

## 7. Tabel & daftar

Dua pola:

1. **Tabel desktop → kartu mobile**
   - Markup: `.table-wrap.table-desktop` + `.list-cards`.
   - Di bawah 640 px, tabel disembunyikan dan daftar kartu ditampilkan.
   - Dipakai pada daftar surat, pegawai, template, dan aktivitas.

2. **Tabel tetap, gulir horizontal**
   - Markup: `.table-wrap` tanpa `table-desktop`.
   - `overflow-x: auto`; pengguna menggeser tabel.
   - Dipakai pada **laporan** agar kolom angka tetap sejajar.

Jangan menyembunyikan tabel laporan di mobile — pengguna perlu melihat rekap.

---

## 8. Formulir

- Semua input memakai lebar penuh pada mobile.
- Label selalu terlihat (bukan hanya placeholder).
- Pesan error tampil di bawah field dan di atas tombol simpan.
- Tombol aksi utama berada di akhir formulir, lebar penuh (`block`).
- `inputMode`/`type` yang tepat (`email`, `tel`, `date`, `time`, `numeric`) memunculkan keyboard sesuai.
- Pratinjau dokumen memakai container dengan `overflow-x: auto`; halaman DOCX diperkecil agar muat, bukan dipotong.

---

## 9. Modal, toast, dan konfirmasi

- Modal di mobile menjadi panel bawah-lebar dengan `max-height: calc(100dvh - ...)` dan area isi yang dapat digulir.
- `modal-scroll` menangani keyboard virtual dan safe area.
- Footer modal tetap terlihat; tombol tidak tertutup keyboard.
- Toast muncul di atas/bawah dengan `role="status"`/`alert`; tombol tutup 44 px.
- Konfirmasi destruktif memakai dialog dengan label aksi jelas (`Tolak`, `Nonaktifkan`).

---

## 10. Animasi & reduced motion

- **GSAP**: reveal halaman, bar dasbor, timeline detail surat.
- **Motion**: transisi tombol, modal, toast.
- **Lenis**: smooth scroll global.
- `MotionConfig reducedMotion="user"` di `App.jsx`.
- `prefersReducedMotion()` di `src/lib/animations.js` mematikan GSAP/Lenis.
- CSS `@media (prefers-reduced-motion: reduce)` memangkas durasi animasi/transisi.

Aturan:

- Jangan menganimasikan properti yang memicu layout (`width`, `top`) pada daftar panjang.
- Gunakan `transform`/`opacity`.
- Jangan menyembunyikan konten yang bergantung pada animasi; animasi hanya memperhalus.

---

## 11. Hasil pengujian

Pengujian dilakukan dengan harness iframe pada lebar 320, 360, 375, 390, 430, 768, 1024, 1366 px.

| Halaman | Hasil |
| --- | --- |
| Login, setup, lupa/reset password | Tanpa overflow, tombol ≥ 44 px. |
| Dasbor staf & Perbekel | Kartu bertumpuk rapi; grafik tidak melebar. |
| Buat SPT / Izin | Form satu kolom; pratinjau dapat digulir. |
| Riwayat & daftar surat | Tabel → kartu di < 640 px. |
| Detail surat | Timeline, tombol unduh, dan log cetak muat. |
| Pegawai, template, tanda tangan | Modal dan unggahan muat; tidak ada tombol terpotong. |
| Laporan | Tabel tetap dapat digulir horizontal. |
| Aktivitas & pengaturan | Tanpa overflow. |
| Drawer mobile | Brand/subjudul tidak tumpang tindih; nama panjang terpotong dengan ellipsis. |

Tidak ada error konsol pada pengujian tersebut.

---

## 12. Cara menguji ulang

### DevTools

1. `npm run dev`.
2. Buka DevTools → **Toggle device toolbar**.
3. Uji lebar: 320, 360, 375, 390, 430, 768, 1024, 1366.
4. Periksa:
   - `document.documentElement.scrollWidth <= window.innerWidth`
   - tidak ada elemen terpotong di tepi kanan
   - semua tombol dapat disentuh tanpa salah tekan

### Cek overflow cepat (console)

```js
const doc = document.documentElement
console.log(doc.scrollWidth, window.innerWidth, doc.scrollWidth - window.innerWidth)

// Temukan elemen yang melebar
;[...document.querySelectorAll('*')]
  .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
  .slice(0, 20)
  .forEach((el) => console.log(el.tagName, el.className, el.getBoundingClientRect().right))
```

### Reduced motion

- Windows: Settings → Accessibility → Visual effects → **Animation effects: Off**.
- Atau DevTools → Rendering → **Emulate CSS media feature prefers-reduced-motion: reduce**.
- Pastikan tidak ada animasi yang menghalangi interaksi.

### Keyboard & pembaca layar

- Tab melalui formulir; urutan fokus logis.
- `Esc` menutup modal/drawer.
- Fokus terlihat (`:focus-visible`).
- Tombol ikon memiliki `aria-label`.

---

## 13. Aturan untuk perubahan berikutnya

- Tambahkan komponen baru dengan lebar 320 px sebagai baseline.
- Gunakan token (`--space-*`, `--radius-*`, `--safe-*`), bukan angka ajaib.
- Uji di 360 px dan 1366 px sebelum merge.
- Jangan menambahkan `min-width` besar pada container tanpa `overflow-x: auto`.
- Jangan memakai `position: fixed` untuk elemen tinggi tanpa memperhitungkan keyboard virtual.
- Pertahankan target sentuh 44 px pada media query mobile.
- Jika menambah tabel, tentukan sejak awal: kartu mobile atau gulir horizontal.
