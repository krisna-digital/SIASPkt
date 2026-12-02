import { createContext, useCallback, useContext, useState } from 'react'
import { AlertTriangle, HelpCircle } from 'lucide-react'
import { Modal } from './Modal.jsx'
import { Button } from './Button.jsx'

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null)

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setState({
          options: typeof options === 'string' ? { message: options } : options || {},
          resolve,
        })
      }),
    [],
  )

  const close = useCallback(
    (result) => {
      setState((current) => {
        current?.resolve?.(result)
        return null
      })
    },
    [],
  )

  const options = state?.options || {}
  const tone = options.tone || 'primary'
  const Icon = tone === 'danger' ? AlertTriangle : HelpCircle

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(state)}
        onClose={() => close(false)}
        title={options.title || 'Konfirmasi'}
        description={options.description}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)}>
              {options.cancelLabel || 'Batal'}
            </Button>
            <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)} data-autofocus>
              {options.confirmLabel || 'Lanjutkan'}
            </Button>
          </>
        }
      >
        <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
          <span
            className={`stat-icon ${tone === 'danger' ? 'red' : 'green'}`}
            style={{ width: 40, height: 40, flex: 'none' }}
            aria-hidden="true"
          >
            <Icon size={19} />
          </span>
          <div className="grow">
            <p style={{ fontSize: '0.875rem', color: 'var(--ink-700)', lineHeight: 1.55 }}>
              {options.message || 'Apakah Anda yakin ingin melanjutkan?'}
            </p>
            {options.note ? <p className="hint" style={{ marginTop: 8 }}>{options.note}</p> : null}
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const context = useContext(ConfirmContext)
  if (!context) throw new Error('useConfirm harus dipakai di dalam ConfirmProvider.')
  return context
}
