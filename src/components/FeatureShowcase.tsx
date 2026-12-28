'use client'

import { useRef, type CSSProperties } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Heart, Link2, MessageCircle, Send, UserCheck, UserPlus } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { TrustChips } from './TrustChips'
import { ClipReveal, EASE_OUT, MaskedHeadline } from '@/components/motion'

function EngagementPreviewCard() {
  const cardRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: cardRef, offset: ['start end', 'end start'] })
  const imgY = useTransform(scrollYProgress, [0, 1], [20, -20])

  return (
    <div ref={cardRef} className="relative mx-auto w-full max-w-[440px]">
      <motion.div
        style={{ y: imgY }}
        className="relative overflow-hidden rounded-[2rem] bg-[#F4F5FF] dark:bg-[#191B28]"
      >
        <img
          src="/brand-assets/showcase-engagement.webp"
          srcSet="/brand-assets/showcase-engagement-432.webp 432w, /brand-assets/showcase-engagement.webp 864w"
          sizes="(min-width: 1024px) 420px, 92vw"
          decoding="async"
          alt="Creator boosting Instagram engagement with DM-GENIE"
          className="block h-[440px] w-full object-cover object-top sm:h-[490px]"
          loading="lazy"
        />
      </motion.div>

      {/* Floating Card 1 — Comment-to-DM Bubble */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4 }}
        className="absolute -left-2 top-16 sm:-left-8"
      >
        <motion.div
          style={{ '--bob': '-9px', animationDuration: '3.9s', animationDelay: '0s' } as CSSProperties}
              className="float-bob flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
            <Send className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold text-slate-900">Hey! Here&apos;s your link</div>
            <div className="text-xs text-slate-500">Sent to @sara.khan · Instant DM</div>
          </div>
        </motion.div>
      </motion.div>

      {/* Floating Card 2 — Get Link Pill */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="absolute -right-2 bottom-24 sm:-right-6"
      >
        <motion.div
          style={{ '--bob': '8px', animationDuration: '4.5s', animationDelay: '0.4s' } as CSSProperties}
              className="float-bob flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/95 px-4 py-2.5 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950 p-1">
            <BrandMark size={20} />
          </span>
          <div>
            <div className="text-xs font-semibold text-slate-900">Send me the link</div>
            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-brand">
              <Link2 className="h-3 w-3" />
              Auto-replied in 0.4s
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* Floating Card 3 — Engagement Counter */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="absolute bottom-6 left-3 sm:-left-4"
      >
        <motion.div
          style={{ '--bob': '-7px', animationDuration: '4.2s', animationDelay: '0.8s' } as CSSProperties}
              className="float-bob flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-4 py-2.5 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
          <span className="text-sm font-semibold tabular-nums text-slate-900">9,994</span>
          <span className="text-xs font-medium text-slate-500">comments replied</span>
        </motion.div>
      </motion.div>
    </div>
  )
}

function FollowGatePreviewCard() {
  const cardRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: cardRef, offset: ['start end', 'end start'] })
  const imgY = useTransform(scrollYProgress, [0, 1], [20, -20])

  return (
    <div ref={cardRef} className="relative mx-auto w-full max-w-[440px]">
      <motion.div
        style={{ y: imgY }}
        className="relative overflow-hidden rounded-[2rem] bg-[#F4F5FF] dark:bg-[#191B28]"
      >
        <img
          src="/brand-assets/showcase-followers.webp"
          srcSet="/brand-assets/showcase-followers-432.webp 432w, /brand-assets/showcase-followers.webp 864w"
          sizes="(min-width: 1024px) 420px, 92vw"
          decoding="async"
          alt="Creator converting followers with DM-GENIE"
          className="block h-[440px] w-full object-cover object-top sm:h-[490px]"
          loading="lazy"
        />
      </motion.div>

      {/* Floating Card 1 — Keyword Reply */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4 }}
        className="absolute -left-2 top-16 sm:-left-8"
      >
        <motion.div
          style={{ '--bob': '-9px', animationDuration: '4.0s', animationDelay: '0s' } as CSSProperties}
              className="float-bob flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
            <UserPlus className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold text-slate-900">I&apos;m following!</div>
            <div className="text-xs text-slate-500">Verified → Guide sent automatically</div>
          </div>
        </motion.div>
      </motion.div>

      {/* Floating Card 2 — Guide Delivered */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="absolute -right-2 bottom-24 sm:-right-8"
      >
        <motion.div
          style={{ '--bob': '8px', animationDuration: '4.6s', animationDelay: '0.4s' } as CSSProperties}
              className="float-bob flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 p-1.5">
            <BrandMark size={20} />
          </span>
          <div>
            <div className="text-xs font-semibold text-slate-900">Guide Sent!</div>
            <div className="text-[11px] text-slate-500">Active · 99% delivery accuracy</div>
          </div>
        </motion.div>
      </motion.div>

      {/* Floating Card 3 — Follower Growth */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="absolute bottom-6 left-3 sm:-left-4"
      >
        <motion.div
          style={{ '--bob': '-7px', animationDuration: '4.3s', animationDelay: '0.8s' } as CSSProperties}
              className="float-bob flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-4 py-2.5 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span className="text-sm font-semibold tabular-nums text-emerald-700">+2.3K</span>
          <span className="text-xs font-medium text-slate-600">new followers</span>
        </motion.div>
      </motion.div>
    </div>
  )
}

export function FeatureShowcase() {
  const showcases = [
    {
      title: 'Boost',
      accentWord: 'Engagement',
      description: 'Auto-respond to every Instagram comment in a DM. Keep your audience active and move interested followers straight to the next step.',
      icon: MessageCircle,
      preview: <EngagementPreviewCard />,
    },
    {
      title: 'Convert More',
      accentWord: 'Followers',
      description: 'Ask users to follow first, then send the right link, offer, or guide only to real Instagram followers.',
      icon: UserCheck,
      preview: <FollowGatePreviewCard />,
    },
  ]

  return (
    <section className="relative overflow-hidden bg-background py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-6xl space-y-24 px-6 sm:px-8">
        {showcases.map((item, index) => {
          const Icon = item.icon

          return (
            <div key={item.accentWord} className={`grid items-center gap-12 lg:grid-cols-2 ${index % 2 === 1 ? 'lg:[&>*:first-child]:order-2' : ''}`}>
              <motion.div
                initial={{ opacity: 0, x: index % 2 === 1 ? 48 : -48 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.9, ease: EASE_OUT }}
                viewport={{ once: true, amount: 0.3 }}
              >
                <motion.div
                  initial={{ scale: 0, rotate: -30 }}
                  whileInView={{ scale: 1, rotate: 0 }}
                  viewport={{ once: true }}
                  transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.15 }}
                  className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-card border border-border bg-brand-soft text-brand"
                >
                  <Icon className="h-5 w-5" />
                </motion.div>
                <MaskedHeadline className="mb-5 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
                  {item.title}{' '}
                  <span className="type-accent pr-1">{item.accentWord}</span>
                </MaskedHeadline>
                <p className="mb-7 max-w-lg text-lg leading-relaxed text-ink-muted">
                  {item.description}
                </p>
                <Link
                  to="/signup"
                  className="fx-btn group inline-flex items-center gap-2 rounded-full bg-brand px-7 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[0_12px_26px_-6px_rgb(var(--brand)/0.45)] active:translate-y-0"
                >
                  Get Started Free
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <TrustChips className="mt-6" />
              </motion.div>

              <ClipReveal delay={0.1}>
                {item.preview}
              </ClipReveal>
            </div>
          )
        })}
      </div>
    </section>
  )
}
