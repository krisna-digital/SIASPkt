import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { adminClient } from '../_shared/supabase.ts'
import { assertPassword, cleanEmail, cleanText, safeEqual } from '../_shared/validation.ts'

interface BootstrapBody {
  action?: string
  token?: string
  full_name?: string
  email?: string
  password?: string
}

function mapAuthError(message?: string): string {
  const text = String(message || '')
  if (/already registered|already been registered|email exists/i.test(text)) {
    return 'Email ini sudah terdaftar. Gunakan email lain.'
  }
  if (/password/i.test(text)) return 'Password tidak memenuhi syarat.'
  if (/email/i.test(text)) return 'Email tidak valid.'
  return 'Gagal membuat akun Perbekel.'
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)

    const body = await readJson<BootstrapBody>(req)
    const admin = adminClient()

    if (body.action === 'check') {
      const { count, error } = await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'perbekel')
      if (error) throw new HttpError('Gagal memeriksa status aktivasi.', 500)
      return json({ needsBootstrap: (count || 0) === 0 }, 200, req)
    }

    const expectedToken = Deno.env.get('BOOTSTRAP_TOKEN') || ''
    if (expectedToken.length < 32) {
      throw new HttpError('BOOTSTRAP_TOKEN belum diatur (minimal 32 karakter).', 500)
    }

    const token = String(body.token || '')
    if (!safeEqual(token, expectedToken)) {
      throw new HttpError('Token aktivasi tidak valid.', 403)
    }

    const fullName = cleanText(body.full_name, {
      label: 'Nama lengkap',
      min: 3,
      max: 120,
      required: true,
    }) as string
    const email = cleanEmail(body.email)
    const password = assertPassword(body.password)

    const { count: existing, error: countError } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'perbekel')
    if (countError) throw new HttpError('Gagal memeriksa status aktivasi.', 500)
    if ((existing || 0) > 0) {
      throw new HttpError('Akun Perbekel sudah ada. Aktivasi hanya dapat dilakukan sekali.', 409)
    }

    const { data: created, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: 'perbekel' },
    })
    if (authError || !created.user) {
      throw new HttpError(mapAuthError(authError?.message), 400)
    }

    const userId = created.user.id
    const { data: activated, error: rpcError } = await admin.rpc('bootstrap_perbekel_atomic', {
      p_user_id: userId,
      p_full_name: fullName,
    })

    if (rpcError) {
      await admin.auth.admin.deleteUser(userId)
      throw new HttpError('Gagal membuat profil Perbekel.', 500)
    }
    if (!activated) {
      await admin.auth.admin.deleteUser(userId)
      throw new HttpError('Akun Perbekel sudah ada. Aktivasi hanya dapat dilakukan sekali.', 409)
    }

    return json({ ok: true, userId }, 200, req)
  } catch (error) {
    return fail(error, req)
  }
})
