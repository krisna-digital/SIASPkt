import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  DoorOpen,
  FileCheck2,
  FileClock,
  FileStack,
  Files,
  PenLine,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { api } from '../../services/api/index.js'
import { StatCard, StatusBadge } from '../../components/ui/primitives.jsx'
import { useReveal, animateTimeline } from '../../lib/animations.js'
import { formatDateLong, formatDateShort, relativeTime } from '../../utils/date.js'

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Makassar' }).format(
      new Date(),
    ),
  )
  if (hour < 11) return 'Selamat pagi'
  if (hour < 15) return 'Selamat siang'
  if (hour < 18) return 'Selamat sore'
  return 'Selamat malam'
}

const ACTION_LABELS = {
  'letter.created': { text: 'mengajukan surat baru', tone: 'green', icon: FileClock },
  'letter.printed': { text: 'mencetak surat langsung', tone: 'gold', icon: FileCheck2 },
  'letter.approved': { text: 'menyetujui surat', tone: 'green', icon: CheckCircle2 },
  'letter.rejected': { text: 'menolak surat', tone: 'red', icon: XCircle },
  'employee.created': { text: 'menambahkan pegawai', tone: 'green', icon: Users },
  'employee.updated': { text: 'memperbarui data pegawai', tone: 'gold', icon: Users },
  'template.uploaded': { text: 'mengunggah template', tone: 'green', icon: FileStack },
  'template.activated': { text: 'mengaktifkan template', tone: 'gold', icon: FileStack },
  'signature.uploaded': { text: 'mengunggah tanda tangan', tone: 'green', icon: PenLine },
  'settings.updated': { text: 'memperbarui pengaturan', tone: 'gold', icon: Settings },
}

function describe(action) {
  return ACTION_LABELS[action] || { text: action?.replace(/\./g, ' ') || 'melakukan tindakan', tone: 'blue', icon: Activity }
}

export function PerbekelDashboardPage() {
  const { profile } = useAuth()
  const [stats, setStats] = useState(null)
  const [unchecked, setUnchecked] = useState([])
  const [activity, setActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const revealRef = useReveal([loading])
  const timelineRef = useRef(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [nextStats, pending, logs] = await Promise.all([
          api.getLetterStats(),
          api.getUncheckedLetters(5),
          api.listActivity({ page: 1, pageSize: 6 }),
        ])
        if (!active) return
        setStats(nextStats)
        setUnchecked(pending)
        setActivity(logs.items)
      } catch {
        if (active) {
          setStats({ total: 0, pending_approval: 0, printed_pending_approval: 0, approved: 0, rejected: 0, unchecked: 0 })
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    const unsubscribe = api.subscribeLetters({ role: 'perbekel', onChange: () => load() })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  useLayoutEffect(() => {
    if (loading) return
    animateTimeline(timelineRef.current)
  }, [loading])

  const pending = stats?.unchecked || 0

  return (
    <div ref={revealRef}>
      <section className="dash-greeting" data-reveal>
        <div className="dash-greeting-text">
          <div className="eyebrow">
            <Sparkles size={13} /> {greeting()}, {profile?.full_name || 'Perbekel'}
          </div>
          <h1>Pantau administrasi surat desa.</h1>
          <p>
            {formatDateLong(new Date())} · {pending > 0 ? `${pending} surat menunggu pemeriksaan Anda.` : 'Tidak ada surat yang menunggu pemeriksaan.'}
          </p>
          <div className="dash-greeting-actions" style={{ marginTop: 18 }}>
            <Link to="/perbekel/surat" className="btn btn-gold">
              <ClipboardList size={16} /> Periksa Surat
            </Link>
            <Link to="/perbekel/laporan" className="btn btn-secondary">
              <BarChart3 size={16} /> Lihat Laporan
            </Link>
          </div>
        </div>
      </section>

      {pending > 0 ? (
        <div className="alert alert-warning" style={{ marginBottom: 18 }} data-reveal>
          <Clock3 size={17} className="icon" />
          <div className="grow">
            <div className="alert-title">{pending} surat menunggu persetujuan</div>
            Termasuk surat yang dicetak langsung tanpa tanda tangan. Periksa lalu setujui atau tolak dengan alasan.
          </div>
          <Link to="/perbekel/surat?status=pending" className="btn btn-sm btn-secondary">
            Periksa
          </Link>
        </div>
      ) : null}

      <div className="stats-grid">
        <StatCard label="Total surat" value={stats?.total ?? 0} icon={Files} tone="green" loading={loading} foot="Seluruh desa" />
        <StatCard
          label="Menunggu"
          value={pending}
          icon={Clock3}
          tone="gold"
          loading={loading}
          foot="Perlu diperiksa"
        />
        <StatCard
          label="Disetujui"
          value={stats?.approved ?? 0}
          icon={CheckCircle2}
          tone="blue"
          loading={loading}
          foot="Sudah ditandatangani"
        />
        <StatCard
          label="Ditolak"
          value={stats?.rejected ?? 0}
          icon={XCircle}
          tone="red"
          loading={loading}
          foot="Dengan alasan"
        />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="card card-flush" data-reveal>
            <div className="card-header">
              <div>
                <h2>Perlu persetujuan</h2>
                <p className="sub">Surat terbaru yang menunggu keputusan Anda.</p>
              </div>
              <Link to="/perbekel/surat" className="link-more">
                Lihat semua <ArrowRight size={13} />
              </Link>
            </div>
            {loading ? (
              <div style={{ padding: 18 }}>
                <div className="skeleton skeleton-line" style={{ width: '82%' }} />
                <div className="skeleton skeleton-line" style={{ width: '64%' }} />
                <div className="skeleton skeleton-line" style={{ width: '74%' }} />
              </div>
            ) : unchecked.length ? (
              <div className="recent-list">
                {unchecked.map((letter) => {
                  const isIzin = letter.letter_type?.code === 'izin'
                  const Icon = isIzin ? DoorOpen : ClipboardList
                  return (
                    <Link key={letter.id} to={`/perbekel/surat/${letter.id}`} className="recent-item">
                      <span className={`recent-icon ${isIzin ? 'izin' : 'spt'}`} aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <span className="recent-body">
                        <span className="recent-title">
                          {letter.activity_name || letter.purpose || 'Surat dinas'}
                        </span>
                        <span className="recent-meta">
                          <span>
                            <FileCheck2 size={11} /> {letter.employee?.full_name || 'Pegawai'}
                          </span>
                          <span>{formatDateShort(letter.letter_date)}</span>
                        </span>
                      </span>
                      <span className="recent-side">
                        <StatusBadge status={letter.status} />
                        <ChevronRight size={15} className="text-faint" aria-hidden="true" />
                      </span>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="empty-state" style={{ padding: '34px 20px' }}>
                <span className="empty-icon" aria-hidden="true">
                  <ShieldCheck size={24} />
                </span>
                <h3>Semua surat sudah diperiksa</h3>
                <p>Tidak ada permohonan yang menunggu keputusan saat ini.</p>
              </div>
            )}
          </section>

          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Aktivitas terbaru</h2>
                <p className="sub">Jejak tindakan terakhir pada sistem.</p>
              </div>
              <Link to="/perbekel/aktivitas" className="link-more">
                Log lengkap <ArrowRight size={13} />
              </Link>
            </div>
            <div className="card-body">
              {loading ? (
                <div className="stack-sm">
                  <div className="skeleton skeleton-line" style={{ width: '76%' }} />
                  <div className="skeleton skeleton-line" style={{ width: '58%' }} />
                </div>
              ) : activity.length ? (
                <div className="timeline" ref={timelineRef}>
                  {activity.map((item) => {
                    const meta = describe(item.action)
                    const Icon = meta.icon
                    return (
                      <div key={item.id} className="timeline-item">
                        <span className={`timeline-marker ${meta.tone}`} aria-hidden="true">
                          <Icon size={13} />
                        </span>
                        <div className="timeline-body">
                          <div className="timeline-title">
                            <strong>{item.actor?.full_name || 'Sistem'}</strong> {meta.text}
                          </div>
                          <div className="timeline-meta">{relativeTime(item.created_at)}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted">Belum ada aktivitas yang tercatat.</p>
              )}
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="card" data-reveal>
            <div className="card-header">
              <h2>Aksi cepat</h2>
            </div>
            <div className="card-body">
              <div className="quick-grid">
                <Link to="/perbekel/surat" className="quick-card">
                  <span className="quick-icon" aria-hidden="true">
                    <ClipboardList size={19} />
                  </span>
                  <strong>Surat & Persetujuan</strong>
                  <span>Periksa, setujui, atau tolak surat.</span>
                </Link>
                <Link to="/perbekel/pegawai" className="quick-card">
                  <span className="quick-icon" aria-hidden="true">
                    <Users size={19} />
                  </span>
                  <strong>Pegawai</strong>
                  <span>Kelola akun staf desa.</span>
                </Link>
                <Link to="/perbekel/tanda-tangan" className="quick-card gold">
                  <span className="quick-icon" aria-hidden="true">
                    <PenLine size={19} />
                  </span>
                  <strong>Tanda Tangan</strong>
                  <span>Unggah dan atur tanda tangan.</span>
                </Link>
                <Link to="/perbekel/pengaturan" className="quick-card">
                  <span className="quick-icon" aria-hidden="true">
                    <Settings size={19} />
                  </span>
                  <strong>Pengaturan</strong>
                  <span>Identitas desa dan nomor surat.</span>
                </Link>
              </div>
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-body">
              <div className="alert alert-info" style={{ marginBottom: 12 }}>
                <FileStack size={16} className="icon" />
                <div>
                  <div className="alert-title">Template surat</div>
                  Pastikan template SPT dan Izin aktif sesuai dokumen resmi desa.
                </div>
              </div>
              <div className="alert alert-success">
                <ShieldCheck size={16} className="icon" />
                <div>
                  <div className="alert-title">Persetujuan aman</div>
                  Tanda tangan digital hanya dibubuhkan pada surat yang Anda setujui.
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
