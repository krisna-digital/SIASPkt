import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  ClipboardList,
  DoorOpen,
  FileStack,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PenLine,
  Settings,
  UserRound,
  Users,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useConfirm } from '../ui/Confirm.jsx'
import { useToast } from '../ui/Toast.jsx'
import { NotificationBell } from './NotificationBell.jsx'
import { api } from '../../services/api/index.js'
import { useOnClickOutside, animatePage } from '../../lib/animations.js'
import { formatDateLong } from '../../utils/date.js'
import { cn } from '../../utils/cn.js'
import { Badge } from '../ui/primitives.jsx'

const STAFF_NAV = [
  { section: 'Utama' },
  { to: '/staff', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/staff/spt', label: 'Buat SPT', icon: ClipboardList },
  { to: '/staff/izin', label: 'Buat Izin Keluar', icon: DoorOpen },
  { section: 'Riwayat' },
  { to: '/staff/riwayat', label: 'Riwayat Surat', icon: History },
  { section: 'Akun' },
  { to: '/staff/profil', label: 'Profil & Password', icon: UserRound },
]

const PERBEKEL_NAV = [
  { section: 'Utama' },
  { to: '/perbekel', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/perbekel/surat', label: 'Surat & Persetujuan', icon: ClipboardList, badge: 'pending' },
  { section: 'Administrasi' },
  { to: '/perbekel/pegawai', label: 'Pegawai', icon: Users },
  { to: '/perbekel/template', label: 'Template Surat', icon: FileStack },
  { to: '/perbekel/tanda-tangan', label: 'Tanda Tangan', icon: PenLine },
  { section: 'Laporan' },
  { to: '/perbekel/laporan', label: 'Laporan', icon: BarChart3 },
  { to: '/perbekel/aktivitas', label: 'Log Aktivitas', icon: Activity },
  { section: 'Sistem' },
  { to: '/perbekel/pengaturan', label: 'Pengaturan', icon: Settings },
]

const TITLES = {
  '/staff': 'Dashboard',
  '/staff/spt': 'Buat Surat Perintah Tugas',
  '/staff/izin': 'Buat Surat Ijin/Dinas Keluar Kantor',
  '/staff/riwayat': 'Riwayat Surat',
  '/staff/profil': 'Profil & Password',
  '/perbekel': 'Dashboard',
  '/perbekel/surat': 'Surat & Persetujuan',
  '/perbekel/pegawai': 'Manajemen Pegawai',
  '/perbekel/template': 'Template Surat',
  '/perbekel/tanda-tangan': 'Tanda Tangan Perbekel',
  '/perbekel/laporan': 'Laporan Surat',
  '/perbekel/aktivitas': 'Log Aktivitas',
  '/perbekel/pengaturan': 'Pengaturan Aplikasi',
}

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

function resolveTitle(pathname) {
  if (TITLES[pathname]) return TITLES[pathname]
  if (/^\/(staff|perbekel)\/surat\//.test(pathname)) return 'Detail Surat'
  return 'SIAS Desa Pekutatan'
}

export function AppLayout() {
  const { profile, isPerbekel, isDemo, logout, homePath } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const menuRef = useRef(null)
  const pageRef = useRef(null)

  const nav = isPerbekel ? PERBEKEL_NAV : STAFF_NAV
  const displayName = profile?.employee?.full_name || profile?.full_name || 'Pengguna'
  const roleLabel = isPerbekel ? 'Perbekel Desa Pekutatan' : profile?.employee?.position || 'Staf Desa'
  const email = profile?.username || ''
  const title = resolveTitle(pathname)

  useOnClickOutside(menuRef, () => setMenuOpen(false), menuOpen)

  useEffect(() => {
    setDrawerOpen(false)
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!drawerOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [drawerOpen])

  useLayoutEffect(() => {
    animatePage(pageRef.current)
  }, [pathname])

  useEffect(() => {
    if (!isPerbekel) return undefined
    let active = true
    const load = async () => {
      try {
        const stats = await api.getLetterStats()
        if (active) setPendingCount(stats.unchecked || 0)
      } catch {
        // badge bersifat informatif
      }
    }
    load()
    const unsubscribe = api.subscribeLetters({
      role: 'perbekel',
      onChange: () => load(),
    })
    const timer = window.setInterval(load, 120000)
    return () => {
      active = false
      unsubscribe?.()
      window.clearInterval(timer)
    }
  }, [isPerbekel])

  async function handleLogout() {
    setMenuOpen(false)
    const ok = await confirm({
      title: 'Keluar dari aplikasi?',
      message: 'Anda perlu masuk kembali untuk mengakses data surat.',
      confirmLabel: 'Keluar',
      tone: 'danger',
    })
    if (!ok) return
    await logout()
    toast.success('Anda telah keluar dari aplikasi.')
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <aside className={cn('sidebar', drawerOpen && 'open')} aria-label="Navigasi utama">
        <NavLink to={homePath} className="sidebar-brand" onClick={() => setDrawerOpen(false)}>
          <img src={`${import.meta.env.BASE_URL}assets/logo-jembrana.png`} alt="Logo Kabupaten Jembrana" width="42" height="42" />
          <span className="sidebar-brand-text">
            <span className="sidebar-brand-title">SIAS Desa Pekutatan</span>
            <span className="sidebar-brand-sub">Administrasi Surat Digital</span>
          </span>
        </NavLink>

        <nav className="sidebar-nav" data-lenis-prevent>
          {nav.map((item, index) => {
            if (item.section) {
              return (
                <div key={`section-${item.section}-${index}`} className="sidebar-section">
                  {item.section}
                </div>
              )
            }
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cn('sidebar-link', isActive && 'active')}
                onClick={() => setDrawerOpen(false)}
              >
                <Icon className="icon" size={17} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
                {item.badge === 'pending' && pendingCount > 0 ? (
                  <span className="sidebar-badge" aria-label={`${pendingCount} menunggu`}>
                    {pendingCount > 99 ? '99+' : pendingCount}
                  </span>
                ) : null}
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-foot">
          {isDemo ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                margin: '0 8px 8px',
                padding: '6px 9px',
                borderRadius: 7,
                background: 'rgba(245, 158, 11, 0.14)',
                color: '#fcd34d',
                fontSize: '0.6875rem',
                fontWeight: 600,
              }}
            >
              <FlaskConical size={12} aria-hidden="true" />
              Mode demo · data contoh lokal
            </div>
          ) : null}
          <div className="sidebar-user">
            <span className="avatar" aria-hidden="true">
              {initials(displayName)}
            </span>
            <span className="sidebar-user-text">
              <span className="sidebar-user-name" title={displayName}>
                {displayName}
              </span>
              <span className="sidebar-user-role">{roleLabel}</span>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={handleLogout}
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div
        className={cn('drawer-backdrop', drawerOpen && 'open')}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <div className="app-main">
        <header className="topbar">
          <button
            type="button"
            className="btn btn-ghost btn-icon menu-toggle"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu navigasi"
          >
            <Menu size={20} />
          </button>

          <div className="topbar-title">
            <h1>{title}</h1>
            <p>{isPerbekel ? roleLabel : `${roleLabel} · ${formatDateLong(new Date())}`}</p>
          </div>

          <div className="topbar-actions">
            {isDemo ? (
              <Badge tone="gold" className="topbar-demo">
                Mode Demo
              </Badge>
            ) : null}
            <NotificationBell />
            <div className="topbar-divider" aria-hidden="true" />
            <div className="dropdown" ref={menuRef}>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setMenuOpen((value) => !value)}
                aria-label="Menu akun"
                aria-expanded={menuOpen}
                aria-haspopup="true"
              >
                <span className="avatar avatar-sm" aria-hidden="true">
                  {initials(displayName)}
                </span>
              </button>
              {menuOpen ? (
                <div className="dropdown-menu" role="menu">
                  <div style={{ padding: '8px 10px 10px', borderBottom: '1px solid var(--border)', marginBottom: 5 }}>
                    <div style={{ fontSize: '0.8125rem', fontWeight: 650 }}>{displayName}</div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: 1 }}>
                      {email || roleLabel}
                    </div>
                  </div>
                  {isPerbekel ? (
                    <NavLink to="/perbekel/pengaturan" className="dropdown-item" role="menuitem">
                      <Settings size={15} /> Pengaturan akun
                    </NavLink>
                  ) : (
                    <NavLink to="/staff/profil" className="dropdown-item" role="menuitem">
                      <UserRound size={15} /> Profil & password
                    </NavLink>
                  )}
                  <div className="dropdown-divider" />
                  <button type="button" className="dropdown-item danger" role="menuitem" onClick={handleLogout}>
                    <LogOut size={15} /> Keluar
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main id="main-content" className="app-content">
          <div className="page-enter" ref={pageRef} key={pathname}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
