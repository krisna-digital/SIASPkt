import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Crown, KeyRound, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { AuthLayout } from '../../components/layout/AuthLayout.jsx'
import { Field, Input } from '../../components/ui/Field.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { PageLoader } from '../../components/ui/primitives.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { api } from '../../services/api/index.js'

export function SetupPage() {
  const { isDemo } = useAuth()
  const [status, setStatus] = useState('checking')
  const [checkError, setCheckError] = useState('')
  const [form, setForm] = useState({ token: '', full_name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isDemo) {
      setStatus('demo')
      return
    }
    let active = true
    api
      .checkBootstrapStatus()
      .then((result) => {
        if (!active) return
        setStatus(result?.needsBootstrap ? 'available' : 'closed')
      })
      .catch((failure) => {
        if (!active) return
        setCheckError(failure?.message || 'Gagal memeriksa status aplikasi.')
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [isDemo])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!form.token.trim()) return setError('Token aktivasi wajib diisi.')
    if (form.full_name.trim().length < 3) return setError('Nama lengkap Perbekel minimal 3 karakter.')
    if (!form.email.trim()) return setError('Email wajib diisi.')
    if (form.password.length < 8) return setError('Password minimal 8 karakter.')
    if (form.password !== form.confirm) return setError('Konfirmasi password tidak sama.')

    setSubmitting(true)
    try {
      await api.bootstrapPerbekel({
        token: form.token.trim(),
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      })
      setStatus('done')
    } catch (submitError) {
      setError(submitError?.message || 'Aktivasi gagal. Periksa token dan coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  if (status === 'checking') {
    return (
      <AuthLayout>
        <PageLoader label="Memeriksa status aplikasi…" />
      </AuthLayout>
    )
  }

  if (status === 'demo') {
    return (
      <AuthLayout heroTitle={<>Mode demo <em>sudah siap.</em></>}>
        <h1>Aktivasi tidak diperlukan</h1>
        <p className="auth-sub">Mode demo menggunakan data contoh lokal dan tidak memerlukan akun Perbekel.</p>
        <div className="alert alert-info" style={{ marginBottom: 18 }}>
          <AlertCircle size={17} className="icon" />
          <div>Kembali ke halaman masuk lalu pilih salah satu tombol demo.</div>
        </div>
        <Link to="/login" className="btn btn-primary btn-block">
          Kembali ke halaman masuk
        </Link>
      </AuthLayout>
    )
  }

  if (status === 'closed') {
    return (
      <AuthLayout heroTitle={<>Aplikasi <em>sudah aktif.</em></>}>
        <h1>Aktivasi sudah selesai</h1>
        <p className="auth-sub">Akun Perbekel sudah tersedia. Silakan masuk menggunakan akun yang telah dibuat.</p>
        <div className="alert alert-success" style={{ marginBottom: 18 }}>
          <CheckCircle2 size={18} className="icon" />
          <div>
            <div className="alert-title">Tidak perlu aktivasi ulang</div>
            Proses aktivasi hanya dapat dilakukan satu kali.
          </div>
        </div>
        <Link to="/login" className="btn btn-primary btn-block">
          Masuk ke aplikasi
        </Link>
      </AuthLayout>
    )
  }

  if (status === 'done') {
    return (
      <AuthLayout heroTitle={<>Akun Perbekel <em>berhasil dibuat.</em></>}>
        <h1>Aktivasi berhasil</h1>
        <p className="auth-sub">Gunakan email dan password yang baru Anda buat untuk masuk sebagai Perbekel.</p>
        <div className="alert alert-success" style={{ marginBottom: 18 }}>
          <ShieldCheck size={18} className="icon" />
          <div>
            <div className="alert-title">Aplikasi siap digunakan</div>
            Setelah masuk, unggah tanda tangan PNG dan periksa template surat pada menu administrasi.
          </div>
        </div>
        <Link to="/login" className="btn btn-primary btn-block">
          Masuk sebagai Perbekel
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      heroTitle={
        <>
          Aktifkan SIAS <em>Desa Pekutatan.</em>
        </>
      }
      heroText="Aktivasi hanya dilakukan satu kali untuk membuat akun Perbekel pertama. Token aktivasi tersimpan aman di server."
      points={[
        { icon: Crown, text: 'Akun Perbekel pertama dengan hak persetujuan penuh.' },
        { icon: LockKeyhole, text: 'Token aktivasi tidak disimpan di dalam kode aplikasi.' },
        { icon: ShieldCheck, text: 'Tidak ada pendaftaran publik setelah aktivasi.' },
      ]}
    >
      <h1>Aktivasi aplikasi</h1>
      <p className="auth-sub">Masukkan token aktivasi dari pengelola sistem, lalu lengkapi data akun Perbekel.</p>

      {status === 'error' ? (
        <div className="alert alert-warning" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} className="icon" />
          <div>
            <div className="alert-title">Pemeriksaan status gagal</div>
            {checkError} Pastikan Edge Function <span className="mono">bootstrap-perbekel</span> sudah dideploy.
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }} role="alert">
          <AlertCircle size={17} className="icon" />
          <div>{error}</div>
        </div>
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <Field label="Token aktivasi" htmlFor="setup-token" required hint="Minimal 32 karakter, diberikan oleh pengelola sistem.">
          <div className="input-icon-wrap">
            <KeyRound size={16} className="icon" />
            <Input
              id="setup-token"
              type="password"
              autoComplete="off"
              value={form.token}
              onChange={(event) => update('token', event.target.value)}
              disabled={submitting}
              autoFocus
            />
          </div>
        </Field>

        <Field label="Nama lengkap Perbekel" htmlFor="setup-name" required>
          <div className="input-icon-wrap">
            <UserRound size={16} className="icon" />
            <Input
              id="setup-name"
              type="text"
              autoComplete="name"
              placeholder="Nama lengkap"
              value={form.full_name}
              onChange={(event) => update('full_name', event.target.value)}
              disabled={submitting}
            />
          </div>
        </Field>

        <Field label="Email Perbekel" htmlFor="setup-email" required>
          <div className="input-icon-wrap">
            <Mail size={16} className="icon" />
            <Input
              id="setup-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="perbekel@desapekutatan.go.id"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              disabled={submitting}
            />
          </div>
        </Field>

        <div className="form-grid-2">
          <Field label="Password" htmlFor="setup-password" required hint="Minimal 8 karakter.">
            <Input
              id="setup-password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              disabled={submitting}
            />
          </Field>
          <Field label="Ulangi password" htmlFor="setup-confirm" required>
            <Input
              id="setup-confirm"
              type="password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={(event) => update('confirm', event.target.value)}
              disabled={submitting}
            />
          </Field>
        </div>

        <Button type="submit" block size="lg" loading={submitting} icon={Crown}>
          Aktifkan akun Perbekel
        </Button>
      </form>

      <div className="auth-foot">
        Sudah diaktifkan?{' '}
        <Link to="/login" style={{ fontWeight: 600 }}>
          Masuk di sini
        </Link>
      </div>
    </AuthLayout>
  )
}
