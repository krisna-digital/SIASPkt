import { requireSupabase } from '../supabase/client.js'
import { invokeFunction } from './client.js'

const EMPLOYEE_SELECT = `
  id, auth_user_id, full_name, username, role, employee_id, is_active, created_at, updated_at,
  employee:employees!profiles_employee_id_fkey(id, full_name, position, nip, address, is_active, created_at)
`

export async function listEmployees() {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select(EMPLOYEE_SELECT)
    .eq('role', 'staff')
    .order('full_name', { ascending: true })
  if (error) throw error
  return data || []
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
  return invokeFunction('manage-employee', { action: 'create', ...payload })
}

export async function updateEmployee(payload) {
  return invokeFunction('manage-employee', { action: 'update', ...payload })
}

export async function setEmployeeActive(profileId, active) {
  return invokeFunction('manage-employee', {
    action: active ? 'activate' : 'deactivate',
    id: profileId,
  })
}

export async function resetEmployeePassword(profileId, password) {
  return invokeFunction('manage-employee', {
    action: 'reset_password',
    id: profileId,
    password,
  })
}
