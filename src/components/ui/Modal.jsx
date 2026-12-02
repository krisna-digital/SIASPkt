import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '../../utils/cn.js'

const SIZE_CLASS = {
  sm: 'modal-panel-sm',
  md: '',
  lg: 'modal-panel-lg',
  xl: 'modal-panel-xl',
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  bodyClassName,
}) {
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.()
    }
    document.addEventListener('keydown', onKeyDown)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector(
        '[data-autofocus], input:not([type="hidden"]), select, textarea, button',
      )
      focusable?.focus?.({ preventScroll: true })
    }, 60)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previous
      window.clearTimeout(timer)
    }
  }, [open])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeOnBackdrop ? onClose : undefined}
          />
          <div
            className="modal-scroll"
            data-lenis-prevent
            onMouseDown={(event) => {
              if (closeOnBackdrop && event.target === event.currentTarget) onClose?.()
            }}
          >
            <motion.div
              ref={panelRef}
              className={cn('modal-panel', SIZE_CLASS[size])}
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-title"
              initial={{ opacity: 0, y: 28, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.99 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="modal-header">
                <div className="grow">
                  <h2 id="modal-title">{title}</h2>
                  {description ? <p>{description}</p> : null}
                </div>
                <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup dialog">
                  <X size={18} />
                </button>
              </div>
              <div className={cn('modal-body', bodyClassName)}>{children}</div>
              {footer ? <div className="modal-footer">{footer}</div> : null}
            </motion.div>
          </div>
        </>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}
