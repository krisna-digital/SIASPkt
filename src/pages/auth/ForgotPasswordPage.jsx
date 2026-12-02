import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Mail, MailCheck } from 'lucide-react'
import { AuthLayout } from '../../components/layout/AuthLayout.jsx'
import { Field, Input } from '../../components/ui/Field.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { api } from '../../services/api/index.js'
import { useAuth } from '../../contexts/AuthContext.jsx'

export function ForgotPasswordPage() {
  const { isDemo } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!email.trim()) {
      setError('Masukkan email akun Anda.')
      return
    }
    setSubmitting(true)
    try {
      await api.sendPasswordReset(email)
      setSent(true)
    } catch (submitError) {
      setError(submitError?.message || 'Gagal mengirim tautan reset password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      heroTitle={
        <>
          Pulihkan akses akun <em>dengan aman.</em>
        </>
      }
      heroText="Tautan reset password dikirim ke email terdaftar. Hubungi Perbekel bila email akun Anda berubah."
    >
      <h1>Lupa password</h1>
      <p className="auth-sub">Masukkan email akun. Kami akan mengirim tautan untuk membuat password baru.</p>

      {isDemo ? (
        <div className="alert alert-info" style={{ marginBottom: 18 }}>
          <AlertCircle size={17} className="icon" />
          <div>
            <div className="alert-title">Mode demo</div>
            Pengiriman email tidak aktif pada mode demo. Gunakan tombol masuk demo di halaman login.
          </div>
        </div>
      ) : null}

      {sent ? (
        <div className="stack">
          <div className="alert alert-success">
            <MailCheck size={18} className="icon" />
            <div>
              <div className="alert-title">Tautan telah dikirim</div>
              Periksa kotak masuk <strong>{email}</strong> dan folder spam. Tautan berlaku terbatas sesuai
              pengaturan Supabase.
            </div>
          </div>
          <Link to="/login" className="btn btn-secondary btn-block">
            <ArrowLeft size={16} /> Kembali ke halaman masuk
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {error ? (
            <div className="alert alert-danger" role="alert">
              <AlertCircle size={17} className="icon" />
              <div>{error}</div>
            </div>
          ) : null}
          <Field label="Email akun" htmlFor="forgot-email" required>
            <div className="input-icon-wrap">
              <Mail size={16} className="icon" />
              <Input
                id="forgot-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="nama@desapekutatan.go.id"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting}
                autoFocus
              />
            </div>
          </Field>
          <Button type="submit" block size="lg" loading={submitting} disabled={isDemo}>
            Kirim tautan reset
          </Button>
          <Link to="/login" className="btn btn-ghost btn-block">
            <ArrowLeft size={16} /> Kembali
          </Link>
        </form>
      )}
    </AuthLayout>
  )
}
