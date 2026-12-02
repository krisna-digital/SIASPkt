import { DEFAULT_SETTINGS } from './constants.ts'
import { HttpError } from './errors.ts'
import { adminClient } from './supabase.ts'

export interface AppSettings {
  village_identity: Record<string, string>
  letter_number_pattern: string
  signature_enabled: boolean
  timezone: string
}

export async function loadSettings(): Promise<AppSettings> {
  const { data, error } = await adminClient().from('settings').select('key, value')
  if (error) {
    throw new HttpError('Gagal memuat pengaturan aplikasi.', 500)
  }

  const map = new Map<string, unknown>((data || []).map((row) => [row.key, row.value]))
  const identity = map.get('village_identity')

  return {
    village_identity: {
      ...DEFAULT_SETTINGS.village_identity,
      ...(identity && typeof identity === 'object' ? (identity as Record<string, string>) : {}),
    },
    letter_number_pattern:
      typeof map.get('letter_number_pattern') === 'string'
        ? (map.get('letter_number_pattern') as string)
        : DEFAULT_SETTINGS.letter_number_pattern,
    signature_enabled:
      typeof map.get('signature_enabled') === 'boolean'
        ? (map.get('signature_enabled') as boolean)
        : DEFAULT_SETTINGS.signature_enabled,
    timezone:
      typeof map.get('timezone') === 'string'
        ? (map.get('timezone') as string)
        : DEFAULT_SETTINGS.timezone,
  }
}
