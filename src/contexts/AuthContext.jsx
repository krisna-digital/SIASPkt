import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api, isDemo } from '../services/api/index.js'
import { supabase } from '../services/supabase/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true

    if (isDemo) {
      const session = api.getDemoSession()
      setProfile(session?.profile || null)
      setUser(session ? { id: session.profile.id } : null)
      setLoading(false)
      return () => {
        mounted.current = false
      }
    }

    let subscription = null

    async function init() {
      try {
        const session = await api.getSession()
        if (!mounted.current) return
        if (!session) {
          setLoading(false)
          return
        }
        const nextProfile = await api.fetchProfile(session.user.id)
        if (!mounted.current) return
        if (!nextProfile || !nextProfile.is_active) {
          await api.signOut()
          setAuthError('Akun tidak aktif atau profil tidak ditemukan. Hubungi Perbekel.')
          setLoading(false)
          return
        }
        setUser(session.user)
        setProfile(nextProfile)
      } catch (error) {
        if (mounted.current) setAuthError(error?.message || 'Gagal memuat sesi.')
      } finally {
        if (mounted.current) setLoading(false)
      }
    }

    init()

    if (supabase) {
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_OUT') {
          setProfile(null)
          setUser(null)
          return
        }
        if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED')) {
          try {
            const nextProfile = await api.fetchProfile(session.user.id)
            if (mounted.current && nextProfile?.is_active) {
              setProfile(nextProfile)
              setUser(session.user)
              setAuthError(null)
            }
          } catch {
            // Biarkan sesi berjalan; halaman akan menampilkan galat bila perlu.
          }
        }
      })
      subscription = data.subscription
    }

    return () => {
      mounted.current = false
      subscription?.unsubscribe()
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const result = await api.signIn(email, password)
    setProfile(result.profile)
    setUser(result.user)
    setAuthError(null)
    return result.profile
  }, [])

  const loginDemo = useCallback(async (role) => {
    const result = api.demoSignIn(role)
    setProfile(result.profile)
    setUser({ id: result.profile.id })
    setAuthError(null)
    return result.profile
  }, [])

  const logout = useCallback(async () => {
    try {
      if (isDemo) api.demoSignOut()
      else await api.signOut()
    } finally {
      setProfile(null)
      setUser(null)
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (isDemo) {
      const session = api.getDemoSession()
      if (session) setProfile(session.profile)
      return session?.profile || null
    }
    let currentUser = user
    if (!currentUser) {
      const session = await api.getSession()
      currentUser = session?.user || null
    }
    if (!currentUser) return null
    const nextProfile = await api.fetchProfile(currentUser.id)
    if (nextProfile) setProfile(nextProfile)
    return nextProfile
  }, [user])

  const updateProfileLocal = useCallback((patch) => {
    setProfile((current) => (current ? { ...current, ...patch } : current))
  }, [])

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      authError,
      isDemo,
      isPerbekel: profile?.role === 'perbekel',
      isStaff: profile?.role === 'staff',
      homePath: profile?.role === 'perbekel' ? '/perbekel' : '/staff',
      login,
      loginDemo,
      logout,
      refreshProfile,
      updateProfileLocal,
    }),
    [user, profile, loading, authError, login, loginDemo, logout, refreshProfile, updateProfileLocal],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider.')
  return context
}
