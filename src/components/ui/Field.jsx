import { forwardRef, useId } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '../../utils/cn.js'

export function Field({ label, htmlFor, required, error, hint, children, className }) {
  return (
    <div className={cn('field', className)}>
      {label ? (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required ? (
            <span className="req" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="field-error" role="alert">
          <AlertCircle size={13} aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p className="hint">{hint}</p>
      ) : null}
    </div>
  )
}

export const Input = forwardRef(function Input({ className, invalid, ...props }, ref) {
  return <input ref={ref} className={cn('input', className)} aria-invalid={invalid || undefined} {...props} />
})

export const Textarea = forwardRef(function Textarea({ className, invalid, ...props }, ref) {
  return <textarea ref={ref} className={cn('textarea', className)} aria-invalid={invalid || undefined} {...props} />
})

export const Select = forwardRef(function Select({ className, invalid, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn('select', className)} aria-invalid={invalid || undefined} {...props}>
      {children}
    </select>
  )
})

export function SearchInput({ value, onChange, placeholder = 'Cari…', className, ...props }) {
  return (
    <div className={cn('input-icon-wrap', className)}>
      <svg
        className="icon"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.2-3.2" />
      </svg>
      <input
        className="input"
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
        {...props}
      />
    </div>
  )
}

export function Switch({ checked, onChange, label, id, disabled }) {
  const generated = useId()
  const inputId = id || generated
  return (
    <label className="switch" htmlFor={inputId}>
      <input
        id={inputId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch-track" aria-hidden="true" />
      {label ? <span className="text-sm">{label}</span> : null}
    </label>
  )
}
