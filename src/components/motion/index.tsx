'use client'

/**
 * Shared scroll-motion primitives for the marketing pages.
 * One easing curve and one rhythm everywhere so sections feel like one piece.
 * All of them respect prefers-reduced-motion through <MotionConfig reducedMotion="user"> in App.
 */
import { Children, Fragment, useEffect, useRef, type ReactNode } from 'react'
import { animate, motion, useInView, useMotionValue, useScroll, useTransform, type Variants } from 'framer-motion'

export const EASE_OUT = [0.22, 1, 0.36, 1] as const

const revealVariants: Variants = {
  // Opacity + transform only (compositor-friendly); animating filter: blur repaints every frame.
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_OUT } },
}

type RevealProps = {
  children: ReactNode
  className?: string
  delay?: number
  /** fraction of the element that must be visible before it plays */
  amount?: number
  as?: 'div' | 'section' | 'li' | 'span'
}

/** Fade + rise + unblur once the element scrolls into view. */
export function Reveal({ children, className, delay = 0, amount = 0.25, as = 'div' }: RevealProps) {
  const Comp = motion[as]
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount }}
      variants={revealVariants}
      transition={{ delay }}
    >
      {children}
    </Comp>
  )
}

/** Parent that staggers its <StaggerItem> children as the group enters the viewport. */
export function Stagger({
  children,
  className,
  stagger = 0.08,
  delay = 0,
  amount = 0.15,
}: {
  children: ReactNode
  className?: string
  stagger?: number
  delay?: number
  amount?: number
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: stagger, delayChildren: delay } } }}
    >
      {children}
    </motion.div>
  )
}

// Opacity + translate only: scaling a card forces its masks, shadows and text to repaint on
// every frame, and with Lenis driving scroll on the main thread that stalls the scroll itself.
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_OUT } },
}

export function StaggerItem({
  children,
  className,
  hoverLift = false,
}: {
  children: ReactNode
  className?: string
  hoverLift?: boolean
}) {
  return (
    <motion.div
      className={className}
      variants={itemVariants}
      whileHover={hoverLift ? { y: -6, transition: { type: 'spring', stiffness: 320, damping: 22 } } : undefined}
    >
      {children}
    </motion.div>
  )
}

/**
 * Headline whose words rise out of a mask one after another.
 * Pass plain strings and elements as children; strings are split into words,
 * elements (e.g. the serif accent span) animate as a single word.
 */
export function MaskedHeadline({
  children,
  className,
  as = 'h2',
  delay = 0,
  immediate = false,
}: {
  children: ReactNode
  className?: string
  as?: 'h1' | 'h2' | 'h3' | 'span'
  delay?: number
  /** animate on mount instead of on scroll (hero) */
  immediate?: boolean
}) {
  const Comp = motion[as]
  const words: ReactNode[] = []
  Children.toArray(children).forEach((child) => {
    if (typeof child === 'string') child.split(/\s+/).filter(Boolean).forEach((w) => words.push(w))
    else words.push(child)
  })

  const trigger = immediate
    ? { initial: 'hidden', animate: 'visible' }
    : { initial: 'hidden', whileInView: 'visible', viewport: { once: true, amount: 0.5 } }

  return (
    <Comp
      className={className}
      {...trigger}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.07, delayChildren: delay } } }}
    >
      {words.map((word, i) => (
        <Fragment key={i}>
          <span className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] pr-[0.06em] -mr-[0.06em] align-bottom">
            <motion.span
              className="inline-block will-change-transform"
              variants={{
                hidden: { y: '110%', rotate: 4 },
                visible: { y: '0%', rotate: 0, transition: { duration: 0.9, ease: EASE_OUT } },
              }}
            >
              {word}
            </motion.span>
          </span>
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
    </Comp>
  )
}

/** Moves its children vertically as the element travels through the viewport. */
export function Parallax({
  children,
  className,
  offset = 60,
}: {
  children: ReactNode
  className?: string
  offset?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset])
  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  )
}

/** Image/card that un-clips from the bottom with a slight zoom-out as it enters. */
export function ClipReveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ clipPath: 'inset(18% 8% 18% 8% round 2rem)', opacity: 0.4, scale: 1.06 }}
      whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 2rem)', opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 1.1, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  )
}

/** Counts a number up when it scrolls into view. Keeps prefix/suffix/decimals from `value`. */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const match = value.match(/^([^\d]*)([\d.,]+)(.*)$/)
  const target = match ? parseFloat(match[2].replace(/,/g, '')) : 0
  const decimals = match?.[2].includes('.') ? match[2].split('.')[1].length : 0
  const mv = useMotionValue(0)
  const text = useTransform(mv, (v) => `${match?.[1] ?? ''}${v.toFixed(decimals)}${match?.[3] ?? ''}`)

  useEffect(() => {
    if (!inView || !match) return
    const controls = animate(mv, target, { duration: 1.6, ease: EASE_OUT })
    return () => controls.stop()
  }, [inView]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!match) return <span className={className}>{value}</span>
  return <motion.span ref={ref} className={className}>{text}</motion.span>
}
