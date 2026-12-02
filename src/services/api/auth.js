import { requireSupabase } from '../supabase/client.js'
import { invokeFunction } from './client.js'

export async function signIn(email, password) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })
  if (error) throw new Error(mapAuthError(error.message))
  const profile = await fetchProfile(data.user.id)
  if (!profile) {
    await supabase.auth.signOut()
    throw new Error('Akun ini belum memiliki profil pegawai. Hubungi Perbekel.')
  }
  if (!profile.is_active) {
    await supabase.auth.signOut()
    throw new Error('Akun Anda dinonaktifkan. Hubungi Perbekel untuk mengaktifkan kembali.')
  }
  return { user: data.user, session: data.session, profile }
}

export async function signOut() {
  const supabase = requireSupabase()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getSession() {
  const supabase = requireSupabase()
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

export function onAuthStateChange(callback) {
  const supabase = requireSupabase()
  return supabase.auth.onAuthStateChange(callback)
}

export async function fetchProfile(userId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, auth_user_id, full_name, username, role, employee_id, is_active, created_at, updated_at, employee:employees!profiles_employee_id_fkey(id, full_name, position, nip, address, is_active)')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function sendPasswordReset(email) {
  const supabase = requireSupabase()
  const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo })
  if (error) throw new Error(mapAuthError(error.message))
}

export async function updatePassword(password) {
  const supabase = requireSupabase()
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(mapAuthError(error.message))
}

export async function changeOwnPassword(currentPassword, newPassword) {
  const supabase = requireSupabase()
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  const email = userData.user?.email
  if (!email) throw new Error('Email akun tidak ditemukan.')
  const { error: reauthError } = await supabase.auth.signInWithPassword({ email, password: currentPassword })
  if (reauthError) throw new Error('Password saat ini tidak sesuai.')
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw new Error(mapAuthError(error.message))
}

function mapAuthError(message) {
  const text = String(message || '')
  if (/invalid login credentials/i.test(text)) return 'Email atau password salah.'
  if (/email not confirmed/i.test(text)) return 'Email belum dikonfirmasi. Hubungi Perbekel.'
  if (/rate limit/i.test(text)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'
  if (/user not found/i.test(text)) return 'Akun tidak ditemukan.'
  return text || 'Autentikasi gagal.'
}

export async function bootstrapPerbekel(payload) {
  return invokeFunction('bootstrap-perbekel', payload)
}

export async function checkBootstrapStatus() {
  return invokeFunction('bootstrap-perbekel', { action: 'check' })
}
