import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Lenis from 'lenis'

/**
 * App-wide inertial smooth scrolling (Lenis) — marketing pages and the dashboard after login.
 * framer-motion's useScroll reads native scroll, which Lenis drives, so scroll-linked
 * animations stay in sync. Nested scrollers (modals, drawers, lists) keep their own scroll;
 * the flow-builder canvas and anything marked data-lenis-prevent are left alone.
 * Skipped for prefers-reduced-motion and touch devices (native momentum is better there).
 */
let lenis: Lenis | null = null

export function getLenis() {
  return lenis
}

export function SmoothScroll() {
  const { pathname } = useLocation()

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = window.matchMedia('(pointer: coarse)').matches
    if (reduce || coarse) return

    const instance = new Lenis({
      // lerp (not a fixed duration): each wheel tick eases toward the target instead of
      // restarting a 1.1s tween, which felt sticky when scrolling quickly.
      lerp: 0.12,
      wheelMultiplier: 1,
      anchors: { offset: -80 },
      allowNestedScroll: true,
      prevent: (node) => Boolean(node.closest?.('.react-flow, [data-lenis-prevent], [role="dialog"], [role="listbox"]')),
    })
    lenis = instance
    let frame = requestAnimationFrame(function raf(time) {
      instance.raf(time)
      frame = requestAnimationFrame(raf)
    })
    return () => {
      cancelAnimationFrame(frame)
      instance.destroy()
      lenis = null
    }
  }, [])

  // New page → start at the top, without animating through the old page.
  useEffect(() => {
    if (window.location.hash) return
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    else window.scrollTo(0, 0)
  }, [pathname])

  return null
}
