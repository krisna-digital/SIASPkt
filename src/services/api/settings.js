import { requireSupabase } from '../supabase/client.js'
import { invokeFunction } from './client.js'
import { DEFAULT_SETTINGS } from '../../utils/constants.js'

export async function getSettings() {
  const supabase = requireSupabase()
  const { data, error } = await supabase.from('settings').select('key, value')
  if (error) throw error
  const map = {}
  for (const row of data || []) map[row.key] = row.value
  return {
    village_identity: { ...DEFAULT_SETTINGS.village_identity, ...(map.village_identity || {}) },
    letter_number_pattern: map.letter_number_pattern || DEFAULT_SETTINGS.letter_number_pattern,
    signature_enabled:
      typeof map.signature_enabled === 'boolean' ? map.signature_enabled : DEFAULT_SETTINGS.signature_enabled,
    timezone: map.timezone || DEFAULT_SETTINGS.timezone,
  }
}

export async function updateSettings(payload) {
  return invokeFunction('update-settings', payload)
}

export async function getSignatureSettings() {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('signature_versions')
    .select('*')
    .order('version', { ascending: false })
  if (error) throw error
  const active = (data || []).find((item) => item.is_active) || null
  let previewUrl = null
  if (active) {
    const { data: signed } = await supabase.storage.from('signatures').createSignedUrl(active.file_path, 300)
    previewUrl = signed?.signedUrl || null
  }
  return { versions: data || [], active, previewUrl }
}

export async function uploadSignature(file) {
  const form = new FormData()
  form.append('file', file)
  return invokeFunction('manage-signature', form)
}

export async function activateSignature(id) {
  return invokeFunction('manage-signature', { action: 'activate', id })
}

export async function setSignatureEnabled(enabled) {
  return invokeFunction('update-settings', { signature_enabled: enabled })
}
