import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Car,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  Hash,
  Info,
  MapPin,
  PenLine,
  Printer,
  Send,
  ShieldCheck,
  UserRound,
  XCircle,
} from 'lucide-react'
import { PageHeader, StatusBadge, TypeBadge } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Textarea } from '../../components/ui/Field.jsx'
import { Modal } from '../../components/ui/Modal.jsx'
import { DocumentPreview } from '../../components/ui/DocumentPreview.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useSettings } from '../../contexts/SettingsContext.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { api } from '../../services/api/index.js'
import { useLetterPreview, downloadLetterFile } from '../../hooks/useDocument.js'
import { useReveal, animateTimeline } from '../../lib/animations.js'
import { formatDateLong, formatDateTime, formatTimeRange } from '../../utils/date.js'
import { safeFilename } from '../../utils/files.js'
import { cn } from '../../utils/cn.js'

export function LetterDetailPage() {
  const { id } = useParams()
  const { isPerbekel, profile } = useAuth()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const toast = useToast()
  const [letter, setLetter] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [approveOpen, setApproveOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [approveNote, setApproveNote] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')
  const revealRef = useReveal([letter?.id, loading])
  const timelineRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.getLetter(id)
      setLetter(data)
    } catch (failure) {
      setError(failure?.message || 'Surat tidak ditemukan atau Anda tidak memiliki akses.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const letterType = letter?.letter_type?.code || 'spt'
  const preview = useLetterPreview({
    letterType,
    letter,
    signed: letter?.status === 'approved',
    enabled: Boolean(letter),
  })

  useLayoutEffect(() => {
    if (letter) animateTimeline(timelineRef.current)
  }, [letter])

  if (loading && !letter) {
    return (
      <div className="page-loader" role="status">
        <span className="spinner spinner-lg" />
        <span>Memuat detail surat…</span>
      </div>
    )
  }

  if (error || !letter) {
    return (
      <div className="state-page">
        <span className="state-icon" aria-hidden="true">
          <FileText size={30} />
        </span>
        <h1>Surat tidak dapat ditampilkan</h1>
        <p>{error || 'Data surat tidak ditemukan.'}</p>
        <div className="row">
          <Link to={isPerbekel ? '/perbekel/surat' : '/staff/riwayat'} className="btn btn-primary">
            <ArrowLeft size={16} /> Kembali
          </Link>
        </div>
      </div>
    )
  }

  const versions = letter.versions || []
  const signedVersion = [...versions].reverse().find((version) => version.is_signed)
  const baseVersion = versions[0]
  const activeVersion = letter.status === 'approved' ? signedVersion || versions[versions.length - 1] : baseVersion
  const isPending = letter.status === 'pending_approval' || letter.status === 'printed_pending_approval'
  const isApproved = letter.status === 'approved'
  const isRejected = letter.status === 'rejected'
  const typeLabel = letterType === 'izin' ? 'Izin/Dinas Keluar Kantor' : 'Surat Perintah Tugas'
  const employee = letter.employee || {}
  const backPath = isPerbekel ? '/perbekel/surat' : '/staff/riwayat'

  const events = []
  events.push({
    at: letter.created_at,
    tone: 'info',
    icon: Send,
    title: 'Permohonan diajukan',
    meta: formatDateTime(letter.created_at),
    note: `Diajukan oleh ${employee.full_name || profile?.full_name || 'pegawai'}.`,
  })
  for (const log of letter.print_logs || []) {
    events.push({
      at: log.created_at,
      tone: 'warning',
      icon: Printer,
      title: log.print_type === 'direct' ? 'Dicetak langsung' : 'Dicetak ulang',
      meta: formatDateTime(log.created_at),
      note:
        log.print_type === 'direct'
          ? 'Cetak langsung tidak dihitung sebagai persetujuan Perbekel.'
          : 'Pencetakan ulang dicatat pada log surat.',
    })
  }
  for (const approval of letter.approvals || []) {
    const approved = approval.action === 'approved'
    events.push({
      at: approval.created_at,
      tone: approved ? 'success' : 'danger',
      icon: approved ? CheckCircle2 : XCircle,
      title: approved ? 'Disetujui Perbekel' : 'Permohonan ditolak',
      meta: formatDateTime(approval.created_at),
      note: approval.note || (approved ? 'Surat disetujui dan ditandatangani.' : 'Tanpa catatan.'),
    })
  }
  events.sort((a, b) => new Date(a.at) - new Date(b.at))

  async function downloadDoc(kind) {
    if (!activeVersion) {
      toast.error('Dokumen belum tersedia untuk surat ini.')
      return
    }
    setBusy(kind)
    const code = letterType === 'izin' ? 'Izin-Keluar' : 'SPT'
    const suffix = isApproved ? 'ttd' : 'draf'
    const filename = `${code}-${safeFilename(employee.full_name || 'Pegawai')}-${letter.letter_date}-${suffix}.${kind}`
    try {
      await downloadLetterFile({ versionId: activeVersion.id, kind, filename })
      toast.success(`Berkas ${kind.toUpperCase()} berhasil diunduh.`)
    } catch (failure) {
      if (kind === 'pdf') {
        try {
          const previewElement = document.querySelector('.docx-host')
          if (!previewElement) throw new Error('Pratinjau dokumen belum siap.')
          const { default: html2pdf } = await import('html2pdf.js')
          await html2pdf()
            .set({
              margin: 8,
              filename,
              image: { type: 'jpeg', quality: 0.98 },
              html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
              pagebreak: { mode: ['css', 'legacy'] },
            })
            .from(previewElement)
            .save()
          toast.success('PDF berhasil diekspor dari pratinjau dokumen.')
        } catch (fallbackFailure) {
          toast.error(fallbackFailure?.message || 'Gagal mengekspor PDF.')
        }
      } else {
        toast.error(failure?.message || 'Gagal mengunduh dokumen.')
      }
    } finally {
      setBusy(null)
    }
  }

  async function handlePrintLog() {
    setBusy('print')
    try {
      await api.logPrint(letter.id, 'reprint')
      toast.success('Pencetakan ulang dicatat pada log surat.')
      await load()
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mencatat pencetakan.')
    } finally {
      setBusy(null)
    }
  }

  async function handleApprove() {
    setBusy('approve')
    try {
      await api.approveLetter({ letterId: letter.id, note: approveNote.trim() || null })
      toast.success('Surat disetujui dan ditandatangani.')
      setApproveOpen(false)
      setApproveNote('')
      await load()
    } catch (failure) {
      toast.error(failure?.message || 'Gagal menyetujui surat.')
    } finally {
      setBusy(null)
    }
  }

  async function handleReject() {
    if (rejectReason.trim().length < 5) {
      setRejectError('Alasan penolakan minimal 5 karakter.')
      return
    }
    setBusy('reject')
    try {
      await api.rejectLetter({ letterId: letter.id, reason: rejectReason.trim() })
      toast.success('Permohonan ditolak dan alasan telah dicatat.')
      setRejectOpen(false)
      setRejectReason('')
      await load()
    } catch (failure) {
      toast.error(failure?.message || 'Gagal menolak surat.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Detail surat"
        title={letter.activity_name || letter.purpose || 'Surat dinas'}
        description={`${typeLabel} · tanggal surat ${formatDateLong(letter.letter_date)}`}
        actions={
          <>
            <StatusBadge status={letter.status} size="lg" />
            <Link to={backPath} className="btn btn-secondary btn-sm">
              <ArrowLeft size={15} /> Kembali
            </Link>
          </>
        }
      />

      <div className="detail-layout">
        <div className="detail-main">
          <section className="card card-flush" data-reveal>
            <div className="card-header">
              <div>
                <h2>Dokumen surat</h2>
                <p className="sub">
                  {isApproved
                    ? 'Versi bertanda tangan Perbekel — versi tanpa tanda tangan tetap tersimpan.'
                    : isRejected
                      ? 'Dokumen draf. Permohonan ditolak, tidak ada tanda tangan.'
                      : 'Dokumen tanpa tanda tangan. Tanda tangan dibubuhkan setelah disetujui.'}
                </p>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Download}
                  loading={busy === 'docx'}
                  onClick={() => downloadDoc('docx')}
                >
                  DOCX
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Download}
                  loading={busy === 'pdf'}
                  onClick={() => downloadDoc('pdf')}
                >
                  PDF
                </Button>
              </div>
            </div>
            <div className="preview-stage" style={{ borderRadius: 0, padding: 14 }} data-lenis-prevent>
              <DocumentPreview
                data={preview.bytes}
                filename={`${typeLabel}.docx`}
                loading={preview.loading}
                error={preview.error}
                onDownload={() => downloadDoc('docx')}
                note={
                  isApproved
                    ? 'Versi ini memuat tanda tangan Perbekel. Unduh DOCX/PDF untuk hasil cetak penuh.'
                    : 'Pratinjau ringkas. Unduh DOCX untuk memeriksa tata letak cetak secara penuh.'
                }
              />
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Riwayat proses</h2>
                <p className="sub">Jejak pengajuan, persetujuan, dan pencetakan.</p>
              </div>
            </div>
            <div className="card-body">
              <div className="timeline" ref={timelineRef}>
                {events.map((event, index) => {
                  const Icon = event.icon
                  return (
                    <div key={`${event.title}-${index}`} className="timeline-item">
                      <span className={`timeline-marker ${event.tone}`} aria-hidden="true">
                        <Icon size={14} />
                      </span>
                      <div className="timeline-body">
                        <div className="timeline-title">{event.title}</div>
                        <div className="timeline-meta">{event.meta}</div>
                        {event.note ? <div className="timeline-note">{event.note}</div> : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>
        </div>

        <aside className="detail-side">
          {isPerbekel && isPending ? (
            <section className="card" data-reveal>
              <div className="card-header">
                <div>
                  <h2>Tindakan Perbekel</h2>
                  <p className="sub">Periksa dokumen sebelum memutuskan.</p>
                </div>
              </div>
              <div className="card-body stack-sm">
                {!settings.signature_enabled ? (
                  <div className="alert alert-danger">
                    <AlertCircle size={16} className="icon" />
                    <div>
                      <div className="alert-title">Tanda tangan dinonaktifkan</div>
                      Aktifkan tanda tangan pada menu Tanda Tangan sebelum menyetujui surat.
                    </div>
                  </div>
                ) : null}
                <Button
                  icon={ShieldCheck}
                  block
                  onClick={() => setApproveOpen(true)}
                  disabled={!settings.signature_enabled}
                >
                  Setujui & tanda tangani
                </Button>
                <Button icon={XCircle} variant="danger-soft" block onClick={() => setRejectOpen(true)}>
                  Tolak permohonan
                </Button>
                <p className="hint" style={{ textAlign: 'center' }}>
                  Persetujuan akan membuat versi baru bertanda tangan tanpa menimpa versi awal.
                </p>
              </div>
            </section>
          ) : null}

          {isRejected ? (
            <section className="rejection-box" data-reveal>
              <h3>Alasan penolakan</h3>
              <p>{letter.rejection_reason || 'Tidak ada alasan yang dicatat.'}</p>
            </section>
          ) : null}

          <section className="card" data-reveal>
            <div className="card-header">
              <h2>Informasi surat</h2>
            </div>
            <div className="card-body" style={{ paddingTop: 12 }}>
              <div className="info-grid" style={{ gridTemplateColumns: '1fr' }}>
                <div className="info-row">
                  <span className="info-label">Jenis surat</span>
                  <span className="info-value">
                    <TypeBadge type={letter.letter_type} />
                  </span>
                </div>
                <div className="info-row">
                  <span className="info-label">Status</span>
                  <span className="info-value">
                    <StatusBadge status={letter.status} />
                  </span>
                </div>
                <div className="info-row">
                  <span className="info-label">Tanggal surat</span>
                  <span className="info-value strong">{formatDateLong(letter.letter_date)}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Diajukan</span>
                  <span className="info-value">{formatDateTime(letter.created_at)}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Metode</span>
                  <span className="info-value">
                    {letter.issuance_method === 'direct' ? 'Cetak langsung' : 'Permohonan persetujuan'}
                  </span>
                </div>
                <div className="info-row">
                  <span className="info-label">Nomor surat</span>
                  <span className="info-value">
                    <span className="row" style={{ gap: 5 }}>
                      <Hash size={13} className="text-faint" /> 800/ … /X/{String(letter.letter_date || '').slice(0, 4)}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-header">
              <h2>Pegawai</h2>
            </div>
            <div className="card-body" style={{ paddingTop: 14 }}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <span className="avatar" aria-hidden="true">
                  {(employee.full_name || 'P')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join('')}
                </span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 650, fontSize: '0.875rem' }}>{employee.full_name || '—'}</div>
                  <div className="text-xs text-muted">{employee.position || '—'}</div>
                  {employee.nip ? (
                    <div className="text-xs text-faint mono" style={{ marginTop: 3 }}>
                      NIP {employee.nip}
                    </div>
                  ) : null}
                </div>
              </div>
              <hr className="divider" style={{ margin: '14px 0' }} />
              <div className="stack-sm">
                <div className="row text-sm">
                  <MapPin size={14} className="text-faint" />
                  <span>{letter.destination || 'Kantor Desa Pekutatan'}</span>
                </div>
                {letterType === 'spt' ? (
                  <>
                    <div className="row text-sm">
                      <CalendarDays size={14} className="text-faint" />
                      <span>{formatDateLong(letter.activity_date || letter.letter_date)}</span>
                    </div>
                    <div className="row text-sm">
                      <Clock3 size={14} className="text-faint" />
                      <span>{formatTimeRange(letter.start_time, letter.end_time)}</span>
                    </div>
                    {letter.vehicle_plate ? (
                      <div className="row text-sm">
                        <Car size={14} className="text-faint" />
                        <span>{letter.vehicle_plate}</span>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="row text-sm">
                    <Clock3 size={14} className="text-faint" />
                    <span>
                      Keluar {letter.departure_time?.slice(0, 5) || '—'} · Datang{' '}
                      {letter.return_time?.slice(0, 5) || '—'}
                    </span>
                  </div>
                )}
              </div>
              <hr className="divider" style={{ margin: '14px 0' }} />
              <div>
                <div className="info-label" style={{ marginBottom: 4 }}>
                  Keperluan
                </div>
                <p className="text-sm" style={{ color: 'var(--ink-700)' }}>
                  {letter.purpose || '—'}
                </p>
              </div>
            </div>
          </section>

          {isApproved || isRejected ? (
            <section className="card" data-reveal>
              <div className="card-body stack-sm">
                {isApproved ? (
                  <>
                    <div className="alert alert-success">
                      <CheckCircle2 size={16} className="icon" />
                      <div>
                        <div className="alert-title">Sudah ditandatangani</div>
                        Disetujui {formatDateTime(letter.approved_at || letter.updated_at)}.
                      </div>
                    </div>
                    <Button variant="secondary" block icon={Printer} loading={busy === 'print'} onClick={handlePrintLog}>
                      Catat cetak ulang
                    </Button>
                  </>
                ) : (
                  <div className="alert alert-danger">
                    <Info size={16} className="icon" />
                    <div>Perbaiki isian lalu ajukan surat baru. Surat yang ditolak tidak dapat disetujui.</div>
                  </div>
                )}
                {!isPerbekel && isRejected ? (
                  <Button
                    block
                    icon={PenLine}
                    onClick={() => navigate(letterType === 'izin' ? '/staff/izin' : '/staff/spt')}
                  >
                    Ajukan surat baru
                  </Button>
                ) : null}
              </div>
            </section>
          ) : null}

          {!isPerbekel && isPending ? (
            <section className="card" data-reveal>
              <div className="card-body">
                <div className="alert alert-info">
                  <Clock3 size={16} className="icon" />
                  <div>
                    <div className="alert-title">Menunggu Perbekel</div>
                    {letter.status === 'printed_pending_approval'
                      ? 'Surat sudah dicetak langsung, tetapi belum disetujui. Cetak langsung tidak dihitung sebagai persetujuan.'
                      : 'Permohonan sudah dikirim. Anda akan menerima notifikasi setelah diperiksa.'}
                  </div>
                </div>
              </div>
            </section>
          ) : null}
        </aside>
      </div>

      <Modal
        open={approveOpen}
        onClose={() => (busy === 'approve' ? null : setApproveOpen(false))}
        title="Setujui dan tandatangani surat?"
        description="Sistem akan membuat versi baru dengan tanda tangan Perbekel. Versi tanpa tanda tangan tidak akan ditimpa."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveOpen(false)} disabled={busy === 'approve'}>
              Batal
            </Button>
            <Button icon={ShieldCheck} loading={busy === 'approve'} onClick={handleApprove} data-autofocus>
              Setujui & tanda tangani
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="sig-note">
            <PenLine size={16} className="icon" />
            <div>
              Tanda tangan diambil dari versi aktif pada menu <strong>Tanda Tangan</strong>. Pastikan gambar
              tanda tangan sudah benar.
            </div>
          </div>
          <Field label="Catatan persetujuan" htmlFor="approve-note" hint="Opsional, terlihat pada riwayat surat.">
            <Textarea
              id="approve-note"
              rows={3}
              value={approveNote}
              onChange={(event) => setApproveNote(event.target.value)}
              placeholder="Contoh: Disetujui untuk dilaksanakan."
              maxLength={500}
            />
          </Field>
          <div className="alert alert-info">
            <Info size={15} className="icon" />
            <div>Surat berstatus menunggu maupun cetak langsung dapat disetujui pada langkah ini.</div>
          </div>
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => (busy === 'reject' ? null : setRejectOpen(false))}
        title="Tolak permohonan surat?"
        description="Alasan penolakan akan ditampilkan kepada pemohon."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)} disabled={busy === 'reject'}>
              Batal
            </Button>
            <Button variant="danger" icon={XCircle} loading={busy === 'reject'} onClick={handleReject}>
              Tolak permohonan
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field
            label="Alasan penolakan"
            htmlFor="reject-reason"
            required
            error={rejectError}
            hint="Jelaskan hal yang perlu diperbaiki, minimal 5 karakter."
          >
            <Textarea
              id="reject-reason"
              rows={4}
              value={rejectReason}
              onChange={(event) => {
                setRejectReason(event.target.value)
                if (rejectError) setRejectError('')
              }}
              placeholder="Contoh: Kegiatan bersamaan dengan agenda desa. Silakan ajukan ulang dengan jadwal lain."
              invalid={Boolean(rejectError)}
              maxLength={500}
              data-autofocus
            />
          </Field>
          <div className="alert alert-warning">
            <AlertCircle size={15} className="icon" />
            <div>Penolakan tidak menghapus surat. Riwayat dan alasannya tetap tersimpan.</div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
