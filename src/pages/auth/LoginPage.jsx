import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Crown, Eye, EyeOff, LogIn, Mail, UserRound } from 'lucide-react'
import { AuthLayout } from '../../components/layout/AuthLayout.jsx'
import { Field, Input } from '../../components/ui/Field.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { supabaseConfigured } from '../../config/env.js'

export function LoginPage() {
  const { login, loginDemo, profile, loading, isDemo, authError } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!loading && profile) {
      navigate(profile.role === 'perbekel' ? '/perbekel' : '/staff', { replace: true })
    }
  }, [loading, profile, navigate])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi.')
      return
    }
    setSubmitting(true)
    try {
      const nextProfile = await login(email, password)
      toast.success(`Selamat datang, ${nextProfile.employee?.full_name || nextProfile.full_name}.`)
      navigate(nextProfile.role === 'perbekel' ? '/perbekel' : '/staff', { replace: true })
    } catch (submitError) {
      setError(submitError?.message || 'Gagal masuk. Periksa email dan password Anda.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDemo(role) {
    setError('')
    setSubmitting(true)
    try {
      const nextProfile = await loginDemo(role)
      toast.success(`Masuk mode demo sebagai ${role === 'perbekel' ? 'Perbekel' : 'Staf'}.`)
      navigate(role === 'perbekel' ? '/perbekel' : '/staff', { replace: true })
      return nextProfile
    } catch (demoError) {
      setError(demoError?.message || 'Gagal membuka mode demo.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1>Masuk ke akun Anda</h1>
      <p className="auth-sub">Gunakan akun pegawai yang diberikan oleh Perbekel. Tidak ada pendaftaran publik.</p>

      {isDemo ? (
        <div className="demo-panel">
          <div className="demo-panel-title">
            <Crown size={14} /> Mode demo aktif
          </div>
          <p>
            Tampilan dan alur dapat dicoba tanpa Supabase. Data contoh disimpan di peramban ini dan tidak
            dikirim ke mana pun.
          </p>
          <div className="demo-buttons">
            <Button
              size="sm"
              variant="secondary"
              icon={Crown}
              onClick={() => handleDemo('perbekel')}
              disabled={submitting}
            >
              Masuk Perbekel
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={UserRound}
              onClick={() => handleDemo('staff')}
              disabled={submitting}
            >
              Masuk Staf
            </Button>
          </div>
        </div>
      ) : null}

      {!isDemo && !supabaseConfigured ? (
        <div className="alert alert-warning" style={{ marginBottom: 18 }}>
          <AlertCircle size={17} className="icon" />
          <div>
            <div className="alert-title">Supabase belum dikonfigurasi</div>
            Lengkapi <span className="mono">VITE_SUPABASE_URL</span> dan{' '}
            <span className="mono">VITE_SUPABASE_ANON_KEY</span> pada berkas <span className="mono">.env.local</span>,
            lalu jalankan ulang aplikasi.
          </div>
        </div>
      ) : null}

      {error || (authError && !profile) ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }} role="alert">
          <AlertCircle size={17} className="icon" />
          <div>{error || authError}</div>
        </div>
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <Field label="Email" htmlFor="login-email" required>
          <div className="input-icon-wrap">
            <Mail size={16} className="icon" />
            <Input
              id="login-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="nama@desapekutatan.go.id"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              invalid={Boolean(error)}
              disabled={submitting}
              autoFocus
            />
          </div>
        </Field>

        <Field label="Password" htmlFor="login-password" required>
          <div className="input-icon-wrap">
            <svg
              className="icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Masukkan password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              invalid={Boolean(error)}
              disabled={submitting}
              style={{ paddingRight: 46 }}
            />
            <span className="input-suffix">
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </div>
        </Field>

        <div className="auth-links">
          <Link to="/lupa-password">Lupa password?</Link>
          <span className="text-faint text-xs">Akses khusus pegawai desa</span>
        </div>

        <Button type="submit" block size="lg" icon={LogIn} loading={submitting} disabled={!isDemo && !supabaseConfigured}>
          Masuk
        </Button>
      </form>

      <div className="auth-foot">
        Belum ada akun Perbekel?{' '}
        <Link to="/setup" style={{ fontWeight: 600 }}>
          Aktifkan aplikasi
        </Link>
        <br />
        SIAS Desa Pekutatan · Pemerintah Kabupaten Jembrana
      </div>
    </AuthLayout>
  )
}
