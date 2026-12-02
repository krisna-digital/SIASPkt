import { requireSupabase } from '../supabase/client.js'
import { LETTER_TYPES } from '../../utils/constants.js'

const REPORT_SELECT = `
  id, status, issuance_method, purpose, destination, activity_name, activity_date, letter_date,
  departure_time, return_time, created_at, approved_at, rejection_reason,
  letter_type:letter_types!letters_letter_type_id_fkey(code, name),
  employee:employees!letters_employee_id_fkey(id, full_name, position, nip)
`

export async function fetchReportLetters(filters = {}) {
  const supabase = requireSupabase()
  let query = supabase.from('letters').select(REPORT_SELECT)
  if (filters.status) query = query.eq('status', filters.status)
  if (filters.type && LETTER_TYPES[filters.type]) query = query.eq('letter_type_id', LETTER_TYPES[filters.type].id)
  if (filters.employeeId) query = query.eq('employee_id', filters.employeeId)
  if (filters.dateFrom) query = query.gte('letter_date', filters.dateFrom)
  if (filters.dateTo) query = query.lte('letter_date', filters.dateTo)
  if (filters.year) {
    query = query.gte('letter_date', `${filters.year}-01-01`).lte('letter_date', `${filters.year}-12-31`)
  }
  const { data, error } = await query.order('letter_date', { ascending: true }).limit(5000)
  if (error) throw error
  return data || []
}

export function aggregateReport(letters) {
  const summary = {
    total: letters.length,
    approved: 0,
    rejected: 0,
    pending: 0,
    direct: 0,
    spt: 0,
    izin: 0,
  }
  const byMonth = new Map()
  const byEmployee = new Map()

  for (const letter of letters) {
    if (letter.status === 'approved') summary.approved += 1
    if (letter.status === 'rejected') summary.rejected += 1
    if (letter.status === 'pending_approval' || letter.status === 'printed_pending_approval') summary.pending += 1
    if (letter.issuance_method === 'direct') summary.direct += 1
    const code = letter.letter_type?.code
    if (code === 'spt') summary.spt += 1
    if (code === 'izin') summary.izin += 1

    const monthKey = (letter.letter_date || '').slice(0, 7) || 'Tidak diketahui'
    byMonth.set(monthKey, (byMonth.get(monthKey) || 0) + 1)

    const employeeName = letter.employee?.full_name || 'Tidak diketahui'
    const current = byEmployee.get(employeeName) || { name: employeeName, position: letter.employee?.position || '', total: 0, approved: 0, rejected: 0 }
    current.total += 1
    if (letter.status === 'approved') current.approved += 1
    if (letter.status === 'rejected') current.rejected += 1
    byEmployee.set(employeeName, current)
  }

  return {
    summary,
    byMonth: [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, total]) => ({ month, total })),
    byEmployee: [...byEmployee.values()].sort((a, b) => b.total - a.total),
  }
}
