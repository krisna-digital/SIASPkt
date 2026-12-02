import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api/index.js'
import { useAuth } from './AuthContext.jsx'
import { DEFAULT_SETTINGS } from '../utils/constants.js'
import { formatLetterNumber } from '../utils/date.js'

const SettingsContext = createContext(null)

export function SettingsProvider({ children }) {
  const { profile } = useAuth()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!profile) {
      setSettings(DEFAULT_SETTINGS)
      setLoading(false)
      return DEFAULT_SETTINGS
    }
    setLoading(true)
    try {
      const next = await api.getSettings()
      setSettings(next)
      return next
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('Gagal memuat pengaturan, memakai nilai bawaan:', error?.message)
      }
      setSettings(DEFAULT_SETTINGS)
      return DEFAULT_SETTINGS
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => {
    refresh()
  }, [refresh])

  const value = useMemo(
    () => ({
      settings,
      loading,
      refresh,
      setSettings,
      numberPreview: formatLetterNumber(settings.letter_number_pattern),
    }),
    [settings, loading, refresh],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings harus dipakai di dalam SettingsProvider.')
  return context
}
