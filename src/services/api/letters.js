import { requireSupabase } from '../supabase/client.js'
import { getCurrentUserId, invokeFunction } from './client.js'
import { LETTER_TYPES, PENDING_STATUSES } from '../../utils/constants.js'

const LETTER_SELECT = `
  id, created_by, employee_id, letter_type_id, status, purpose, destination, activity_name,
  activity_date, start_date, end_date, start_time, end_time, departure_time, return_time,
  letter_date, vehicle_plate, notes, issuance_method, template_version_id, rejection_reason,
  approved_at, approved_by, created_at, updated_at,
  letter_type:letter_types!letters_letter_type_id_fkey(code, name),
  employee:employees!letters_employee_id_fkey(id, full_name, position, nip, address)
`

const LETTER_DETAIL_SELECT = `
  ${LETTER_SELECT},
  versions:letter_versions(*),
  approvals:letter_approvals(*, approver:profiles!letter_approvals_approved_by_fkey(full_name, role)),
  print_logs:print_logs(*)
`

function sanitizeSearch(value) {
  return String(value || '')
    .replace(/[,%()]/g, ' ')
    .trim()
    .slice(0, 80)
}

function applyFilters(query, filters = {}) {
  if (filters.status) query = query.eq('status', filters.status)
  if (filters.statuses?.length) query = query.in('status', filters.statuses)
  if (filters.type && LETTER_TYPES[filters.type]) query = query.eq('letter_type_id', LETTER_TYPES[filters.type].id)
  if (filters.employeeId) query = query.eq('employee_id', filters.employeeId)
  if (filters.dateFrom) query = query.gte('letter_date', filters.dateFrom)
  if (filters.dateTo) query = query.lte('letter_date', filters.dateTo)
  if (filters.month) {
    const [year, month] = filters.month.split('-').map(Number)
    const start = `${year}-${String(month).padStart(2, '0')}-01`
    const endDate = new Date(Date.UTC(year, month, 0))
    const end = `${endDate.getUTCFullYear()}-${String(endDate.getUTCMonth() + 1).padStart(2, '0')}-${String(endDate.getUTCDate()).padStart(2, '0')}`
    query = query.gte('letter_date', start).lte('letter_date', end)
  }
  if (filters.year) {
    query = query.gte('letter_date', `${filters.year}-01-01`).lte('letter_date', `${filters.year}-12-31`)
  }
  const search = sanitizeSearch(filters.search)
  if (search) {
    query = query.or(`purpose.ilike.%${search}%,destination.ilike.%${search}%,activity_name.ilike.%${search}%`)
  }
  return query
}

export async function listLetters({ filters = {}, page = 1, pageSize = 10 } = {}) {
  const supabase = requireSupabase()
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  let query = supabase.from('letters').select(LETTER_SELECT, { count: 'exact' })
  query = applyFilters(query, filters)
  const { data, error, count } = await query.order('created_at', { ascending: false }).range(from, to)
  if (error) throw error
  return { items: data || [], total: count || 0, page, pageSize }
}

export async function getLetter(id) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.from('letters').select(LETTER_DETAIL_SELECT).eq('id', id).single()
  if (error) throw error
  if (data) {
    data.versions = (data.versions || []).sort((a, b) => a.version_number - b.version_number)
    data.approvals = (data.approvals || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    data.print_logs = (data.print_logs || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }
  return data
}

export async function getLetterStats() {
  const supabase = requireSupabase()
  const statuses = ['pending_approval', 'printed_pending_approval', 'approved', 'rejected']
  const [total, ...counts] = await Promise.all([
    supabase.from('letters').select('id', { count: 'exact', head: true }),
    ...statuses.map((status) =>
      supabase.from('letters').select('id', { count: 'exact', head: true }).eq('status', status),
    ),
  ])
  const errors = [total, ...counts].map((r) => r.error).filter(Boolean)
  if (errors.length) throw errors[0]
  const result = {
    total: total.count || 0,
    pending_approval: counts[0].count || 0,
    printed_pending_approval: counts[1].count || 0,
    approved: counts[2].count || 0,
    rejected: counts[3].count || 0,
  }
  result.unchecked = result.pending_approval + result.printed_pending_approval
  return result
}

export async function createLetter(payload) {
  return invokeFunction('create-letter', payload)
}

export async function approveLetter({ letterId, note }) {
  return invokeFunction('approve-letter', { letterId, note })
}

export async function rejectLetter({ letterId, reason }) {
  return invokeFunction('reject-letter', { letterId, reason })
}

export async function getDocumentUrl({ versionId, kind = 'pdf' }) {
  const supabase = requireSupabase()
  try {
    return await invokeFunction('get-document-url', { versionId, kind })
  } catch (error) {
    // Fallback aman: signed URL melalui RLS Storage bila Edge Function belum dideploy.
    const { data: version, error: versionError } = await supabase
      .from('letter_versions')
      .select('id, docx_path, pdf_path')
      .eq('id', versionId)
      .single()
    if (versionError) throw error
    const path = kind === 'docx' ? version.docx_path : version.pdf_path
    if (!path) throw new Error('Dokumen belum tersedia.')
    const { data, error: signError } = await supabase.storage.from('letters').createSignedUrl(path, 300)
    if (signError) throw signError
    return { url: data.signedUrl, expiresIn: 300 }
  }
}

export async function retryPdf(versionId) {
  return invokeFunction('convert-document', { versionId })
}

export async function logPrint(letterId, printType = 'reprint') {
  const supabase = requireSupabase()
  const userId = await getCurrentUserId()
  if (!userId) throw new Error('Sesi tidak valid. Silakan masuk kembali.')
  const { error } = await supabase.from('print_logs').insert({
    letter_id: letterId,
    printed_by: userId,
    print_type: printType,
  })
  if (error) throw error
}

export async function getActiveTemplate(code) {
  const supabase = requireSupabase()
  const type = LETTER_TYPES[code]
  if (!type) throw new Error('Jenis surat tidak dikenal.')
  const { data, error } = await supabase
    .from('letter_templates')
    .select('*')
    .eq('letter_type_id', type.id)
    .eq('is_active', true)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const { data: blob, error: downloadError } = await supabase.storage.from('templates').download(data.docx_path)
  if (downloadError) throw downloadError
  return { ...data, blob, buffer: new Uint8Array(await blob.arrayBuffer()) }
}

export async function getSignatureForPreview() {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('signature_versions')
    .select('*')
    .eq('is_active', true)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const { data: signed, error: signError } = await supabase.storage
    .from('signatures')
    .createSignedUrl(data.file_path, 300)
  if (signError) throw signError
  const response = await fetch(signed.signedUrl)
  if (!response.ok) throw new Error('Gagal memuat tanda tangan.')
  return { ...data, url: signed.signedUrl, buffer: new Uint8Array(await response.arrayBuffer()) }
}

export async function getUncheckedLetters(limit = 6) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('letters')
    .select(LETTER_SELECT)
    .in('status', PENDING_STATUSES)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data || []
}
