import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  PenLine,
  ShieldCheck,
  ShieldOff,
  UploadCloud,
} from 'lucide-react'
import { PageHeader, Badge, PageLoader } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Switch } from '../../components/ui/Field.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { api } from '../../services/api/index.js'
import { useSettings } from '../../contexts/SettingsContext.jsx'
import { formatBytes, isPngFile } from '../../utils/files.js'
import { useReveal } from '../../lib/animations.js'
import { formatDateTime } from '../../utils/date.js'
import { cn } from '../../utils/cn.js'

const MAX_SIZE = 2 * 1024 * 1024

export function SignaturePage() {
  const toast = useToast()
  const confirm = useConfirm()
  const { settings, refresh: refreshSettings } = useSettings()
  const [state, setState] = useState({ versions: [], active: null, previewUrl: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [file, setFile] = useState(null)
  const [previewLocal, setPreviewLocal] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [activatingId, setActivatingId] = useState(null)
  const [togglingEnabled, setTogglingEnabled] = useState(false)
  const objectUrlRef = useRef(null)
  const revealRef = useReveal([loading])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.getSignatureSettings()
      setState(data)
    } catch (failure) {
      setError(failure?.message || 'Gagal memuat tanda tangan.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    },
    [],
  )

  function handleFileChange(nextFile) {
    setUploadError('')
    if (!nextFile) {
      setFile(null)
      setPreviewLocal(null)
      return
    }
    if (!isPngFile(nextFile)) {
      setUploadError('Tanda tangan harus berupa berkas PNG dengan latar transparan.')
      return
    }
    if (nextFile.size > MAX_SIZE) {
      setUploadError('Ukuran tanda tangan maksimal 2 MB.')
      return
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    const url = URL.createObjectURL(nextFile)
    objectUrlRef.current = url
    setFile(nextFile)
    setPreviewLocal(url)
  }

  async function handleUpload() {
    if (!file) {
      setUploadError('Pilih berkas PNG terlebih dahulu.')
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      await api.uploadSignature(file)
      toast.success('Tanda tangan berhasil diunggah dan diaktifkan.')
      setFile(null)
      setPreviewLocal(null)
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }
      await load()
    } catch (failure) {
      setUploadError(failure?.message || 'Gagal mengunggah tanda tangan.')
    } finally {
      setUploading(false)
    }
  }

  async function handleActivate(version) {
    const ok = await confirm({
      title: 'Aktifkan versi tanda tangan ini?',
      message: `Versi ${version.version} akan dipakai untuk surat yang disetujui setelah ini. Surat lama tidak berubah.`,
      confirmLabel: 'Aktifkan',
    })
    if (!ok) return
    setActivatingId(version.id)
    try {
      await api.activateSignature(version.id)
      toast.success('Versi tanda tangan diaktifkan.')
      await load()
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengaktifkan tanda tangan.')
    } finally {
      setActivatingId(null)
    }
  }

  async function handleToggleEnabled(enabled) {
    setTogglingEnabled(true)
    try {
      await api.setSignatureEnabled(enabled)
      await refreshSettings()
      toast.success(enabled ? 'Tanda tangan diaktifkan.' : 'Tanda tangan dinonaktifkan.')
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengubah status tanda tangan.')
    } finally {
      setTogglingEnabled(false)
    }
  }

  if (loading && !state.versions.length) {
    return (
      <div ref={revealRef}>
        <PageHeader eyebrow="Administrasi" title="Tanda Tangan Perbekel" description="Kelola tanda tangan digital." />
        <PageLoader label="Memuat tanda tangan…" />
      </div>
    )
  }

  const active = state.active
  const displayUrl = previewLocal || state.previewUrl

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Administrasi"
        title="Tanda Tangan Perbekel"
        description="Tanda tangan PNG disimpan privat dan hanya dibubuhkan pada surat yang Anda setujui."
        actions={
          <div className="row" style={{ gap: 10 }}>
            <span className="text-xs text-muted">
              {settings.signature_enabled ? 'Aktif untuk persetujuan' : 'Dinonaktifkan'}
            </span>
            <Switch
              checked={Boolean(settings.signature_enabled)}
              onChange={handleToggleEnabled}
              disabled={togglingEnabled}
              label={settings.signature_enabled ? 'Aktif' : 'Nonaktif'}
            />
          </div>
        }
      />

      {error ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <AlertTriangle size={17} className="icon" />
          <div>{error}</div>
        </div>
      ) : null}

      {!settings.signature_enabled ? (
        <div className="alert alert-warning" style={{ marginBottom: 16 }} data-reveal>
          <ShieldOff size={17} className="icon" />
          <div>
            <div className="alert-title">Tanda tangan dinonaktifkan</div>
            Persetujuan surat tidak dapat dilakukan sampai tanda tangan diaktifkan kembali.
          </div>
        </div>
      ) : null}

      <div className="signature-grid">
        <section className="card" data-reveal>
          <div className="card-header">
            <div>
              <h2>Tanda tangan aktif</h2>
              <p className="sub">
                {active ? `Versi ${active.version} · ${formatDateTime(active.created_at)}` : 'Belum ada tanda tangan aktif'}
              </p>
            </div>
            {active ? (
              <Badge tone="success" dot>
                Aktif
              </Badge>
            ) : (
              <Badge tone="warning" dot>
                Belum ada
              </Badge>
            )}
          </div>
          <div className="card-body">
            <div className="signature-stage">
              {displayUrl ? (
                <img src={displayUrl} alt="Pratinjau tanda tangan Perbekel" />
              ) : (
                <div className="empty-sig">
                  <PenLine size={30} />
                  <span>Belum ada tanda tangan. Unggah berkas PNG.</span>
                </div>
              )}
            </div>

            <div className="signature-placement" aria-hidden="true">
              <span className="text-xs text-faint">Posisi pada surat</span>
              <div className="placement-box">
                <div className="placement-sig">{displayUrl ? <img src={displayUrl} alt="" /> : 'tanda tangan'}</div>
                <div className="placement-name">I GEDE SILAGUNADA</div>
              </div>
            </div>

            <div className="sig-note" style={{ marginTop: 14 }}>
              <Info size={16} className="icon" />
              <div>
                Tanda tangan ditempatkan di atas nama <strong>I GEDE SILAGUNADA</strong> pada blok tanda tangan.
                Gambar ini adalah tanda tangan visual, bukan sertifikat TTE tersertifikasi.
              </div>
            </div>
          </div>
        </section>

        <div className="stack">
          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Unggah tanda tangan</h2>
                <p className="sub">Format PNG, latar transparan, maksimal 2 MB.</p>
              </div>
            </div>
            <div className="card-body stack">
              <label className={cn('dropzone', previewLocal && 'is-dragging')} htmlFor="sig-file">
                <input
                  id="sig-file"
                  type="file"
                  accept="image/png,.png"
                  onChange={(event) => handleFileChange(event.target.files?.[0] || null)}
                />
                <span className="drop-icon" aria-hidden="true">
                  <UploadCloud size={22} />
                </span>
                {file ? (
                  <>
                    <strong>{file.name}</strong>
                    <span>{formatBytes(file.size)} · siap diunggah</span>
                  </>
                ) : (
                  <>
                    <strong>Pilih berkas PNG</strong>
                    <span>Ketuk untuk memilih berkas tanda tangan.</span>
                  </>
                )}
              </label>

              {uploadError ? (
                <div className="alert alert-danger">
                  <AlertTriangle size={15} className="icon" />
                  <div>{uploadError}</div>
                </div>
              ) : null}

              <Button icon={UploadCloud} loading={uploading} disabled={!file} onClick={handleUpload} block>
                Unggah & aktifkan
              </Button>

              <div className="alert alert-info">
                <ShieldCheck size={15} className="icon" />
                <div>
                  Berkas disimpan pada penyimpanan privat. Hanya Perbekel yang dapat mengunggah dan melihatnya.
                </div>
              </div>
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Riwayat versi</h2>
                <p className="sub">Versi lama tetap tersimpan untuk surat yang sudah ditandatangani.</p>
              </div>
            </div>
            <div className="card-body">
              {state.versions.length ? (
                <div className="sig-version-list">
                  {state.versions.map((version) => (
                    <div key={version.id} className={cn('sig-version', version.is_active && 'active')}>
                      <span className="v-badge">v{version.version}</span>
                      <div className="v-info">
                        <strong>{version.is_active ? 'Aktif' : 'Arsip'}</strong>
                        <span>
                          {formatBytes(version.file_size)} · {formatDateTime(version.created_at)}
                        </span>
                      </div>
                      {version.is_active ? (
                        <CheckCircle2 size={17} className="text-success" aria-label="Aktif" />
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={activatingId === version.id}
                          onClick={() => handleActivate(version)}
                        >
                          Pakai
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">Belum ada versi tanda tangan.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
