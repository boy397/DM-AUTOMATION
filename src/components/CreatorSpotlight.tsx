'use client'

import { useRef, type CSSProperties } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Send } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { ClipReveal, CountUp, MaskedHeadline, Reveal } from '@/components/motion'

export function CreatorSpotlight() {
  const sectionRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  })
  const phoneY = useTransform(scrollYProgress, [0, 1], [22, -22])
  const phoneScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.97, 1, 0.98])

  return (
    <section ref={sectionRef} className="bg-background py-12 sm:py-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
        {/* Aesthetic Phone Mockup + Floating Notification Cards */}
        <div className="relative mx-auto w-full max-w-[440px]">
          <ClipReveal>
          <motion.div
            style={{ y: phoneY, scale: phoneScale }}
            className="relative overflow-hidden rounded-[2rem] bg-[#F4F5FF] dark:bg-[#191B28]"
          >
            <img
              src="/brand-assets/creator-editorial.webp"
          srcSet="/brand-assets/creator-editorial-432.webp 432w, /brand-assets/creator-editorial.webp 864w"
          sizes="(min-width: 1024px) 420px, 92vw"
          decoding="async"
              alt="Creator automating Instagram DMs with DM-GENIE"
              className="block h-[460px] w-full object-cover object-top sm:h-[520px]"
              loading="lazy"
            />
          </motion.div>
          </ClipReveal>

          {/* Floating Card 1 — Top Left */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.4 }}
            className="absolute -left-2 top-14 sm:-left-8"
          >
            <motion.div
              style={{ '--bob': '-9px', animationDuration: '3.8s', animationDelay: '0s' } as CSSProperties}
              className="float-bob flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                <Send className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-semibold text-slate-900">+142 DMs sent</div>
                <div className="text-xs text-slate-500">Comment &ldquo;GUIDE&rdquo; on your Reel</div>
              </div>
            </motion.div>
          </motion.div>

          {/* Floating Card 2 — Middle Right */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            style={{ y: '-50%' }}
            className="absolute -right-2 top-1/2 sm:-right-8"
          >
            <motion.div
              style={{ '--bob': '9px', animationDuration: '4.4s', animationDelay: '0.4s' } as CSSProperties}
              className="float-bob flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 p-1.5">
                <BrandMark size={24} />
              </span>
              <div>
                <div className="text-sm font-semibold text-slate-900">Lead captured automatically</div>
                <div className="text-xs text-slate-500">aria@studio.co · Saved to Contacts</div>
              </div>
            </motion.div>
          </motion.div>

          {/* Floating Card 3 — Bottom Left */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="absolute bottom-6 left-3 sm:-left-4"
          >
            <motion.div
              style={{ '--bob': '-7px', animationDuration: '4.1s', animationDelay: '0.8s' } as CSSProperties}
              className="float-bob flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/95 px-4 py-2.5 shadow-[0_18px_40px_-10px_rgba(17,18,22,0.18)] backdrop-blur-md"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="text-sm font-semibold tabular-nums text-emerald-700">+1,284</span>
              <span className="text-xs font-medium text-slate-600">followers this week</span>
            </motion.div>
          </motion.div>
        </div>

        {/* Editorial Copy */}
        <div className="text-center lg:text-left">
          <Reveal><p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-brand">
            Built for Creators &amp; Brands
          </p></Reveal>
          <MaskedHeadline className="text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
            Every comment becomes a{' '}
            <span className="type-accent pr-1">conversation</span>
          </MaskedHeadline>
          <Reveal delay={0.15}><p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-ink-muted lg:mx-0">
            Stop manually replying to hundreds of comments. DM-GENIE greets every commenter in their inbox within milliseconds, verifies followers, and delivers your links or lead magnets automatically.
          </p></Reveal>

          <Reveal delay={0.25}><div className="mt-8 grid grid-cols-3 gap-4 border-y border-border py-5 text-left">
            <div>
              <CountUp value="0.4s" className="block text-2xl font-semibold tabular-nums text-foreground" />
              <div className="mt-0.5 text-xs text-ink-muted">Avg DM delivery</div>
            </div>
            <div>
              <CountUp value="38%" className="block text-2xl font-semibold tabular-nums text-foreground" />
              <div className="mt-0.5 text-xs text-ink-muted">More new followers</div>
            </div>
            <div>
              <CountUp value="25k+" className="block text-2xl font-semibold tabular-nums text-foreground" />
              <div className="mt-0.5 text-xs text-ink-muted">Active creators</div>
            </div>
          </div></Reveal>

          <Reveal delay={0.35} className="mt-8 flex justify-center lg:justify-start">
            <Link
              to="/signup"
              className="fx-btn group inline-flex items-center gap-2 rounded-full bg-brand px-7 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[0_12px_26px_-6px_rgb(var(--brand)/0.45)] active:translate-y-0"
            >
              Get Started Free
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
