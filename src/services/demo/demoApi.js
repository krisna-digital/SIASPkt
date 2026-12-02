/**
 * Mode demo lokal — HANYA aktif bila VITE_DEMO_MODE=true.
 *
 * Modul ini menyediakan data contoh di localStorage agar tampilan dan alur
 * dapat dicoba tanpa Supabase. Bukan pengganti backend produksi dan tidak
 * boleh diaktifkan pada deployment resmi.
 */

import { LETTER_TYPES, DEFAULT_SETTINGS, PENDING_STATUSES } from '../../utils/constants.js'
import { buildLetterTemplateData } from '../../utils/letterData.js'
import { formatDateLong, formatDayDate, formatLetterNumber, formatTime, formatTimeRange } from '../../utils/date.js'
import { renderLetterDocument } from '../../utils/docxRenderer.js'
import { splitTemplateDocx, analyzeTemplate } from '../../utils/templateSplitter.js'
import { downloadBlob, safeFilename } from '../../utils/files.js'
import { aggregateReport as aggregateReal } from '../api/reports.js'

const STORE_KEY = 'sias-demo-store-v1'
const ROLE_KEY = 'sias-demo-role-v1'

const ID = {
  perbekel: '11111111-1111-4111-8111-111111111111',
  staff1: '22222222-2222-4222-8222-222222222222',
  staff2: '33333333-3333-4333-8333-333333333333',
  emp1: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  emp2: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  tplSpt: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  tplIzin: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
}

const runtimeTemplateBytes = new Map()
let signatureCache = null

function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function iso(date) {
  return new Date(date).toISOString()
}

function seedStore() {
  const now = new Date('2026-12-02T09:00:00+08:00')
  const employee1 = {
    id: ID.emp1,
    full_name: 'I KOMANG KRISNA ADI KUSUMA, S.Kom.',
    position: 'Staf Administrasi Umum',
    nip: '19850101 201001 1 001',
    address: 'Banjar Pekutatan, Desa Pekutatan',
    is_active: true,
    created_at: iso(now),
  }
  const employee2 = {
    id: ID.emp2,
    full_name: 'NI LUH PUTU SARI DEWI, S.E.',
    position: 'Staf Keuangan',
    nip: '19900202 201501 2 002',
    address: 'Banjar Pengeragoan, Desa Pekutatan',
    is_active: true,
    created_at: iso(now),
  }

  const profilePerbekel = {
    id: ID.perbekel,
    auth_user_id: ID.perbekel,
    full_name: 'I GEDE SILAGUNADA',
    username: 'perbekel',
    role: 'perbekel',
    employee_id: null,
    is_active: true,
    created_at: iso(now),
    updated_at: iso(now),
    employee: null,
  }
  const profileStaff1 = {
    id: ID.staff1,
    auth_user_id: ID.staff1,
    full_name: employee1.full_name,
    username: 'staf1',
    role: 'staff',
    employee_id: employee1.id,
    is_active: true,
    created_at: iso(now),
    updated_at: iso(now),
    employee: employee1,
  }
  const profileStaff2 = {
    id: ID.staff2,
    auth_user_id: ID.staff2,
    full_name: employee2.full_name,
    username: 'staf2',
    role: 'staff',
    employee_id: employee2.id,
    is_active: true,
    created_at: iso(now),
    updated_at: iso(now),
    employee: employee2,
  }

  const letter = (overrides) => {
    const base = {
      id: uuid(),
      status: 'pending_approval',
      issuance_method: 'approval',
      activity_name: null,
      activity_date: null,
      start_time: null,
      end_time: null,
      departure_time: null,
      return_time: null,
      vehicle_plate: null,
      notes: null,
      rejection_reason: null,
      approved_at: null,
      approved_by: null,
      template_version_id: ID.tplSpt,
      created_at: iso(now),
      updated_at: iso(now),
    }
    const merged = { ...base, ...overrides }
    merged.employee = merged.employee_id === ID.emp2 ? employee2 : employee1
    merged.letter_type =
      merged.letter_type_id === LETTER_TYPES.izin.id
        ? { code: 'izin', name: LETTER_TYPES.izin.label }
        : { code: 'spt', name: LETTER_TYPES.spt.label }
    return merged
  }

  const letters = [
    letter({
      id: 'd0000000-0000-4000-8000-000000000001',
      created_by: ID.staff1,
      employee_id: ID.emp1,
      letter_type_id: LETTER_TYPES.spt.id,
      status: 'approved',
      purpose: 'Mendampingi penyerahan dokumen administrasi desa',
      destination: 'Kantor Camat Pekutatan',
      activity_name: 'Rapat Koordinasi Administrasi Desa',
      activity_date: '2026-12-02',
      start_time: '09:00',
      end_time: '12:00',
      vehicle_plate: 'DK 1234 AB',
      letter_date: '2026-12-02',
      approved_at: iso('2026-12-01T15:20:00+08:00'),
      approved_by: ID.perbekel,
      created_at: iso('2026-12-01T10:10:00+08:00'),
      updated_at: iso('2026-12-01T15:20:00+08:00'),
    }),
    letter({
      id: 'd0000000-0000-4000-8000-000000000002',
      created_by: ID.staff1,
      employee_id: ID.emp1,
      letter_type_id: LETTER_TYPES.spt.id,
      status: 'pending_approval',
      purpose: 'Menghadiri sosialisasi aplikasi pelayanan desa',
      destination: 'Aula Kantor Bupati Jembrana',
      activity_name: 'Sosialisasi SIAK Terpadu',
      activity_date: '2026-12-04',
      start_time: '08:30',
      end_time: '14:00',
      vehicle_plate: 'DK 5678 CD',
      letter_date: '2026-12-02',
      created_at: iso('2026-12-02T08:15:00+08:00'),
      updated_at: iso('2026-12-02T08:15:00+08:00'),
    }),
    letter({
      id: 'd0000000-0000-4000-8000-000000000003',
      created_by: ID.staff1,
      employee_id: ID.emp1,
      letter_type_id: LETTER_TYPES.izin.id,
      status: 'pending_approval',
      purpose: 'Koordinasi data kependudukan di Dinas Kependudukan',
      departure_time: '09:00',
      return_time: '12:30',
      letter_date: '2026-12-02',
      template_version_id: ID.tplIzin,
      created_at: iso('2026-12-02T07:45:00+08:00'),
      updated_at: iso('2026-12-02T07:45:00+08:00'),
    }),
    letter({
      id: 'd0000000-0000-4000-8000-000000000004',
      created_by: ID.staff2,
      employee_id: ID.emp2,
      letter_type_id: LETTER_TYPES.izin.id,
      status: 'approved',
      purpose: 'Menyetorkan berkas keuangan desa ke bank',
      departure_time: '10:00',
      return_time: '13:00',
      letter_date: '2026-11-28',
      template_version_id: ID.tplIzin,
      approved_at: iso('2026-11-28T09:10:00+08:00'),
      approved_by: ID.perbekel,
      created_at: iso('2026-11-28T08:05:00+08:00'),
      updated_at: iso('2026-11-28T09:10:00+08:00'),
    }),
    letter({
      id: 'd0000000-0000-4000-8000-000000000005',
      created_by: ID.staff2,
      employee_id: ID.emp2,
      letter_type_id: LETTER_TYPES.spt.id,
      status: 'rejected',
      purpose: 'Mengikuti bimbingan teknis pengelolaan keuangan',
      destination: 'Hotel Bali Mandara',
      activity_name: 'Bimtek Pengelolaan Keuangan Desa',
      activity_date: '2026-11-25',
      start_time: '08:00',
      end_time: '16:00',
      vehicle_plate: 'DK 9012 EF',
      letter_date: '2026-11-24',
      rejection_reason: 'Kegiatan bersamaan dengan penutupan kas bulanan. Silakan ajukan ulang setelah jadwal disesuaikan.',
      created_at: iso('2026-11-24T11:00:00+08:00'),
      updated_at: iso('2026-11-24T14:30:00+08:00'),
    }),
    letter({
      id: 'd0000000-0000-4000-8000-000000000006',
      created_by: ID.staff1,
      employee_id: ID.emp1,
      letter_type_id: LETTER_TYPES.izin.id,
      status: 'printed_pending_approval',
      issuance_method: 'direct',
      purpose: 'Mengambil dokumen legalisasi di kecamatan',
      departure_time: '13:00',
      return_time: '15:00',
      letter_date: '2026-12-02',
      template_version_id: ID.tplIzin,
      created_at: iso('2026-12-02T10:30:00+08:00'),
      updated_at: iso('2026-12-02T10:30:00+08:00'),
    }),
  ]

  const versions = []
  const approvals = []
  const printLogs = []

  for (const item of letters) {
    versions.push({
      id: uuid(),
      letter_id: item.id,
      version_number: 1,
      docx_path: `demo/${item.id}/v1.docx`,
      pdf_path: null,
      pdf_status: 'skipped',
      is_signed: false,
      signature_version_id: null,
      created_at: item.created_at,
      created_by: item.created_by,
    })
    if (item.status === 'approved') {
      versions.push({
        id: uuid(),
        letter_id: item.id,
        version_number: 2,
        docx_path: `demo/${item.id}/v2-signed.docx`,
        pdf_path: null,
        pdf_status: 'skipped',
        is_signed: true,
        signature_version_id: 'demo-signature',
        created_at: item.approved_at,
        created_by: item.approved_by,
      })
      approvals.push({
        id: uuid(),
        letter_id: item.id,
        approved_by: item.approved_by,
        action: 'approved',
        note: 'Disetujui untuk dilaksanakan.',
        created_at: item.approved_at,
        approver: { full_name: 'I GEDE SILAGUNADA', role: 'perbekel' },
      })
    }
    if (item.status === 'rejected') {
      approvals.push({
        id: uuid(),
        letter_id: item.id,
        approved_by: ID.perbekel,
        action: 'rejected',
        note: item.rejection_reason,
        created_at: item.updated_at,
        approver: { full_name: 'I GEDE SILAGUNADA', role: 'perbekel' },
      })
    }
    if (item.issuance_method === 'direct') {
      printLogs.push({
        id: uuid(),
        letter_id: item.id,
        printed_by: item.created_by,
        print_type: 'direct',
        created_at: item.created_at,
      })
    }
  }

  const templates = [
    {
      id: ID.tplSpt,
      letter_type_id: LETTER_TYPES.spt.id,
      name: 'Template SPT Resmi Desa Pekutatan',
      version: 1,
      docx_path: 'templates/spt.docx',
      file_size: 123945,
      is_active: true,
      uploaded_by: ID.perbekel,
      created_at: iso('2026-01-05T09:00:00+08:00'),
      letter_type: { code: 'spt', name: LETTER_TYPES.spt.label },
      uploader: { full_name: 'I GEDE SILAGUNADA' },
    },
    {
      id: ID.tplIzin,
      letter_type_id: LETTER_TYPES.izin.id,
      name: 'Template Izin/Dinas Resmi Desa Pekutatan',
      version: 1,
      docx_path: 'templates/izin.docx',
      file_size: 123122,
      is_active: true,
      uploaded_by: ID.perbekel,
      created_at: iso('2026-01-05T09:05:00+08:00'),
      letter_type: { code: 'izin', name: LETTER_TYPES.izin.label },
      uploader: { full_name: 'I GEDE SILAGUNADA' },
    },
  ]

  const notifications = [
    {
      id: uuid(),
      user_id: ID.perbekel,
      title: 'Permohonan baru menunggu persetujuan',
      body: 'I KOMANG KRISNA ADI KUSUMA, S.Kom. mengajukan Surat Perintah Tugas.',
      type: 'letter_pending',
      link: '/perbekel/surat/d0000000-0000-4000-8000-000000000002',
      is_read: false,
      created_at: iso('2026-12-02T08:15:00+08:00'),
    },
    {
      id: uuid(),
      user_id: ID.perbekel,
      title: 'Cetak langsung perlu pemeriksaan',
      body: 'Surat Ijin/Dinas Keluar Kantor dicetak tanpa persetujuan.',
      type: 'letter_pending',
      link: '/perbekel/surat/d0000000-0000-4000-8000-000000000006',
      is_read: false,
      created_at: iso('2026-12-02T10:30:00+08:00'),
    },
    {
      id: uuid(),
      user_id: ID.staff1,
      title: 'Surat disetujui',
      body: 'SPT Rapat Koordinasi Administrasi Desa telah disetujui Perbekel.',
      type: 'letter_approved',
      link: '/staff/surat/d0000000-0000-4000-8000-000000000001',
      is_read: true,
      created_at: iso('2026-12-01T15:20:00+08:00'),
    },
    {
      id: uuid(),
      user_id: ID.staff2,
      title: 'Permohonan ditolak',
      body: 'Bimtek Pengelolaan Keuangan Desa ditolak. Lihat alasan pada detail surat.',
      type: 'letter_rejected',
      link: '/staff/surat/d0000000-0000-4000-8000-000000000005',
      is_read: false,
      created_at: iso('2026-11-24T14:30:00+08:00'),
    },
  ]

  const activity = [
    {
      id: uuid(),
      actor_id: ID.staff1,
      action: 'letter.created',
      entity_type: 'letter',
      entity_id: 'd0000000-0000-4000-8000-000000000002',
      metadata: { type: 'spt' },
      created_at: iso('2026-12-02T08:15:00+08:00'),
      actor: { full_name: employee1.full_name, role: 'staff' },
    },
    {
      id: uuid(),
      actor_id: ID.staff1,
      action: 'letter.printed',
      entity_type: 'letter',
      entity_id: 'd0000000-0000-4000-8000-000000000006',
      metadata: { type: 'izin', method: 'direct' },
      created_at: iso('2026-12-02T10:30:00+08:00'),
      actor: { full_name: employee1.full_name, role: 'staff' },
    },
    {
      id: uuid(),
      actor_id: ID.perbekel,
      action: 'letter.approved',
      entity_type: 'letter',
      entity_id: 'd0000000-0000-4000-8000-000000000001',
      metadata: { type: 'spt' },
      created_at: iso('2026-12-01T15:20:00+08:00'),
      actor: { full_name: 'I GEDE SILAGUNADA', role: 'perbekel' },
    },
    {
      id: uuid(),
      actor_id: ID.perbekel,
      action: 'letter.rejected',
      entity_type: 'letter',
      entity_id: 'd0000000-0000-4000-8000-000000000005',
      metadata: { type: 'spt' },
      created_at: iso('2026-11-24T14:30:00+08:00'),
      actor: { full_name: 'I GEDE SILAGUNADA', role: 'perbekel' },
    },
    {
      id: uuid(),
      actor_id: ID.perbekel,
      action: 'settings.updated',
      entity_type: 'settings',
      entity_id: null,
      metadata: {},
      created_at: iso('2026-11-20T09:00:00+08:00'),
      actor: { full_name: 'I GEDE SILAGUNADA', role: 'perbekel' },
    },
  ]

  return {
    version: 1,
    employees: [employee1, employee2],
    profiles: [profilePerbekel, profileStaff1, profileStaff2],
    letters,
    versions,
    approvals,
    printLogs,
    templates,
    signatureVersions: [
      {
        id: 'demo-signature',
        file_path: 'demo/signature-contoh.png',
        file_size: 0,
        version: 1,
        is_active: true,
        uploaded_by: ID.perbekel,
        created_at: iso('2026-01-05T09:10:00+08:00'),
        demo: true,
        dataUrl: null,
      },
    ],
    settings: {
      village_identity: { ...DEFAULT_SETTINGS.village_identity },
      letter_number_pattern: DEFAULT_SETTINGS.letter_number_pattern,
      signature_enabled: true,
      timezone: DEFAULT_SETTINGS.timezone,
    },
    notifications,
    activity,
  }
}

function safeParse(value) {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

let store = null

function getStore() {
  if (store) return store
  if (typeof window === 'undefined') {
    store = seedStore()
    return store
  }
  const saved = safeParse(window.localStorage.getItem(STORE_KEY))
  if (saved && saved.version === 1) {
    store = saved
  } else {
    store = seedStore()
    persist()
  }
  return store
}

function persist() {
  if (typeof window === 'undefined' || !store) return
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store))
  } catch {
    // Penyimpanan penuh: mode demo tetap berjalan di memori.
  }
}

export function resetDemoData() {
  store = seedStore()
  runtimeTemplateBytes.clear()
  signatureCache = null
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store))
  }
  return store
}

export function getDemoRole() {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(ROLE_KEY)
}

export function demoSignIn(role) {
  const data = getStore()
  const profile =
    role === 'perbekel'
      ? data.profiles.find((p) => p.role === 'perbekel')
      : data.profiles.find((p) => p.role === 'staff')
  if (!profile) throw new Error('Profil demo tidak ditemukan.')
  window.localStorage.setItem(ROLE_KEY, role)
  return { profile: { ...profile } }
}

export function demoSignOut() {
  if (typeof window !== 'undefined') window.localStorage.removeItem(ROLE_KEY)
}

export function getDemoSession() {
  const role = getDemoRole()
  if (!role) return null
  const data = getStore()
  const profile = data.profiles.find((p) => p.role === role)
  return profile ? { profile: { ...profile } } : null
}

function currentProfile() {
  const role = getDemoRole()
  if (!role) throw new Error('Sesi demo tidak ditemukan. Silakan masuk kembali.')
  const profile = getStore().profiles.find((p) => p.role === role)
  if (!profile) throw new Error('Profil demo tidak ditemukan.')
  return profile
}

function requirePerbekel() {
  const profile = currentProfile()
  if (profile.role !== 'perbekel') throw new Error('Tindakan ini hanya dapat dilakukan Perbekel.')
  return profile
}

function requireStaff() {
  const profile = currentProfile()
  if (profile.role !== 'staff') throw new Error('Pembuatan surat hanya dapat dilakukan staf.')
  return profile
}

function nowIso() {
  return new Date().toISOString()
}

function withLetterJoins(letter) {
  const data = getStore()
  const employee = data.employees.find((e) => e.id === letter.employee_id) || null
  const type = letter.letter_type_id === LETTER_TYPES.izin.id ? LETTER_TYPES.izin : LETTER_TYPES.spt
  return {
    ...letter,
    employee,
    letter_type: { code: type.code, name: type.label },
  }
}

function visibleLetters() {
  const profile = currentProfile()
  const data = getStore()
  return data.letters
    .filter((letter) => profile.role === 'perbekel' || letter.created_by === profile.id)
    .map(withLetterJoins)
}

function pushActivity(actorId, action, entityType, entityId, metadata = {}) {
  const data = getStore()
  const actor = data.profiles.find((p) => p.id === actorId)
  data.activity.unshift({
    id: uuid(),
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
    created_at: nowIso(),
    actor: actor ? { full_name: actor.full_name, role: actor.role } : null,
  })
}

function notify(userId, title, body, type, link) {
  getStore().notifications.unshift({
    id: uuid(),
    user_id: userId,
    title,
    body,
    type,
    link,
    is_read: false,
    created_at: nowIso(),
  })
}

function persistAndReturn(value) {
  persist()
  return value
}

/* ---------------- Surat ---------------- */

export async function listLetters({ filters = {}, page = 1, pageSize = 10 } = {}) {
  let items = visibleLetters()

  if (filters.status) items = items.filter((l) => l.status === filters.status)
  if (filters.statuses?.length) items = items.filter((l) => filters.statuses.includes(l.status))
  if (filters.type) items = items.filter((l) => l.letter_type?.code === filters.type)
  if (filters.employeeId) items = items.filter((l) => l.employee_id === filters.employeeId)
  if (filters.dateFrom) items = items.filter((l) => l.letter_date >= filters.dateFrom)
  if (filters.dateTo) items = items.filter((l) => l.letter_date <= filters.dateTo)
  if (filters.month) items = items.filter((l) => (l.letter_date || '').startsWith(filters.month))
  if (filters.year) items = items.filter((l) => (l.letter_date || '').startsWith(String(filters.year)))
  if (filters.search) {
    const q = filters.search.toLowerCase()
    items = items.filter((l) =>
      [l.purpose, l.destination, l.activity_name, l.employee?.full_name]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(q)),
    )
  }

  items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const total = items.length
  const from = (page - 1) * pageSize
  return { items: items.slice(from, from + pageSize), total, page, pageSize }
}

export async function getLetter(id) {
  const data = getStore()
  const letter = visibleLetters().find((l) => l.id === id)
  if (!letter) throw new Error('Surat tidak ditemukan atau Anda tidak memiliki akses.')
  const versions = data.versions
    .filter((v) => v.letter_id === id)
    .sort((a, b) => a.version_number - b.version_number)
  const approvals = data.approvals
    .filter((a) => a.letter_id === id)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  const print_logs = data.printLogs
    .filter((p) => p.letter_id === id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  return { ...letter, versions, approvals, print_logs }
}

export async function getLetterStats() {
  const items = visibleLetters()
  const count = (status) => items.filter((l) => l.status === status).length
  const result = {
    total: items.length,
    pending_approval: count('pending_approval'),
    printed_pending_approval: count('printed_pending_approval'),
    approved: count('approved'),
    rejected: count('rejected'),
  }
  result.unchecked = result.pending_approval + result.printed_pending_approval
  return result
}

export async function createLetter(payload) {
  const profile = requireStaff()
  const data = getStore()
  const type = LETTER_TYPES[payload.letterType]
  if (!type) throw new Error('Jenis surat tidak dikenal.')
  const employee = data.employees.find((e) => e.id === profile.employee_id)
  if (!employee) throw new Error('Data pegawai tidak ditemukan.')

  const template = data.templates.find((t) => t.letter_type_id === type.id && t.is_active)
  if (!template) throw new Error(`Template ${type.shortLabel} belum tersedia. Hubungi Perbekel.`)

  const id = uuid()
  const status = payload.issuanceMethod === 'direct' ? 'printed_pending_approval' : 'pending_approval'
  const timestamp = nowIso()
  const letter = {
    id,
    created_by: profile.id,
    employee_id: employee.id,
    letter_type_id: type.id,
    status,
    purpose: payload.purpose,
    destination: payload.destination || null,
    activity_name: payload.activityName || null,
    activity_date: payload.activityDate || null,
    start_date: null,
    end_date: null,
    start_time: payload.startTime || null,
    end_time: payload.endTime || null,
    departure_time: payload.departureTime || null,
    return_time: payload.returnTime || null,
    letter_date: payload.letterDate,
    vehicle_plate: payload.vehiclePlate || null,
    notes: payload.notes || null,
    issuance_method: payload.issuanceMethod || 'approval',
    template_version_id: template.id,
    rejection_reason: null,
    approved_at: null,
    approved_by: null,
    created_at: timestamp,
    updated_at: timestamp,
  }
  data.letters.unshift(letter)
  const version = {
    id: uuid(),
    letter_id: id,
    version_number: 1,
    docx_path: `demo/${id}/v1.docx`,
    pdf_path: null,
    pdf_status: 'skipped',
    is_signed: false,
    signature_version_id: null,
    created_at: timestamp,
    created_by: profile.id,
  }
  data.versions.push(version)

  if (status === 'printed_pending_approval') {
    data.printLogs.unshift({
      id: uuid(),
      letter_id: id,
      printed_by: profile.id,
      print_type: 'direct',
      created_at: timestamp,
    })
    pushActivity(profile.id, 'letter.printed', 'letter', id, { type: type.code, method: 'direct' })
  } else {
    pushActivity(profile.id, 'letter.created', 'letter', id, { type: type.code })
  }

  for (const p of data.profiles.filter((item) => item.role === 'perbekel')) {
    notify(
      p.id,
      status === 'printed_pending_approval' ? 'Cetak langsung perlu pemeriksaan' : 'Permohonan baru menunggu persetujuan',
      `${employee.full_name} — ${type.label}.`,
      'letter_pending',
      `/perbekel/surat/${id}`,
    )
  }

  persist()
  return { letterId: id, versionId: version.id, status, letter: withLetterJoins(letter) }
}

export async function approveLetter({ letterId, note }) {
  const profile = requirePerbekel()
  const data = getStore()
  const letter = data.letters.find((l) => l.id === letterId)
  if (!letter) throw new Error('Surat tidak ditemukan.')
  if (!PENDING_STATUSES.includes(letter.status)) throw new Error('Surat ini sudah diproses.')
  const settings = data.settings
  const signature = data.signatureVersions.find((v) => v.is_active)
  if (!settings.signature_enabled || !signature) {
    throw new Error('Tanda tangan Perbekel belum aktif. Unggah tanda tangan terlebih dahulu.')
  }

  const timestamp = nowIso()
  letter.status = 'approved'
  letter.approved_at = timestamp
  letter.approved_by = profile.id
  letter.rejection_reason = null
  letter.updated_at = timestamp

  const lastVersion = Math.max(0, ...data.versions.filter((v) => v.letter_id === letterId).map((v) => v.version_number))
  const version = {
    id: uuid(),
    letter_id: letterId,
    version_number: lastVersion + 1,
    docx_path: `demo/${letterId}/v${lastVersion + 1}-signed.docx`,
    pdf_path: null,
    pdf_status: 'skipped',
    is_signed: true,
    signature_version_id: signature.id,
    created_at: timestamp,
    created_by: profile.id,
  }
  data.versions.push(version)
  data.approvals.push({
    id: uuid(),
    letter_id: letterId,
    approved_by: profile.id,
    action: 'approved',
    note: note || null,
    created_at: timestamp,
    approver: { full_name: profile.full_name, role: 'perbekel' },
  })
  pushActivity(profile.id, 'letter.approved', 'letter', letterId, {
    type: withLetterJoins(letter).letter_type?.code,
  })
  notify(
    letter.created_by,
    'Surat disetujui',
    `${withLetterJoins(letter).letter_type?.name || 'Surat'} telah disetujui Perbekel.`,
    'letter_approved',
    `/staff/surat/${letterId}`,
  )

  persist()
  return { letterId, versionId: version.id, status: 'approved' }
}

export async function rejectLetter({ letterId, reason }) {
  const profile = requirePerbekel()
  if (!reason || reason.trim().length < 5) throw new Error('Alasan penolakan minimal 5 karakter.')
  const data = getStore()
  const letter = data.letters.find((l) => l.id === letterId)
  if (!letter) throw new Error('Surat tidak ditemukan.')
  if (!PENDING_STATUSES.includes(letter.status)) throw new Error('Surat ini sudah diproses.')

  const timestamp = nowIso()
  letter.status = 'rejected'
  letter.rejection_reason = reason.trim()
  letter.updated_at = timestamp
  letter.approved_at = null
  letter.approved_by = null

  data.approvals.push({
    id: uuid(),
    letter_id: letterId,
    approved_by: profile.id,
    action: 'rejected',
    note: reason.trim(),
    created_at: timestamp,
    approver: { full_name: profile.full_name, role: 'perbekel' },
  })
  pushActivity(profile.id, 'letter.rejected', 'letter', letterId, {
    type: withLetterJoins(letter).letter_type?.code,
  })
  notify(
    letter.created_by,
    'Permohonan ditolak',
    `${withLetterJoins(letter).letter_type?.name || 'Surat'} ditolak. Lihat alasan pada detail surat.`,
    'letter_rejected',
    `/staff/surat/${letterId}`,
  )

  persist()
  return { letterId, status: 'rejected' }
}

export async function getDocumentUrl({ versionId, kind = 'pdf' }) {
  if (kind === 'pdf') {
    throw new Error('Konversi PDF tidak tersedia pada mode demo. Silakan gunakan berkas DOCX.')
  }
  const data = getStore()
  const version = data.versions.find((v) => v.id === versionId)
  if (!version) throw new Error('Versi dokumen tidak ditemukan.')
  const letter = data.letters.find((l) => l.id === version.letter_id)
  if (!letter) throw new Error('Surat tidak ditemukan.')
  const joined = withLetterJoins(letter)
  const template = data.templates.find((t) => t.id === letter.template_version_id)
  if (!template) throw new Error('Template surat tidak ditemukan.')

  const templateBytes = await templateBuffer(template)
  const signature = version.is_signed ? await demoSignatureBytes() : null
  const docx = renderLetterDocument(templateBytes, buildLetterTemplateData(joined, data.settings), signature)
  const blob = new Blob([docx], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
  const url = URL.createObjectURL(blob)
  return { url, expiresIn: 0, demo: true, filename: documentFilename(joined, version) }
}

export async function retryPdf() {
  throw new Error('Konversi PDF tidak tersedia pada mode demo.')
}

export async function logPrint(letterId, printType = 'reprint') {
  const profile = currentProfile()
  getStore().printLogs.unshift({
    id: uuid(),
    letter_id: letterId,
    printed_by: profile.id,
    print_type: printType,
    created_at: nowIso(),
  })
  pushActivity(profile.id, 'letter.printed', 'letter', letterId, { method: printType })
  persist()
}

export async function getActiveTemplate(code) {
  const type = LETTER_TYPES[code]
  if (!type) throw new Error('Jenis surat tidak dikenal.')
  const data = getStore()
  const template = data.templates
    .filter((t) => t.letter_type_id === type.id && t.is_active)
    .sort((a, b) => b.version - a.version)[0]
  if (!template) return null
  const bytes = await templateBuffer(template)
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
  return { ...template, blob, buffer: bytes }
}

export async function getSignatureForPreview() {
  const data = getStore()
  const active = data.signatureVersions.find((v) => v.is_active)
  if (!active) return null
  const bytes = await demoSignatureBytes()
  if (!bytes) return null
  const url = active.dataUrl || signatureDataUrl()
  return { ...active, url, buffer: bytes }
}

export async function getUncheckedLetters(limit = 6) {
  return visibleLetters()
    .filter((l) => PENDING_STATUSES.includes(l.status))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, limit)
}

function documentFilename(letter, version) {
  const code = letter.letter_type?.code === 'izin' ? 'Izin-Keluar' : 'SPT'
  const name = safeFilename(letter.employee?.full_name || 'Pegawai')
  return `${code}-${name}-${letter.letter_date}${version.is_signed ? '-ttd' : ''}.docx`
}

/* ---------------- Pegawai ---------------- */

export async function listEmployees() {
  const data = getStore()
  return data.profiles
    .filter((p) => p.role === 'staff')
    .map((p) => ({
      ...p,
      employee: data.employees.find((e) => e.id === p.employee_id) || null,
    }))
    .sort((a, b) => (a.employee?.full_name || a.full_name).localeCompare(b.employee?.full_name || b.full_name))
}

export async function getEmployeeOptions() {
  const employees = await listEmployees()
  return employees.map((profile) => ({
    id: profile.employee_id || profile.id,
    profileId: profile.id,
    name: profile.employee?.full_name || profile.full_name,
    position: profile.employee?.position || '',
    nip: profile.employee?.nip || '',
    isActive: profile.is_active && (profile.employee?.is_active ?? true),
  }))
}

export async function createEmployee(payload) {
  requirePerbekel()
  const data = getStore()
  const employee = {
    id: uuid(),
    full_name: payload.full_name,
    position: payload.position,
    nip: payload.nip || null,
    address: payload.address || null,
    is_active: true,
    created_at: nowIso(),
  }
  const profile = {
    id: uuid(),
    auth_user_id: null,
    full_name: payload.full_name,
    username: (payload.email || '').split('@')[0] || null,
    role: 'staff',
    employee_id: employee.id,
    is_active: true,
    created_at: nowIso(),
    updated_at: nowIso(),
    employee,
  }
  data.employees.push(employee)
  data.profiles.push(profile)
  pushActivity(currentProfile().id, 'employee.created', 'employee', employee.id, { name: payload.full_name })
  persist()
  return { profile, employee }
}

export async function updateEmployee(payload) {
  requirePerbekel()
  const data = getStore()
  const profile = data.profiles.find((p) => p.id === payload.id)
  if (!profile) throw new Error('Pegawai tidak ditemukan.')
  const employee = data.employees.find((e) => e.id === profile.employee_id)
  if (employee) {
    Object.assign(employee, {
      full_name: payload.full_name ?? employee.full_name,
      position: payload.position ?? employee.position,
      nip: payload.nip ?? employee.nip,
      address: payload.address ?? employee.address,
    })
    profile.full_name = employee.full_name
    profile.employee = employee
  }
  profile.updated_at = nowIso()
  pushActivity(currentProfile().id, 'employee.updated', 'employee', profile.employee_id, {
    name: employee?.full_name,
  })
  persist()
  return { profile, employee }
}

export async function setEmployeeActive(profileId, active) {
  requirePerbekel()
  const data = getStore()
  const profile = data.profiles.find((p) => p.id === profileId)
  if (!profile) throw new Error('Pegawai tidak ditemukan.')
  profile.is_active = active
  profile.updated_at = nowIso()
  const employee = data.employees.find((e) => e.id === profile.employee_id)
  if (employee) employee.is_active = active
  pushActivity(currentProfile().id, active ? 'employee.activated' : 'employee.deactivated', 'employee', profile.employee_id, {
    name: profile.full_name,
  })
  persist()
  return { profile }
}

export async function resetEmployeePassword() {
  requirePerbekel()
  return { ok: true, demo: true }
}

/* ---------------- Template ---------------- */

export async function listTemplates() {
  return [...getStore().templates].sort((a, b) => {
    if (a.letter_type_id !== b.letter_type_id) return a.letter_type_id.localeCompare(b.letter_type_id)
    return b.version - a.version
  })
}

export async function uploadTemplate({ type, file, name }) {
  const profile = requirePerbekel()
  const letterType = LETTER_TYPES[type]
  if (!letterType) throw new Error('Jenis surat tidak dikenal.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const analysis = analyzeTemplate(bytes, type)
  if (!analysis.valid) {
    throw new Error(
      `Template belum lengkap. Placeholder hilang: ${analysis.missing.join(', ') || '-'}. ` +
        'Gunakan fitur pisahkan template untuk file asli dua halaman.',
    )
  }
  const data = getStore()
  const versions = data.templates.filter((t) => t.letter_type_id === letterType.id)
  const version = Math.max(0, ...versions.map((t) => t.version)) + 1
  data.templates.forEach((t) => {
    if (t.letter_type_id === letterType.id) t.is_active = false
  })
  const id = uuid()
  const record = {
    id,
    letter_type_id: letterType.id,
    name: name || `Template ${letterType.shortLabel}`,
    version,
    docx_path: `demo/templates/${id}.docx`,
    file_size: bytes.length,
    is_active: true,
    uploaded_by: profile.id,
    created_at: nowIso(),
    letter_type: { code: letterType.code, name: letterType.label },
    uploader: { full_name: profile.full_name },
  }
  runtimeTemplateBytes.set(id, bytes)
  data.templates.push(record)
  pushActivity(profile.id, 'template.uploaded', 'template', id, { type, version })
  persist()
  return { template: record }
}

export async function activateTemplate(id) {
  const profile = requirePerbekel()
  const data = getStore()
  const template = data.templates.find((t) => t.id === id)
  if (!template) throw new Error('Template tidak ditemukan.')
  data.templates.forEach((t) => {
    if (t.letter_type_id === template.letter_type_id) t.is_active = t.id === id
  })
  pushActivity(profile.id, 'template.activated', 'template', id, { version: template.version })
  persist()
  return { template }
}

export async function getTemplateDownloadUrl(pathOrTemplate) {
  const data = getStore()
  const template =
    typeof pathOrTemplate === 'string'
      ? data.templates.find((t) => t.docx_path === pathOrTemplate)
      : pathOrTemplate
  if (template && runtimeTemplateBytes.has(template.id)) {
    const blob = new Blob([runtimeTemplateBytes.get(template.id)], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    return URL.createObjectURL(blob)
  }
  const code = template?.letter_type?.code || (template?.letter_type_id === LETTER_TYPES.izin.id ? 'izin' : 'spt')
  return `/templates/${code}.docx`
}

export async function downloadTemplate(pathOrTemplate, filename) {
  const url = await getTemplateDownloadUrl(pathOrTemplate)
  const response = await fetch(url)
  if (!response.ok) throw new Error('Gagal mengunduh template.')
  downloadBlob(await response.blob(), filename || 'template.docx')
}

export async function splitTemplateFile(file) {
  const buffer = new Uint8Array(await file.arrayBuffer())
  const parts = splitTemplateDocx(buffer)
  const result = {}
  for (const type of ['spt', 'izin']) {
    const analysis = analyzeTemplate(parts[type], type)
    result[type] = {
      blob: new Blob([parts[type]], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
      bytes: parts[type],
      analysis,
    }
  }
  return result
}

async function templateBuffer(template) {
  if (runtimeTemplateBytes.has(template.id)) return runtimeTemplateBytes.get(template.id)
  const code = template.letter_type?.code || (template.letter_type_id === LETTER_TYPES.izin.id ? 'izin' : 'spt')
  const response = await fetch(`/templates/${code}.docx`)
  if (!response.ok) throw new Error('Template default tidak ditemukan di folder publik.')
  return new Uint8Array(await response.arrayBuffer())
}

/* ---------------- Pengaturan & tanda tangan ---------------- */

export async function getSettings() {
  const data = getStore()
  return {
    village_identity: { ...DEFAULT_SETTINGS.village_identity, ...(data.settings.village_identity || {}) },
    letter_number_pattern: data.settings.letter_number_pattern || DEFAULT_SETTINGS.letter_number_pattern,
    signature_enabled:
      typeof data.settings.signature_enabled === 'boolean'
        ? data.settings.signature_enabled
        : DEFAULT_SETTINGS.signature_enabled,
    timezone: data.settings.timezone || DEFAULT_SETTINGS.timezone,
  }
}

export async function updateSettings(payload) {
  const profile = requirePerbekel()
  const data = getStore()
  if (payload.village_identity) {
    data.settings.village_identity = { ...data.settings.village_identity, ...payload.village_identity }
  }
  if (payload.letter_number_pattern) data.settings.letter_number_pattern = payload.letter_number_pattern
  if (typeof payload.signature_enabled === 'boolean') data.settings.signature_enabled = payload.signature_enabled
  if (payload.timezone) data.settings.timezone = payload.timezone
  pushActivity(profile.id, 'settings.updated', 'settings', null, {})
  persist()
  return { settings: await getSettings() }
}

export async function getSignatureSettings() {
  const data = getStore()
  const versions = [...data.signatureVersions].sort((a, b) => b.version - a.version)
  const active = versions.find((v) => v.is_active) || null
  return {
    versions,
    active,
    previewUrl: active ? active.dataUrl || signatureDataUrl() : null,
  }
}

export async function uploadSignature(file) {
  const profile = requirePerbekel()
  if (!file || (file.type !== 'image/png' && !/\.png$/i.test(file.name || ''))) {
    throw new Error('Tanda tangan harus berupa berkas PNG.')
  }
  if (file.size > 2 * 1024 * 1024) throw new Error('Ukuran tanda tangan maksimal 2 MB.')
  const dataUrl = await fileToDataUrl(file)
  const data = getStore()
  data.signatureVersions.forEach((v) => {
    v.is_active = false
  })
  const version = Math.max(0, ...data.signatureVersions.map((v) => v.version)) + 1
  const record = {
    id: uuid(),
    file_path: `demo/signature-${version}.png`,
    file_size: file.size,
    version,
    is_active: true,
    uploaded_by: profile.id,
    created_at: nowIso(),
    dataUrl,
  }
  data.signatureVersions.push(record)
  signatureCache = null
  pushActivity(profile.id, 'signature.uploaded', 'signature', record.id, { version })
  persist()
  return { signature: record }
}

export async function activateSignature(id) {
  const profile = requirePerbekel()
  const data = getStore()
  const target = data.signatureVersions.find((v) => v.id === id)
  if (!target) throw new Error('Versi tanda tangan tidak ditemukan.')
  data.signatureVersions.forEach((v) => {
    v.is_active = v.id === id
  })
  pushActivity(profile.id, 'signature.activated', 'signature', id, { version: target.version })
  persist()
  return { signature: target }
}

export async function setSignatureEnabled(enabled) {
  return updateSettings({ signature_enabled: enabled })
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'))
    reader.readAsDataURL(file)
  })
}

function signatureDataUrl() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 220
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = 'rgba(16, 32, 64, 0.9)'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(40, 160)
  ctx.bezierCurveTo(90, 60, 150, 190, 210, 90)
  ctx.bezierCurveTo(260, 20, 300, 190, 360, 100)
  ctx.bezierCurveTo(410, 30, 450, 180, 520, 110)
  ctx.stroke()
  ctx.font = '500 22px "Segoe Script", cursive'
  ctx.fillStyle = 'rgba(16, 32, 64, 0.72)'
  ctx.fillText('contoh mode demo', 150, 200)
  return canvas.toDataURL('image/png')
}

async function demoSignatureBytes() {
  if (signatureCache) return signatureCache
  const data = getStore()
  const active = data.signatureVersions.find((v) => v.is_active)
  if (!active) return null
  const dataUrl = active.dataUrl || signatureDataUrl()
  if (!dataUrl) return null
  const response = await fetch(dataUrl)
  signatureCache = new Uint8Array(await response.arrayBuffer())
  return signatureCache
}

/* ---------------- Notifikasi ---------------- */

export async function listNotifications(limit = 30) {
  const profile = currentProfile()
  return getStore()
    .notifications.filter((n) => n.user_id === profile.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, limit)
}

export async function markNotificationRead(id) {
  const item = getStore().notifications.find((n) => n.id === id)
  if (item) item.is_read = true
  persist()
}

export async function markAllNotificationsRead() {
  const profile = currentProfile()
  getStore().notifications.forEach((n) => {
    if (n.user_id === profile.id) n.is_read = true
  })
  persist()
}

/* ---------------- Aktivitas & laporan ---------------- */

export async function listActivity({ page = 1, pageSize = 20, filters = {} } = {}) {
  requirePerbekel()
  let items = [...getStore().activity]
  if (filters.action) items = items.filter((a) => a.action === filters.action)
  if (filters.entityType) items = items.filter((a) => a.entity_type === filters.entityType)
  if (filters.search) {
    const q = filters.search.toLowerCase()
    items = items.filter((a) => a.action.toLowerCase().includes(q) || a.entity_type.toLowerCase().includes(q))
  }
  items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const total = items.length
  const from = (page - 1) * pageSize
  return { items: items.slice(from, from + pageSize), total, page, pageSize }
}

export async function fetchReportLetters(filters = {}) {
  requirePerbekel()
  let items = visibleLetters()
  if (filters.status) items = items.filter((l) => l.status === filters.status)
  if (filters.type) items = items.filter((l) => l.letter_type?.code === filters.type)
  if (filters.employeeId) items = items.filter((l) => l.employee_id === filters.employeeId)
  if (filters.dateFrom) items = items.filter((l) => l.letter_date >= filters.dateFrom)
  if (filters.dateTo) items = items.filter((l) => l.letter_date <= filters.dateTo)
  if (filters.year) items = items.filter((l) => (l.letter_date || '').startsWith(String(filters.year)))
  return items.sort((a, b) => (a.letter_date || '').localeCompare(b.letter_date || ''))
}

export function aggregateReport(letters) {
  return aggregateReal(letters)
}

/* ---------------- Auth & realtime ---------------- */

export async function sendPasswordReset() {
  return { ok: true, demo: true }
}

export async function updatePassword() {
  return { ok: true, demo: true }
}

export async function changeOwnPassword() {
  return { ok: true, demo: true }
}

export async function bootstrapPerbekel() {
  throw new Error('Mode demo tidak memerlukan bootstrap.')
}

export async function checkBootstrapStatus() {
  return { needsBootstrap: false, demo: true }
}

export function subscribeLetters() {
  return () => {}
}

export function subscribeNotifications() {
  return () => {}
}

/* ---------------- Utilitas tampilan demo ---------------- */

export function demoLetterPreviewData(letter, settings) {
  return buildLetterTemplateData(letter, settings)
}

export const demoHelpers = {
  formatDateLong,
  formatDayDate,
  formatLetterNumber,
  formatTime,
  formatTimeRange,
}
