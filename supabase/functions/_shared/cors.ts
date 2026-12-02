/**
 * CORS untuk Edge Functions.
 *
 * APP_ORIGIN dapat berisi beberapa origin dipisahkan koma. Bila tidak diatur,
 * seluruh origin diizinkan (cocok untuk pengembangan). Pada produksi selalu
 * isi APP_ORIGIN dengan domain aplikasi.
 */

const configuredOrigins = (Deno.env.get('APP_ORIGIN') || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

export function corsHeaders(req?: Request): Record<string, string> {
  const origin = req?.headers.get('Origin') || ''
  let allowOrigin = '*'

  if (configuredOrigins.length > 0) {
    allowOrigin = configuredOrigins.includes(origin) ? origin : configuredOrigins[0]
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

export function optionsResponse(req: Request): Response | null {
  if (req.method !== 'OPTIONS') return null
  return new Response(null, { status: 204, headers: corsHeaders(req) })
}
