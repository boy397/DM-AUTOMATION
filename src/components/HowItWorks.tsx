'use client'

import { useRef } from 'react'
import { motion, useScroll, useSpring } from 'framer-motion'
import { MaskedHeadline, Reveal, Stagger, StaggerItem } from '@/components/motion'
import { Mail, MousePointerClick, Send } from 'lucide-react'

export function HowItWorks() {
  const steps = [
    {
      number: '1',
      title: 'Choose Trigger',
      description: 'Pick which keywords on your posts, reels, or stories activate your flow.',
      preview: 'Keyword: "GUIDE" · Any Reel',
      icon: MousePointerClick,
    },
    {
      number: '2',
      title: 'Automate Response',
      description: 'Set up custom DM messages with links, follow-gates, and lead capture.',
      preview: 'DM + Link Button · 0.4s',
      icon: Mail,
    },
    {
      number: '3',
      title: 'Go Viral',
      description: 'Let DM-GENIE reply 24/7 while you focus on creating content.',
      preview: '99.4% delivered automatically',
      icon: Send,
    },
  ]

  const gridRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: gridRef, offset: ['start 0.85', 'end 0.55'] })
  const lineProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })

  return (
    <section id="how-it-works" className="relative bg-muted/45 py-20 sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="aura aura-soft -right-40 top-10 h-[480px] w-[480px]" />
      </div>
      <div className="relative mx-auto max-w-6xl px-6 sm:px-8">
        <div className="mb-14 text-center">
          <Reveal><div className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-brand">How it works</div></Reveal>
          <MaskedHeadline className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-6xl">
            3 Easy Steps, <span className="type-accent pr-1">Unlimited</span> Possibilities
          </MaskedHeadline>
        </div>

        <div ref={gridRef} className="relative">
        {/* connector drawn as you scroll through the steps (desktop) */}
        <div aria-hidden="true" className="pointer-events-none absolute left-[16.66%] right-[16.66%] top-[3.25rem] hidden h-px bg-border md:block">
          <motion.div style={{ scaleX: lineProgress }} className="h-full origin-left bg-brand" />
        </div>
        <Stagger stagger={0.15} className="relative grid grid-cols-1 gap-6 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon

            return (
              <StaggerItem key={step.number} hoverLift className="h-full">
              <div
                data-step={index}
                className="group relative flex h-full flex-col overflow-hidden rounded-panel border border-border bg-card p-7 shadow-rest transition-[border-color,box-shadow] duration-300 hover:border-brand/35 hover:shadow-raised"
              >
                {/* oversized numeral watermark */}
                <span aria-hidden="true" className="pointer-events-none absolute -right-3 -top-6 select-none font-serif text-[9rem] italic leading-none text-brand/[0.07] transition-colors duration-300 group-hover:text-brand/[0.12]">
                  0{step.number}
                </span>
                <div className="relative mb-7 flex items-center gap-3">
                  <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white shadow-[0_10px_24px_-8px_rgb(var(--brand)/0.6)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">Step 0{step.number}</span>
                </div>
                <h3 className="relative mb-3 text-2xl font-semibold tracking-tight text-foreground">{step.title}</h3>
                <p className="relative text-base leading-relaxed text-ink-muted">{step.description}</p>

                {/* mini product mockup */}
                <div className="relative mt-7 flex-1 rounded-card border border-border bg-background p-3.5">
                  <div className="mb-2.5 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-control bg-card px-3 py-2.5 shadow-rest ring-1 ring-border">
                    <span className="truncate text-xs font-semibold text-foreground">{step.preview}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Live
                    </span>
                  </div>
                </div>
              </div>
              </StaggerItem>
            )
          })}
        </Stagger>
        </div>
      </div>
    </section>
  )
}
