import { requireSupabase } from '../supabase/client.js'

export async function listActivity({ page = 1, pageSize = 20, filters = {} } = {}) {
  const supabase = requireSupabase()
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  let query = supabase
    .from('activity_logs')
    .select('*, actor:profiles!activity_logs_actor_id_fkey(full_name, role)', { count: 'exact' })
  if (filters.action) query = query.eq('action', filters.action)
  if (filters.entityType) query = query.eq('entity_type', filters.entityType)
  if (filters.search) {
    const search = String(filters.search).replace(/[,%()]/g, ' ').trim().slice(0, 60)
    if (search) query = query.or(`action.ilike.%${search}%,entity_type.ilike.%${search}%`)
  }
  const { data, error, count } = await query.order('created_at', { ascending: false }).range(from, to)
  if (error) throw error
  return { items: data || [], total: count || 0, page, pageSize }
}
