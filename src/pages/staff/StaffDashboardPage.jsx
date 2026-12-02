import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  DoorOpen,
  FileCheck2,
  FilePlus2,
  Files,
  History,
  Info,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { api } from '../../services/api/index.js'
import { StatCard, StatusBadge } from '../../components/ui/primitives.jsx'
import { useReveal, animateTimeline } from '../../lib/animations.js'
import { formatDateLong, formatDateShort } from '../../utils/date.js'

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

function firstName(name = '') {
  return name.split(/\s+/).filter(Boolean)[0] || name
}

export function StaffDashboardPage() {
  const { profile } = useAuth()
  const [stats, setStats] = useState(null)
  const [letters, setLetters] = useState([])
  const [loading, setLoading] = useState(true)
  const revealRef = useReveal([loading])
  const timelineRef = useRef(null)
  const employeeName = profile?.employee?.full_name || profile?.full_name || ''

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [nextStats, recent] = await Promise.all([
          api.getLetterStats(),
          api.listLetters({ page: 1, pageSize: 5 }),
        ])
        if (!active) return
        setStats(nextStats)
        setLetters(recent.items)
      } catch {
        if (active) {
          setStats({ total: 0, pending_approval: 0, printed_pending_approval: 0, approved: 0, rejected: 0, unchecked: 0 })
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    const unsubscribe = api.subscribeLetters({
      role: 'staff',
      userId: profile?.id,
      onChange: () => load(),
    })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [profile?.id])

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
            <Sparkles size={13} /> {greeting()}, {firstName(employeeName)}
          </div>
          <h1>Kelola surat dinas Anda dengan tertib.</h1>
          <p>
            {formatDateLong(new Date())} · Buat SPT atau izin keluar kantor, lalu pantau persetujuan Perbekel
            dari satu tempat.
          </p>
          <div className="dash-greeting-actions" style={{ marginTop: 18 }}>
            <Link to="/staff/spt" className="btn btn-gold">
              <FilePlus2 size={16} /> Buat SPT
            </Link>
            <Link to="/staff/izin" className="btn btn-secondary">
              <DoorOpen size={16} /> Buat Izin Keluar
            </Link>
          </div>
        </div>
      </section>

      {pending > 0 ? (
        <div className="alert alert-warning" style={{ marginBottom: 18 }} data-reveal>
          <Clock3 size={17} className="icon" />
          <div className="grow">
            <div className="alert-title">
              {pending} surat menunggu pemeriksaan Perbekel
            </div>
            Surat yang sudah dikirim atau dicetak langsung tetap berstatus belum disetujui sampai diperiksa.
          </div>
          <Link to="/staff/riwayat?status=pending_approval" className="btn btn-sm btn-secondary">
            Lihat
          </Link>
        </div>
      ) : null}

      <div className="stats-grid">
        <StatCard
          label="Total surat"
          value={stats?.total ?? 0}
          icon={Files}
          tone="green"
          loading={loading}
          foot="Seluruh surat Anda"
        />
        <StatCard
          label="Menunggu"
          value={pending}
          icon={Clock3}
          tone="gold"
          loading={loading}
          foot="Belum diperiksa"
        />
        <StatCard
          label="Disetujui"
          value={stats?.approved ?? 0}
          icon={CheckCircle2}
          tone="blue"
          loading={loading}
          foot="Siap diunduh"
        />
        <StatCard
          label="Ditolak"
          value={stats?.rejected ?? 0}
          icon={XCircle}
          tone="red"
          loading={loading}
          foot="Perlu perbaikan"
        />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="card card-flush" data-reveal>
            <div className="card-header">
              <div>
                <h2>Surat terbaru</h2>
                <p className="sub">Lima pengajuan terakhir dari akun Anda.</p>
              </div>
              <Link to="/staff/riwayat" className="link-more">
                Lihat semua <ArrowRight size={13} />
              </Link>
            </div>
            {loading ? (
              <div style={{ padding: 18 }}>
                <div className="skeleton skeleton-line" style={{ width: '80%' }} />
                <div className="skeleton skeleton-line" style={{ width: '62%' }} />
                <div className="skeleton skeleton-line" style={{ width: '72%' }} />
              </div>
            ) : letters.length ? (
              <div className="recent-list">
                {letters.map((letter) => {
                  const isIzin = letter.letter_type?.code === 'izin'
                  const Icon = isIzin ? DoorOpen : ClipboardList
                  return (
                    <Link key={letter.id} to={`/staff/surat/${letter.id}`} className="recent-item">
                      <span className={`recent-icon ${isIzin ? 'izin' : 'spt'}`} aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <span className="recent-body">
                        <span className="recent-title">
                          {letter.activity_name || letter.purpose || 'Surat dinas'}
                        </span>
                        <span className="recent-meta">
                          <span>
                            <FileCheck2 size={11} /> {isIzin ? 'Izin Keluar' : 'SPT'}
                          </span>
                          <span>{formatDateShort(letter.letter_date)}</span>
                          {letter.destination ? <span className="truncate">{letter.destination}</span> : null}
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
                  <FilePlus2 size={24} />
                </span>
                <h3>Belum ada surat</h3>
                <p>Mulai dengan membuat Surat Perintah Tugas atau Izin Keluar Kantor.</p>
                <Link to="/staff/spt" className="btn btn-primary btn-sm">
                  Buat surat pertama
                </Link>
              </div>
            )}
          </section>

          <section className="card" data-reveal>
            <div className="card-header">
              <div>
                <h2>Alur pengajuan surat</h2>
                <p className="sub">Tiga langkah sampai surat siap digunakan.</p>
              </div>
            </div>
            <div className="card-body">
              <div className="timeline" ref={timelineRef}>
                <div className="timeline-item">
                  <span className="timeline-marker info" aria-hidden="true">
                    <FilePlus2 size={14} />
                  </span>
                  <div className="timeline-body">
                    <div className="timeline-title">Isi dan kirim permohonan</div>
                    <div className="timeline-meta">
                      Lengkapi data kegiatan. Pratinjau surat tersedia sebelum dikirim.
                    </div>
                  </div>
                </div>
                <div className="timeline-item">
                  <span className="timeline-marker warning" aria-hidden="true">
                    <ShieldCheck size={14} />
                  </span>
                  <div className="timeline-body">
                    <div className="timeline-title">Perbekel memeriksa</div>
                    <div className="timeline-meta">
                      Surat dapat disetujui atau ditolak dengan alasan yang jelas.
                    </div>
                  </div>
                </div>
                <div className="timeline-item">
                  <span className="timeline-marker success" aria-hidden="true">
                    <CheckCircle2 size={14} />
                  </span>
                  <div className="timeline-body">
                    <div className="timeline-title">Unduh surat bertanda tangan</div>
                    <div className="timeline-meta">
                      Versi disetujui memiliki tanda tangan Perbekel dan tidak menimpa versi awal.
                    </div>
                  </div>
                </div>
              </div>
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
                <Link to="/staff/spt" className="quick-card">
                  <span className="quick-icon" aria-hidden="true">
                    <ClipboardList size={19} />
                  </span>
                  <strong>Buat SPT</strong>
                  <span>Penugasan kegiatan di luar kantor.</span>
                </Link>
                <Link to="/staff/izin" className="quick-card gold">
                  <span className="quick-icon" aria-hidden="true">
                    <DoorOpen size={19} />
                  </span>
                  <strong>Izin Keluar</strong>
                  <span>Izin meninggalkan kantor pada jam kerja.</span>
                </Link>
                <Link to="/staff/riwayat" className="quick-card">
                  <span className="quick-icon" aria-hidden="true">
                    <History size={19} />
                  </span>
                  <strong>Riwayat Surat</strong>
                  <span>Cari, saring, dan unduh surat Anda.</span>
                </Link>
                <Link to="/staff/profil" className="quick-card">
                  <span className="quick-icon" aria-hidden="true">
                    <FileCheck2 size={19} />
                  </span>
                  <strong>Profil Saya</strong>
                  <span>Periksa data pegawai dan password.</span>
                </Link>
              </div>
            </div>
          </section>

          <section className="card" data-reveal>
            <div className="card-body">
              <div className="alert alert-info" style={{ marginBottom: 12 }}>
                <Info size={16} className="icon" />
                <div>
                  <div className="alert-title">Nomor surat</div>
                  Nomor urut sengaja dikosongkan agar dapat ditulis tangan sesuai buku agenda desa.
                </div>
              </div>
              <div className="alert alert-success">
                <ShieldCheck size={16} className="icon" />
                <div>
                  <div className="alert-title">Tanda tangan aman</div>
                  Tanda tangan Perbekel disimpan privat dan hanya dibubuhkan pada surat yang disetujui.
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
