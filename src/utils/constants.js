export const APP = {
  name: 'Sistem Informasi Administrasi Surat Desa Pekutatan',
  shortName: 'SIAS Desa Pekutatan',
  government: 'Pemerintah Kabupaten Jembrana',
  district: 'Kecamatan Pekutatan',
  village: 'Desa Pekutatan',
  address: 'Jln. Denpasar – Gilimanuk, Km 70, Kode Desa, 5101032004',
  perbekelName: 'I GEDE SILAGUNADA',
  timezone: 'Asia/Makassar',
  timezoneLabel: 'WITA',
}

export const LETTER_TYPES = {
  spt: {
    code: 'spt',
    id: '00000000-0000-4000-8000-000000000001',
    label: 'Surat Perintah Tugas',
    shortLabel: 'SPT',
    description: 'Penugasan pegawai untuk melaksanakan kegiatan di luar kantor.',
    path: '/staff/spt',
    icon: 'ClipboardList',
  },
  izin: {
    code: 'izin',
    id: '00000000-0000-4000-8000-000000000002',
    label: 'Surat Ijin/Dinas Keluar Kantor',
    shortLabel: 'Izin Keluar',
    description: 'Izin meninggalkan kantor pada jam kerja untuk keperluan dinas.',
    path: '/staff/izin',
    icon: 'DoorOpen',
  },
}

export const STATUS = {
  pending_approval: {
    value: 'pending_approval',
    label: 'Menunggu Persetujuan',
    short: 'Menunggu',
    tone: 'warning',
    description: 'Permohonan telah dikirim dan menunggu pemeriksaan Perbekel.',
  },
  printed_pending_approval: {
    value: 'printed_pending_approval',
    label: 'Cetak Langsung',
    short: 'Cetak Langsung',
    tone: 'info',
    description: 'Surat dicetak tanpa tanda tangan digital dan belum diperiksa Perbekel.',
  },
  approved: {
    value: 'approved',
    label: 'Disetujui',
    short: 'Disetujui',
    tone: 'success',
    description: 'Surat telah disetujui dan ditandatangani secara digital.',
  },
  rejected: {
    value: 'rejected',
    label: 'Ditolak',
    short: 'Ditolak',
    tone: 'danger',
    description: 'Permohonan ditolak. Alasan penolakan dapat dilihat pada detail surat.',
  },
}

export const STATUS_LIST = Object.values(STATUS)

export const ISSUANCE = {
  approval: { value: 'approval', label: 'Kirim Permohonan' },
  direct: { value: 'direct', label: 'Cetak Langsung' },
}

export const ROLE = {
  staff: { value: 'staff', label: 'Staf / Perangkat Desa' },
  perbekel: { value: 'perbekel', label: 'Perbekel' },
}

export const PENDING_STATUSES = ['pending_approval', 'printed_pending_approval']

export const PAGE_SIZES = [10, 20, 50]

export const DEFAULT_SETTINGS = {
  village_identity: {
    government: APP.government,
    district: APP.district,
    village: APP.village,
    address: APP.address,
    perbekel_name: APP.perbekelName,
    postal_code: '5101032004',
  },
  letter_number_pattern: 'Nomor : 800/            /X/{tahun}',
  signature_enabled: true,
  timezone: APP.timezone,
}
