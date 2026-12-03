import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  DoorOpen,
  Eye,
  EyeOff,
  Hash,
  Info,
  Lock,
  Printer,
  Send,
} from 'lucide-react'
import { PageHeader } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Input, Textarea } from '../../components/ui/Field.jsx'
import { DocumentPreview } from '../../components/ui/DocumentPreview.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useSettings } from '../../contexts/SettingsContext.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { api } from '../../services/api/index.js'
import { LETTER_TYPES } from '../../utils/constants.js'
import { todayInputValue } from '../../utils/date.js'
import { validateLetter } from '../../utils/validation.js'
import { useActiveTemplate, downloadDraftDocx, downloadLetterFile } from '../../hooks/useDocument.js'
import { renderLetterDocument } from '../../utils/docxRenderer.js'
import { buildLetterTemplateData } from '../../utils/letterData.js'
import { useDebouncedValue, useReveal } from '../../lib/animations.js'
import { safeFilename } from '../../utils/files.js'

function emptyForm() {
  return {
    activity_name: '',
    destination: '',
    activity_date: todayInputValue(),
    start_time: '',
    end_time: '',
    purpose: '',
    vehicle_plate: '',
    departure_time: '',
    return_time: '',
    letter_date: todayInputValue(),
  }
}

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function CreateLetterPage({ type }) {
  const meta = LETTER_TYPES[type]
  const isSpt = type === 'spt'
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const { profile } = useAuth()
  const { settings, numberPreview } = useSettings()
  const { template, loading: templateLoading, error: templateError } = useActiveTemplate(type)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const previewRef = useRef(null)
  const revealRef = useReveal([type])

  useEffect(() => {
    setForm(emptyForm())
    setErrors({})
  }, [type])

  const debouncedForm = useDebouncedValue(form, 550)

  const previewData = useMemo(() => {
    const pseudoLetter = {
      letter_type: { code: type },
      employee: profile?.employee,
      purpose: debouncedForm.purpose,
      destination: debouncedForm.destination,
      activity_name: debouncedForm.activity_name,
      activity_date: debouncedForm.activity_date,
      start_time: debouncedForm.start_time,
      end_time: debouncedForm.end_time,
      departure_time: debouncedForm.departure_time,
      return_time: debouncedForm.return_time,
      vehicle_plate: debouncedForm.vehicle_plate,
      letter_date: debouncedForm.letter_date,
    }
    return buildLetterTemplateData(pseudoLetter, settings)
  }, [debouncedForm, profile, settings, type])

  const preview = useMemo(() => {
    if (!template) return { bytes: null, error: null }
    try {
      return { bytes: renderLetterDocument(template.buffer, previewData, null), error: null }
    } catch (error) {
      return { bytes: null, error: error?.message || 'Gagal membuat pratinjau.' }
    }
  }, [template, previewData])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    if (errors[field]) {
      setErrors((current) => {
        const next = { ...current }
        delete next[field]
        return next
      })
    }
  }

  function togglePreview() {
    const next = !showPreview
    setShowPreview(next)
    if (next) {
      window.setTimeout(() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 90)
    }
  }

  async function handleSubmit(method) {
    const validation = validateLetter(type, form)
    if (!validation.success) {
      setErrors(validation.errors)
      toast.error('Periksa kembali isian formulir yang ditandai.')
      window.setTimeout(() => {
        const element = document.querySelector('[aria-invalid="true"]')
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        element?.focus?.({ preventScroll: true })
      }, 60)
      return
    }

    if (method === 'direct') {
      const confirmed = await confirm({
        title: 'Cetak langsung tanpa persetujuan?',
        message:
          'Surat akan dicetak sekarang dan berstatus “Cetak Langsung”. Cetak langsung tidak dihitung sebagai persetujuan Perbekel dan tetap masuk daftar pemeriksaan.',
        confirmLabel: 'Cetak sekarang',
        tone: 'danger',
      })
      if (!confirmed) return
    }

    setSubmitting(method)
    try {
      const created = await api.createLetter({
        letterType: type,
        issuanceMethod: method,
        purpose: form.purpose.trim(),
        destination: form.destination.trim() || null,
        activityName: form.activity_name.trim() || null,
        activityDate: isSpt ? form.activity_date : null,
        startTime: isSpt ? form.start_time || null : null,
        endTime: isSpt ? form.end_time || null : null,
        departureTime: isSpt ? null : form.departure_time,
        returnTime: isSpt ? null : form.return_time || null,
        vehiclePlate: form.vehicle_plate.trim() || null,
        letterDate: form.letter_date,
      })

      if (method === 'approval') {
        toast.success('Permohonan berhasil dikirim ke Perbekel.')
        navigate(`/staff/surat/${created.letterId}`)
        return
      }

      const baseName = `${meta.shortLabel}-${safeFilename(profile?.employee?.full_name || 'Pegawai')}-${form.letter_date}`
      try {
        await downloadLetterFile({
          versionId: created.versionId,
          kind: 'pdf',
          filename: `${baseName}.pdf`,
        })
        toast.success('PDF surat diunduh. Cetak langsung tidak dihitung sebagai persetujuan.')
      } catch {
        try {
          const previewElement = document.querySelector('.docx-host')
          if (!previewElement) throw new Error('Pratinjau dokumen belum siap.')
          const { default: html2pdf } = await import('html2pdf.js')
          await html2pdf()
            .set({
              margin: 8,
              filename: `${baseName}.pdf`,
              image: { type: 'jpeg', quality: 0.98 },
              html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
              pagebreak: { mode: ['css', 'legacy'] },
            })
            .from(previewElement)
            .save()
          toast.success('PDF berhasil diekspor. Cetak langsung tidak dihitung sebagai persetujuan.')
        } catch {
          await downloadLetterFile({
            versionId: created.versionId,
            kind: 'docx',
            filename: `${baseName}.docx`,
          })
          toast.warning('PDF belum tersedia; berkas DOCX diunduh. Cetak langsung tidak dihitung sebagai persetujuan.')
        }
      }
      navigate(`/staff/surat/${created.letterId}`)
    } catch (error) {
      toast.error(error?.message || 'Gagal membuat surat.')
    } finally {
      setSubmitting(null)
    }
  }

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow={isSpt ? 'Surat Perintah Tugas' : 'Ijin/Dinas Keluar Kantor'}
        title={meta.label}
        description={meta.description}
        actions={
          <>
            <Link to="/staff/riwayat" className="btn btn-secondary btn-sm">
              <ArrowLeft size={15} /> Riwayat
            </Link>
            <Button
              variant="secondary"
              size="sm"
              icon={showPreview ? EyeOff : Eye}
              onClick={togglePreview}
              className="preview-mobile-toggle"
            >
              {showPreview ? 'Tutup pratinjau' : 'Pratinjau'}
            </Button>
          </>
        }
      />

      {templateError ? (
        <div className="alert alert-warning" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} className="icon" />
          <div>
            <div className="alert-title">Template belum siap</div>
            {templateError} Hubungi Perbekel untuk mengunggah template {meta.shortLabel}.
          </div>
        </div>
      ) : null}

      <div className="letter-layout">
        <div className="card form-card" data-reveal>
          <div className="form-section">
            <div className="form-section-head">
              <span className="form-step">1</span>
              <div>
                <h2>Pegawai yang ditugaskan</h2>
                <p>Surat dibuat atas nama akun Anda. Data diambil dari profil pegawai.</p>
              </div>
            </div>
            <div className="self-card">
              <span className="avatar" aria-hidden="true">
                {initials(profile?.employee?.full_name || profile?.full_name)}
              </span>
              <div className="grow" style={{ minWidth: 0 }}>
                <strong>{profile?.employee?.full_name || profile?.full_name}</strong>
                <span>
                  {profile?.employee?.position || 'Staf Desa'}
                  {profile?.employee?.nip ? ` · NIP ${profile.employee.nip}` : ''}
                </span>
              </div>
              <Lock size={16} className="lock" aria-label="Terkunci pada akun Anda" />
            </div>

            <div style={{ marginTop: 14 }}>
              <div className="label" style={{ marginBottom: 6 }}>
                <Hash size={13} /> Pola nomor surat
              </div>
              <div className="number-preview" title={numberPreview}>
                <Hash size={14} className="icon" />
                <span>{numberPreview}</span>
              </div>
              <p className="hint" style={{ marginTop: 6 }}>
                Nomor urut dibiarkan kosong untuk ditulis tangan. Tahun mengikuti tanggal surat.
              </p>
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-head">
              <span className="form-step">2</span>
              <div>
                <h2>{isSpt ? 'Detail kegiatan' : 'Detail izin keluar'}</h2>
                <p>{isSpt ? 'Isi kegiatan, tempat, waktu, dan keperluan dinas.' : 'Isi keperluan serta jam keluar dan kembali.'}</p>
              </div>
            </div>

            <div className="form-grid">
              {isSpt ? (
                <>
                  <Field label="Acara / kegiatan" htmlFor="activity_name" required error={errors.activity_name}>
                    <Input
                      id="activity_name"
                      value={form.activity_name}
                      onChange={(event) => update('activity_name', event.target.value)}
                      placeholder="Contoh: Rapat Koordinasi Administrasi Desa"
                      invalid={Boolean(errors.activity_name)}
                      maxLength={300}
                    />
                  </Field>

                  <Field label="Tempat kegiatan" htmlFor="destination" required error={errors.destination}>
                    <Input
                      id="destination"
                      value={form.destination}
                      onChange={(event) => update('destination', event.target.value)}
                      placeholder="Contoh: Kantor Camat Pekutatan"
                      invalid={Boolean(errors.destination)}
                      maxLength={300}
                    />
                  </Field>

                  <div className="form-grid-2">
                    <Field label="Tanggal kegiatan" htmlFor="activity_date" required error={errors.activity_date}>
                      <div className="input-icon-wrap">
                        <CalendarDays size={16} className="icon" />
                        <Input
                          id="activity_date"
                          type="date"
                          value={form.activity_date}
                          onChange={(event) => update('activity_date', event.target.value)}
                          invalid={Boolean(errors.activity_date)}
                        />
                      </div>
                    </Field>
                    <Field label="Jam mulai" htmlFor="start_time" error={errors.start_time} hint="Opsional">
                      <Input
                        id="start_time"
                        type="time"
                        value={form.start_time}
                        onChange={(event) => update('start_time', event.target.value)}
                        invalid={Boolean(errors.start_time)}
                      />
                    </Field>
                    <Field label="Jam selesai" htmlFor="end_time" error={errors.end_time} hint="Opsional">
                      <Input
                        id="end_time"
                        type="time"
                        value={form.end_time}
                        onChange={(event) => update('end_time', event.target.value)}
                        invalid={Boolean(errors.end_time)}
                      />
                    </Field>
                  </div>

                  <Field label="Keperluan" htmlFor="purpose" required error={errors.purpose}>
                    <Textarea
                      id="purpose"
                      value={form.purpose}
                      onChange={(event) => update('purpose', event.target.value)}
                      placeholder="Uraikan keperluan penugasan secara singkat dan jelas."
                      invalid={Boolean(errors.purpose)}
                      maxLength={500}
                      rows={3}
                    />
                  </Field>

                  <Field label="Nopol kendaraan" htmlFor="vehicle_plate" error={errors.vehicle_plate} hint="Opsional, contoh: DK 1234 AB">
                    <Input
                      id="vehicle_plate"
                      value={form.vehicle_plate}
                      onChange={(event) => update('vehicle_plate', event.target.value.toUpperCase())}
                      placeholder="DK 1234 AB"
                      invalid={Boolean(errors.vehicle_plate)}
                      maxLength={20}
                    />
                  </Field>
                </>
              ) : (
                <>
                  <Field label="Keperluan" htmlFor="purpose" required error={errors.purpose}>
                    <Textarea
                      id="purpose"
                      value={form.purpose}
                      onChange={(event) => update('purpose', event.target.value)}
                      placeholder="Contoh: Koordinasi data kependudukan di Dinas Kependudukan."
                      invalid={Boolean(errors.purpose)}
                      maxLength={500}
                      rows={4}
                    />
                  </Field>

                  <div className="form-grid-2">
                    <Field label="Jam keluar" htmlFor="departure_time" required error={errors.departure_time}>
                      <Input
                        id="departure_time"
                        type="time"
                        value={form.departure_time}
                        onChange={(event) => update('departure_time', event.target.value)}
                        invalid={Boolean(errors.departure_time)}
                      />
                    </Field>
                    <Field label="Jam datang kembali" htmlFor="return_time" error={errors.return_time} hint="Boleh dikosongkan bila belum pasti">
                      <Input
                        id="return_time"
                        type="time"
                        value={form.return_time}
                        onChange={(event) => update('return_time', event.target.value)}
                        invalid={Boolean(errors.return_time)}
                      />
                    </Field>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-head">
              <span className="form-step">3</span>
              <div>
                <h2>Tanggal surat & pengiriman</h2>
                <p>Tanggal surat menentukan tahun pada nomor surat.</p>
              </div>
            </div>
            <Field label="Tanggal surat" htmlFor="letter_date" required error={errors.letter_date}>
              <div className="input-icon-wrap">
                <CalendarDays size={16} className="icon" />
                <Input
                  id="letter_date"
                  type="date"
                  value={form.letter_date}
                  onChange={(event) => update('letter_date', event.target.value)}
                  invalid={Boolean(errors.letter_date)}
                />
              </div>
            </Field>

            <div className="alert alert-info" style={{ marginTop: 14 }}>
              <Info size={16} className="icon" />
              <div>
                <div className="alert-title">Setelah dikirim</div>
                Surat berstatus <strong>Menunggu Persetujuan</strong>. Perbekel akan memeriksa lalu menyetujui
                atau menolak dengan alasan.
              </div>
            </div>
          </div>

          <div className="form-actions">
            <Button
              variant="secondary"
              icon={Printer}
              loading={submitting === 'direct'}
              disabled={Boolean(submitting) || !template}
              onClick={() => handleSubmit('direct')}
            >
              Cetak Langsung
            </Button>
            <Button
              icon={Send}
              loading={submitting === 'approval'}
              disabled={Boolean(submitting) || !template}
              onClick={() => handleSubmit('approval')}
            >
              Kirim Permohonan
            </Button>
          </div>
        </div>

        <aside
          className={`preview-panel${showPreview ? '' : ' is-mobile-hidden'}`}
          ref={previewRef}
          data-reveal
        >
          <div className="card card-flush">
            <div className="preview-panel-head">
              <div>
                <h2>Pratinjau surat</h2>
                <p className="hint" style={{ marginTop: 1 }}>
                  {meta.shortLabel} · belum ditandatangani
                </p>
              </div>
              <span className="badge badge-neutral">Draf</span>
            </div>
            <div className="preview-stage" data-lenis-prevent>
              <DocumentPreview
                data={preview.bytes}
                filename={`Draf-${meta.shortLabel}.docx`}
                loading={templateLoading}
                error={templateError || preview.error}
                onDownload={() =>
                  downloadDraftDocx(preview.bytes, {
                    type,
                    name: profile?.employee?.full_name,
                    date: form.letter_date,
                  })
                }
                downloadLabel="Unduh draf"
                note="Pratinjau ringkas. Unduh DOCX untuk memeriksa tata letak cetak secara penuh."
              />
            </div>
          </div>
          <div className="alert alert-info" style={{ marginTop: 12 }}>
            <Lock size={16} className="icon" />
            <div>
              Tanda tangan Perbekel hanya dibubuhkan setelah surat disetujui, dan tidak akan menimpa versi tanpa
              tanda tangan.
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
