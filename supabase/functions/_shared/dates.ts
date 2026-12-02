const TIMEZONE = 'Asia/Makassar'

const longDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIMEZONE,
})

const longDayDate = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIMEZONE,
})

const timeOnly = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: TIMEZONE,
})

const yearOnly = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  timeZone: TIMEZONE,
})

/** Date-only string (YYYY-MM-DD) diperlakukan sebagai tengah hari WITA. */
export function parseDateOnly(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return value
  const text = String(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return new Date(`${text}T12:00:00+08:00`)
  }
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateLong(value: unknown): string {
  const date = parseDateOnly(value)
  return date ? longDate.format(date) : '—'
}

export function formatDayDate(value: unknown): string {
  const date = parseDateOnly(value)
  return date ? longDayDate.format(date) : '—'
}

export function formatTime(value: unknown): string {
  if (!value) return ''
  const text = String(value)
  if (/^\d{2}:\d{2}/.test(text)) return text.slice(0, 5).replace(':', '.')
  const date = parseDateOnly(value)
  return date ? timeOnly.format(date).replace(':', '.') : ''
}

export function formatTimeRange(start: unknown, end: unknown): string {
  if (!start && !end) return '—'
  if (!end) return `${formatTime(start)} WITA`
  return `${formatTime(start)} – ${formatTime(end)} WITA`
}

export function currentYearWita(): string {
  return yearOnly.format(new Date())
}

export function formatLetterNumber(pattern: string, date: unknown = new Date()): string {
  const year = yearOnly.format(parseDateOnly(date) || new Date())
  const base = pattern || 'Nomor : 800/            /X/{tahun}'
  return base.replaceAll('{tahun}', year).replaceAll('{year}', year)
}

export function todayWita(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: TIMEZONE,
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((part) => part.type === type)?.value || ''
  return `${get('year')}-${get('month')}-${get('day')}`
}
