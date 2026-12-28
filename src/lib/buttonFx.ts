/**
 * Click ripple for .fx-btn / .premium-button. One delegated listener for the whole app,
 * so any button carrying the class gets it without wiring.
 */
const SELECTOR = '.fx-btn, .premium-button'

export function installButtonFx() {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  document.addEventListener(
    'pointerdown',
    (event) => {
      const target = (event.target as Element | null)?.closest<HTMLElement>(SELECTOR)
      if (!target || (target as HTMLButtonElement).disabled) return
      const rect = target.getBoundingClientRect()
      const size = Math.hypot(rect.width, rect.height) * 2
      const ripple = document.createElement('span')
      ripple.className = 'fx-ripple'
      ripple.style.width = ripple.style.height = `${size}px`
      ripple.style.left = `${event.clientX - rect.left}px`
      ripple.style.top = `${event.clientY - rect.top}px`
      target.appendChild(ripple)
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true })
    },
    { passive: true },
  )
}
