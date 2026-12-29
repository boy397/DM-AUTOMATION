'use client'

import { motion, useScroll, useTransform, type Variants } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Link2, Menu, Send, X, Zap } from 'lucide-react'
import { useState, useEffect, useRef, type CSSProperties } from 'react'
import { EASE_OUT, MaskedHeadline } from '@/components/motion'
import { TrustChips } from './TrustChips'
import { ThemeToggle } from './ThemeToggle'
import { BrandMark } from '@/components/BrandMark'

const navItems = [
  { label: 'Pricing', href: '/pricing' },
  { label: 'How it Works', href: '#how-it-works' },
  { label: 'Affiliate', href: '/referral' },
]

const heroStats = [
  { value: '0.4s', label: 'Avg DM delivery' },
  { value: '25k+', label: 'Active creators' },
  { value: '24/7', label: 'Always replying' },
]

// Hero copy enters in a fixed sequence after the headline words have risen.
// No filter: blur() here: animating blur repaints the element every frame.
const heroItem = (delay: number): Variants => ({
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, delay, ease: EASE_OUT } },
})

// Chat bubbles inside the phone pop in one after another, like a live conversation.
const bubble = (delay: number, from: 'left' | 'right' = 'left'): Variants => ({
  hidden: { opacity: 0, y: 14, scale: 0.92, x: from === 'left' ? -10 : 10 },
  visible: { opacity: 1, y: 0, scale: 1, x: 0, transition: { type: 'spring', stiffness: 260, damping: 22, delay } },
})

export function Hero() {
  const heroRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  // Scroll-out: copy drifts up and fades, phone lags behind and settles back.
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -120])
  const copyOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0])
  const phoneY = useTransform(scrollYProgress, [0, 1], [0, 80])
  const phoneScale = useTransform(scrollYProgress, [0, 1], [1, 0.92])
  const phoneRotate = useTransform(scrollYProgress, [0, 1], [0, -4])

  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : 'unset'
    return () => { document.body.style.overflow = 'unset' }
  }, [isMobileMenuOpen])

  return (
    // `isolate` scopes the fixed navbar's z-index to this subtree, so without a z-index
    // here every later section paints over the nav. z-50 lifts the whole hero context
    // (nav + mobile menu) above the sections that follow.
    <div ref={heroRef} className="premium-gradient relative isolate z-50 min-h-screen w-full overflow-hidden">
      {/* Atmosphere: line grid + two slow-drifting cobalt glows */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0 overflow-hidden">
        <div className="line-grid absolute inset-0" />
        {/* CSS-driven drift on the compositor: the blurred layer is rasterised once
            instead of being repainted by JS on every frame. */}
        <div className="aura aura-drift-a h-[520px] w-[520px] -right-24 top-10" />
        <div className="aura aura-soft aura-drift-b h-[460px] w-[460px] -left-32 bottom-0" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-background" />
      </div>

      {/* Navbar */}
      <motion.nav initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.3 }} className="fixed left-0 right-0 top-0 z-[110] w-full">
        <div className="w-full px-4 py-4 transition-all duration-300 ease-out sm:px-6 lg:px-8">
          <div className={`relative mx-auto flex max-w-6xl items-center justify-between overflow-hidden rounded-full border px-5 py-2.5 backdrop-blur-2xl backdrop-saturate-[1.9] transition-all duration-300 hover:border-brand/30 hover:shadow-[0_14px_38px_rgba(49,43,229,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] ${
            isScrolled
              ? 'border-slate-900/[0.09] bg-gradient-to-b from-white/65 via-slate-100/45 to-slate-200/35 shadow-[0_12px_34px_-6px_rgba(15,23,42,0.16),inset_0_1px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(15,23,42,0.06)] dark:border-white/20 dark:from-white/[0.14] dark:via-zinc-900/80 dark:to-zinc-950/85 dark:shadow-[0_12px_36px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.22)]'
              : 'border-slate-900/[0.08] bg-gradient-to-b from-white/50 via-slate-100/30 to-slate-200/25 shadow-[0_8px_28px_-6px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(15,23,42,0.05)] dark:border-white/15 dark:from-white/[0.10] dark:via-zinc-900/60 dark:to-zinc-950/70 dark:shadow-[0_8px_28px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.16)]'
          }`}>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-brand/[0.04] dark:from-white/[0.05] dark:to-brand/[0.08]" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-95 dark:via-white/35" />
            <motion.div whileHover={{ scale: 1.03 }} className="flex cursor-pointer items-center gap-2.5" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <BrandMark size={32} />
              <span className="font-extrabold text-xl tracking-tight text-foreground">DM-GENIE</span>
            </motion.div>

            <div className="hidden items-center gap-1.5 md:flex">
              {navItems.map((item) => (
                item.href.startsWith('/') ? (
                  <Link
                    key={item.label}
                    to={item.href}
                    className="fx-btn fx-btn-light rounded-full px-3.5 py-1.5 text-sm font-semibold text-slate-600 transition-all duration-200 dark:text-slate-300"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a
                    key={item.label}
                    href={item.href}
                    className="fx-btn fx-btn-light rounded-full px-3.5 py-1.5 text-sm font-semibold text-slate-600 transition-all duration-200 dark:text-slate-300"
                  >
                    {item.label}
                  </a>
                )
              ))}
            </div>

            <div className="flex items-center space-x-3">
              <ThemeToggle className="fx-btn fx-btn-light" />
              <Link to="/signup" className="hidden sm:block">
                <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="fx-btn hidden rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:shadow-[0_10px_24px_-6px_rgb(var(--brand)/0.45)] sm:block">
                  Get Started Free
                </motion.button>
              </Link>
              <button type="button" aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'} aria-expanded={isMobileMenuOpen} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="relative z-[120] cursor-pointer rounded-full p-3 text-foreground hover:bg-white dark:hover:bg-white/10 md:hidden">
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </motion.nav>

      {isMobileMenuOpen && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="md:hidden fixed inset-0 bg-black/50 backdrop-blur-md z-[80]" onClick={() => setIsMobileMenuOpen(false)} />}
      <motion.div initial={{ x: '100%' }} animate={{ x: isMobileMenuOpen ? '0%' : '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="md:hidden fixed top-0 right-0 h-full w-72 max-w-[85vw] bg-white dark:bg-slate-900 z-[90] shadow-overlay">
        <div className="flex flex-col p-6 pt-20 space-y-4">
          {navItems.map((item) => (
            item.href.startsWith('/') ? (
              <Link
                key={item.label}
                to={item.href}
                className="rounded-control px-4 py-3 text-lg font-semibold text-foreground hover:bg-accent"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="rounded-control px-4 py-3 text-lg font-semibold text-foreground hover:bg-accent"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </a>
            )
          ))}
          <Link to="/signup" className="fx-btn block bg-accent-blue text-white font-semibold px-6 py-3 rounded-control text-center mt-4">Get Started Free</Link>
        </div>
      </motion.div>

      {/* Hero Content */}
      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-2rem)] max-w-[1440px] grid-cols-1 items-center gap-12 px-6 pb-16 pt-32 sm:px-8 sm:pb-20 sm:pt-36 lg:grid-cols-[minmax(0,1.02fr)_minmax(340px,0.88fr)] lg:gap-10 lg:px-12 xl:gap-16">
        <motion.div initial="hidden" animate="visible" style={{ y: copyY, opacity: copyOpacity }} className="mx-auto w-full max-w-[660px] text-center text-foreground lg:mx-0 lg:text-left">
          {/* Brand partnership pill */}
          <motion.div variants={heroItem(0.1)}>
            <Link
              to="/signup"
              className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-border bg-card/90 px-4 py-1.5 text-sm shadow-rest backdrop-blur transition hover:border-brand/30"
            >
              <span className="font-extrabold tracking-tight text-foreground">DM-GENIE</span>
              <span className="text-xs font-medium text-ink-muted" aria-hidden="true">×</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <svg
                  viewBox="0 0 24 14"
                  className="h-3.5 w-5 text-[#0081FB]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6.8 1.5C4.1 1.5 2 3.8 2 7s2.1 5.5 4.8 5.5c2.2 0 3.7-2 5.2-5.5 1.5-3.5 3-5.5 5.2-5.5C19.9 1.5 22 3.8 22 7s-2.1 5.5-4.8 5.5c-2.2 0-3.7-2-5.2-5.5-1.5-3.5-3-5.5-5.2-5.5Z" />
                </svg>
                <span>Meta</span>
              </span>
            </Link>
          </motion.div>

          <h1 className="mx-auto mb-6 max-w-[760px] text-slate-900 dark:text-slate-50 lg:mx-0 lg:max-w-[680px]">
            <MaskedHeadline as="span" immediate delay={0.2} className="block text-2xl font-medium leading-tight tracking-[-0.02em] text-ink-muted sm:text-3xl md:text-[2.15rem]">
              Automate Instagram DMs
            </MaskedHeadline>
            <MaskedHeadline as="span" immediate delay={0.32} className="mt-1 block text-5xl font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl md:text-7xl xl:text-[5.25rem]">
              from <span className="type-accent pr-1">Comments</span>
            </MaskedHeadline>
          </h1>

          {/* Largest Contentful Paint element: painted immediately, never animated in. */}
          <p className="mx-auto mb-8 max-w-[620px] text-lg font-medium leading-relaxed text-slate-600 dark:text-slate-300 sm:text-xl lg:mx-0">
            Automatically send Instagram direct messages when users comment keywords on your posts and reels — using official Meta APIs, fully compliant.
          </p>

          <motion.div variants={heroItem(0.4)} className="flex flex-wrap justify-center gap-4 lg:justify-start">
            <Link to="/signup">
              <motion.button whileTap={{ scale: 0.98 }} className="fx-btn premium-button cursor-pointer rounded-full px-8 py-4 text-base font-semibold text-white">
                Get Started
              </motion.button>
            </Link>
            <a href="#how-it-works">
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="fx-btn fx-btn-light glass-light cursor-pointer rounded-full px-8 py-4 text-base font-semibold text-foreground transition-all duration-200 hover:border-brand/35 hover:text-brand hover:shadow-raised">
                See How It Works
              </motion.button>
            </a>
          </motion.div>

          <motion.div variants={heroItem(0.5)}>
            <TrustChips className="mt-6 justify-center lg:justify-start" />
          </motion.div>

          {/* Proof row: the numbers the rest of the page backs up */}
          <motion.dl variants={heroItem(0.6)} className="mx-auto mt-10 grid max-w-[520px] grid-cols-3 divide-x divide-border rounded-card border border-border bg-card/70 py-4 text-center shadow-rest backdrop-blur lg:mx-0">
            {heroStats.map((stat) => (
              <div key={stat.label} className="px-3">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="text-xl font-semibold tabular-nums tracking-tight text-foreground sm:text-2xl">{stat.value}</dd>
                <dd className="mt-0.5 text-[11px] font-semibold text-ink-muted sm:text-xs">{stat.label}</dd>
              </div>
            ))}
          </motion.dl>

        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 60, rotate: 3 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 1.1, delay: 0.45, ease: EASE_OUT }}
          className="relative flex w-full justify-center lg:justify-end"
        >
          <motion.div style={{ y: phoneY, scale: phoneScale, rotate: phoneRotate }} className="relative flex w-full justify-center lg:justify-end">
          <div className="relative mx-auto flex w-full max-w-[460px] items-center justify-center lg:mx-0">
            <div aria-hidden="true" className="dot-grid pointer-events-none absolute -inset-16 -z-10" />

            <div
              className="relative w-[265px] rounded-[2.6rem] border-[10px] border-slate-900 bg-slate-900 sm:w-[315px] sm:rounded-[3rem] sm:border-[12px] xl:w-[342px]"
            >
              <div className="absolute left-1/2 top-3 z-20 h-6 w-24 -translate-x-1/2 rounded-full bg-slate-900 sm:w-32" />
              <div className="relative overflow-hidden rounded-panel bg-slate-50">
                <div className="border-b border-slate-200/70 bg-white px-5 pb-4 pt-12 sm:pt-14">
                  <div className="flex items-center gap-3">
                    <ArrowLeft className="h-5 w-5 shrink-0 text-gray-900" />
                    <div className="relative h-11 w-11 shrink-0 rounded-full bg-brand p-[3px] sm:h-12 sm:w-12">
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-white p-1">
                        <div className="h-full w-full overflow-hidden rounded-full">
                          <BrandMark className="h-full w-full" />
                        </div>
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-2 border-white bg-emerald-500" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-base font-semibold text-gray-950">dmgenie.in</div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Automation active
                      </div>
                    </div>
                  </div>
                </div>

                <motion.div initial="hidden" animate="visible" className="min-h-[420px] bg-slate-50 px-5 py-6 sm:min-h-[500px] xl:min-h-[540px]">
                  <motion.div variants={bubble(1.1)} className="flex items-end gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand p-[2px] shadow-rest">
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-[11px] font-semibold text-accent-blue">
                        IG
                      </div>
                    </div>
                    <div className="max-w-[190px] rounded-card rounded-bl-control bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-rest ring-1 ring-slate-200/70">
                      Send me the guide
                    </div>
                  </motion.div>

                  <motion.div
                    variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { delay: 1.5, duration: 0.5 } } }}
                    className="my-6 flex items-center justify-end gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500"
                  >
                    DM-GENIE automated reply
                  </motion.div>

                  <motion.div variants={bubble(1.75, 'right')} className="ml-auto max-w-[245px] rounded-card rounded-br-control bg-slate-900 px-4 py-3 text-sm font-semibold leading-relaxed text-white shadow-overlay">
                    Absolutely. Your Instagram growth guide is ready.
                  </motion.div>

                  <motion.div
                    variants={bubble(2.05, 'right')}
                    className="ml-auto mt-4 max-w-[230px] rounded-card border border-slate-200 bg-white p-4 shadow-raised sm:max-w-[250px]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-card bg-brand-soft text-brand">
                        <Link2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-950">Growth Automation Guide</div>
                        <div className="truncate text-xs font-medium text-slate-500">dmgenie.in/guide</div>
                      </div>
                    </div>
                    <div className="mt-3 rounded-full bg-brand px-4 py-2.5 text-center text-xs font-semibold text-white">
                      Open Guide
                    </div>
                  </motion.div>

                  <motion.div variants={bubble(2.5)} className="mt-5 flex items-end gap-2 sm:mt-7">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand p-[2px] shadow-rest">
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-[11px] font-semibold text-accent-blue">
                        IG
                      </div>
                    </div>
                    <div className="max-w-[210px] rounded-card rounded-bl-control bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-rest ring-1 ring-slate-200/70">
                      Looks great, thanks.
                    </div>
                  </motion.div>

                  <div className="absolute bottom-5 left-5 right-5">
                    <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-4 py-3 shadow-rest">
                      <div className="h-7 w-7 rounded-full border-2 border-slate-300" />
                      <div className="flex-1 text-sm font-medium text-slate-500">Message...</div>
                      <Send className="h-5 w-5 text-accent-blue" />
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ opacity: { delay: 1.9, duration: 0.4 }, scale: { delay: 1.9, type: 'spring', stiffness: 300, damping: 18 } }}
              style={{ '--bob': '-7px', animationDuration: '4.8s', animationDelay: '2.3s' } as CSSProperties}
              className="float-bob glass-card absolute -right-12 top-20 hidden rounded-card px-4 py-3 sm:block"
            >
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-brand" />
                <div>
                  <div className="text-sm font-semibold text-slate-950">Keyword matched</div>
                  <div className="text-xs font-semibold text-slate-500">Reply sent instantly</div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ opacity: { delay: 2.7, duration: 0.4 }, scale: { delay: 2.7, type: 'spring', stiffness: 300, damping: 18 } }}
              style={{ '--bob': '7px', animationDuration: '5.4s', animationDelay: '3.1s' } as CSSProperties}
              className="float-bob glass-card absolute -left-2 bottom-28 hidden rounded-card px-4 py-3 sm:block"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="text-sm font-semibold text-slate-950">Lead captured</span>
              </div>
            </motion.div>
          </div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  )
}
