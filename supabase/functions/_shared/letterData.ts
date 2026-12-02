import { DEFAULT_SETTINGS, type LetterCode } from './constants.ts'
import {
  formatDateLong,
  formatDayDate,
  formatLetterNumber,
  formatTime,
  formatTimeRange,
} from './dates.ts'

export interface LetterForTemplate {
  letter_type?: { code?: string } | null
  letterType?: string
  employee?: {
    full_name?: string | null
    position?: string | null
    nip?: string | null
  } | null
  employee_name?: string | null
  employee_position?: string | null
  employee_nip?: string | null
  purpose?: string | null
  destination?: string | null
  activity_name?: string | null
  activity_date?: string | null
  start_time?: string | null
  end_time?: string | null
  departure_time?: string | null
  return_time?: string | null
  vehicle_plate?: string | null
  letter_date?: string | null
}

export interface TemplateSettings {
  letter_number_pattern: string
  village_identity?: Record<string, string>
  signature_enabled?: boolean
  timezone?: string
}

/** Menyamakan data surat dengan placeholder pada template DOCX. */
export function buildLetterTemplateData(
  letter: LetterForTemplate,
  settings: TemplateSettings = DEFAULT_SETTINGS,
): Record<string, string> {
  const employee = letter.employee || {}
  const pattern = settings?.letter_number_pattern || DEFAULT_SETTINGS.letter_number_pattern
  const code = (letter.letter_type?.code || letter.letterType || 'spt') as LetterCode
  const isSpt = code === 'spt'

  const base: Record<string, string> = {
    nomor_surat: formatLetterNumber(pattern, letter.letter_date || new Date()),
    nama_pegawai: employee.full_name || letter.employee_name || '',
    jabatan: employee.position || letter.employee_position || '',
    nip_pegawai: employee.nip || letter.employee_nip || '',
    keperluan: letter.purpose || '',
    tanggal_surat: formatDateLong(letter.letter_date),
  }

  if (isSpt) {
    return {
      ...base,
      acara_kegiatan: letter.activity_name || '',
      tempat_kegiatan: letter.destination || '',
      hari_tanggal_kegiatan: formatDayDate(letter.activity_date || letter.letter_date),
      jam_kegiatan: formatTimeRange(letter.start_time, letter.end_time),
      nopol_kendaraan: letter.vehicle_plate || '',
    }
  }

  return {
    ...base,
    jam_keluar: formatTime(letter.departure_time),
    jam_datang: formatTime(letter.return_time),
  }
}
