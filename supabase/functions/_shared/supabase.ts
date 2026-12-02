import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { HttpError } from './errors.ts'

function readEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) {
    throw new HttpError(`Konfigurasi server belum lengkap: ${name}.`, 500)
  }
  return value
}

let cachedAdmin: SupabaseClient | null = null

/** Klien service role. Hanya dipakai di server; jangan pernah dikirim ke browser. */
export function adminClient(): SupabaseClient {
  if (!cachedAdmin) {
    cachedAdmin = createClient(readEnv('SUPABASE_URL'), readEnv('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }
  return cachedAdmin
}

/** Klien yang bertindak sebagai pengguna pemanggil (RLS tetap berlaku). */
export function userClient(req: Request): SupabaseClient {
  const authorization = req.headers.get('Authorization')
  if (!authorization) {
    throw new HttpError('Sesi tidak ditemukan. Silakan masuk kembali.', 401)
  }
  return createClient(readEnv('SUPABASE_URL'), readEnv('SUPABASE_ANON_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: authorization } },
  })
}
