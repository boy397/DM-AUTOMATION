'use client'

import { Link } from 'react-router-dom'
import { useRef } from 'react'
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { MaskedHeadline, Reveal, Stagger, StaggerItem } from '@/components/motion'
import { BrandMark } from '@/components/BrandMark'
import { TrustChips } from './TrustChips'

export function Features() {
  const features: FeatureItem[] = [
    {
      id: 'comment',
      title: 'Comment Automation',
      description: 'Reply to comments and send a DM to engage your followers.',
      image: '/brand-assets/features/comment-automation.webp',
    },
    {
      id: 'story',
      title: 'Story Automation',
      description: 'Auto respond to story replies and reactions.',
      image: '/brand-assets/features/story-automation.webp',
    },
    {
      id: 'live',
      title: 'Live Automation',
      description: 'Send a message to followers who are active during lives.',
      image: '/brand-assets/features/live-automation.webp',
    },
    {
      id: 'dm',
      title: 'DM Automation',
      description: 'Automatically reply to the followers who message you.',
      image: '/brand-assets/features/dm-automation.webp',
    },
    {
      id: 'follow',
      title: 'Ask For Follow',
      description: 'Ask users to follow you before sending the message.',
      image: '/brand-assets/features/ask-follow.webp',
    },
    {
      id: 'retrigger',
      title: 'Re-trigger',
      description: 'Re-trigger automations for old posts and never lose customers.',
      image: '/brand-assets/features/retrigger.webp',
    },
    {
      id: 'collect',
      title: 'Collect User Data',
      description: 'Create your email list to re-target your audience.',
      image: '/brand-assets/features/collect-user-data.webp',
    },
    {
      id: 'ai',
      title: 'AI Replies Coming Soon',
      description: 'Convert more users with the help of AI.',
      comingSoon: true,
    },
  ]

  return (
    <section id="features" className="relative overflow-hidden bg-muted/45 py-16 text-foreground sm:py-20 lg:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="dot-grid absolute inset-x-0 top-0 h-[520px]" />
        <div className="aura aura-soft left-1/2 top-24 h-[420px] w-[720px] -translate-x-1/2" />
      </div>
      <div className="container relative mx-auto px-6 sm:px-8 lg:px-12">
        <div className="relative mx-auto mb-14 max-w-4xl text-center sm:mb-16">
          <Reveal>
            <div className="relative mb-5 inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted shadow-rest">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
              </span>
              All the features you need
            </div>
          </Reveal>
          <MaskedHeadline className="relative mx-auto max-w-4xl text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-6xl">
            Unlock the Full Power of{' '}
            <span className="type-accent pr-1">Instagram</span>
          </MaskedHeadline>
          <Reveal delay={0.2}>
            <p className="relative mx-auto mt-5 max-w-2xl text-lg font-normal leading-relaxed text-ink-muted">
              Automate comments, stories, live replies, follow gates, re-triggers, and lead capture from one calm workspace.
            </p>
          </Reveal>
        </div>

        <Stagger stagger={0.09} amount={0.1} className="mx-auto grid max-w-7xl grid-cols-1 gap-5 [perspective:1200px] sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 lg:gap-6">
          {features.map((feature) => (
            <StaggerItem key={feature.id}>
              <FeatureCard feature={feature} />
            </StaggerItem>
          ))}
        </Stagger>

        <Reveal className="mt-14 text-center">
          <Link to="/signup">
            <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="fx-btn rounded-full bg-brand px-8 py-3.5 text-sm font-semibold text-white shadow-rest transition-all duration-200 hover:shadow-[0_12px_26px_-6px_rgb(var(--brand)/0.45)]">
              Start For Free
            </motion.button>
          </Link>
          <TrustChips className="mt-6 justify-center" />
        </Reveal>
      </div>
    </section>
  )
}

type FeatureItem = {
  id: string
  title: string
  description: string
  image?: string
  comingSoon?: boolean
}

/**
 * Feature card: tilts toward the cursor in 3D, a soft brand spotlight follows the pointer,
 * the preview zooms and the card lifts. All springs, so it settles back smoothly on leave.
 */
function FeatureCard({ feature }: { feature: FeatureItem }) {
  const ref = useRef<HTMLDivElement>(null)
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const spring = { stiffness: 220, damping: 20, mass: 0.6 }
  const rotateX = useSpring(useTransform(py, [0, 1], [7, -7]), spring)
  const rotateY = useSpring(useTransform(px, [0, 1], [-7, 7]), spring)
  const spotX = useTransform(px, (v) => `${v * 100}%`)
  const spotY = useTransform(py, (v) => `${v * 100}%`)
  const spotlight = useMotionTemplate`radial-gradient(420px circle at ${spotX} ${spotY}, rgb(var(--brand) / 0.14), transparent 60%)`

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width)
    py.set((e.clientY - r.top) / r.height)
  }
  const onLeave = () => {
    px.set(0.5)
    py.set(0.5)
  }

  return (
    <motion.div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ rotateX, rotateY }}
      whileHover={{ y: -8 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className="group relative h-full overflow-hidden rounded-panel border border-border bg-card p-2 shadow-rest transition-[border-color,box-shadow] duration-300 hover:border-brand/40 hover:shadow-[0_24px_60px_-20px_rgb(var(--brand)/0.35)]"
    >
      <motion.div
        aria-hidden="true"
        style={{ background: spotlight }}
        className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div className="relative aspect-[1.42] overflow-hidden rounded-card border border-border/60 bg-background">
        {feature.image ? (
          <img
            src={feature.image}
            alt={`${feature.title} preview`}
            width={720}
            height={512}
            className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07]"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-white text-slate-900">
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              className="relative flex items-center gap-3 overflow-hidden rounded-card border border-slate-200 bg-white px-5 py-4 shadow-rest"
            >
              <BrandMark size={32} />
              <div className="text-2xl font-semibold tracking-tight">DM-GENIE AI</div>
              {/* shimmer sweep */}
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-brand/15 to-transparent"
                initial={{ x: '-150%' }}
                animate={{ x: '350%' }}
                transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
              />
            </motion.div>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/18 via-transparent to-white/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <div className="min-h-[164px] px-4 pb-5 pt-5 sm:px-5 sm:pb-6">
        <div className="mb-2.5 flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-tight text-foreground transition-colors duration-300 group-hover:text-brand">{feature.title}</h3>
          {feature.comingSoon && (
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[10px] font-semibold uppercase text-brand">Coming Soon</span>
          )}
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">{feature.description}</p>
        <span className="mt-4 block h-0.5 w-0 rounded-full bg-brand transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:w-12" />
      </div>
    </motion.div>
  )
}
