# DATABASE — Skema, RLS, Storage, dan RPC

Referensi lengkap database SIAS Desa Pekutatan. Sumber kebenaran ada di:

- `supabase/migrations/20261202000000_init.sql`
- `supabase/migrations/20261202000001_seed_defaults.sql`

Database: **PostgreSQL 15+** (Supabase).

---

## 1. Tipe enumerasi

| Enum | Nilai | Dipakai |
| --- | --- | --- |
| `user_role` | `staff`, `perbekel` | `profiles.role` |
| `letter_status` | `pending_approval`, `printed_pending_approval`, `approved`, `rejected` | `letters.status` |
| `issuance_method` | `approval`, `direct` | `letters.issuance_method` |
| `approval_action` | `approved`, `rejected` | `letter_approvals.action` |
| `pdf_status` | `pending`, `ready`, `failed`, `skipped` | `letter_versions.pdf_status` |
| `print_type` | `direct`, `reprint` | `print_logs.print_type` |

---

## 2. Tabel

### 2.1 `employees`

Data pegawai (tanpa akun login).

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK, `gen_random_uuid()` |
| `full_name` | text | 3–120 karakter |
| `position` | text | 2–120 karakter |
| `nip` | text | ≤ 30, unik bila tidak null |
| `address` | text | ≤ 300 |
| `is_active` | boolean | default `true` |
| `created_at`, `updated_at` | timestamptz | `updated_at` via trigger |

Indeks: `employees_nip_unique` (partial unique pada `nip`).

### 2.2 `profiles`

Akun aplikasi; satu baris per `auth.users`.

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK, FK `auth.users(id)` on delete cascade |
| `auth_user_id` | uuid | unik, FK `auth.users(id)` |
| `full_name` | text | 3–120 |
| `username` | text | unik, regex `^[a-z0-9._-]{3,32}$` |
| `role` | `user_role` | default `staff` |
| `employee_id` | uuid | FK `employees(id)` on delete set null |
| `is_active` | boolean | default `true` |
| `created_at`, `updated_at` | timestamptz | trigger |

Constraint `profiles_staff_employee_check`: staf wajib punya `employee_id`; Perbekel boleh null.

Indeks: `profiles_role_idx`, `profiles_employee_idx`.

### 2.3 `letter_types`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `code` | text | unik, regex `^[a-z_]+$` |
| `name` | text | — |
| `description` | text | — |
| `created_at` | timestamptz | — |

ID tetap (dipakai frontend):

- SPT: `00000000-0000-4000-8000-000000000001`
- Izin: `00000000-0000-4000-8000-000000000002`

### 2.4 `letter_templates`

Versi template DOCX per jenis surat.

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `letter_type_id` | uuid | FK `letter_types(id)` restrict |
| `name` | text | 3–120 |
| `version` | integer | > 0, unik per jenis |
| `docx_path` | text | path di bucket `templates` |
| `file_size` | bigint | ≥ 0 |
| `is_active` | boolean | default `false` |
| `uploaded_by` | uuid | FK `profiles(id)` set null |
| `created_at` | timestamptz | — |

Indeks: `letter_templates_type_active_idx (letter_type_id, is_active)`.
Unik: `(letter_type_id, version)`.

Hanya **satu** template aktif per jenis (dijaga RPC `activate_template_atomic`).

### 2.5 `signature_versions`

Versi tanda tangan PNG Perbekel.

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `file_path` | text | path di bucket `signatures` |
| `file_size` | bigint | ≥ 0 |
| `version` | integer | > 0, **unik global** |
| `is_active` | boolean | default `false` |
| `uploaded_by` | uuid | FK `profiles(id)` set null |
| `created_at` | timestamptz | — |

Hanya satu baris aktif (RPC `activate_signature_atomic`).

### 2.6 `letters`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `created_by` | uuid | FK `profiles(id)` restrict |
| `employee_id` | uuid | FK `employees(id)` restrict |
| `letter_type_id` | uuid | FK `letter_types(id)` restrict |
| `status` | `letter_status` | default `pending_approval` |
| `purpose` | text | 3–500, wajib |
| `destination` | text | ≤ 300 |
| `activity_name` | text | ≤ 300 |
| `activity_date` | date | — |
| `start_date`, `end_date` | date | disiapkan untuk rentang kegiatan |
| `start_time`, `end_time` | time | SPT |
| `departure_time`, `return_time` | time | Izin |
| `letter_date` | date | wajib |
| `vehicle_plate` | text | ≤ 20 |
| `notes` | text | ≤ 1000 |
| `issuance_method` | `issuance_method` | default `approval` |
| `template_version_id` | uuid | FK `letter_templates(id)` set null |
| `rejection_reason` | text | ≤ 500 |
| `approved_at` | timestamptz | — |
| `approved_by` | uuid | FK `profiles(id)` set null |
| `created_at`, `updated_at` | timestamptz | trigger |

Indeks: `created_by+created_at`, `status+created_at`, `letter_type_id`, `employee_id`, `letter_date`.

### 2.7 `letter_versions`

Setiap versi dokumen surat. **Versi bertanda tangan selalu baris baru.**

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `letter_id` | uuid | FK `letters(id)` cascade |
| `version_number` | integer | > 0, unik per surat |
| `docx_path` | text | bucket `letters` |
| `pdf_path` | text | nullable |
| `pdf_status` | `pdf_status` | default `pending` |
| `is_signed` | boolean | default `false` |
| `signature_version_id` | uuid | FK `signature_versions(id)` set null |
| `created_by` | uuid | FK `profiles(id)` set null |
| `created_at` | timestamptz | — |

Indeks: `(letter_id, version_number desc)`.
Unik: `(letter_id, version_number)`.

### 2.8 `letter_approvals`

Jejak keputusan Perbekel.

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `letter_id` | uuid | FK `letters(id)` cascade |
| `approved_by` | uuid | FK `profiles(id)` restrict |
| `action` | `approval_action` | — |
| `note` | text | ≤ 500 |
| `created_at` | timestamptz | — |

### 2.9 `print_logs`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `letter_id` | uuid | FK `letters(id)` cascade |
| `printed_by` | uuid | FK `profiles(id)` restrict, **wajib** |
| `print_type` | `print_type` | default `reprint` |
| `created_at` | timestamptz | — |

- `direct` hanya ditulis oleh service role (di dalam RPC pembuatan surat).
- `reprint` boleh ditulis pengguna yang berhak atas surat, dengan `printed_by = auth.uid()`.

### 2.10 `notifications`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `user_id` | uuid | FK `profiles(id)` cascade |
| `title` | text | ≤ 160 |
| `body` | text | ≤ 500 |
| `type` | text | default `info` |
| `link` | text | ≤ 300 |
| `is_read` | boolean | default `false` |
| `created_at` | timestamptz | — |

Indeks: `(user_id, created_at desc)`, partial `(user_id)` untuk `is_read = false`.

### 2.11 `activity_logs`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | uuid | PK |
| `actor_id` | uuid | FK `profiles(id)` set null |
| `action` | text | ≤ 80 |
| `entity_type` | text | ≤ 40 |
| `entity_id` | uuid | — |
| `metadata` | jsonb | default `{}` |
| `created_at` | timestamptz | — |

Indeks: `created_at desc`, `(actor_id, created_at desc)`, `action`.

### 2.12 `settings`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `key` | text | PK, ≤ 80 |
| `value` | jsonb | wajib |
| `updated_by` | uuid | FK `profiles(id)` set null |
| `updated_at` | timestamptz | trigger |

Kunci yang dipakai:

| Key | Contoh nilai |
| --- | --- |
| `village_identity` | `{ government, district, village, address, perbekel_name, postal_code }` |
| `letter_number_pattern` | `"Nomor : 800/            /X/{tahun}"` |
| `signature_enabled` | `true` |
| `timezone` | `"Asia/Makassar"` |

---

## 3. Relasi ringkas

```
auth.users 1─1 profiles
employees  1─1 profiles (staff)
letter_types 1─* letter_templates
letter_types 1─* letters
profiles   1─* letters (created_by)
employees  1─* letters
letters    1─* letter_versions
letters    1─* letter_approvals
letters    1─* print_logs
signature_versions 1─* letter_versions (signature_version_id)
profiles   1─* notifications
profiles   1─* activity_logs
```

Nama FK dipakai eksplisit oleh query frontend:

`letters_employee_id_fkey`, `letters_letter_type_id_fkey`, `profiles_employee_id_fkey`, `letter_approvals_approved_by_fkey`, `activity_logs_actor_id_fkey`, `letter_templates_uploaded_by_fkey`, `letter_templates_letter_type_id_fkey`.

> Jangan mengganti nama constraint tanpa memperbarui query di `src/services/api/*`.

---

## 4. Fungsi bantu RLS

| Fungsi | Isi | Sifat |
| --- | --- | --- |
| `is_perbekel()` | `exists` profil `auth.uid()` dengan role `perbekel` dan aktif | `security definer`, `stable` |
| `is_active_user()` | `exists` profil `auth.uid()` yang aktif | `security definer`, `stable` |
| `current_employee_id()` | `employee_id` milik `auth.uid()` | `security definer`, `stable` |
| `set_updated_at()` | trigger `updated_at = now()` | trigger |

Semua memakai `search_path = public, pg_temp`.

---

## 5. Row Level Security

RLS aktif pada **semua** tabel publik.

| Tabel | Policy | Aturan |
| --- | --- | --- |
| `employees` | `employees_select_own_or_perbekel` | Perbekel atau pegawai milik sendiri. |
| `profiles` | `profiles_select_own_or_perbekel` | Profil sendiri atau Perbekel. |
| `letter_types` | `letter_types_select_authenticated` | Semua pengguna terautentikasi. |
| `letter_templates` | `letter_templates_select_authenticated` | Semua pengguna terautentikasi. |
| `signature_versions` | `signature_versions_select_perbekel` | **Hanya Perbekel.** |
| `letters` | `letters_select_own_or_perbekel` | Pembuat atau Perbekel. |
| `letter_versions` | `letter_versions_select_own_or_perbekel` | Versi milik surat yang boleh dibaca. |
| `letter_approvals` | `letter_approvals_select_own_or_perbekel` | Milik surat yang boleh dibaca. |
| `print_logs` | `print_logs_select_own_or_perbekel` | Milik surat yang boleh dibaca. |
| `print_logs` | `print_logs_insert_reprint` | Insert `reprint`, `printed_by = auth.uid()`, surat milik sendiri. |
| `notifications` | `notifications_select_own` | Hanya milik sendiri. |
| `notifications` | `notifications_update_own` | Hanya milik sendiri. |
| `activity_logs` | `activity_logs_select_perbekel` | **Hanya Perbekel.** |
| `settings` | `settings_select_authenticated` | Semua pengguna terautentikasi (dibutuhkan pratinjau). |

Semua policy baca/tulis juga mensyaratkan `public.is_active_user()` (policy yang memakai `is_perbekel()` sudah memeriksa status aktif). Akun yang dinonaktifkan **langsung kehilangan akses baca**, bukan hanya akses tulis.

Tidak ada policy **insert/update/delete** untuk `letters`, `letter_versions`, `letter_approvals`, `letter_templates`, `signature_versions`, atau `activity_logs` bagi `authenticated`. Semua mutasi melewati Edge Functions dengan service role.

### Hak tabel (`GRANT`)

- `authenticated`: `select` pada tabel yang relevan, `insert` pada `print_logs`, `update (is_read)` pada `notifications`.
- `service_role`: `all` pada semua tabel dan sequence.
- `anon`: hanya `usage` schema; tidak ada akses tabel.

---

## 6. Storage

| Bucket | Privat | Batas | MIME | Pola path |
| --- | --- | --- | --- | --- |
| `templates` | ya | 10 MB | DOCX | `{code}/v{n}-{suffix}.docx` |
| `signatures` | ya | 2 MB | PNG | `v{n}-{suffix}.png` |
| `letters` | ya | 20 MB | DOCX, PDF | `{letter_id}/v{n}.docx`, `{letter_id}/v{n}-signed-{suffix}.docx`, `{letter_id}/v{n}-{suffix}.pdf` |

Policy storage:

| Policy | Bucket | Aturan |
| --- | --- | --- |
| `templates_read_authenticated` | `templates` | Semua pengguna terautentikasi (staf perlu membaca untuk pratinjau). |
| `signatures_read_perbekel` | `signatures` | Hanya Perbekel. |
| `letters_read_own_or_perbekel` | `letters` | Perbekel, atau pembuat surat. Path diperiksa lewat `split_part(name, '/', 1) = letters.id`. |

Tidak ada policy insert/update/delete untuk `authenticated`; unggahan hanya lewat service role.

Akses unduhan memakai **signed URL** berumur pendek (default 300 detik).

---

## 7. RPC atomik

Semua RPC `security definer`, `search_path = public, pg_temp`, dan **hanya** `service_role` yang boleh mengeksekusi (`revoke ... from public, anon, authenticated`).

### 7.1 `activate_template_atomic(p_id uuid)`

Menonaktifkan semua template lain pada jenis yang sama, lalu mengaktifkan `p_id`. Gagal bila template tidak ada.

### 7.2 `activate_signature_atomic(p_id uuid)`

Menonaktifkan semua tanda tangan lain, lalu mengaktifkan `p_id`.

### 7.3 `create_letter_atomic(...)`

Parameter (urutan):

```
p_created_by, p_employee_id, p_letter_type_id, p_status,
p_purpose, p_destination, p_activity_name, p_activity_date,
p_start_time, p_end_time, p_departure_time, p_return_time,
p_letter_date, p_vehicle_plate, p_notes, p_issuance_method,
p_template_version_id, p_docx_path, p_letter_type_code,
p_letter_type_name, p_employee_name, p_letter_id
```

Dalam satu transaksi:

1. Insert `letters` dengan ID eksplisit `p_letter_id`.
2. Insert `letter_versions` v1 (`is_signed = false`, `pdf_status = 'pending'`).
3. Bila `issuance_method = 'direct'`, insert `print_logs` tipe `direct`.
4. Insert `activity_logs` (`letter.created` atau `letter.printed`).
5. Insert `notifications` untuk semua Perbekel aktif.

Mengembalikan `{ letter_id, version_id, status }`.

> `p_letter_id` memungkinkan Edge Function mengunggah DOCX lebih dulu, lalu menyimpan baris dengan ID yang sama. Bila RPC gagal, DOCX dihapus.

### 7.4 `approve_letter_atomic(...)`

Parameter:

```
p_letter_id, p_approver, p_docx_path, p_signature_version_id,
p_note, p_letter_type_code, p_letter_type_name
```

- `select ... for update` mengunci baris surat.
- Hanya status `pending_approval` / `printed_pending_approval` yang boleh diproses.
- Membuat `letter_versions` baru dengan `is_signed = true`, `signature_version_id` diisi.
- Mengubah `letters.status = 'approved'`, `approved_at`, `approved_by`.
- Insert `letter_approvals`, `activity_logs` (`letter.approved`), dan notifikasi ke pembuat.

Mengembalikan `{ letter_id, version_id, version_number, status }`.

### 7.5 `reject_letter_atomic(...)`

Parameter: `p_letter_id, p_approver, p_reason, p_letter_type_code, p_letter_type_name`.

- Alasan minimal 5 karakter.
- Mengunci baris, hanya status pending yang boleh ditolak.
- Set `status = 'rejected'`, `rejection_reason`, kosongkan `approved_*`.
- Insert `letter_approvals`, `activity_logs` (`letter.rejected`), notifikasi.

### 7.6 `bootstrap_perbekel_atomic(p_user_id uuid, p_full_name text)`

- Advisory lock `pg_advisory_xact_lock(918273645)` mencegah dua aktivasi bersamaan.
- Menolak bila sudah ada profil `perbekel`.
- Insert profil Perbekel + `activity_logs` (`perbekel.bootstrap`).
- Mengembalikan `true` bila berhasil, `false` bila sudah ada.

Didefinisikan di migrasi seed dan hanya dapat dieksekusi `service_role`.

---

## 8. Trigger

| Trigger | Tabel | Fungsi |
| --- | --- | --- |
| `employees_set_updated_at` | `employees` | `set_updated_at()` |
| `profiles_set_updated_at` | `profiles` | `set_updated_at()` |
| `letters_set_updated_at` | `letters` | `set_updated_at()` |
| `settings_set_updated_at` | `settings` | `set_updated_at()` |

---

## 9. Realtime

Publikasi `supabase_realtime` ditambah tabel:

- `letters` — staf menerima perubahan surat miliknya (`filter created_by=eq.<uid>`); Perbekel menerima semua.
- `notifications` — filter `user_id=eq.<uid>`.

Penambahan dibungkus `exception when duplicate_object` agar migrasi idempoten.

Realtime hanya mengirim baris yang lolos RLS. Pastikan RLS sudah benar sebelum mengandalkan realtime.

---

## 10. Data seed

| Objek | Nilai |
| --- | --- |
| Jenis surat SPT | `00000000-0000-4000-8000-000000000001` |
| Jenis surat Izin | `00000000-0000-4000-8000-000000000002` |
| `letter_number_pattern` | `Nomor : 800/            /X/{tahun}` |
| `timezone` | `Asia/Makassar` |
| `signature_enabled` | `true` |
| Identitas desa | Pemerintah Kabupaten Jembrana / Kecamatan Pekutatan / Desa Pekutatan |

Seed **tidak** membuat akun atau password. Akun Perbekel dibuat via `/setup`; akun staf dibuat Perbekel.

---

## 11. Query yang sering dipakai

```sql
-- Surat menunggu pemeriksaan
select id, status, letter_date, created_at
from public.letters
where status in ('pending_approval', 'printed_pending_approval')
order by created_at desc;

-- Versi dokumen sebuah surat
select version_number, is_signed, docx_path, pdf_path, pdf_status
from public.letter_versions
where letter_id = $1
order by version_number;

-- Template aktif per jenis
select lt.code, t.version, t.docx_path
from public.letter_templates t
join public.letter_types lt on lt.id = t.letter_type_id
where t.is_active;

-- Tanda tangan aktif
select id, version, file_path
from public.signature_versions
where is_active
order by version desc
limit 1;
```

---

## 12. Catatan pemeliharaan

- **Jangan** menghapus baris `letter_templates` yang masih direferensikan `letters.template_version_id` tanpa memahami fallback ke template aktif (lihat `approve-letter`).
- Menghapus `employees` diblokir (`on delete restrict`) bila sudah dipakai surat. Nonaktifkan, jangan hapus.
- Menghapus `profiles` akan cascade ke `notifications`, tetapi `letters.created_by` memakai `restrict`.
- Menghapus surat akan cascade ke versi, approval, dan print log, tetapi file storage tidak otomatis terhapus. Bersihkan bucket secara terpisah bila perlu.
- Semua waktu disimpan `timestamptz`; tampilan memakai zona `Asia/Makassar` (WITA).
