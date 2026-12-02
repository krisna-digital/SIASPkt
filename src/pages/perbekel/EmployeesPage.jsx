import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  Search,
  ShieldOff,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react'
import { PageHeader, Badge, EmptyState, PageLoader } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Input, SearchInput, Textarea } from '../../components/ui/Field.jsx'
import { Modal } from '../../components/ui/Modal.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { api } from '../../services/api/index.js'
import { validateEmployee } from '../../utils/validation.js'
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

const EMPTY_FORM = { full_name: '', position: '', nip: '', address: '', email: '', password: '' }

export function EmployeesPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetting, setResetting] = useState(false)
  const revealRef = useReveal([loading])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.listEmployees()
      setItems(data)
    } catch (failure) {
      setError(failure?.message || 'Gagal memuat data pegawai.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((profile) => {
      if (!showInactive && !profile.is_active) return false
      if (!q) return true
      return [profile.employee?.full_name, profile.full_name, profile.employee?.position, profile.employee?.nip]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(q))
    })
  }, [items, search, showInactive])

  const activeCount = items.filter((item) => item.is_active).length

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormErrors({})
    setFormOpen(true)
  }

  function openEdit(profile) {
    setEditing(profile)
    setForm({
      full_name: profile.employee?.full_name || profile.full_name || '',
      position: profile.employee?.position || '',
      nip: profile.employee?.nip || '',
      address: profile.employee?.address || '',
      email: '',
      password: '',
    })
    setFormErrors({})
    setFormOpen(true)
  }

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    if (formErrors[field]) {
      setFormErrors((current) => {
        const next = { ...current }
        delete next[field]
        return next
      })
    }
  }

  async function handleSave() {
    const validation = validateEmployee(form, { requirePassword: !editing })
    if (!validation.success) {
      setFormErrors(validation.errors)
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await api.updateEmployee({
          id: editing.id,
          full_name: form.full_name.trim(),
          position: form.position.trim(),
          nip: form.nip.trim() || null,
          address: form.address.trim() || null,
        })
        toast.success('Data pegawai diperbarui.')
      } else {
        await api.createEmployee({
          full_name: form.full_name.trim(),
          position: form.position.trim(),
          nip: form.nip.trim() || null,
          address: form.address.trim() || null,
          email: form.email.trim().toLowerCase(),
          password: form.password,
        })
        toast.success('Akun pegawai berhasil dibuat.')
      }
      setFormOpen(false)
      await load()
    } catch (failure) {
      toast.error(failure?.message || 'Gagal menyimpan data pegawai.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(profile) {
    const active = !profile.is_active
    const ok = await confirm({
      title: active ? 'Aktifkan pegawai?' : 'Nonaktifkan pegawai?',
      message: active
        ? `${profile.employee?.full_name || profile.full_name} dapat kembali masuk dan membuat surat.`
        : `${profile.employee?.full_name || profile.full_name} tidak dapat masuk sampai diaktifkan kembali. Surat lama tetap tersimpan.`,
      confirmLabel: active ? 'Aktifkan' : 'Nonaktifkan',
      tone: active ? 'primary' : 'danger',
    })
    if (!ok) return
    setBusyId(profile.id)
    try {
      await api.setEmployeeActive(profile.id, active)
      toast.success(active ? 'Pegawai diaktifkan.' : 'Pegawai dinonaktifkan.')
      await load()
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengubah status pegawai.')
    } finally {
      setBusyId(null)
    }
  }

  function openReset(profile) {
    setResetTarget(profile)
    setResetPassword('')
    setResetError('')
  }

  async function handleReset() {
    if (resetPassword.length < 8) {
      setResetError('Password baru minimal 8 karakter.')
      return
    }
    setResetting(true)
    try {
      await api.resetEmployeePassword(resetTarget.id, resetPassword)
      toast.success('Password pegawai berhasil diatur ulang. Sampaikan password baru secara aman.')
      setResetTarget(null)
      setResetPassword('')
    } catch (failure) {
      setResetError(failure?.message || 'Gagal mengatur ulang password.')
    } finally {
      setResetting(false)
    }
  }

  if (loading && !items.length) {
    return (
      <div ref={revealRef}>
        <PageHeader eyebrow="Administrasi" title="Manajemen Pegawai" description="Kelola akun staf desa." />
        <PageLoader label="Memuat data pegawai…" />
      </div>
    )
  }

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Administrasi"
        title="Manajemen Pegawai"
        description="Buat dan kelola akun staf desa. Tidak ada pendaftaran publik — akun hanya dibuat oleh Perbekel."
        actions={
          <Button icon={Plus} onClick={openCreate}>
            Tambah Pegawai
          </Button>
        }
      >
        <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
          <Badge tone="primary" dot>
            {activeCount} akun aktif
          </Badge>
          <Badge tone="neutral">{items.length} total akun</Badge>
        </div>
      </PageHeader>

      {error ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} className="icon" />
          <div>{error}</div>
        </div>
      ) : null}

      <div className="card" data-reveal style={{ marginBottom: 16 }}>
        <div className="card-body-tight">
          <div className="employee-toolbar">
            <SearchInput value={search} onChange={setSearch} placeholder="Cari nama, jabatan, atau NIP…" />
            <label className="check" style={{ minHeight: 44 }}>
              <input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} />
              <span>Tampilkan akun nonaktif</span>
            </label>
          </div>
        </div>
      </div>

      {filtered.length ? (
        <div className="employee-grid">
          {filtered.map((profile) => {
            const name = profile.employee?.full_name || profile.full_name
            return (
              <div key={profile.id} className={`employee-card${profile.is_active ? '' : ' inactive'}`} data-reveal>
                <span className="avatar" aria-hidden="true">
                  {initials(name)}
                </span>
                <div className="employee-info">
                  <strong title={name}>{name}</strong>
                  <span className="position">{profile.employee?.position || 'Staf Desa'}</span>
                  {profile.employee?.nip ? <span className="nip">NIP {profile.employee.nip}</span> : null}
                  <div className="row wrap" style={{ gap: 6, marginTop: 7 }}>
                    {profile.is_active ? (
                      <Badge tone="success" dot>
                        Aktif
                      </Badge>
                    ) : (
                      <Badge tone="neutral" dot>
                        Nonaktif
                      </Badge>
                    )}
                    <span className="text-xs text-faint">Dibuat {formatDateShort(profile.created_at)}</span>
                  </div>
                </div>
                <div className="employee-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    onClick={() => openEdit(profile)}
                    aria-label={`Ubah data ${name}`}
                    title="Ubah data"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    onClick={() => openReset(profile)}
                    aria-label={`Atur ulang password ${name}`}
                    title="Atur ulang password"
                  >
                    <KeyRound size={15} />
                  </button>
                  <button
                    type="button"
                    className={`btn btn-ghost btn-icon btn-sm${profile.is_active ? '' : ' text-success'}`}
                    onClick={() => toggleActive(profile)}
                    disabled={busyId === profile.id}
                    aria-label={profile.is_active ? `Nonaktifkan ${name}` : `Aktifkan ${name}`}
                    title={profile.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  >
                    {busyId === profile.id ? (
                      <span className="spinner spinner-sm" />
                    ) : profile.is_active ? (
                      <UserX size={15} />
                    ) : (
                      <UserCheck size={15} />
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="card" data-reveal>
          <EmptyState
            icon={search ? Search : Users}
            title={search ? 'Pegawai tidak ditemukan' : 'Belum ada pegawai'}
            description={
              search
                ? 'Coba kata kunci lain atau tampilkan akun nonaktif.'
                : 'Tambahkan akun staf desa agar mereka dapat membuat surat.'
            }
            action={
              !search ? (
                <Button icon={UserPlus} onClick={openCreate}>
                  Tambah pegawai pertama
                </Button>
              ) : null
            }
          />
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => (saving ? null : setFormOpen(false))}
        title={editing ? 'Ubah data pegawai' : 'Tambah pegawai baru'}
        description={
          editing
            ? 'Perbarui identitas pegawai. Email akun tidak diubah dari sini.'
            : 'Akun dibuat langsung oleh Perbekel. Tidak ada pendaftaran publik.'
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button icon={editing ? CheckCircle2 : UserPlus} loading={saving} onClick={handleSave}>
              {editing ? 'Simpan perubahan' : 'Buat akun'}
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Nama lengkap" htmlFor="emp-name" required error={formErrors.full_name}>
            <Input
              id="emp-name"
              value={form.full_name}
              onChange={(event) => update('full_name', event.target.value)}
              placeholder="Nama lengkap pegawai"
              invalid={Boolean(formErrors.full_name)}
              maxLength={120}
              data-autofocus
            />
          </Field>
          <div className="form-grid-2">
            <Field label="Jabatan" htmlFor="emp-position" required error={formErrors.position}>
              <Input
                id="emp-position"
                value={form.position}
                onChange={(event) => update('position', event.target.value)}
                placeholder="Contoh: Staf Administrasi"
                invalid={Boolean(formErrors.position)}
                maxLength={120}
              />
            </Field>
            <Field label="NIP" htmlFor="emp-nip" error={formErrors.nip} hint="Opsional">
              <Input
                id="emp-nip"
                value={form.nip}
                onChange={(event) => update('nip', event.target.value)}
                placeholder="NIP pegawai"
                invalid={Boolean(formErrors.nip)}
                maxLength={30}
              />
            </Field>
          </div>
          <Field label="Alamat" htmlFor="emp-address" error={formErrors.address} hint="Opsional">
            <Textarea
              id="emp-address"
              rows={2}
              value={form.address}
              onChange={(event) => update('address', event.target.value)}
              placeholder="Alamat pegawai"
              maxLength={300}
            />
          </Field>

          {!editing ? (
            <>
              <hr className="divider" style={{ margin: '4px 0' }} />
              <div className="alert alert-info">
                <Mail size={15} className="icon" />
                <div>
                  Email dan password dipakai pegawai untuk masuk. Sampaikan kredensial secara langsung dan aman.
                </div>
              </div>
              <div className="form-grid-2">
                <Field label="Email akun" htmlFor="emp-email" required error={formErrors.email}>
                  <Input
                    id="emp-email"
                    type="email"
                    inputMode="email"
                    value={form.email}
                    onChange={(event) => update('email', event.target.value)}
                    placeholder="nama@desapekutatan.go.id"
                    invalid={Boolean(formErrors.email)}
                    autoComplete="off"
                  />
                </Field>
                <Field
                  label="Password awal"
                  htmlFor="emp-password"
                  required
                  error={formErrors.password}
                  hint="Minimal 8 karakter."
                >
                  <Input
                    id="emp-password"
                    type="text"
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    placeholder="Password awal"
                    invalid={Boolean(formErrors.password)}
                    autoComplete="new-password"
                  />
                </Field>
              </div>
            </>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(resetTarget)}
        onClose={() => (resetting ? null : setResetTarget(null))}
        title="Atur ulang password"
        description={`Buat password baru untuk ${resetTarget?.employee?.full_name || resetTarget?.full_name || 'pegawai'}.`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetTarget(null)} disabled={resetting}>
              Batal
            </Button>
            <Button icon={KeyRound} loading={resetting} onClick={handleReset}>
              Simpan password
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="alert alert-warning">
            <ShieldOff size={15} className="icon" />
            <div>Password lama tidak dapat ditampilkan. Buat password baru lalu sampaikan kepada pegawai.</div>
          </div>
          <Field label="Password baru" htmlFor="reset-password" required error={resetError} hint="Minimal 8 karakter.">
            <Input
              id="reset-password"
              type="text"
              value={resetPassword}
              onChange={(event) => {
                setResetPassword(event.target.value)
                if (resetError) setResetError('')
              }}
              placeholder="Password baru"
              invalid={Boolean(resetError)}
              autoComplete="new-password"
              data-autofocus
            />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
