import { useEffect, useState } from 'react'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  FileClock,
  FileStack,
  PenLine,
  SearchX,
  Settings,
  ShieldCheck,
  UserRound,
  XCircle,
} from 'lucide-react'
import { PageHeader, Pagination, EmptyState, Badge } from '../../components/ui/primitives.jsx'
import { SearchInput, Select } from '../../components/ui/Field.jsx'
import { api } from '../../services/api/index.js'
import { useDebouncedValue, useReveal } from '../../lib/animations.js'
import { formatDateTime, relativeTime } from '../../utils/date.js'

const PAGE_SIZE = 20

const ACTIONS = [
  { value: '', label: 'Semua tindakan' },
  { value: 'letter.created', label: 'Surat diajukan' },
  { value: 'letter.printed', label: 'Surat dicetak' },
  { value: 'letter.approved', label: 'Surat disetujui' },
  { value: 'letter.rejected', label: 'Surat ditolak' },
  { value: 'employee.created', label: 'Pegawai ditambahkan' },
  { value: 'employee.updated', label: 'Pegawai diperbarui' },
  { value: 'employee.activated', label: 'Pegawai diaktifkan' },
  { value: 'employee.deactivated', label: 'Pegawai dinonaktifkan' },
  { value: 'template.uploaded', label: 'Template diunggah' },
  { value: 'template.activated', label: 'Template diaktifkan' },
  { value: 'signature.uploaded', label: 'Tanda tangan diunggah' },
  { value: 'signature.activated', label: 'Tanda tangan diaktifkan' },
  { value: 'settings.updated', label: 'Pengaturan diperbarui' },
]

const ENTITIES = [
  { value: '', label: 'Semua objek' },
  { value: 'letter', label: 'Surat' },
  { value: 'employee', label: 'Pegawai' },
  { value: 'template', label: 'Template' },
  { value: 'signature', label: 'Tanda tangan' },
  { value: 'settings', label: 'Pengaturan' },
]

const ACTION_META = {
  'letter.created': { text: 'mengajukan surat', tone: 'green', icon: FileClock },
  'letter.printed': { text: 'mencetak surat langsung', tone: 'gold', icon: FileClock },
  'letter.approved': { text: 'menyetujui surat', tone: 'green', icon: CheckCircle2 },
  'letter.rejected': { text: 'menolak surat', tone: 'red', icon: XCircle },
  'employee.created': { text: 'menambahkan pegawai', tone: 'green', icon: UserRound },
  'employee.updated': { text: 'memperbarui pegawai', tone: 'gold', icon: UserRound },
  'employee.activated': { text: 'mengaktifkan pegawai', tone: 'green', icon: UserRound },
  'employee.deactivated': { text: 'menonaktifkan pegawai', tone: 'red', icon: UserRound },
  'template.uploaded': { text: 'mengunggah template', tone: 'green', icon: FileStack },
  'template.activated': { text: 'mengaktifkan template', tone: 'gold', icon: FileStack },
  'signature.uploaded': { text: 'mengunggah tanda tangan', tone: 'green', icon: PenLine },
  'signature.activated': { text: 'mengaktifkan tanda tangan', tone: 'gold', icon: PenLine },
  'settings.updated': { text: 'memperbarui pengaturan', tone: 'blue', icon: Settings },
}

function actionMeta(action) {
  return ACTION_META[action] || { text: action?.replace(/\./g, ' ') || 'melakukan tindakan', tone: 'blue', icon: Activity }
}

function detailOf(item) {
  const metadata = item.metadata || {}
  const parts = []
  if (metadata.type) parts.push(`jenis ${metadata.type === 'izin' ? 'izin keluar' : 'SPT'}`)
  if (metadata.name) parts.push(metadata.name)
  if (metadata.version) parts.push(`versi ${metadata.version}`)
  if (metadata.method === 'direct') parts.push('cetak langsung')
  return parts.join(' · ')
}

export function ActivityPage() {
  const [action, setAction] = useState('')
  const [entityType, setEntityType] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const revealRef = useReveal([loading, items.length])

  useEffect(() => {
    setPage(1)
  }, [action, entityType, debouncedSearch])

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const filters = {}
        if (action) filters.action = action
        if (entityType) filters.entityType = entityType
        if (debouncedSearch) filters.search = debouncedSearch
        const result = await api.listActivity({ page, pageSize: PAGE_SIZE, filters })
        if (!active) return
        setItems(result.items)
        setTotal(result.total)
      } catch (failure) {
        if (active) setError(failure?.message || 'Gagal memuat log aktivitas.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [action, entityType, debouncedSearch, page])

  const hasFilters = Boolean(action || entityType || search)

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Laporan"
        title="Log Aktivitas"
        description="Jejak audit tindakan penting pada aplikasi: pengajuan, persetujuan, pegawai, template, dan pengaturan."
        actions={
          <Badge tone="primary" dot>
            {total} catatan
          </Badge>
        }
      />

      <div className="card" data-reveal style={{ marginBottom: 16 }}>
        <div className="card-body-tight">
          <div className="activity-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Cari tindakan atau objek…" />
            <Select value={action} onChange={(event) => setAction(event.target.value)} aria-label="Filter tindakan">
              {ACTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Select
              value={entityType}
              onChange={(event) => setEntityType(event.target.value)}
              aria-label="Filter objek"
            >
              {ENTITIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <SearchX size={17} className="icon" />
          <div>{error}</div>
        </div>
      ) : null}

      <div className="card card-flush" data-reveal>
        {loading ? (
          <div style={{ padding: 18 }}>
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="log-skeleton">
                <span className="skeleton" style={{ width: 34, height: 34, borderRadius: 9, flex: 'none' }} />
                <div className="grow">
                  <div className="skeleton skeleton-line" style={{ width: `${72 - index * 4}%` }} />
                  <div className="skeleton skeleton-line" style={{ width: '40%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : items.length ? (
          <div className="log-list">
            {items.map((item) => {
              const meta = actionMeta(item.action)
              const Icon = meta.icon
              const detail = detailOf(item)
              return (
                <div key={item.id} className="log-item">
                  <span className={`log-icon ${meta.tone}`} aria-hidden="true">
                    <Icon size={16} />
                  </span>
                  <div className="log-body">
                    <div className="log-title">
                      <strong>{item.actor?.full_name || 'Sistem'}</strong> {meta.text}
                      {detail ? <span className="text-muted"> — {detail}</span> : null}
                    </div>
                    <div className="log-meta">
                      <span>{formatDateTime(item.created_at)}</span>
                      <span>{relativeTime(item.created_at)}</span>
                      {item.entity_type ? <span className="mono">{item.entity_type}</span> : null}
                      {item.actor?.role ? (
                        <span>
                          <ShieldCheck size={11} /> {item.actor.role === 'perbekel' ? 'Perbekel' : 'Staf'}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon={hasFilters ? AlertCircle : Activity}
            title={hasFilters ? 'Tidak ada catatan yang cocok' : 'Belum ada aktivitas'}
            description={
              hasFilters
                ? 'Coba ubah atau bersihkan filter untuk melihat catatan lain.'
                : 'Tindakan penting akan tercatat otomatis di sini.'
            }
          />
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
      </div>
    </div>
  )
}
