import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Download,
  FileSpreadsheet,
  Filter,
  Inbox,
  Printer,
  Users,
  XCircle,
} from 'lucide-react'
import { PageHeader, StatCard, StatusBadge, TypeBadge, EmptyState, PageLoader, Badge } from '../../components/ui/primitives.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Select } from '../../components/ui/Field.jsx'
import { useToast } from '../../components/ui/Toast.jsx'
import { api } from '../../services/api/index.js'
import { currentYearWITA, formatDateShort } from '../../utils/date.js'
import { useReveal, animateBars } from '../../lib/animations.js'

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function monthLabel(month) {
  if (!/^\d{4}-\d{2}$/.test(month)) return month || '—'
  const [year, value] = month.split('-')
  return `${MONTH_LABELS[Number(value) - 1] || value} ${year.slice(2)}`
}

export function ReportsPage() {
  const toast = useToast()
  const [year, setYear] = useState(currentYearWITA())
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [employees, setEmployees] = useState([])
  const [letters, setLetters] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const chartRef = useRef(null)
  const revealRef = useReveal([loading])

  const years = useMemo(() => {
    const current = Number(currentYearWITA())
    return [current, current - 1, current - 2, current - 3]
  }, [])

  useEffect(() => {
    api
      .getEmployeeOptions()
      .then(setEmployees)
      .catch(() => setEmployees([]))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.fetchReportLetters({
        year: year || undefined,
        type: type || undefined,
        status: status || undefined,
        employeeId: employeeId || undefined,
      })
      setLetters(data)
    } catch (failure) {
      setError(failure?.message || 'Gagal memuat laporan.')
    } finally {
      setLoading(false)
    }
  }, [year, type, status, employeeId])

  useEffect(() => {
    load()
  }, [load])

  const report = useMemo(() => api.aggregateReport(letters), [letters])

  useEffect(() => {
    if (!loading) animateBars(chartRef.current)
  }, [loading, report.byMonth.length])

  const maxMonth = Math.max(1, ...report.byMonth.map((item) => item.total))

  async function handleExport() {
    setExporting(true)
    try {
      const XLSX = await import('xlsx')
      const rows = letters.map((letter, index) => ({
        No: index + 1,
        Tanggal: letter.letter_date || '',
        Jenis: letter.letter_type?.code === 'izin' ? 'Izin Keluar' : 'SPT',
        Pegawai: letter.employee?.full_name || '',
        Jabatan: letter.employee?.position || '',
        NIP: letter.employee?.nip || '',
        Kegiatan: letter.activity_name || '',
        Tujuan: letter.destination || '',
        Keperluan: letter.purpose || '',
        Status: letter.status || '',
        Metode: letter.issuance_method === 'direct' ? 'Cetak Langsung' : 'Persetujuan',
      }))
      const summaryRows = [
        ['Ringkasan Laporan Surat'],
        ['Tahun', year],
        ['Total surat', report.summary.total],
        ['Disetujui', report.summary.approved],
        ['Ditolak', report.summary.rejected],
        ['Menunggu', report.summary.pending],
        ['Cetak langsung', report.summary.direct],
        ['SPT', report.summary.spt],
        ['Izin Keluar', report.summary.izin],
      ]
      const workbook = XLSX.utils.book_new()
      const detailSheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Info: 'Tidak ada data pada filter ini' }])
      const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows)
      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan')
      XLSX.utils.book_append_sheet(workbook, detailSheet, 'Daftar Surat')
      XLSX.writeFile(workbook, `Laporan-Surat-${year || 'semua'}.xlsx`)
      toast.success('Laporan berhasil diekspor ke Excel.')
    } catch (failure) {
      toast.error(failure?.message || 'Gagal mengekspor laporan.')
    } finally {
      setExporting(false)
    }
  }

  const hasFilters = Boolean(type || status || employeeId)

  if (loading && !letters.length) {
    return (
      <div ref={revealRef}>
        <PageHeader eyebrow="Laporan" title="Laporan Surat" description="Rekap surat desa." />
        <PageLoader label="Menyusun laporan…" />
      </div>
    )
  }

  return (
    <div ref={revealRef}>
      <PageHeader
        eyebrow="Laporan"
        title="Laporan Surat"
        description="Rekap surat berdasarkan tahun, jenis, status, dan pegawai. Ekspor ke Excel untuk arsip."
        actions={
          <Button icon={Download} loading={exporting} onClick={handleExport}>
            Ekspor Excel
          </Button>
        }
      />

      <div className="card" data-reveal style={{ marginBottom: 16 }}>
        <div className="report-filters">
          <Select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Filter tahun">
            <option value="">Semua tahun</option>
            {years.map((value) => (
              <option key={value} value={value}>
                Tahun {value}
              </option>
            ))}
          </Select>
          <Select value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter jenis surat">
            <option value="">Semua jenis</option>
            <option value="spt">Surat Perintah Tugas</option>
            <option value="izin">Izin/Dinas Keluar</option>
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter status">
            <option value="">Semua status</option>
            <option value="pending_approval">Menunggu Persetujuan</option>
            <option value="printed_pending_approval">Cetak Langsung</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </Select>
          <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} aria-label="Filter pegawai">
            <option value="">Semua pegawai</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} className="icon" />
          <div>{error}</div>
        </div>
      ) : null}

      <div className="report-summary" style={{ marginBottom: 16 }}>
        <StatCard label="Total" value={report.summary.total} icon={FileSpreadsheet} tone="green" loading={loading} />
        <StatCard label="Disetujui" value={report.summary.approved} icon={CheckCircle2} tone="blue" loading={loading} />
        <StatCard label="Menunggu" value={report.summary.pending} icon={Clock3} tone="gold" loading={loading} />
        <StatCard label="Ditolak" value={report.summary.rejected} icon={XCircle} tone="red" loading={loading} />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Surat per bulan</h2>
                <p className="sub">Jumlah surat berdasarkan bulan tanggal surat.</p>
              </div>
              <Badge tone="primary" dot>
                {report.summary.spt} SPT · {report.summary.izin} Izin
              </Badge>
            </div>
            {report.byMonth.length ? (
              <div className="report-chart" ref={chartRef} data-lenis-prevent>
                {report.byMonth.map((item) => (
                  <div key={item.month} className="bar-col" title={`${monthLabel(item.month)}: ${item.total} surat`}>
                    <span className="bar-value">{item.total}</span>
                    <div className="bar" style={{ height: `${Math.max(4, (item.total / maxMonth) * 100)}%` }} />
                    <span className="bar-label">{monthLabel(item.month)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={BarChart3} title="Belum ada data" description="Tidak ada surat pada filter ini." />
            )}
          </section>

          <section className="card card-flush" data-reveal>
            <div className="card-header">
              <div>
                <h2>Rekap per pegawai</h2>
                <p className="sub">Jumlah surat yang dibuat tiap pegawai.</p>
              </div>
              <Users size={17} className="text-faint" aria-hidden="true" />
            </div>
            {report.byEmployee.length ? (
              <div className="table-wrap">
                <table className="data-table" style={{ minWidth: 560 }}>
                  <thead>
                    <tr>
                      <th>Pegawai</th>
                      <th>Total</th>
                      <th>Disetujui</th>
                      <th>Ditolak</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.byEmployee.map((row) => (
                      <tr key={row.name}>
                        <td>
                          <span className="cell-strong">{row.name}</span>
                          <span className="cell-sub">{row.position || '—'}</span>
                        </td>
                        <td className="nowrap">{row.total}</td>
                        <td className="nowrap">{row.approved}</td>
                        <td className="nowrap">{row.rejected}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={Users} title="Belum ada data pegawai" description="Data muncul setelah ada surat." />
            )}
          </section>
        </div>

        <div className="dash-col">
          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Metode penerbitan</h2>
                <p className="sub">Perbandingan permohonan dan cetak langsung.</p>
              </div>
              <Printer size={17} className="text-faint" aria-hidden="true" />
            </div>
            <div className="card-body stack-sm">
              <div className="metric-row">
                <span className="text-sm">Permohonan persetujuan</span>
                <strong>{report.summary.total - report.summary.direct}</strong>
              </div>
              <div className="progress">
                <div
                  className="progress-bar"
                  style={{
                    width: `${report.summary.total ? ((report.summary.total - report.summary.direct) / report.summary.total) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="metric-row" style={{ marginTop: 8 }}>
                <span className="text-sm">Cetak langsung</span>
                <strong>{report.summary.direct}</strong>
              </div>
              <div className="progress">
                <div
                  className="progress-bar"
                  style={{
                    width: `${report.summary.total ? (report.summary.direct / report.summary.total) * 100 : 0}%`,
                    background: 'var(--gold-500)',
                  }}
                />
              </div>
              <p className="hint" style={{ marginTop: 8 }}>
                Cetak langsung tetap berstatus belum disetujui sampai diperiksa Perbekel.
              </p>
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-body">
              <div className="alert alert-info">
                <Filter size={15} className="icon" />
                <div>
                  <div className="alert-title">{hasFilters ? 'Filter aktif' : 'Semua data'}</div>
                  {hasFilters
                    ? 'Laporan mengikuti filter yang dipilih. Bersihkan filter untuk melihat seluruh surat.'
                    : 'Menampilkan seluruh surat pada tahun yang dipilih.'}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section className="card card-flush" data-reveal style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h2>Daftar surat</h2>
            <p className="sub">{letters.length} surat pada filter ini.</p>
          </div>
          <Button size="sm" variant="secondary" icon={Download} loading={exporting} onClick={handleExport}>
            Excel
          </Button>
        </div>
        {letters.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis</th>
                  <th>Pegawai</th>
                  <th>Kegiatan / keperluan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {letters.slice(0, 100).map((letter) => (
                  <tr key={letter.id}>
                    <td className="nowrap">{formatDateShort(letter.letter_date)}</td>
                    <td>
                      <TypeBadge type={letter.letter_type} />
                    </td>
                    <td>{letter.employee?.full_name || '—'}</td>
                    <td className="truncate" style={{ maxWidth: 280 }}>
                      {letter.activity_name || letter.purpose || '—'}
                    </td>
                    <td>
                      <StatusBadge status={letter.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={Inbox} title="Tidak ada surat" description="Tidak ada surat pada filter ini." />
        )}
        {letters.length > 100 ? (
          <div className="card-footer text-xs text-muted">
            Menampilkan 100 surat pertama. Ekspor Excel untuk daftar lengkap.
          </div>
        ) : null}
      </section>
    </div>
  )
}
