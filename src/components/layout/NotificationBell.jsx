import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, CheckCircle2, FileClock, Inbox, XCircle } from 'lucide-react'
import { api } from '../../services/api/index.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useOnClickOutside } from '../../lib/animations.js'
import { relativeTime } from '../../utils/date.js'

function iconFor(type) {
  if (type === 'letter_approved') return { Icon: CheckCircle2, tone: 'green' }
  if (type === 'letter_rejected') return { Icon: XCircle, tone: 'red' }
  return { Icon: FileClock, tone: 'gold' }
}

export function NotificationBell() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)

  useOnClickOutside(ref, () => setOpen(false), open)

  const load = useCallback(async () => {
    if (!profile?.id) return
    try {
      const data = await api.listNotifications(20)
      setItems(data)
    } catch {
      // Notifikasi bersifat tambahan; jangan ganggu alur utama.
    }
  }, [profile?.id])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!profile?.id) return undefined
    const unsubscribe = api.subscribeNotifications({
      userId: profile.id,
      onChange: () => load(),
    })
    const timer = window.setInterval(load, 90000)
    return () => {
      unsubscribe?.()
      window.clearInterval(timer)
    }
  }, [profile?.id, load])

  const unread = items.filter((item) => !item.is_read).length

  async function openPanel() {
    setOpen((value) => !value)
    if (!open) {
      setLoading(true)
      await load()
      setLoading(false)
    }
  }

  async function markAll() {
    try {
      await api.markAllNotificationsRead()
      setItems((current) => current.map((item) => ({ ...item, is_read: true })))
    } catch {
      // abaikan
    }
  }

  async function handleItem(item) {
    setOpen(false)
    if (!item.is_read) {
      try {
        await api.markNotificationRead(item.id)
        setItems((current) => current.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)))
      } catch {
        // abaikan
      }
    }
    if (item.link) navigate(item.link)
  }

  return (
    <div className="notif-wrap" ref={ref}>
      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={openPanel}
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Bell size={19} />
        {unread ? <span className="notif-dot" aria-hidden="true" /> : null}
      </button>

      {open ? (
        <div className="notif-panel" role="dialog" aria-label="Daftar notifikasi">
          <div className="notif-head">
            <h3>Notifikasi</h3>
            {unread ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={markAll}>
                <CheckCheck size={14} /> Tandai dibaca
              </button>
            ) : null}
          </div>
          <div className="notif-list" data-lenis-prevent>
            {loading && !items.length ? (
              <div className="empty-state" style={{ padding: '28px 16px' }}>
                <span className="spinner spinner-sm" />
              </div>
            ) : items.length ? (
              items.map((item) => {
                const { Icon, tone } = iconFor(item.type)
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`notif-item${item.is_read ? '' : ' unread'}`}
                    onClick={() => handleItem(item)}
                  >
                    <span className={`log-icon ${tone}`} aria-hidden="true">
                      <Icon size={16} />
                    </span>
                    <span className="notif-item-body">
                      <span className="notif-item-title">{item.title}</span>
                      <span className="notif-item-text">{item.body}</span>
                      <span className="notif-item-time">{relativeTime(item.created_at)}</span>
                    </span>
                  </button>
                )
              })
            ) : (
              <div className="empty-state" style={{ padding: '30px 16px' }}>
                <span className="empty-icon" style={{ width: 44, height: 44, borderRadius: 12 }}>
                  <Inbox size={20} />
                </span>
                <h3 style={{ fontSize: '0.875rem' }}>Tidak ada notifikasi</h3>
                <p style={{ fontSize: '0.75rem' }}>Pemberitahuan surat akan tampil di sini.</p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
