import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ClipboardList,
  DoorOpen,
  Eye,
  FilePlus2,
  Inbox,
  SearchX,
} from 'lucide-react'
import { PageHeader, Pagination, StatusBadge, Tabs, TypeBadge, EmptyState } from '../../components/ui/primitives.jsx'
import { SearchInput, Select } from '../../components/ui/Field.jsx'
import { api } from '../../services/api/index.js'
import { useDebouncedValue, useReveal } from '../../lib/animations.js'
import { formatDateShort } from '../../utils/date.js'

const TABS = [
  { value: '', label: 'Semua' },
  { value: 'pending', label: 'Menunggu' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'rejected', label: 'Ditolak' },
]

const PAGE_SIZE = 10

export function StaffHistoryPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [type, setType] = useState('')
  const [month, setMonth] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const revealRef = useReveal([loading, items.length])

  useEffect(() => {
    const next = searchParams.get('status')
    if (next !== null) setStatus(next)
  }, [searchParams])

  useEffect(() => {
    setPage(1)
  }, [status, type, month, debouncedSearch])

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const filters = {}
        if (status === 'pending') filters.statuses = ['pending_approval', 'printed_pending_approval']
        else if (status) filters.status = status
        if (type) filters.type = type
        if (month) filters.month = month
        if (debouncedSearch) filters.search = debouncedSearch
        const result = await api.listLetters({ filters, page, pageSize: PAGE_SIZE })
        if (!active) return
        setItems(result.items)
        setTotal(result.total)
      } catch (failure) {
        if (active) setError(failure?.message || 'Gagal memuat riwayat surat.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [status, type, month, debouncedSearch, page])

  useEffect(() => {
    let active = true
    api
      .getLetterStats()
      .then((value) => {
        if (active) setStats(value)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const tabItems = TABS.map((tab) => {
    if (!stats) return tab
    if (tab.value === '') return { ...tab, count: stats.total }
    if (tab.value === 'pending') return { ...tab, count: stats.unchecked }
    if (tab.value === 'approved') return { ...tab, count: stats.approved }
    if (tab.value === 'rejected') return { ...tab, count: stats.rejected }
    return tab
  })

  const hasFilters = Boolean(status || type || month || search)

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Arsip pribadi"
        title="Riwayat Surat"
        description="Semua surat yang Anda buat, lengkap dengan status persetujuan dan berkasnya."
        actions={
          <>
            <Link to="/staff/izin" className="btn btn-secondary btn-sm">
              <DoorOpen size={15} /> Buat Izin
            </Link>
            <Link to="/staff/spt" className="btn btn-primary btn-sm">
              <FilePlus2 size={15} /> Buat SPT
            </Link>
          </>
        }
      />

      <div className="card" data-reveal style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Tabs items={tabItems} value={status} onChange={setStatus} ariaLabel="Filter status surat" />
          <div className="history-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="Cari kegiatan, tujuan, atau keperluan…" />
            <div className="row wrap" style={{ gap: 8 }}>
              <Select value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter jenis surat">
                <option value="">Semua jenis</option>
                <option value="spt">Surat Perintah Tugas</option>
                <option value="izin">Izin/Dinas Keluar</option>
              </Select>
              <input
                type="month"
                className="input"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                aria-label="Filter bulan"
                style={{ maxWidth: 170 }}
              />
            </div>
          </div>
          {hasFilters ? (
            <div className="row wrap" style={{ gap: 8 }}>
              {status ? <span className="chip">Status: {TABS.find((tab) => tab.value === status)?.label}</span> : null}
              {type ? <span className="chip">Jenis: {type === 'spt' ? 'SPT' : 'Izin Keluar'}</span> : null}
              {month ? <span className="chip">Bulan: {month}</span> : null}
              {search ? <span className="chip">Cari: {search}</span> : null}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setStatus('')
                  setType('')
                  setMonth('')
                  setSearch('')
                }}
              >
                Bersihkan filter
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <SearchX size={17} className="icon" />
          <div>{error}</div>
        </div>
      ) : null}

      <div className="card card-flush" data-reveal>
        <div className="table-wrap table-desktop">
          <table className="data-table">
            <thead>
              <tr>
                <th>Surat</th>
                <th>Jenis</th>
                <th>Tanggal</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={5}>
                      <div className="skeleton skeleton-line" style={{ margin: 0, width: `${70 - index * 6}%` }} />
                    </td>
                  </tr>
                ))
              ) : items.length ? (
                items.map((letter) => (
                  <tr
                    key={letter.id}
                    onClick={() => navigate(`/staff/surat/${letter.id}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <span className="cell-strong">{letter.activity_name || letter.purpose || 'Surat dinas'}</span>
                      <span className="cell-sub">{letter.destination || 'Kantor Desa Pekutatan'}</span>
                    </td>
                    <td>
                      <TypeBadge type={letter.letter_type} />
                    </td>
                    <td className="nowrap">{formatDateShort(letter.letter_date)}</td>
                    <td>
                      <StatusBadge status={letter.status} />
                    </td>
                    <td>
                      <div className="actions">
                        <Link
                          to={`/staff/surat/${letter.id}`}
                          className="btn btn-ghost btn-icon btn-sm"
                          aria-label="Lihat detail surat"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Eye size={16} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={Inbox}
                      title={hasFilters ? 'Tidak ada surat yang cocok' : 'Belum ada surat'}
                      description={
                        hasFilters
                          ? 'Coba ubah atau bersihkan filter untuk melihat surat lainnya.'
                          : 'Surat yang Anda buat akan muncul di sini.'
                      }
                      action={
                        !hasFilters ? (
                          <Link to="/staff/spt" className="btn btn-primary btn-sm">
                            <FilePlus2 size={15} /> Buat surat
                          </Link>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="list-cards" style={{ padding: 12 }}>
          {loading ? (
            <div style={{ padding: 8 }}>
              <div className="skeleton skeleton-line" style={{ width: '78%' }} />
              <div className="skeleton skeleton-line" style={{ width: '60%' }} />
            </div>
          ) : items.length ? (
            items.map((letter) => {
              const isIzin = letter.letter_type?.code === 'izin'
              const Icon = isIzin ? DoorOpen : ClipboardList
              return (
                <Link key={letter.id} to={`/staff/surat/${letter.id}`} className="list-card">
                  <div className="list-card-top">
                    <div style={{ display: 'flex', gap: 10, minWidth: 0 }}>
                      <span className={`recent-icon ${isIzin ? 'izin' : 'spt'}`} aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="list-card-title">
                          {letter.activity_name || letter.purpose || 'Surat dinas'}
                        </div>
                        <div className="list-card-meta">
                          <span>{isIzin ? 'Izin Keluar' : 'SPT'}</span>
                          <span>{formatDateShort(letter.letter_date)}</span>
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={letter.status} />
                  </div>
                  <div className="list-card-meta">
                    <span className="truncate">{letter.destination || 'Kantor Desa Pekutatan'}</span>
                  </div>
                </Link>
              )
            })
          ) : (
            <EmptyState
              icon={Inbox}
              title={hasFilters ? 'Tidak ada surat yang cocok' : 'Belum ada surat'}
              description={hasFilters ? 'Coba ubah atau bersihkan filter.' : 'Surat yang Anda buat akan muncul di sini.'}
            />
          )}
        </div>

        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
      </div>
    </div>
  )
}
