'use client'

import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { CheckCircle2, Link2, MessageCircle, MousePointerClick, Send } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { AestheticPhoneFrame } from '@/components/AestheticPhoneFrame'
import { EASE_OUT } from '@/components/motion'

type Feature = {
  title: string
  description: string
  keyword: string
  response: string
  metric: string
  surfaceLabel: string
  ctaLabel: string
}

function EditorialPhoneCard({ feature, index }: { feature: Feature; index: number }) {
  const cardRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start end', 'end start'],
  })
  const phoneY = useTransform(scrollYProgress, [0, 1], [16, -16])

  return (
    <div ref={cardRef} className="relative mx-auto w-full max-w-[400px]">
      <motion.div style={{ y: phoneY }}>
        <AestheticPhoneFrame phoneHeightClass="h-[360px] sm:h-[390px]">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
            <div className="flex items-center gap-1.5">
              <BrandMark size={18} />
              <span className="text-[10px] font-semibold text-zinc-900 dark:text-zinc-100">
                {feature.surfaceLabel}
              </span>
            </div>
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[9px] font-semibold text-brand">
              {feature.keyword}
            </span>
          </div>

          <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
              Incoming Trigger
            </div>
            <div className="mt-1 text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
              &ldquo;{feature.keyword}&rdquo;
            </div>
          </div>

          <div className="mt-3 rounded-2xl bg-brand p-3.5 text-white">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-white/75">
              Auto-DM Reply
            </div>
            <p className="mt-1 text-[11px] leading-snug">{feature.response}</p>
            <div className="mt-2.5 flex items-center justify-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[10px] font-semibold text-brand">
              <Link2 className="h-3 w-3" />
              {feature.ctaLabel}
            </div>
          </div>
        </AestheticPhoneFrame>
      </motion.div>

      {/* Floating Trigger Pill */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4 }}
        className="absolute -left-2 top-10 sm:-left-6"
      >
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 4 + index * 0.3, repeat: Infinity, ease: 'easeInOut' }}
          className="flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/95 px-3.5 py-2.5 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
            <MessageCircle className="h-4 w-4" />
          </span>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Trigger · {feature.keyword}
            </div>
            <div className="text-xs font-semibold text-slate-900">{feature.metric}</div>
          </div>
        </motion.div>
      </motion.div>

      {/* Floating Automated Reply Pill */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4, delay: 0.12 }}
        className="absolute -right-2 bottom-8 max-w-[260px] sm:-right-6"
      >
        <motion.div
          animate={{ y: [0, 7, 0] }}
          transition={{ duration: 4.5 + index * 0.3, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
          className="flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/95 px-3.5 py-2.5 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-950 p-1.5">
            <BrandMark size={18} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-900">{feature.response}</div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
              <CheckCircle2 className="h-3 w-3" />
              DM delivered instantly
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}

export function FeatureBreakdown() {
  const features: Feature[] = [
    {
      title: 'Auto-Reply to Instagram Reel Comments',
      description:
        'Reply to Instagram reel comments automatically with a DM sent straight to the user inbox. Add trigger keywords or respond to all comments.',
      keyword: 'GUIDE',
      response: 'Here is the guide you asked for.',
      metric: 'Reel comment matched',
      surfaceLabel: 'Instagram Reel',
      ctaLabel: 'Open Guide',
    },
    {
      title: 'Auto-Reply to Instagram Post Comments',
      description:
        'Turn post comments into conversations. Trigger DMs from keywords, offers, product links, or lead magnets.',
      keyword: 'LINK',
      response: 'Your link is ready. Tap to open.',
      metric: 'Post comment matched',
      surfaceLabel: 'Instagram Post',
      ctaLabel: 'Open Link',
    },
    {
      title: 'Auto-Respond to Instagram Story Replies',
      description:
        'Automatically respond to story replies with a message sent directly to the user inbox.',
      keyword: 'SHOP',
      response: 'Thanks for replying. Here is the shop link.',
      metric: 'Story reply matched',
      surfaceLabel: 'Instagram Story',
      ctaLabel: 'Visit Shop',
    },
    {
      title: 'Inbox Starters',
      description:
        'Display up to 4 conversation starters when a user navigates to your inbox so every DM begins cleanly.',
      keyword: 'FAQ',
      response: 'Choose a starter and DM-GENIE handles the rest.',
      metric: '4 quick starters active',
      surfaceLabel: 'Instagram Inbox',
      ctaLabel: 'Start Chat',
    },
  ]

  return (
    <section className="bg-background py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-6xl space-y-24 px-6 sm:px-8">
        {features.map((feature, index) => {
          const isReversed = index % 2 === 1
          const Icon = index % 2 === 0 ? MousePointerClick : Send

          return (
            <div key={feature.title} className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
              <motion.div
                initial={{ opacity: 0, x: isReversed ? -48 : 48, filter: 'blur(6px)' }}
                whileInView={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.9, ease: EASE_OUT }}
                className={isReversed ? 'lg:order-1' : 'lg:order-2'}
              >
                <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-card border border-border bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mb-4 text-3xl font-semibold leading-[1.12] tracking-[-0.025em] text-foreground sm:text-4xl">
                  {feature.title}
                </h3>
                <p className="max-w-lg text-lg leading-relaxed text-ink-muted">
                  {feature.description}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 60, rotate: isReversed ? 3 : -3 }}
                whileInView={{ opacity: 1, y: 0, rotate: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 1, ease: EASE_OUT }}
                className={isReversed ? 'lg:order-2' : 'lg:order-1'}
              >
                <EditorialPhoneCard feature={feature} index={index} />
              </motion.div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
