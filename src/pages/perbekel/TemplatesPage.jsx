import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileStack,
  FileUp,
  History,
  Layers,
  Scissors,
  UploadCloud,
} from 'lucide-react'
import { PageHeader, Badge, PageLoader } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Input, Select } from '../../components/ui/Field.jsx'
import { Modal } from '../../components/ui/Modal.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { api } from '../../services/api/index.js'
import { LETTER_TYPES } from '../../utils/constants.js'
import { formatBytes } from '../../utils/files.js'
import { useReveal } from '../../lib/animations.js'
import { formatDateTime } from '../../utils/date.js'
import { cn } from '../../utils/cn.js'

const DOCX_ACCEPT = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const PLACEHOLDERS = {
  spt: ['nomor_surat', 'nama_pegawai', 'jabatan', 'nip_pegawai', 'acara_kegiatan', 'tempat_kegiatan', 'hari_tanggal_kegiatan', 'jam_kegiatan', 'keperluan', 'nopol_kendaraan', 'tanggal_surat', '[[TTD]]'],
  izin: ['nomor_surat', 'nama_pegawai', 'jabatan', 'nip_pegawai', 'keperluan', 'jam_keluar', 'jam_datang', 'tanggal_surat', '[[TTD]]'],
}

export function TemplatesPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadType, setUploadType] = useState('spt')
  const [uploadName, setUploadName] = useState('')
  const [uploadFile, setUploadFile] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [activatingId, setActivatingId] = useState(null)
  const [downloadingId, setDownloadingId] = useState(null)
  const [splitOpen, setSplitOpen] = useState(false)
  const [splitFile, setSplitFile] = useState(null)
  const [splitResult, setSplitResult] = useState(null)
  const [splitting, setSplitting] = useState(false)
  const [splitError, setSplitError] = useState('')
  const [uploadingPart, setUploadingPart] = useState(null)
  const revealRef = useReveal([loading])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.listTemplates()
      setTemplates(data)
    } catch (failure) {
      setError(failure?.message || 'Gagal memuat template.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const byType = (code) => templates.filter((item) => (item.letter_type?.code || 'spt') === code)
  const activeOf = (code) => byType(code).find((item) => item.is_active) || null

  function openUpload(type) {
    setUploadType(type)
    setUploadName(`Template ${LETTER_TYPES[type].shortLabel}`)
    setUploadFile(null)
    setUploadError('')
    setUploadOpen(true)
  }

  async function handleUpload() {
    if (!uploadFile) {
      setUploadError('Pilih berkas DOCX terlebih dahulu.')
      return
    }
    if (!/\.docx$/i.test(uploadFile.name)) {
      setUploadError('Berkas harus berformat DOCX.')
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      await api.uploadTemplate({ type: uploadType, file: uploadFile, name: uploadName.trim() })
      toast.success(`Template ${LETTER_TYPES[uploadType].shortLabel} berhasil diunggah dan diaktifkan.`)
      setUploadOpen(false)
      await load()
    } catch (failure) {
      setUploadError(failure?.message || 'Gagal mengunggah template.')
    } finally {
      setUploading(false)
    }
  }

  async function handleActivate(template) {
    const ok = await confirm({
      title: 'Aktifkan versi template ini?',
      message: `Versi ${template.version} akan dipakai untuk surat baru. Surat lama tidak berubah.`,
      confirmLabel: 'Aktifkan',
    })
    if (!ok) return
    setActivatingId(template.id)
    try {
      await api.activateTemplate(template.id)
      toast.success('Template berhasil diaktifkan.')
      await load()
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengaktifkan template.')
    } finally {
      setActivatingId(null)
    }
  }

  async function handleDownload(template) {
    setDownloadingId(template.id)
    try {
      const type = template.letter_type?.code || 'spt'
      await api.downloadTemplate(template, `Template-${type === 'izin' ? 'Izin' : 'SPT'}-v${template.version}.docx`)
      toast.success('Template diunduh.')
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengunduh template.')
    } finally {
      setDownloadingId(null)
    }
  }

  function openSplit() {
    setSplitFile(null)
    setSplitResult(null)
    setSplitError('')
    setSplitOpen(true)
  }

  async function handleSplit() {
    if (!splitFile) {
      setSplitError('Pilih berkas DOCX asli terlebih dahulu.')
      return
    }
    setSplitting(true)
    setSplitError('')
    try {
      const result = await api.splitTemplateFile(splitFile)
      setSplitResult(result)
      const valid = ['spt', 'izin'].every((type) => result[type].analysis.valid)
      toast[valid ? 'success' : 'warning'](
        valid ? 'Template berhasil dipisahkan menjadi SPT dan Izin.' : 'Pemisahan selesai, tetapi ada placeholder yang belum lengkap.',
      )
    } catch (failure) {
      setSplitError(failure?.message || 'Gagal memisahkan template.')
    } finally {
      setSplitting(false)
    }
  }

  async function uploadSplitPart(type) {
    if (!splitResult?.[type]) return
    setUploadingPart(type)
    try {
      const part = splitResult[type]
      const file = new File([part.bytes], `template-${type}.docx`, {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })
      await api.uploadTemplate({ type, file, name: `Template ${LETTER_TYPES[type].shortLabel}` })
      toast.success(`Template ${LETTER_TYPES[type].shortLabel} dari hasil pemisahan berhasil diunggah.`)
      await load()
      setSplitResult((current) => (current ? { ...current, [type]: { ...current[type], uploaded: true } } : current))
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengunggah hasil pemisahan.')
    } finally {
      setUploadingPart(null)
    }
  }

  if (loading && !templates.length) {
    return (
      <div ref={revealRef}>
        <PageHeader eyebrow="Administrasi" title="Template Surat" description="Kelola template dokumen resmi." />
        <PageLoader label="Memuat template…" />
      </div>
    )
  }

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Administrasi"
        title="Template Surat"
        description="Kelola template DOCX resmi. Template aktif dipakai untuk membuat pratinjau dan dokumen surat baru."
        actions={
          <Button variant="secondary" icon={Scissors} onClick={openSplit}>
            Pisahkan Template Asli
          </Button>
        }
      />

      {error ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} className="icon" />
          <div>{error}</div>
        </div>
      ) : null}

      <div className="template-grid">
        {['spt', 'izin'].map((code) => {
          const meta = LETTER_TYPES[code]
          const active = activeOf(code)
          const versions = byType(code)
          return (
            <section key={code} className="card template-card" data-reveal>
              <div className="template-preview">
                <span className="template-thumb" aria-hidden="true">
                  <FileStack size={22} />
                </span>
                <div className="template-meta">
                  <strong>{meta.label}</strong>
                  <span>
                    {active ? `Versi ${active.version} aktif` : 'Belum ada template aktif'} · {versions.length} versi
                  </span>
                </div>
                {active ? (
                  <Badge tone="success" dot>
                    Aktif
                  </Badge>
                ) : (
                  <Badge tone="warning" dot>
                    Kosong
                  </Badge>
                )}
              </div>

              <div className="template-versions">
                {versions.length ? (
                  versions.map((template) => (
                    <div key={template.id} className="template-version">
                      <span className={cn('v-badge', template.is_active && 'active')}>v{template.version}</span>
                      <div className="v-info">
                        <strong>{template.name || `Template ${meta.shortLabel}`}</strong>
                        <span>
                          {formatBytes(template.file_size)} · {formatDateTime(template.created_at)}
                          {template.uploader?.full_name ? ` · ${template.uploader.full_name}` : ''}
                        </span>
                      </div>
                      <div className="row" style={{ gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          onClick={() => handleDownload(template)}
                          disabled={downloadingId === template.id}
                          aria-label={`Unduh template versi ${template.version}`}
                          title="Unduh"
                        >
                          {downloadingId === template.id ? <span className="spinner spinner-sm" /> : <Download size={15} />}
                        </button>
                        {!template.is_active ? (
                          <Button
                            size="sm"
                            variant="soft"
                            loading={activatingId === template.id}
                            onClick={() => handleActivate(template)}
                          >
                            Aktifkan
                          </Button>
                        ) : (
                          <Badge tone="primary" dot>
                            Dipakai
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ padding: '18px 16px' }}>
                    <p className="text-sm text-muted">
                      Belum ada template {meta.shortLabel}. Unggah berkas DOCX resmi atau pisahkan dari dokumen asli.
                    </p>
                  </div>
                )}
              </div>

              <div className="card-footer">
                <Button variant="secondary" block icon={UploadCloud} onClick={() => openUpload(code)}>
                  Unggah template {meta.shortLabel}
                </Button>
              </div>
            </section>
          )
        })}
      </div>

      <section className="card" data-reveal style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h2>Placeholder wajib</h2>
            <p className="sub">Template harus memuat placeholder berikut agar dokumen dapat dibuat.</p>
          </div>
          <Badge tone="gold" dot>
            Wajib lengkap
          </Badge>
        </div>
        <div className="card-body">
          <div className="placeholder-grid">
            {['spt', 'izin'].map((code) => (
              <div key={code}>
                <h3 className="text-sm" style={{ marginBottom: 8 }}>
                  {LETTER_TYPES[code].shortLabel}
                </h3>
                <div className="row wrap" style={{ gap: 6 }}>
                  {PLACEHOLDERS[code].map((item) => (
                    <code key={item} className="placeholder-chip">
                      {item}
                    </code>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="alert alert-info" style={{ marginTop: 16 }}>
            <Layers size={15} className="icon" />
            <div>
              Template asli dua halaman (SPT + Izin) dapat dipisahkan otomatis. Penanda tanda tangan{' '}
              <code className="mono">[[TTD]]</code> wajib ada di blok tanda tangan Perbekel.
            </div>
          </div>
        </div>
      </section>

      <Modal
        open={uploadOpen}
        onClose={() => (uploading ? null : setUploadOpen(false))}
        title={`Unggah template ${LETTER_TYPES[uploadType]?.shortLabel}`}
        description="Berkas diperiksa kelengkapan placeholder sebelum diaktifkan."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setUploadOpen(false)} disabled={uploading}>
              Batal
            </Button>
            <Button icon={FileUp} loading={uploading} onClick={handleUpload}>
              Unggah & aktifkan
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Jenis surat" htmlFor="tpl-type" required>
            <Select id="tpl-type" value={uploadType} onChange={(event) => setUploadType(event.target.value)}>
              <option value="spt">Surat Perintah Tugas</option>
              <option value="izin">Surat Ijin/Dinas Keluar Kantor</option>
            </Select>
          </Field>
          <Field label="Nama template" htmlFor="tpl-name" required>
            <Input
              id="tpl-name"
              value={uploadName}
              onChange={(event) => setUploadName(event.target.value)}
              maxLength={120}
            />
          </Field>
          <Field label="Berkas DOCX" htmlFor="tpl-file" required error={uploadError}>
            <label className={cn('dropzone', uploadFile && 'is-dragging')} htmlFor="tpl-file">
              <input
                id="tpl-file"
                type="file"
                accept={DOCX_ACCEPT}
                onChange={(event) => {
                  const file = event.target.files?.[0] || null
                  setUploadFile(file)
                  if (uploadError) setUploadError('')
                }}
              />
              <span className="drop-icon" aria-hidden="true">
                <UploadCloud size={22} />
              </span>
              {uploadFile ? (
                <>
                  <strong>{uploadFile.name}</strong>
                  <span>{formatBytes(uploadFile.size)} · siap diunggah</span>
                </>
              ) : (
                <>
                  <strong>Pilih berkas DOCX</strong>
                  <span>Seret berkas ke sini atau ketuk untuk memilih. Maksimal 10 MB.</span>
                </>
              )}
            </label>
          </Field>
          <div className="alert alert-warning">
            <AlertCircle size={15} className="icon" />
            <div>
              Mengunggah template baru akan mengaktifkannya untuk surat baru. Surat yang sudah dibuat tetap memakai
              versi lamanya.
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={splitOpen}
        onClose={() => (splitting ? null : setSplitOpen(false))}
        title="Pisahkan template asli"
        description="Pecah dokumen dua surat (SPT dan Izin) menjadi dua berkas terpisah."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSplitOpen(false)} disabled={splitting}>
              Tutup
            </Button>
            <Button icon={Scissors} loading={splitting} onClick={handleSplit} disabled={Boolean(splitResult)}>
              Pisahkan sekarang
            </Button>
          </>
        }
      >
        <div className="stack">
          <label className={cn('dropzone', splitFile && 'is-dragging')} htmlFor="split-file">
            <input
              id="split-file"
              type="file"
              accept={DOCX_ACCEPT}
              onChange={(event) => {
                setSplitFile(event.target.files?.[0] || null)
                setSplitResult(null)
                setSplitError('')
              }}
            />
            <span className="drop-icon" aria-hidden="true">
              <Scissors size={22} />
            </span>
            {splitFile ? (
              <>
                <strong>{splitFile.name}</strong>
                <span>{formatBytes(splitFile.size)}</span>
              </>
            ) : (
              <>
                <strong>Pilih dokumen asli dua surat</strong>
                <span>Dokumen akan dipisah pada bagian “SURAT IJIN/DINAS KELUAR KANTOR”.</span>
              </>
            )}
          </label>

          {splitError ? (
            <div className="alert alert-danger">
              <AlertCircle size={15} className="icon" />
              <div>{splitError}</div>
            </div>
          ) : null}

          {splitResult ? (
            <div className="stack-sm">
              {['spt', 'izin'].map((type) => {
                const part = splitResult[type]
                const analysis = part.analysis
                return (
                  <div key={type} className="split-result">
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <strong className="text-sm">{LETTER_TYPES[type].label}</strong>
                        {analysis.valid ? (
                          <Badge tone="success" dot>
                            Lengkap
                          </Badge>
                        ) : (
                          <Badge tone="danger" dot>
                            Belum lengkap
                          </Badge>
                        )}
                      </div>
                      <p className="hint" style={{ marginTop: 4 }}>
                        {analysis.valid
                          ? `Semua ${analysis.found?.length ?? ''} placeholder ditemukan.`
                          : `Placeholder hilang: ${analysis.missing.join(', ') || '—'}`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={part.uploaded ? 'soft' : 'secondary'}
                      icon={part.uploaded ? CheckCircle2 : FileUp}
                      loading={uploadingPart === type}
                      disabled={!analysis.valid || part.uploaded}
                      onClick={() => uploadSplitPart(type)}
                    >
                      {part.uploaded ? 'Terunggah' : 'Unggah'}
                    </Button>
                  </div>
                )
              })}
              <div className="alert alert-info">
                <History size={15} className="icon" />
                <div>Hasil pemisahan mengikuti tata letak dokumen asli. Unggah masing-masing bagian untuk mengaktifkannya.</div>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  )
}
