import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Animasi masuk untuk elemen bertanda data-reveal di dalam sebuah scope.
 * Menghormati prefers-reduced-motion.
 */
export function revealChildren(scope, { y = 16, stagger = 0.055, duration = 0.5 } = {}) {
  if (!scope || prefersReducedMotion()) return null
  const targets = scope.querySelectorAll('[data-reveal]')
  if (!targets.length) return null
  return gsap.fromTo(
    targets,
    { opacity: 0, y },
    {
      opacity: 1,
      y: 0,
      duration,
      stagger,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      overwrite: 'auto',
    },
  )
}

export function animatePage(scope) {
  if (!scope || prefersReducedMotion()) return null
  return gsap.fromTo(
    scope,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', clearProps: 'transform,opacity' },
  )
}

export function animateBars(scope) {
  if (!scope || prefersReducedMotion()) return null
  const bars = scope.querySelectorAll('.bar')
  if (!bars.length) return null
  return gsap.fromTo(
    bars,
    { scaleY: 0, transformOrigin: 'bottom center' },
    { scaleY: 1, duration: 0.7, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' },
  )
}

export function animateTimeline(scope) {
  if (!scope || prefersReducedMotion()) return null
  const items = scope.querySelectorAll('.timeline-item')
  if (!items.length) return null
  return gsap.fromTo(
    items,
    { opacity: 0, x: -8 },
    { opacity: 1, x: 0, duration: 0.45, stagger: 0.07, ease: 'power2.out', clearProps: 'transform,opacity' },
  )
}

/** Hook: mengembalikan ref dan menjalankan reveal saat dependencies berubah. */
export function useReveal(deps = []) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    if (!ref.current) return undefined
    const ctx = gsap.context(() => {
      revealChildren(ref.current)
    }, ref)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return ref
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia(query).matches
  })

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mql = window.matchMedia(query)
    const handler = (event) => setMatches(event.matches)
    setMatches(mql.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [query])

  return matches
}

export function useOnClickOutside(ref, handler, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined
    const listener = (event) => {
      if (!ref.current || ref.current.contains(event.target)) return
      handler(event)
    }
    document.addEventListener('mousedown', listener)
    document.addEventListener('touchstart', listener, { passive: true })
    return () => {
      document.removeEventListener('mousedown', listener)
      document.removeEventListener('touchstart', listener)
    }
  }, [ref, handler, enabled])
}

export function useDebouncedValue(value, delay = 400) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export { gsap }
