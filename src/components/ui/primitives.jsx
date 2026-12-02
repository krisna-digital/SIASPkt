import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { STATUS } from '../../utils/constants.js'

export function Badge({ tone = 'neutral', size, children, dot = false, className }) {
  return (
    <span className={cn('badge', `badge-${tone}`, size === 'lg' && 'badge-lg', className)}>
      {dot ? <span className="dot" aria-hidden="true" /> : null}
      {children}
    </span>
  )
}

export function StatusBadge({ status, size }) {
  const meta = STATUS[status] || { label: status || 'Tidak diketahui', tone: 'neutral' }
  return (
    <Badge tone={meta.tone} size={size} dot>
      {meta.label}
    </Badge>
  )
}

export function TypeBadge({ type, size }) {
  const code = type?.code || type
  if (code === 'izin') {
    return (
      <Badge tone="gold" size={size}>
        Izin Keluar
      </Badge>
    )
  }
  return (
    <Badge tone="primary" size={size}>
      SPT
    </Badge>
  )
}

export function PageHeader({ eyebrow, title, description, actions, children }) {
  return (
    <header className="page-header" data-reveal>
      <div className="grow">
        {eyebrow ? (
          <div className="eyebrow">
            <span aria-hidden="true" style={{ width: 14, height: 2, background: 'currentColor', borderRadius: 2 }} />
            {eyebrow}
          </div>
        ) : null}
        <h1>{title}</h1>
        {description ? <p className="page-desc">{description}</p> : null}
        {children}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  )
}

export function StatCard({ label, value, icon: Icon, tone = 'green', foot, loading = false }) {
  return (
    <div className="stat-card" data-reveal>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {Icon ? (
          <span className={`stat-icon ${tone}`} aria-hidden="true">
            <Icon size={17} />
          </span>
        ) : null}
      </div>
      <div className="stat-value">{loading ? <span className="skeleton" style={{ display: 'block', width: 48, height: 28 }} /> : value}</div>
      {foot ? <div className="stat-foot">{foot}</div> : null}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title = 'Belum ada data', description, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  )
}

export function Pagination({ page, pageSize, total, onChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)

  const pages = []
  const start = Math.max(1, Math.min(page - 1, totalPages - 2))
  const end = Math.min(totalPages, start + 2)
  for (let index = start; index <= end; index += 1) pages.push(index)

  return (
    <div className="pagination">
      <span className="pagination-info">
        Menampilkan {from}–{to} dari {total} data
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="page-btn"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft size={16} />
        </button>
        {start > 1 ? (
          <>
            <button type="button" className="page-btn" onClick={() => onChange(1)}>
              1
            </button>
            {start > 2 ? <span className="text-faint text-xs">…</span> : null}
          </>
        ) : null}
        {pages.map((value) => (
          <button
            key={value}
            type="button"
            className="page-btn"
            aria-current={value === page ? 'page' : undefined}
            onClick={() => onChange(value)}
          >
            {value}
          </button>
        ))}
        {end < totalPages ? (
          <>
            {end < totalPages - 1 ? <span className="text-faint text-xs">…</span> : null}
            <button type="button" className="page-btn" onClick={() => onChange(totalPages)}>
              {totalPages}
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="page-btn"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Halaman berikutnya"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}

export function Tabs({ items, value, onChange, ariaLabel = 'Filter' }) {
  return (
    <div className="tabs" role="tablist" aria-label={ariaLabel}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          className="tab"
          aria-selected={value === item.value}
          onClick={() => onChange(item.value)}
        >
          {item.icon ? <item.icon size={14} aria-hidden="true" /> : null}
          {item.label}
          {typeof item.count === 'number' ? <span className="count">{item.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function Spinner({ size = 'md', label }) {
  return (
    <span className={cn('spinner', size === 'sm' && 'spinner-sm', size === 'lg' && 'spinner-lg')} role="status">
      <span className="sr-only">{label || 'Memuat…'}</span>
    </span>
  )
}

export function PageLoader({ label = 'Memuat data…' }) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <Spinner size="lg" />
      <span>{label}</span>
    </div>
  )
}

export function SkeletonList({ rows = 4 }) {
  return (
    <div style={{ padding: 20 }} aria-hidden="true">
      <div className="skeleton skeleton-title" />
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton skeleton-line" style={{ width: `${100 - (index % 3) * 12}%` }} />
      ))}
    </div>
  )
}
