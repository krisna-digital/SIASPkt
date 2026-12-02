import { corsHeaders, optionsResponse } from './cors.ts'
import { HttpError, toHttpError } from './errors.ts'

export { optionsResponse }

export function json(data: unknown, status = 200, req?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export function fail(error: unknown, req?: Request): Response {
  const httpError = toHttpError(error)
  const body: Record<string, unknown> = { error: httpError.message }
  if (httpError.code) body.code = httpError.code
  return json(body, httpError.status, req)
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  const contentType = req.headers.get('Content-Type') || ''
  if (!contentType.includes('application/json')) {
    throw new HttpError('Permintaan harus berformat JSON.', 415)
  }
  try {
    return (await req.json()) as T
  } catch {
    throw new HttpError('Body JSON tidak valid.', 400)
  }
}

export function requireMethod(req: Request, method = 'POST'): void {
  if (req.method !== method) {
    throw new HttpError('Metode tidak diizinkan.', 405)
  }
}
