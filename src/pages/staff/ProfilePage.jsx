import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { PageHeader, Badge } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Input } from '../../components/ui/Field.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { api } from '../../services/api/index.js'
import { resetDemoData } from '../../services/demo/demoApi.js'
import { useReveal } from '../../lib/animations.js'
import { formatDateShort } from '../../utils/date.js'

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function ProfilePage() {
  const { profile, isDemo, refreshProfile } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const revealRef = useReveal([])

  const name = profile?.employee?.full_name || profile?.full_name || 'Pegawai'
  const position = profile?.employee?.position || 'Staf Desa'
  const nip = profile?.employee?.nip
  const address = profile?.employee?.address

  async function handleChangePassword(event) {
    event.preventDefault()
    setError('')
    if (newPassword.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak sama.')
      return
    }
    if (newPassword === currentPassword) {
      setError('Password baru harus berbeda dari password saat ini.')
      return
    }
    setSaving(true)
    try {
      await api.changeOwnPassword(currentPassword, newPassword)
      toast.success(isDemo ? 'Perubahan password disimulasikan pada mode demo.' : 'Password berhasil diperbarui.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (failure) {
      setError(failure?.message || 'Gagal memperbarui password.')
    } finally {
      setSaving(false)
    }
  }

  async function handleResetDemo() {
    const ok = await confirm({
      title: 'Atur ulang data demo?',
      message: 'Seluruh perubahan pada mode demo akan dihapus dan data contoh dimuat ulang.',
      confirmLabel: 'Atur ulang',
      tone: 'danger',
    })
    if (!ok) return
    setResetting(true)
    try {
      resetDemoData()
      await refreshProfile()
      toast.success('Data demo berhasil diatur ulang.')
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengatur ulang data demo.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Akun"
        title="Profil & Password"
        description="Periksa data pegawai Anda dan perbarui password akun."
      />

      <div className="profile-grid">
        <div className="stack">
          <section className="card card-flush" data-reveal>
            <div className="profile-hero">
              <span className="avatar" aria-hidden="true">
                {initials(name)}
              </span>
              <div className="grow" style={{ minWidth: 0 }}>
                <h2>{name}</h2>
                <p>{position}</p>
                <Badge tone="neutral">
                  <ShieldCheck size={12} /> {isDemo ? 'Sesi demo' : 'Akun staf'}
                </Badge>
              </div>
            </div>
            <div className="card-body">
              <div className="info-grid">
                <div className="info-row">
                  <span className="info-label">Nama lengkap</span>
                  <span className="info-value strong">{name}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Jabatan</span>
                  <span className="info-value">{position}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">NIP</span>
                  <span className="info-value">{nip || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Username</span>
                  <span className="info-value">{profile?.username || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Alamat</span>
                  <span className="info-value">{address || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Terdaftar</span>
                  <span className="info-value">{formatDateShort(profile?.created_at)}</span>
                </div>
              </div>
              <div className="alert alert-info" style={{ marginTop: 14 }}>
                <Lock size={15} className="icon" />
                <div>
                  Data pegawai hanya dapat diubah oleh Perbekel. Hubungi Perbekel bila ada data yang perlu
                  diperbaiki.
                </div>
              </div>
            </div>
          </section>

          {isDemo ? (
            <section className="card" data-reveal>
              <div className="card-body">
                <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
                  <span className="stat-icon gold" aria-hidden="true">
                    <RefreshCw size={17} />
                  </span>
                  <div className="grow">
                    <h3 style={{ fontSize: '0.9375rem' }}>Data mode demo</h3>
                    <p className="text-sm text-muted" style={{ marginTop: 3 }}>
                      Atur ulang data contoh bila ingin mencoba alur dari awal.
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" icon={RefreshCw} loading={resetting} onClick={handleResetDemo}>
                    Reset
                  </Button>
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <section className="card" data-reveal>
          <div className="card-header">
            <div>
              <h2>Ubah password</h2>
              <p className="sub">Gunakan password yang kuat dan tidak dipakai di tempat lain.</p>
            </div>
            <KeyRound size={18} className="text-faint" aria-hidden="true" />
          </div>
          <form className="card-body stack" onSubmit={handleChangePassword} noValidate>
            {error ? (
              <div className="alert alert-danger" role="alert">
                <AlertCircle size={15} className="icon" />
                <div>{error}</div>
              </div>
            ) : null}

            <Field label="Password saat ini" htmlFor="current-password" required>
              <div className="input-icon-wrap">
                <KeyRound size={16} className="icon" />
                <Input
                  id="current-password"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  style={{ paddingRight: 46 }}
                  disabled={saving}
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

            <Field label="Password baru" htmlFor="new-password" required hint="Minimal 8 karakter.">
              <Input
                id="new-password"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Ulangi password baru" htmlFor="confirm-new-password" required>
              <Input
                id="confirm-new-password"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={saving}
              />
            </Field>

            <Button type="submit" icon={CheckCircle2} loading={saving} block>
              Simpan password baru
            </Button>

            <div className="alert alert-warning">
              <AlertCircle size={15} className="icon" />
              <div>Setelah password berubah, gunakan password baru pada saat masuk berikutnya.</div>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
