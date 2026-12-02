import { HttpError } from './errors.ts'
import { adminClient, userClient } from './supabase.ts'

export type UserRole = 'staff' | 'perbekel'

export interface Profile {
  id: string
  role: UserRole
  full_name: string
  username: string
  employee_id: string | null
  is_active: boolean
}

export interface AuthContext {
  user: { id: string; email?: string }
  profile: Profile
}

/** Memvalidasi JWT lalu memuat profil aktif dari database. */
export async function requireUser(req: Request): Promise<AuthContext> {
  const client = userClient(req)
  const {
    data: { user },
    error,
  } = await client.auth.getUser()

  if (error || !user) {
    throw new HttpError('Sesi tidak valid. Silakan masuk kembali.', 401)
  }

  const { data: profile, error: profileError } = await adminClient()
    .from('profiles')
    .select('id, role, full_name, username, employee_id, is_active')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    throw new HttpError('Gagal memuat profil pengguna.', 500)
  }
  if (!profile) {
    throw new HttpError('Profil akun tidak ditemukan. Hubungi Perbekel.', 403)
  }
  if (!profile.is_active) {
    throw new HttpError('Akun Anda dinonaktifkan. Hubungi Perbekel untuk mengaktifkan kembali.', 403)
  }

  return { user: { id: user.id, email: user.email }, profile: profile as Profile }
}

export async function requirePerbekel(req: Request): Promise<AuthContext> {
  const context = await requireUser(req)
  if (context.profile.role !== 'perbekel') {
    throw new HttpError('Hanya Perbekel yang dapat melakukan tindakan ini.', 403)
  }
  return context
}

export async function requireStaff(req: Request): Promise<AuthContext> {
  const context = await requireUser(req)
  if (context.profile.role !== 'staff' || !context.profile.employee_id) {
    throw new HttpError('Hanya staf dengan data pegawai yang dapat membuat surat.', 403)
  }
  return context
}
