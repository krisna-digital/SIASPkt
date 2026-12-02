const TZ = 'Asia/Makassar'

const longDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TZ,
})
const longDayDate = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TZ,
})
const shortDate = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: TZ,
})
const dateTime = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TZ,
})
const timeOnly = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: TZ,
})

/** Date-only string (YYYY-MM-DD) diperlakukan sebagai tengah hari WITA. */
export function parseDateOnly(value) {
  if (!value) return null
  if (value instanceof Date) return value
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return new Date(`${value}T12:00:00+08:00`)
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateLong(value) {
  const date = parseDateOnly(value)
  return date ? longDate.format(date) : '—'
}

export function formatDayDate(value) {
  const date = parseDateOnly(value)
  return date ? longDayDate.format(date) : '—'
}

export function formatDateShort(value) {
  const date = parseDateOnly(value)
  return date ? shortDate.format(date) : '—'
}

export function formatDateTime(value) {
  const date = parseDateOnly(value)
  return date ? dateTime.format(date) : '—'
}

export function formatTime(value) {
  if (!value) return ''
  if (/^\d{2}:\d{2}/.test(String(value))) return String(value).slice(0, 5).replace(':', '.')
  const date = parseDateOnly(value)
  return date ? timeOnly.format(date).replace(':', '.') : ''
}

export function formatTimeRange(start, end) {
  if (!start && !end) return '—'
  if (!end) return `${formatTime(start)} WITA`
  return `${formatTime(start)} – ${formatTime(end)} WITA`
}

export function todayInputValue() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: TZ,
  }).formatToParts(new Date())
  const get = (type) => parts.find((p) => p.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function currentYearWITA() {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', timeZone: TZ }).format(new Date())
}

export function formatLetterNumber(pattern, date = new Date()) {
  const year = new Intl.DateTimeFormat('en-CA', { year: 'numeric', timeZone: TZ }).format(
    parseDateOnly(date) || new Date(),
  )
  const base = pattern || 'Nomor : 800/            /X/{tahun}'
  return base.replaceAll('{tahun}', year).replaceAll('{year}', year)
}

export function relativeTime(value) {
  const date = parseDateOnly(value)
  if (!date) return '—'
  const diff = Date.now() - date.getTime()
  const minutes = Math.round(diff / 60000)
  if (Math.abs(minutes) < 1) return 'baru saja'
  if (Math.abs(minutes) < 60) return `${minutes} menit lalu`
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return `${hours} jam lalu`
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 7) return `${days} hari lalu`
  return formatDateShort(date)
}

export function isReturnAfterDeparture(departure, returnTime) {
  if (!departure || !returnTime) return true
  return returnTime > departure
}

export function toIsoDate(value) {
  const date = parseDateOnly(value)
  if (!date) return null
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: TZ,
  }).format(date)
}
