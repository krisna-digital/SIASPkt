-- ============================================================================
-- SIAS Desa Pekutatan — Data awal & aktivasi Perbekel
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Jenis surat tetap (UUID mengikuti aplikasi frontend)
-- ----------------------------------------------------------------------------
insert into public.letter_types (id, code, name, description) values
  (
    '00000000-0000-4000-8000-000000000001',
    'spt',
    'Surat Perintah Tugas',
    'Penugasan pegawai untuk melaksanakan kegiatan di luar kantor.'
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'izin',
    'Surat Ijin/Dinas Keluar Kantor',
    'Izin meninggalkan kantor pada jam kerja untuk keperluan dinas.'
  )
on conflict (id) do update
  set code = excluded.code,
      name = excluded.name,
      description = excluded.description;

-- ----------------------------------------------------------------------------
-- 2. Pengaturan awal (tidak menimpa nilai yang sudah diubah Perbekel)
-- ----------------------------------------------------------------------------
insert into public.settings (key, value) values
  (
    'village_identity',
    jsonb_build_object(
      'government', 'Pemerintah Kabupaten Jembrana',
      'district', 'Kecamatan Pekutatan',
      'village', 'Desa Pekutatan',
      'address', 'Jln. Denpasar – Gilimanuk, Km 70, Kode Desa, 5101032004',
      'perbekel_name', 'I GEDE SILAGUNADA',
      'postal_code', '5101032004'
    )
  ),
  ('letter_number_pattern', to_jsonb('Nomor : 800/            /X/{tahun}'::text)),
  ('signature_enabled', 'true'::jsonb),
  ('timezone', to_jsonb('Asia/Makassar'::text))
on conflict (key) do nothing;

-- ----------------------------------------------------------------------------
-- 3. Aktivasi Perbekel sekali jalan
--    Edge Function membuat auth user lebih dulu, lalu memanggil RPC ini.
--    Advisory lock mencegah dua aktivasi bersamaan.
-- ----------------------------------------------------------------------------
create or replace function public.bootstrap_perbekel_atomic(
  p_user_id uuid,
  p_full_name text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_user_id is null then
    raise exception 'ID pengguna wajib diisi.';
  end if;

  if p_full_name is null or char_length(btrim(p_full_name)) < 3 then
    raise exception 'Nama lengkap minimal 3 karakter.';
  end if;

  perform pg_advisory_xact_lock(918273645);

  if exists (select 1 from public.profiles where role = 'perbekel') then
    return false;
  end if;

  insert into public.profiles (
    id, auth_user_id, full_name, username, role, employee_id, is_active
  ) values (
    p_user_id, p_user_id, btrim(p_full_name), 'perbekel', 'perbekel', null, true
  );

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_user_id,
    'perbekel.bootstrap',
    'profile',
    p_user_id,
    jsonb_build_object('method', 'bootstrap_token')
  );

  return true;
end;
$$;

revoke all on function public.bootstrap_perbekel_atomic(uuid, text)
  from public, anon, authenticated;
grant execute on function public.bootstrap_perbekel_atomic(uuid, text)
  to service_role;
