import {
  formatDateLong,
  formatDayDate,
  formatLetterNumber,
  formatTime,
  formatTimeRange,
} from './date.js'
import { DEFAULT_SETTINGS } from './constants.js'

/**
 * Mengubah baris surat (letters + employee) menjadi data placeholder template.
 * Dipakai untuk pratinjau sisi klien dan mode demo.
 */
export function buildLetterTemplateData(letter, settings = DEFAULT_SETTINGS) {
  const employee = letter.employee || {}
  const pattern = settings?.letter_number_pattern || DEFAULT_SETTINGS.letter_number_pattern
  const isSpt = (letter.letter_type?.code || letter.letterType || 'spt') === 'spt'

  const base = {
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

export function letterTypeCode(letter) {
  return letter?.letter_type?.code || letter?.letterType || 'spt'
}
