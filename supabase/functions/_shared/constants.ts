export const LETTER_TYPES = {
  spt: {
    id: '00000000-0000-4000-8000-000000000001',
    code: 'spt',
    name: 'Surat Perintah Tugas',
    shortLabel: 'SPT',
  },
  izin: {
    id: '00000000-0000-4000-8000-000000000002',
    code: 'izin',
    name: 'Surat Ijin/Dinas Keluar Kantor',
    shortLabel: 'Izin Keluar',
  },
} as const

export type LetterCode = keyof typeof LETTER_TYPES

export function isLetterCode(value: unknown): value is LetterCode {
  return value === 'spt' || value === 'izin'
}

export const PENDING_STATUSES = ['pending_approval', 'printed_pending_approval'] as const

export const SIGNATURE_MARKER = '[[TTD]]'

export const EMPTY_SIGNATURE_SPACE =
  '<w:p><w:pPr><w:jc w:val="center"/></w:pPr></w:p>'.repeat(4)

export const REQUIRED_PLACEHOLDERS: Record<LetterCode, string[]> = {
  spt: [
    'nama_pegawai',
    'jabatan',
    'acara_kegiatan',
    'tempat_kegiatan',
    'hari_tanggal_kegiatan',
    'jam_kegiatan',
    'keperluan',
    'nopol_kendaraan',
    'tanggal_surat',
    'nomor_surat',
  ],
  izin: [
    'nama_pegawai',
    'nip_pegawai',
    'keperluan',
    'jam_keluar',
    'jam_datang',
    'tanggal_surat',
    'nomor_surat',
  ],
}

export const PLACEHOLDER_LABELS: Record<string, string> = {
  nama_pegawai: 'Nama pegawai',
  jabatan: 'Jabatan pegawai',
  acara_kegiatan: 'Acara/kegiatan',
  tempat_kegiatan: 'Tempat kegiatan',
  hari_tanggal_kegiatan: 'Hari/tanggal kegiatan',
  jam_kegiatan: 'Jam kegiatan',
  keperluan: 'Keperluan',
  nopol_kendaraan: 'Nopol kendaraan',
  tanggal_surat: 'Tanggal surat',
  nomor_surat: 'Nomor surat (pola nomor)',
  nip_pegawai: 'NIP pegawai',
  jam_keluar: 'Jam keluar',
  jam_datang: 'Jam datang',
}

export const DEFAULT_SETTINGS = {
  village_identity: {
    government: 'Pemerintah Kabupaten Jembrana',
    district: 'Kecamatan Pekutatan',
    village: 'Desa Pekutatan',
    address: 'Jln. Denpasar – Gilimanuk, Km 70, Kode Desa, 5101032004',
    perbekel_name: 'I GEDE SILAGUNADA',
    postal_code: '5101032004',
  },
  letter_number_pattern: 'Nomor : 800/            /X/{tahun}',
  signature_enabled: true,
  timezone: 'Asia/Makassar',
} as const

export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export const PDF_MIME = 'application/pdf'
export const PNG_MIME = 'image/png'
