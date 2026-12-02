import { Link } from 'react-router-dom'
import { Compass, Home } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext.jsx'

export function NotFoundPage() {
  const { profile, homePath } = useAuth()

  return (
    <div className="state-page">
      <span className="state-icon" aria-hidden="true">
        <Compass size={32} />
      </span>
      <h1>Halaman tidak ditemukan</h1>
      <p>
        Alamat yang Anda buka tidak tersedia atau sudah dipindahkan. Periksa kembali tautan atau kembali ke
        halaman utama.
      </p>
      <div className="row">
        <Link to={profile ? homePath : '/login'} className="btn btn-primary">
          <Home size={16} /> {profile ? 'Ke dashboard' : 'Ke halaman masuk'}
        </Link>
      </div>
    </div>
  )
}
