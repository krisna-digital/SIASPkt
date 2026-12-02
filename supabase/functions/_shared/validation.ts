import { HttpError } from './errors.ts'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function assertUuid(value: unknown, label = 'ID'): string {
  const text = String(value ?? '').trim()
  if (!UUID_PATTERN.test(text)) {
    throw new HttpError(`${label} tidak valid.`, 400)
  }
  return text
}

export function cleanText(
  value: unknown,
  options: { label: string; min?: number; max?: number; required?: boolean },
): string | null {
  const { label, min = 0, max = 500, required = false } = options
  const text = String(value ?? '').trim()

  if (!text) {
    if (required) throw new HttpError(`${label} wajib diisi.`, 400)
    return null
  }
  if (text.length < min) {
    throw new HttpError(`${label} minimal ${min} karakter.`, 400)
  }
  if (text.length > max) {
    throw new HttpError(`${label} maksimal ${max} karakter.`, 400)
  }
  return text
}

export function cleanDate(value: unknown, label: string, required = true): string | null {
  const text = String(value ?? '').trim()
  if (!text) {
    if (required) throw new HttpError(`${label} wajib diisi.`, 400)
    return null
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new HttpError(`${label} tidak valid.`, 400)
  }
  const date = new Date(`${text}T12:00:00+08:00`)
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(`${label} tidak valid.`, 400)
  }
  return text
}

export function cleanTime(value: unknown, label: string, required = false): string | null {
  const text = String(value ?? '').trim()
  if (!text) {
    if (required) throw new HttpError(`${label} wajib diisi.`, 400)
    return null
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(text)) {
    throw new HttpError(`${label} tidak valid.`, 400)
  }
  const [hours, minutes] = text.split(':').map(Number)
  if (hours > 23 || minutes > 59) {
    throw new HttpError(`${label} tidak valid.`, 400)
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function cleanEmail(value: unknown): string {
  const text = String(value ?? '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) || text.length > 160) {
    throw new HttpError('Email tidak valid.', 400)
  }
  return text
}

export function assertPassword(value: unknown): string {
  const text = String(value ?? '')
  if (text.length < 8) {
    throw new HttpError('Password minimal 8 karakter.', 400)
  }
  if (text.length > 72) {
    throw new HttpError('Password maksimal 72 karakter.', 400)
  }
  return text
}

/** Perbandingan string dengan waktu tetap, untuk token rahasia. */
export function safeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}
