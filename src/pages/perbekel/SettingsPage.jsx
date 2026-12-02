import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Hash, Info, RotateCcw, Save, Settings as SettingsIcon } from 'lucide-react'
import { PageHeader, Badge } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Input, Textarea } from '../../components/ui/Field.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { useSettings } from '../../contexts/SettingsContext.jsx'
import { api } from '../../services/api/index.js'
import { DEFAULT_SETTINGS } from '../../utils/constants.js'
import { formatLetterNumber } from '../../utils/date.js'
import { validateSettings } from '../../utils/validation.js'
import { useReveal } from '../../lib/animations.js'

function buildForm(settings) {
  return {
    government: settings.village_identity?.government || '',
    district: settings.village_identity?.district || '',
    village: settings.village_identity?.village || '',
    address: settings.village_identity?.address || '',
    perbekel_name: settings.village_identity?.perbekel_name || '',
    postal_code: settings.village_identity?.postal_code || '',
    letter_number_pattern: settings.letter_number_pattern || DEFAULT_SETTINGS.letter_number_pattern,
    signature_enabled: Boolean(settings.signature_enabled),
  }
}

export function SettingsPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const { settings, refresh, loading: settingsLoading } = useSettings()
  const [form, setForm] = useState(() => buildForm(settings))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const revealRef = useReveal([settingsLoading])

  useEffect(() => {
    setForm(buildForm(settings))
  }, [settings])

  const preview = useMemo(() => formatLetterNumber(form.letter_number_pattern), [form.letter_number_pattern])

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

  async function handleSave() {
    const validation = validateSettings(form)
    if (!validation.success) {
      setErrors(validation.errors)
      toast.error('Periksa kembali isian pengaturan yang ditandai.')
      return
    }
    setSaving(true)
    try {
      await api.updateSettings({
        village_identity: {
          government: form.government.trim(),
          district: form.district.trim(),
          village: form.village.trim(),
          address: form.address.trim(),
          perbekel_name: form.perbekel_name.trim(),
          postal_code: form.postal_code.trim(),
        },
        letter_number_pattern: form.letter_number_pattern.trim(),
        signature_enabled: form.signature_enabled,
        timezone: settings.timezone || DEFAULT_SETTINGS.timezone,
      })
      await refresh()
      toast.success('Pengaturan berhasil disimpan.')
    } catch (failure) {
      toast.error(failure?.message || 'Gagal menyimpan pengaturan.')
    } finally {
      setSaving(false)
    }
  }

  async function handleResetDefaults() {
    const ok = await confirm({
      title: 'Kembalikan ke nilai bawaan?',
      message: 'Identitas desa dan pola nomor surat akan diisi ulang dengan nilai bawaan. Perubahan belum tersimpan sampai Anda menekan Simpan.',
      confirmLabel: 'Kembalikan',
      tone: 'danger',
    })
    if (!ok) return
    setForm(buildForm(DEFAULT_SETTINGS))
    setErrors({})
  }

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Sistem"
        title="Pengaturan Aplikasi"
        description="Identitas desa dan pola nomor surat yang dipakai pada dokumen."
        actions={
          <>
            <Button variant="secondary" icon={RotateCcw} onClick={handleResetDefaults} disabled={saving}>
              Nilai bawaan
            </Button>
            <Button icon={Save} loading={saving} onClick={handleSave}>
              Simpan pengaturan
            </Button>
          </>
        }
      />

      <div className="settings-grid">
        <div className="card" data-reveal>
          <div className="settings-section">
            <h2>Identitas desa</h2>
            <p>Digunakan pada kop surat dan tampilan aplikasi.</p>
            <div className="stack">
              <div className="form-grid-2">
                <Field label="Pemerintah" htmlFor="set-government" required error={errors.government}>
                  <Input
                    id="set-government"
                    value={form.government}
                    onChange={(event) => update('government', event.target.value)}
                    invalid={Boolean(errors.government)}
                    maxLength={120}
                  />
                </Field>
                <Field label="Kecamatan" htmlFor="set-district" required error={errors.district}>
                  <Input
                    id="set-district"
                    value={form.district}
                    onChange={(event) => update('district', event.target.value)}
                    invalid={Boolean(errors.district)}
                    maxLength={120}
                  />
                </Field>
              </div>
              <div className="form-grid-2">
                <Field label="Desa" htmlFor="set-village" required error={errors.village}>
                  <Input
                    id="set-village"
                    value={form.village}
                    onChange={(event) => update('village', event.target.value)}
                    invalid={Boolean(errors.village)}
                    maxLength={120}
                  />
                </Field>
                <Field label="Kode pos" htmlFor="set-postal" error={errors.postal_code} hint="Opsional">
                  <Input
                    id="set-postal"
                    value={form.postal_code}
                    onChange={(event) => update('postal_code', event.target.value)}
                    invalid={Boolean(errors.postal_code)}
                    maxLength={10}
                  />
                </Field>
              </div>
              <Field label="Alamat kantor" htmlFor="set-address" required error={errors.address}>
                <Textarea
                  id="set-address"
                  rows={2}
                  value={form.address}
                  onChange={(event) => update('address', event.target.value)}
                  invalid={Boolean(errors.address)}
                  maxLength={300}
                />
              </Field>
              <Field
                label="Nama Perbekel"
                htmlFor="set-perbekel"
                required
                error={errors.perbekel_name}
                hint="Nama tercetak pada blok tanda tangan surat."
              >
                <Input
                  id="set-perbekel"
                  value={form.perbekel_name}
                  onChange={(event) => update('perbekel_name', event.target.value)}
                  invalid={Boolean(errors.perbekel_name)}
                  maxLength={120}
                />
              </Field>
            </div>
          </div>

          <div className="settings-section">
            <h2>Pola nomor surat</h2>
            <p>
              Gunakan <code className="mono">{'{tahun}'}</code> untuk tahun otomatis. Nomor urut sengaja dibiarkan
              kosong untuk ditulis tangan.
            </p>
            <Field label="Pola nomor" htmlFor="set-pattern" required error={errors.letter_number_pattern}>
              <div className="input-icon-wrap">
                <Hash size={16} className="icon" />
                <Input
                  id="set-pattern"
                  value={form.letter_number_pattern}
                  onChange={(event) => update('letter_number_pattern', event.target.value)}
                  invalid={Boolean(errors.letter_number_pattern)}
                  maxLength={120}
                />
              </div>
            </Field>
            <div className="number-preview" style={{ marginTop: 12 }}>
              <Hash size={14} className="icon" />
              <span>{preview}</span>
            </div>
            <p className="hint" style={{ marginTop: 6 }}>
              Contoh pratinjau untuk tahun berjalan. Nomor urut tetap kosong pada dokumen.
            </p>
          </div>

          <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button variant="secondary" onClick={handleResetDefaults} disabled={saving}>
              Reset
            </Button>
            <Button icon={Save} loading={saving} onClick={handleSave}>
              Simpan
            </Button>
          </div>
        </div>

        <div className="stack">
          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Ringkasan</h2>
                <p className="sub">Nilai yang tersimpan saat ini.</p>
              </div>
              <Badge tone="primary" dot>
                {settings.village || 'Desa'}
              </Badge>
            </div>
            <div className="card-body">
              <div className="info-grid" style={{ gridTemplateColumns: '1fr' }}>
                <div className="info-row">
                  <span className="info-label">Pemerintah</span>
                  <span className="info-value">{settings.village_identity?.government || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Kecamatan</span>
                  <span className="info-value">{settings.village_identity?.district || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Desa</span>
                  <span className="info-value strong">{settings.village_identity?.village || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Perbekel</span>
                  <span className="info-value">{settings.village_identity?.perbekel_name || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Zona waktu</span>
                  <span className="info-value">{settings.timezone || DEFAULT_SETTINGS.timezone}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-body">
              <div className="alert alert-info" style={{ marginBottom: 12 }}>
                <Info size={16} className="icon" />
                <div>
                  <div className="alert-title">Nomor urut manual</div>
                  Sesuai kebiasaan administrasi desa, nomor urut surat dikosongkan agar ditulis tangan pada buku
                  agenda.
                </div>
              </div>
              <div className="alert alert-success">
                <CheckCircle2 size={16} className="icon" />
                <div>
                  <div className="alert-title">Perubahan aman</div>
                  Perubahan pengaturan hanya memengaruhi surat baru, bukan dokumen yang sudah dibuat.
                </div>
              </div>
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-body">
              <div className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
                <span className="stat-icon green" aria-hidden="true">
                  <SettingsIcon size={17} />
                </span>
                <div>
                  <h3 style={{ fontSize: '0.875rem' }}>Tentang pengaturan</h3>
                  <p className="text-xs text-muted" style={{ marginTop: 3 }}>
                    Perubahan disimpan melalui Edge Function dengan validasi peran Perbekel.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {Object.keys(errors).length ? (
        <div className="alert alert-warning" style={{ marginTop: 16 }}>
          <AlertCircle size={16} className="icon" />
          <div>Beberapa isian perlu diperbaiki sebelum pengaturan dapat disimpan.</div>
        </div>
      ) : null}
    </div>
  )
}
