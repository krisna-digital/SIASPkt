export class HttpError extends Error {
  status: number
  code?: string

  constructor(message: string, status = 400, code?: string) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
  }
}

export function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error

  const message = error instanceof Error ? error.message : String(error || '')
  const normalized = message.toLowerCase()

  if (normalized.includes('duplicate key') || normalized.includes('already registered')) {
    return new HttpError('Data sudah ada. Periksa kembali isian Anda.', 409)
  }
  if (normalized.includes('invalid login') || normalized.includes('jwt')) {
    return new HttpError('Sesi tidak valid. Silakan masuk kembali.', 401)
  }

  return new HttpError(message || 'Terjadi kesalahan pada server.', 500)
}
