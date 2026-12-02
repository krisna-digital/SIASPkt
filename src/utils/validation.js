import { z } from 'zod'
import { isReturnAfterDeparture } from './date.js'

const requiredText = (label, min = 3, max = 500) =>
  z
    .string()
    .trim()
    .min(min, `${label} minimal ${min} karakter.`)
    .max(max, `${label} maksimal ${max} karakter.`)

const optionalText = (max = 500) =>
  z.string().trim().max(max, `Maksimal ${max} karakter.`).optional().or(z.literal(''))

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib diisi dengan format yang benar.')
const timeField = z.string().regex(/^\d{2}:\d{2}$/, 'Jam wajib diisi.')

export const sptSchema = z
  .object({
    activity_name: requiredText('Acara/kegiatan', 3, 300),
    destination: requiredText('Tempat kegiatan', 3, 300),
    activity_date: dateField,
    start_time: optionalText(5),
    end_time: optionalText(5),
    purpose: requiredText('Keperluan', 3, 500),
    vehicle_plate: optionalText(20),
    letter_date: dateField,
  })
  .superRefine((data, ctx) => {
    for (const key of ['start_time', 'end_time']) {
      if (data[key] && !/^\d{2}:\d{2}$/.test(data[key])) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'Format jam tidak valid.' })
      }
    }
    if (data.start_time && data.end_time && data.end_time <= data.start_time) {
      ctx.addIssue({ code: 'custom', path: ['end_time'], message: 'Jam selesai harus lebih besar dari jam mulai.' })
    }
  })

export const izinSchema = z
  .object({
    purpose: requiredText('Keperluan', 3, 500),
    departure_time: timeField,
    return_time: optionalText(5),
    letter_date: dateField,
  })
  .superRefine((data, ctx) => {
    if (data.return_time && !/^\d{2}:\d{2}$/.test(data.return_time)) {
      ctx.addIssue({ code: 'custom', path: ['return_time'], message: 'Format jam tidak valid.' })
    }
    if (data.return_time && !isReturnAfterDeparture(data.departure_time, data.return_time)) {
      ctx.addIssue({ code: 'custom', path: ['return_time'], message: 'Jam datang harus lebih besar dari jam keluar.' })
    }
  })

export function validateLetter(type, values) {
  const schema = type === 'spt' ? sptSchema : izinSchema
  const result = schema.safeParse(values)
  if (result.success) return { success: true, data: result.data, errors: {} }
  const errors = {}
  for (const issue of result.error.issues) {
    const key = issue.path[0]
    if (key && !errors[key]) errors[key] = issue.message
  }
  return { success: false, errors, data: null }
}

const employeeDetailsSchema = z.object({
  full_name: requiredText('Nama lengkap', 3, 120),
  position: requiredText('Jabatan', 2, 120),
  nip: optionalText(30),
  address: optionalText(300),
})

export const employeeSchema = employeeDetailsSchema.extend({
  email: z.string().trim().email('Email tidak valid.'),
  password: z.string().min(8, 'Password minimal 8 karakter.').optional().or(z.literal('')),
})

export const employeeUpdateSchema = employeeDetailsSchema.extend({
  id: z.string().uuid(),
})

export function validateEmployee(values, { requirePassword = false } = {}) {
  const schema = requirePassword ? employeeSchema : employeeDetailsSchema
  const result = schema.safeParse(values)

  if (result.success) {
    if (requirePassword && (!result.data.password || result.data.password.length < 8)) {
      return { success: false, errors: { password: 'Password minimal 8 karakter.' } }
    }
    return { success: true, data: result.data, errors: {} }
  }

  const errors = {}
  for (const issue of result.error.issues) {
    const key = issue.path[0]
    if (key && !errors[key]) errors[key] = issue.message
  }

  return { success: false, errors, data: null }
}
export const settingsSchema = z.object({
  government: requiredText('Nama pemerintah', 3, 120),
  district: requiredText('Kecamatan', 3, 120),
  village: requiredText('Desa', 3, 120),
  address: requiredText('Alamat', 5, 300),
  perbekel_name: requiredText('Nama Perbekel', 3, 120),
  letter_number_pattern: z
    .string()
    .trim()
    .min(10, 'Pola nomor surat terlalu pendek.')
    .refine((value) => value.includes('{tahun}') || value.includes('{year}'), {
      message: 'Pola harus memuat {tahun}.',
    }),
  signature_enabled: z.boolean(),
})

export function validateSettings(values) {
  const result = settingsSchema.safeParse(values)
  if (result.success) return { success: true, errors: {} }
  const errors = {}
  for (const issue of result.error.issues) {
    const key = issue.path[0]
    if (key && !errors[key]) errors[key] = issue.message
  }
  return { success: false, errors }
}
