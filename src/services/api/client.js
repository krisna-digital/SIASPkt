import { requireSupabase } from '../supabase/client.js'
import { extractFunctionError } from '../../utils/errors.js'

export async function invokeFunction(name, body, options = {}) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.functions.invoke(name, { body, ...options })
  if (error) throw await extractFunctionError(error)
  if (data && data.error) throw new Error(data.error)
  return data
}

export async function getCurrentUserId() {
  const supabase = requireSupabase()
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  return data.user?.id || null
}
