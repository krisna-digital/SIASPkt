const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

const placeholder = /YOUR-PROJECT|YOUR_SUPABASE|example\.supabase\.co/i

export const env = {
  supabaseUrl: rawUrl,
  supabaseAnonKey: rawKey,
  appName: import.meta.env.VITE_APP_NAME || 'SIAS Desa Pekutatan',
  appOrigin: import.meta.env.VITE_APP_ORIGIN || window.location.origin,
  demoMode: String(import.meta.env.VITE_DEMO_MODE || 'false').toLowerCase() === 'true',
  isDev: import.meta.env.DEV,
}

export const supabaseConfigured =
  Boolean(rawUrl && rawKey) && !placeholder.test(rawUrl) && !placeholder.test(rawKey)

export const canRun = supabaseConfigured || env.demoMode
