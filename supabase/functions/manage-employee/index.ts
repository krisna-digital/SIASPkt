import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requirePerbekel } from '../_shared/auth.ts'
import { logActivity } from '../_shared/activity.ts'
import { adminClient } from '../_shared/supabase.ts'
import {
  assertPassword,
  assertUuid,
  cleanEmail,
  cleanText,
} from '../_shared/validation.ts'

interface EmployeeBody {
  action?: string
  id?: string
  full_name?: string
  position?: string
  nip?: string | null
  address?: string | null
  email?: string
  password?: string
}

type Admin = ReturnType<typeof adminClient>

function mapAuthError(message?: string): string {
  const text = String(message || '')
  if (/already registered|already been registered|email exists|duplicate/i.test(text)) {
    return 'Email ini sudah dipakai akun lain.'
  }
  if (/password/i.test(text)) return 'Password tidak memenuhi syarat.'
  if (/email/i.test(text)) return 'Email tidak valid.'
  return 'Gagal membuat akun pegawai.'
}

async function deriveUsername(admin: Admin, email: string): Promise<string> {
  const local = email
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 26)

  const base = local.length >= 3 ? local : `pegawai.${local || 'baru'}`

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = (attempt === 0 ? base : `${base.slice(0, 26)}${attempt + 1}`).slice(0, 32)
    const { data } = await admin.from('profiles').select('id').eq('username', candidate).maybeSingle()
    if (!data) return candidate
  }

  return `pegawai.${Date.now().toString(36)}`.slice(0, 32)
}

async function getStaffProfile(admin: Admin, id: string) {
  const { data: profile, error } = await admin
    .from('profiles')
    .select('id, role, full_name, employee_id, is_active')
    .eq('id', id)
    .maybeSingle()

  if (error) throw new HttpError('Gagal memuat profil pegawai.', 500)
  if (!profile) throw new HttpError('Pegawai tidak ditemukan.', 404)
  if (profile.role !== 'staff') throw new HttpError('Akun Perbekel tidak dapat diubah dari menu ini.', 403)
  return profile
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    const { profile: actor } = await requirePerbekel(req)

    const body = await readJson<EmployeeBody>(req)
    const action = String(body.action || '')
    const admin = adminClient()

    if (action === 'create') {
      const fullName = cleanText(body.full_name, {
        label: 'Nama lengkap',
        min: 3,
        max: 120,
        required: true,
      }) as string
      const position = cleanText(body.position, {
        label: 'Jabatan',
        min: 2,
        max: 120,
        required: true,
      }) as string
      const nip = cleanText(body.nip, { label: 'NIP', max: 30 })
      const address = cleanText(body.address, { label: 'Alamat', max: 300 })
      const email = cleanEmail(body.email)
      const password = assertPassword(body.password)

      const { data: created, error: authError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, role: 'staff' },
      })
      if (authError || !created.user) {
        throw new HttpError(mapAuthError(authError?.message), 409)
      }

      const userId = created.user.id

      const { data: employee, error: employeeError } = await admin
        .from('employees')
        .insert({ full_name: fullName, position, nip, address, is_active: true })
        .select('id')
        .single()

      if (employeeError || !employee) {
        await admin.auth.admin.deleteUser(userId)
        if (employeeError?.code === '23505') {
          throw new HttpError('NIP sudah dipakai pegawai lain.', 409)
        }
        throw new HttpError('Gagal menyimpan data pegawai.', 500)
      }

      const username = await deriveUsername(admin, email)
      const { error: profileError } = await admin.from('profiles').insert({
        id: userId,
        auth_user_id: userId,
        full_name: fullName,
        username,
        role: 'staff',
        employee_id: employee.id,
        is_active: true,
      })

      if (profileError) {
        await admin.from('employees').delete().eq('id', employee.id)
        await admin.auth.admin.deleteUser(userId)
        throw new HttpError('Gagal membuat profil pegawai.', 500)
      }

      await logActivity({
        actorId: actor.id,
        action: 'employee.created',
        entityType: 'profile',
        entityId: userId,
        metadata: { employee_id: employee.id, username },
      })

      return json(
        { ok: true, profileId: userId, employeeId: employee.id, username },
        200,
        req,
      )
    }

    if (action === 'update') {
      const id = assertUuid(body.id, 'ID pegawai')
      const target = await getStaffProfile(admin, id)

      const fullName = cleanText(body.full_name, {
        label: 'Nama lengkap',
        min: 3,
        max: 120,
        required: true,
      }) as string
      const position = cleanText(body.position, {
        label: 'Jabatan',
        min: 2,
        max: 120,
        required: true,
      }) as string
      const nip = cleanText(body.nip, { label: 'NIP', max: 30 })
      const address = cleanText(body.address, { label: 'Alamat', max: 300 })

      if (target.employee_id) {
        const { error: employeeError } = await admin
          .from('employees')
          .update({ full_name: fullName, position, nip, address })
          .eq('id', target.employee_id)
        if (employeeError) {
          if (employeeError.code === '23505') {
            throw new HttpError('NIP sudah dipakai pegawai lain.', 409)
          }
          throw new HttpError('Gagal memperbarui data pegawai.', 500)
        }
      }

      const { error: profileError } = await admin
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', id)
      if (profileError) throw new HttpError('Gagal memperbarui profil pegawai.', 500)

      await logActivity({
        actorId: actor.id,
        action: 'employee.updated',
        entityType: 'profile',
        entityId: id,
        metadata: { employee_id: target.employee_id },
      })

      return json({ ok: true, profileId: id }, 200, req)
    }

    if (action === 'activate' || action === 'deactivate') {
      const id = assertUuid(body.id, 'ID pegawai')
      const target = await getStaffProfile(admin, id)
      const active = action === 'activate'

      const { error: profileError } = await admin
        .from('profiles')
        .update({ is_active: active })
        .eq('id', id)
      if (profileError) throw new HttpError('Gagal mengubah status akun.', 500)

      if (target.employee_id) {
        const { error: employeeError } = await admin
          .from('employees')
          .update({ is_active: active })
          .eq('id', target.employee_id)
        if (employeeError) throw new HttpError('Gagal mengubah status pegawai.', 500)
      }

      await logActivity({
        actorId: actor.id,
        action: active ? 'employee.activated' : 'employee.deactivated',
        entityType: 'profile',
        entityId: id,
        metadata: { employee_id: target.employee_id },
      })

      return json({ ok: true, profileId: id, isActive: active }, 200, req)
    }

    if (action === 'reset_password') {
      const id = assertUuid(body.id, 'ID pegawai')
      await getStaffProfile(admin, id)
      const password = assertPassword(body.password)

      const { error } = await admin.auth.admin.updateUserById(id, { password })
      if (error) throw new HttpError(mapAuthError(error.message), 400)

      await logActivity({
        actorId: actor.id,
        action: 'employee.password_reset',
        entityType: 'profile',
        entityId: id,
      })

      return json({ ok: true, profileId: id }, 200, req)
    }

    throw new HttpError('Aksi pegawai tidak dikenal.', 400)
  } catch (error) {
    return fail(error, req)
  }
})
