import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react'
import { AuthLayout } from '../../components/layout/AuthLayout.jsx'
import { Field, Input } from '../../components/ui/Field.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { PageLoader } from '../../components/ui/primitives.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { api } from '../../services/api/index.js'

export function ResetPasswordPage() {
  const { isDemo } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [checking, setChecking] = useState(true)
  const [ready, setReady] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (isDemo) {
      setChecking(false)
      return undefined
    }
    let active = true
    let subscription = null
    let timer = null

    async function check() {
      try {
        const session = await api.getSession()
        if (active && session) setReady(true)
      } catch {
        // tautan mungkin tidak valid
      } finally {
        if (active) {
          timer = window.setTimeout(() => setChecking(false), 1200)
        }
      }
    }

    check()

    try {
      const result = api.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY' || (session && event === 'SIGNED_IN')) {
          if (active) {
            setReady(true)
            setChecking(false)
          }
        }
      })
      subscription = result?.data?.subscription || null
    } catch {
      // abaikan
    }

    return () => {
      active = false
      if (timer) window.clearTimeout(timer)
      subscription?.unsubscribe?.()
    }
  }, [isDemo])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }
    if (password !== confirm) {
      setError('Konfirmasi password tidak sama.')
      return
    }
    setSubmitting(true)
    try {
      await api.updatePassword(password)
      setDone(true)
      toast.success('Password berhasil diperbarui.')
      try {
        await api.signOut()
      } catch {
        // abaikan
      }
    } catch (submitError) {
      setError(submitError?.message || 'Gagal memperbarui password.')
    } finally {
      setSubmitting(false)
    }
  }

  if (isDemo) {
    return (
      <AuthLayout
        heroTitle={
          <>
            Atur ulang password <em>dengan aman.</em>
          </>
        }
        heroText="Fitur reset password memerlukan Supabase Auth dan email terdaftar."
      >
        <h1>Reset password</h1>
        <p className="auth-sub">Mode demo tidak menggunakan password.</p>
        <div className="alert alert-info" style={{ marginBottom: 18 }}>
          <AlertCircle size={17} className="icon" />
          <div>Gunakan tombol masuk demo di halaman login untuk mencoba aplikasi.</div>
        </div>
        <Link to="/login" className="btn btn-primary btn-block">
          Kembali ke halaman masuk
        </Link>
      </AuthLayout>
    )
  }

  if (checking) {
    return (
      <AuthLayout>
        <PageLoader label="Memeriksa tautan reset…" />
      </AuthLayout>
    )
  }

  if (!ready) {
    return (
      <AuthLayout
        heroTitle={
          <>
            Tautan tidak valid <em>atau kedaluwarsa.</em>
          </>
        }
      >
        <h1>Tautan reset tidak valid</h1>
        <p className="auth-sub">
          Tautan reset password hanya dapat digunakan sekali dan memiliki masa berlaku. Silakan minta tautan
          baru.
        </p>
        <div className="stack">
          <Link to="/lupa-password" className="btn btn-primary btn-block">
            Minta tautan baru
          </Link>
          <Link to="/login" className="btn btn-ghost btn-block">
            Kembali ke halaman masuk
          </Link>
        </div>
      </AuthLayout>
    )
  }

  if (done) {
    return (
      <AuthLayout heroTitle={<>Password baru <em>siap digunakan.</em></>}>
        <h1>Password diperbarui</h1>
        <p className="auth-sub">Silakan masuk kembali menggunakan password baru Anda.</p>
        <div className="alert alert-success" style={{ marginBottom: 18 }}>
          <CheckCircle2 size={18} className="icon" />
          <div>
            <div className="alert-title">Berhasil</div>
            Password akun Anda telah diganti.
          </div>
        </div>
        <Button block size="lg" onClick={() => navigate('/login', { replace: true })}>
          Masuk sekarang
        </Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      heroTitle={
        <>
          Buat password baru <em>yang kuat.</em>
        </>
      }
      heroText="Gunakan minimal 8 karakter. Disarankan kombinasi huruf besar, huruf kecil, angka, dan simbol."
    >
      <h1>Password baru</h1>
      <p className="auth-sub">Masukkan password baru untuk akun Anda.</p>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="alert alert-danger" role="alert">
            <AlertCircle size={17} className="icon" />
            <div>{error}</div>
          </div>
        ) : null}
        <Field label="Password baru" htmlFor="new-password" required hint="Minimal 8 karakter.">
          <div className="input-icon-wrap">
            <KeyRound size={16} className="icon" />
            <Input
              id="new-password"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              style={{ paddingRight: 46 }}
              autoFocus
            />
            <span className="input-suffix">
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setShow((value) => !value)}
                aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </div>
        </Field>
        <Field label="Ulangi password baru" htmlFor="confirm-password" required>
          <div className="input-icon-wrap">
            <KeyRound size={16} className="icon" />
            <Input
              id="confirm-password"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </div>
        </Field>
        <Button type="submit" block size="lg" loading={submitting}>
          Simpan password baru
        </Button>
      </form>
    </AuthLayout>
  )
}
