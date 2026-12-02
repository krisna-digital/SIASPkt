-- ============================================================================
-- SIAS Desa Pekutatan — Skema database, RLS, Storage, dan RPC atomik
-- Jalankan melalui Supabase CLI: supabase db push
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tipe enumerasi
-- ----------------------------------------------------------------------------
create type public.user_role as enum ('staff', 'perbekel');
create type public.letter_status as enum (
  'pending_approval',
  'printed_pending_approval',
  'approved',
  'rejected'
);
create type public.issuance_method as enum ('approval', 'direct');
create type public.approval_action as enum ('approved', 'rejected');
create type public.pdf_status as enum ('pending', 'ready', 'failed', 'skipped');
create type public.print_type as enum ('direct', 'reprint');

-- ----------------------------------------------------------------------------
-- 2. Tabel inti
-- ----------------------------------------------------------------------------
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 3 and 120),
  position text not null check (char_length(position) between 2 and 120),
  nip text check (nip is null or char_length(nip) <= 30),
  address text check (address is null or char_length(address) <= 300),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index employees_nip_unique on public.employees (nip) where nip is not null;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  auth_user_id uuid not null unique references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 120),
  username text not null unique check (username ~ '^[a-z0-9._-]{3,32}$'),
  role public.user_role not null default 'staff',
  employee_id uuid references public.employees (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_staff_employee_check check (
    (role = 'staff' and employee_id is not null) or (role = 'perbekel')
  )
);

create index profiles_role_idx on public.profiles (role);
create index profiles_employee_idx on public.profiles (employee_id);

create table public.letter_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z_]+$'),
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

create table public.letter_templates (
  id uuid primary key default gen_random_uuid(),
  letter_type_id uuid not null references public.letter_types (id) on delete restrict,
  name text not null check (char_length(name) between 3 and 120),
  version integer not null check (version > 0),
  docx_path text not null,
  file_size bigint not null default 0 check (file_size >= 0),
  is_active boolean not null default false,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (letter_type_id, version)
);

create index letter_templates_type_active_idx
  on public.letter_templates (letter_type_id, is_active);

create table public.signature_versions (
  id uuid primary key default gen_random_uuid(),
  file_path text not null,
  file_size bigint not null default 0 check (file_size >= 0),
  version integer not null unique check (version > 0),
  is_active boolean not null default false,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete restrict,
  employee_id uuid not null references public.employees (id) on delete restrict,
  letter_type_id uuid not null references public.letter_types (id) on delete restrict,
  status public.letter_status not null default 'pending_approval',
  purpose text not null check (char_length(purpose) between 3 and 500),
  destination text check (destination is null or char_length(destination) <= 300),
  activity_name text check (activity_name is null or char_length(activity_name) <= 300),
  activity_date date,
  start_date date,
  end_date date,
  start_time time,
  end_time time,
  departure_time time,
  return_time time,
  letter_date date not null,
  vehicle_plate text check (vehicle_plate is null or char_length(vehicle_plate) <= 20),
  notes text check (notes is null or char_length(notes) <= 1000),
  issuance_method public.issuance_method not null default 'approval',
  template_version_id uuid references public.letter_templates (id) on delete set null,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  approved_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index letters_created_by_idx on public.letters (created_by, created_at desc);
create index letters_status_idx on public.letters (status, created_at desc);
create index letters_type_idx on public.letters (letter_type_id);
create index letters_employee_idx on public.letters (employee_id);
create index letters_date_idx on public.letters (letter_date desc);

create table public.letter_versions (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters (id) on delete cascade,
  version_number integer not null check (version_number > 0),
  docx_path text not null,
  pdf_path text,
  pdf_status public.pdf_status not null default 'pending',
  is_signed boolean not null default false,
  signature_version_id uuid references public.signature_versions (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (letter_id, version_number)
);

create index letter_versions_letter_idx on public.letter_versions (letter_id, version_number desc);

create table public.letter_approvals (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters (id) on delete cascade,
  approved_by uuid not null references public.profiles (id) on delete restrict,
  action public.approval_action not null,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index letter_approvals_letter_idx on public.letter_approvals (letter_id, created_at);

create table public.print_logs (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters (id) on delete cascade,
  printed_by uuid not null references public.profiles (id) on delete restrict,
  print_type public.print_type not null default 'reprint',
  created_at timestamptz not null default now()
);

create index print_logs_letter_idx on public.print_logs (letter_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) <= 160),
  body text check (body is null or char_length(body) <= 500),
  type text not null default 'info',
  link text check (link is null or char_length(link) <= 300),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where is_read = false;

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) <= 80),
  entity_type text check (entity_type is null or char_length(entity_type) <= 40),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_actor_idx on public.activity_logs (actor_id, created_at desc);
create index activity_logs_action_idx on public.activity_logs (action);

create table public.settings (
  key text primary key check (char_length(key) <= 80),
  value jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. Fungsi bantu & trigger
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger employees_set_updated_at
  before update on public.employees
  for each row execute function public.set_updated_at();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger letters_set_updated_at
  before update on public.letters
  for each row execute function public.set_updated_at();

create trigger settings_set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

create or replace function public.is_perbekel()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'perbekel'
      and p.is_active
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_active
  );
$$;

create or replace function public.current_employee_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.employee_id from public.profiles p where p.id = auth.uid();
$$;

-- ----------------------------------------------------------------------------
-- 4. RLS
-- ----------------------------------------------------------------------------
alter table public.employees enable row level security;
alter table public.profiles enable row level security;
alter table public.letter_types enable row level security;
alter table public.letter_templates enable row level security;
alter table public.signature_versions enable row level security;
alter table public.letters enable row level security;
alter table public.letter_versions enable row level security;
alter table public.letter_approvals enable row level security;
alter table public.print_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.settings enable row level security;

-- employees
create policy "employees_select_own_or_perbekel"
  on public.employees for select to authenticated
  using (public.is_active_user() and (public.is_perbekel() or id = public.current_employee_id()));

-- profiles
create policy "profiles_select_own_or_perbekel"
  on public.profiles for select to authenticated
  using (public.is_active_user() and (id = auth.uid() or public.is_perbekel()));

-- letter_types
create policy "letter_types_select_authenticated"
  on public.letter_types for select to authenticated
  using (public.is_active_user());

-- letter_templates
create policy "letter_templates_select_authenticated"
  on public.letter_templates for select to authenticated
  using (public.is_active_user());

-- signature_versions
create policy "signature_versions_select_perbekel"
  on public.signature_versions for select to authenticated
  using (public.is_perbekel());

-- letters
create policy "letters_select_own_or_perbekel"
  on public.letters for select to authenticated
  using (public.is_active_user() and (created_by = auth.uid() or public.is_perbekel()));

-- letter_versions
create policy "letter_versions_select_own_or_perbekel"
  on public.letter_versions for select to authenticated
  using (
    public.is_active_user()
    and exists (
      select 1 from public.letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.is_perbekel())
    )
  );

-- letter_approvals
create policy "letter_approvals_select_own_or_perbekel"
  on public.letter_approvals for select to authenticated
  using (
    public.is_active_user()
    and exists (
      select 1 from public.letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.is_perbekel())
    )
  );

-- print_logs
create policy "print_logs_select_own_or_perbekel"
  on public.print_logs for select to authenticated
  using (
    public.is_active_user()
    and exists (
      select 1 from public.letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.is_perbekel())
    )
  );

create policy "print_logs_insert_reprint"
  on public.print_logs for insert to authenticated
  with check (
    public.is_active_user()
    and printed_by = auth.uid()
    and print_type = 'reprint'
    and exists (
      select 1 from public.letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.is_perbekel())
    )
  );

-- notifications
create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (public.is_active_user() and user_id = auth.uid());

create policy "notifications_update_own"
  on public.notifications for update to authenticated
  using (public.is_active_user() and user_id = auth.uid())
  with check (user_id = auth.uid());

-- activity_logs
create policy "activity_logs_select_perbekel"
  on public.activity_logs for select to authenticated
  using (public.is_perbekel());

-- settings
create policy "settings_select_authenticated"
  on public.settings for select to authenticated
  using (public.is_active_user());

-- ----------------------------------------------------------------------------
-- 5. Hak akses tabel
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on public.employees, public.profiles, public.letter_types,
  public.letter_templates, public.letters, public.letter_versions,
  public.letter_approvals, public.print_logs, public.notifications,
  public.settings to authenticated;

grant select on public.signature_versions to authenticated;
grant select on public.activity_logs to authenticated;
grant insert on public.print_logs to authenticated;
grant update (is_read) on public.notifications to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ----------------------------------------------------------------------------
-- 6. Storage buckets & kebijakan
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('templates', 'templates', false, 10485760,
    array['application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('signatures', 'signatures', false, 2097152, array['image/png']),
  ('letters', 'letters', false, 20971520,
    array['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "templates_read_authenticated"
  on storage.objects for select to authenticated
  using (bucket_id = 'templates' and public.is_active_user());

create policy "signatures_read_perbekel"
  on storage.objects for select to authenticated
  using (bucket_id = 'signatures' and public.is_perbekel());

create policy "letters_read_own_or_perbekel"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'letters'
    and public.is_active_user()
    and (
      public.is_perbekel()
      or exists (
        select 1 from public.letters l
        where l.id::text = split_part(storage.objects.name, '/', 1)
          and l.created_by = auth.uid()
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Realtime
-- ----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.letters;
exception when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. RPC atomik (hanya service_role)
-- ----------------------------------------------------------------------------

-- Aktifkan satu template dan nonaktifkan versi lain pada jenis yang sama.
create or replace function public.activate_template_atomic(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_type uuid;
begin
  select letter_type_id into v_type from public.letter_templates where id = p_id;
  if v_type is null then
    raise exception 'Template tidak ditemukan.';
  end if;

  update public.letter_templates
     set is_active = false
   where letter_type_id = v_type
     and id <> p_id;

  update public.letter_templates
     set is_active = true
   where id = p_id;
end;
$$;

create or replace function public.activate_signature_atomic(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from public.signature_versions where id = p_id) then
    raise exception 'Tanda tangan tidak ditemukan.';
  end if;

  update public.signature_versions set is_active = false where id <> p_id;
  update public.signature_versions set is_active = true where id = p_id;
end;
$$;

-- Buat surat + versi dokumen + log + notifikasi dalam satu transaksi.
create or replace function public.create_letter_atomic(
  p_created_by uuid,
  p_employee_id uuid,
  p_letter_type_id uuid,
  p_status public.letter_status,
  p_purpose text,
  p_destination text,
  p_activity_name text,
  p_activity_date date,
  p_start_time time,
  p_end_time time,
  p_departure_time time,
  p_return_time time,
  p_letter_date date,
  p_vehicle_plate text,
  p_notes text,
  p_issuance_method public.issuance_method,
  p_template_version_id uuid,
  p_docx_path text,
  p_letter_type_code text,
  p_letter_type_name text,
  p_employee_name text,
  p_letter_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_letter_id uuid := p_letter_id;
  v_version_id uuid;
  v_created_at timestamptz := now();
  v_is_direct boolean := p_issuance_method = 'direct';
begin
  insert into public.letters (
    id, created_by, employee_id, letter_type_id, status, purpose, destination,
    activity_name, activity_date, start_time, end_time, departure_time,
    return_time, letter_date, vehicle_plate, notes, issuance_method,
    template_version_id, created_at, updated_at
  ) values (
    p_letter_id, p_created_by, p_employee_id, p_letter_type_id, p_status, p_purpose,
    nullif(p_destination, ''), nullif(p_activity_name, ''), p_activity_date,
    p_start_time, p_end_time, p_departure_time, p_return_time, p_letter_date,
    nullif(p_vehicle_plate, ''), nullif(p_notes, ''), p_issuance_method,
    p_template_version_id, v_created_at, v_created_at
  )
  returning id into v_letter_id;

  insert into public.letter_versions (
    letter_id, version_number, docx_path, pdf_status, is_signed, created_by, created_at
  ) values (
    v_letter_id, 1, p_docx_path, 'pending', false, p_created_by, v_created_at
  )
  returning id into v_version_id;

  if v_is_direct then
    insert into public.print_logs (letter_id, printed_by, print_type, created_at)
    values (v_letter_id, p_created_by, 'direct', v_created_at);
  end if;

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, metadata, created_at)
  values (
    p_created_by,
    case when v_is_direct then 'letter.printed' else 'letter.created' end,
    'letter',
    v_letter_id,
    jsonb_build_object(
      'type', p_letter_type_code,
      'method', case when v_is_direct then 'direct' else 'approval' end
    ),
    v_created_at
  );

  insert into public.notifications (user_id, title, body, type, link, created_at)
  select
    p.id,
    case when v_is_direct then 'Cetak langsung perlu pemeriksaan' else 'Permohonan baru menunggu persetujuan' end,
    p_employee_name || ' — ' || p_letter_type_name || '.',
    'letter_pending',
    '/perbekel/surat/' || v_letter_id::text,
    v_created_at
  from public.profiles p
  where p.role = 'perbekel' and p.is_active;

  return jsonb_build_object(
    'letter_id', v_letter_id,
    'version_id', v_version_id,
    'status', p_status
  );
end;
$$;

-- Setujui surat: kunci baris, buat versi bertanda tangan, catat persetujuan.
create or replace function public.approve_letter_atomic(
  p_letter_id uuid,
  p_approver uuid,
  p_docx_path text,
  p_signature_version_id uuid,
  p_note text,
  p_letter_type_code text,
  p_letter_type_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_letter public.letters%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_created_at timestamptz := now();
begin
  select * into v_letter
  from public.letters
  where id = p_letter_id
  for update;

  if not found then
    raise exception 'Surat tidak ditemukan.';
  end if;

  if v_letter.status not in ('pending_approval', 'printed_pending_approval') then
    raise exception 'Surat ini sudah diproses.';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_version_number
  from public.letter_versions
  where letter_id = p_letter_id;

  update public.letters
     set status = 'approved',
         approved_at = v_created_at,
         approved_by = p_approver,
         rejection_reason = null,
         updated_at = v_created_at
   where id = p_letter_id;

  insert into public.letter_versions (
    letter_id, version_number, docx_path, pdf_status, is_signed,
    signature_version_id, created_by, created_at
  ) values (
    p_letter_id, v_version_number, p_docx_path, 'pending', true,
    p_signature_version_id, p_approver, v_created_at
  )
  returning id into v_version_id;

  insert into public.letter_approvals (letter_id, approved_by, action, note, created_at)
  values (p_letter_id, p_approver, 'approved', nullif(p_note, ''), v_created_at);

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, metadata, created_at)
  values (
    p_approver, 'letter.approved', 'letter', p_letter_id,
    jsonb_build_object('type', p_letter_type_code), v_created_at
  );

  insert into public.notifications (user_id, title, body, type, link, created_at)
  values (
    v_letter.created_by,
    'Surat disetujui',
    p_letter_type_name || ' telah disetujui Perbekel.',
    'letter_approved',
    '/staff/surat/' || p_letter_id::text,
    v_created_at
  );

  return jsonb_build_object(
    'letter_id', p_letter_id,
    'version_id', v_version_id,
    'version_number', v_version_number,
    'status', 'approved'
  );
end;
$$;

-- Tolak surat dengan alasan.
create or replace function public.reject_letter_atomic(
  p_letter_id uuid,
  p_approver uuid,
  p_reason text,
  p_letter_type_code text,
  p_letter_type_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_letter public.letters%rowtype;
  v_created_at timestamptz := now();
begin
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'Alasan penolakan minimal 5 karakter.';
  end if;

  select * into v_letter
  from public.letters
  where id = p_letter_id
  for update;

  if not found then
    raise exception 'Surat tidak ditemukan.';
  end if;

  if v_letter.status not in ('pending_approval', 'printed_pending_approval') then
    raise exception 'Surat ini sudah diproses.';
  end if;

  update public.letters
     set status = 'rejected',
         rejection_reason = btrim(p_reason),
         approved_at = null,
         approved_by = null,
         updated_at = v_created_at
   where id = p_letter_id;

  insert into public.letter_approvals (letter_id, approved_by, action, note, created_at)
  values (p_letter_id, p_approver, 'rejected', btrim(p_reason), v_created_at);

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, metadata, created_at)
  values (
    p_approver, 'letter.rejected', 'letter', p_letter_id,
    jsonb_build_object('type', p_letter_type_code), v_created_at
  );

  insert into public.notifications (user_id, title, body, type, link, created_at)
  values (
    v_letter.created_by,
    'Permohonan ditolak',
    p_letter_type_name || ' ditolak. Lihat alasan pada detail surat.',
    'letter_rejected',
    '/staff/surat/' || p_letter_id::text,
    v_created_at
  );

  return jsonb_build_object('letter_id', p_letter_id, 'status', 'rejected');
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. Batasi RPC hanya untuk service_role
-- ----------------------------------------------------------------------------
revoke all on function public.activate_template_atomic(uuid) from public, anon, authenticated;
revoke all on function public.activate_signature_atomic(uuid) from public, anon, authenticated;
revoke all on function public.create_letter_atomic(
  uuid, uuid, uuid, public.letter_status, text, text, text, date, time, time,
  time, time, date, text, text, public.issuance_method, uuid, text, text, text, text, uuid
) from public, anon, authenticated;
revoke all on function public.approve_letter_atomic(
  uuid, uuid, text, uuid, text, text, text
) from public, anon, authenticated;
revoke all on function public.reject_letter_atomic(
  uuid, uuid, text, text, text
) from public, anon, authenticated;

grant execute on function public.activate_template_atomic(uuid) to service_role;
grant execute on function public.activate_signature_atomic(uuid) to service_role;
grant execute on function public.create_letter_atomic(
  uuid, uuid, uuid, public.letter_status, text, text, text, date, time, time,
  time, time, date, text, text, public.issuance_method, uuid, text, text, text, text, uuid
) to service_role;
grant execute on function public.approve_letter_atomic(
  uuid, uuid, text, uuid, text, text, text
) to service_role;
grant execute on function public.reject_letter_atomic(
  uuid, uuid, text, text, text
) to service_role;
