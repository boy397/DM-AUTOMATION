'use client'

import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView } from 'framer-motion'
import { CheckCircle2, Sparkles } from 'lucide-react'
import { EASE_OUT, MaskedHeadline, Reveal } from '@/components/motion'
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
      title: 'AI Replies',
      description: 'Convert more users with AI-varied replies.',
      isPro: true,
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

        <FeatureExplorer features={features} />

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
  isPro?: boolean
}

const AUTO_ADVANCE_MS = 2500

/**
 * Numbered feature list (01–08) beside one large preview. The active row expands and the
 * preview crossfades to it; it auto-advances while on screen until the visitor picks one.
 */
function FeatureExplorer({ features }: { features: FeatureItem[] }) {
  const [active, setActive] = useState(0)
  const [pinned, setPinned] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { amount: 0.35 })

  useEffect(() => {
    if (pinned || !inView) return
    const id = window.setTimeout(() => setActive((i) => (i + 1) % features.length), AUTO_ADVANCE_MS)
    return () => window.clearTimeout(id)
  }, [active, pinned, inView, features.length])

  const current = features[active]

  return (
    <div ref={rootRef} className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
      {/* Preview */}
      <div className="lg:sticky lg:top-28 lg:order-2">
        <div className="relative overflow-hidden rounded-panel border border-border bg-card p-2.5 shadow-raised">
          <div className="relative aspect-[1.42] overflow-hidden rounded-card bg-background">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={current.id}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: EASE_OUT }}
                className="absolute inset-0"
              >
                {current.image ? (
                  <img
                    src={current.image}
                    alt={`${current.title} preview`}
                    width={720}
                    height={512}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-white text-slate-900">
                    <div className="relative flex items-center gap-3 overflow-hidden rounded-card border border-slate-200 bg-white px-5 py-4 shadow-rest">
                      <BrandMark size={32} />
                      <div className="text-2xl font-semibold tracking-tight">DM-GENIE AI</div>
                      <motion.span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-brand/15 to-transparent"
                        initial={{ x: '-150%' }}
                        animate={{ x: '350%' }}
                        transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
                      />
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex items-center justify-between gap-3 px-3 pb-1.5 pt-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              {current.isPro ? <Sparkles className="h-4 w-4 text-brand" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              {current.title}
            </div>
            <span className="text-xs font-semibold tabular-nums text-ink-muted">
              {String(active + 1).padStart(2, '0')} / {String(features.length).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>

      {/* Numbered list */}
      <ol className="lg:order-1" aria-label="Features">
        {features.map((feature, index) => {
          const isActive = index === active
          return (
            <li key={feature.id} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() => { setActive(index); setPinned(true) }}
                aria-current={isActive}
                className="group relative flex w-full items-start gap-5 py-4 text-left sm:py-5"
              >
                <span className={`w-10 shrink-0 font-serif text-3xl italic leading-none transition-colors duration-300 sm:text-4xl ${isActive ? 'text-brand' : 'text-ink-muted/40 group-hover:text-ink-muted'}`}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`text-lg font-semibold tracking-tight transition-colors duration-300 sm:text-xl ${isActive ? 'text-foreground' : 'text-ink-muted group-hover:text-foreground'}`}>
                      {feature.title}
                    </span>
                    {feature.isPro && (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-brand">Pro</span>
                    )}
                  </span>
                  <span className={`grid transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${isActive ? 'mt-1.5 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                    <span className="overflow-hidden text-sm leading-relaxed text-ink-muted sm:text-base">{feature.description}</span>
                  </span>
                </span>
                {/* progress line for the auto-advance */}
                <span aria-hidden="true" className="absolute bottom-[-1px] left-0 h-px w-full overflow-hidden">
                  {isActive && (
                    <motion.span
                      key={`${active}-${pinned}`}
                      className="block h-full origin-left bg-brand"
                      initial={{ scaleX: pinned ? 1 : 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: pinned ? 0 : AUTO_ADVANCE_MS / 1000, ease: 'linear' }}
                    />
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
