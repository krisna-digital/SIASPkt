import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { PageLoader } from '../ui/primitives.jsx'

export function RequireAuth({ children }) {
  const { profile, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="app-content">
        <PageLoader label="Memuat sesi…" />
      </div>
    )
  }

  if (!profile) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}

export function RequireRole({ role, children }) {
  const { profile, loading, homePath } = useAuth()

  if (loading) {
    return (
      <div className="app-content">
        <PageLoader label="Memeriksa akses…" />
      </div>
    )
  }

  if (!profile) return <Navigate to="/login" replace />
  if (profile.role !== role) return <Navigate to={homePath} replace />

  return children
}

export function RootRedirect() {
  const { profile, loading, homePath } = useAuth()

  if (loading) {
    return (
      <div className="app-content">
        <PageLoader label="Memuat aplikasi…" />
      </div>
    )
  }

  return <Navigate to={profile ? homePath : '/login'} replace />
}
