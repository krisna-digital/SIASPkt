import { useEffect, useRef, useState } from 'react'
import { Download, FileText, Minus, Plus, RotateCcw } from 'lucide-react'
import { Button } from './Button.jsx'
import { Spinner } from './primitives.jsx'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function toBlob(data) {
  if (!data) return null
  if (data instanceof Blob) return data
  return new Blob([data], { type: DOCX_MIME })
}

export function DocumentPreview({
  data,
  filename = 'dokumen.docx',
  loading = false,
  error,
  emptyMessage = 'Pratinjau belum tersedia.',
  onDownload,
  downloadLabel = 'Unduh DOCX',
  note,
  showToolbar = true,
}) {
  const hostRef = useRef(null)
  const wrapRef = useRef(null)
  const [rendering, setRendering] = useState(false)
  const [renderError, setRenderError] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [fit, setFit] = useState(1)
  const [pageWidth, setPageWidth] = useState(816)

  useEffect(() => {
    let cancelled = false
    const host = hostRef.current
    if (!host) return undefined

    if (!data) {
      host.innerHTML = ''
      return undefined
    }

    async function render() {
      setRendering(true)
      setRenderError(null)
      host.innerHTML = ''
      try {
        const { renderAsync } = await import('docx-preview')
        if (cancelled) return
        const blob = toBlob(data)
        await renderAsync(blob, host, host, {
          className: 'docx',
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          ignoreFonts: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          renderFootnotes: true,
          renderEndnotes: true,
          useBase64URL: true,
          experimental: true,
        })
        if (cancelled) return
        const section = host.querySelector('section.docx')
        if (section && section.offsetWidth) setPageWidth(section.offsetWidth)
      } catch (renderFailure) {
        if (!cancelled) {
          setRenderError(
            renderFailure?.message ||
              'Pratinjau tidak dapat ditampilkan di peramban ini. Silakan unduh berkas DOCX.',
          )
        }
      } finally {
        if (!cancelled) setRendering(false)
      }
    }

    render()
    return () => {
      cancelled = true
    }
  }, [data])

  useEffect(() => {
    const element = wrapRef.current
    if (!element) return undefined
    const update = () => {
      const width = element.clientWidth
      if (width > 0) setFit(Math.min(1, width / (pageWidth + 2)))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [pageWidth])

  const busy = loading || rendering
  const message = error || renderError

  return (
    <div className="doc-frame">
      {showToolbar ? (
        <div className="doc-toolbar">
          <div className="row" style={{ gap: 6 }}>
            <FileText size={15} className="text-muted" aria-hidden="true" />
            <span className="text-xs text-muted truncate" style={{ maxWidth: 180 }}>
              {filename}
            </span>
          </div>
          <div className="row" style={{ gap: 4 }}>
            <div className="doc-zoom">
              <button
                type="button"
                onClick={() => setZoom((value) => Math.max(0.6, Number((value - 0.1).toFixed(2))))}
                aria-label="Perkecil pratinjau"
              >
                <Minus size={14} />
              </button>
              <span>{Math.round(fit * zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.min(1.8, Number((value + 0.1).toFixed(2))))}
                aria-label="Perbesar pratinjau"
              >
                <Plus size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1)
                  setFit(1)
                }}
                aria-label="Sesuaikan lebar"
                title="Sesuaikan lebar"
              >
                <RotateCcw size={13} />
              </button>
            </div>
            {onDownload ? (
              <Button size="sm" variant="secondary" icon={Download} onClick={onDownload}>
                {downloadLabel}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div ref={wrapRef} className="doc-frame-inner" style={{ minHeight: 200 }} data-lenis-prevent>
        <div
          ref={hostRef}
          className="docx-host"
          style={{ zoom: fit * zoom, width: pageWidth, transformOrigin: 'top left' }}
        />
        {busy && !message ? (
          <div className="doc-frame-loading">
            <Spinner />
            <span>Menyiapkan pratinjau dokumen…</span>
          </div>
        ) : null}
        {!busy && message ? (
          <div className="doc-frame-error">
            <FileText size={30} aria-hidden="true" />
            <p>{message}</p>
            {onDownload ? (
              <Button size="sm" variant="secondary" icon={Download} onClick={onDownload}>
                Unduh DOCX
              </Button>
            ) : null}
          </div>
        ) : null}
        {!busy && !message && !data ? (
          <div className="doc-frame-loading">
            <FileText size={28} className="text-faint" aria-hidden="true" />
            <span>{emptyMessage}</span>
          </div>
        ) : null}
      </div>

      {note ? (
        <p className="hint" style={{ padding: '8px 12px', borderTop: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
          {note}
        </p>
      ) : null}
    </div>
  )
}
