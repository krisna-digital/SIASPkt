/**
 * CORS untuk Edge Functions SIAS Desa Pekutatan.
 */

const configuredOrigins = (Deno.env.get('APP_ORIGIN') || '')
  .split(',')
  .map((value) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean)

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return true

  if (configuredOrigins.length === 0) return true

  return configuredOrigins.includes(origin)
}

export function corsHeaders(req?: Request): Record<string, string> {
  const origin = (req?.headers.get('Origin') || '').replace(/\/+$/, '')

  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-application-name',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }

  if (configuredOrigins.length === 0) {
    headers['Access-Control-Allow-Origin'] = '*'
  } else if (configuredOrigins.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }

  return headers
}

export function optionsResponse(req: Request): Response | null {
  if (req.method !== 'OPTIONS') return null

  const origin = req.headers.get('Origin') || ''

  if (!isAllowedOrigin(origin)) {
    return new Response('Origin tidak diizinkan.', {
      status: 403,
      headers: { Vary: 'Origin' },
    })
  }

  return new Response(null, {
    status: 204,
    headers: corsHeaders(req),
  })
}
