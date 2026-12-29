'use client'

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, Loader2, Mail, Phone, User, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { apiUrl } from '@/lib/api'
import { detectCurrency, formatPrice, type Currency } from '@/lib/utils'

type PricingConfig = {
  currency: Currency
  symbol: string
  plans: {
    pro: {
      monthlyPrice: number
      annualMonthlyPrice: number
      introOffer: {
        amount: number
        label: string
        disclaimer: string
      }
    }
  }
  proIntroOffer: {
    amount: number
    label: string
    disclaimer: string
    eligible: boolean
    reason: string
    hasUsedIntroOffer: boolean
    isPro: boolean
    subscriptionStatus?: string
    isPaymentPending?: boolean
    currentPeriodEnd?: string | null
  }
}

const defaultPricing: PricingConfig = {
  currency: 'INR',
  symbol: '₹',
  plans: {
    pro: {
      monthlyPrice: 499,
      annualMonthlyPrice: 399,
      introOffer: {
        amount: 1,
        label: '₹1 first month',
        disclaimer: '₹1 for the first month. Renews at ₹499/month unless cancelled.',
      },
    },
  },
  proIntroOffer: {
    amount: 1,
    label: '₹1 first month',
    disclaimer: '₹1 for the first month. Renews at ₹499/month unless cancelled.',
    eligible: false,
    reason: 'Sign in to start Pro',
    hasUsedIntroOffer: false,
    isPro: false,
    subscriptionStatus: 'inactive',
    isPaymentPending: false,
    currentPeriodEnd: null,
  },
}

const plans = [
  {
    name: 'Free',
    monthly: '₹0',
    yearly: '₹0',
    suffix: '/account /month',
    cta: 'Create a Free Account',
    included: ['1000 DMs/month', '1000 Contacts', 'Unlimited Automations', '1 Instagram account', 'Basic analytics'],
    excluded: ['Re-trigger', 'Ask For Follow', 'Lead Gen', 'Advanced analytics', 'CSV export'],
    highlight: false,
  },
  {
    name: 'Pro',
    suffix: '/account /month',
    included: ['20,000 DMs/month', 'Unlimited Contacts', 'Unlimited Automations', '1 Instagram account', 'Re-trigger', 'Ask For Follow', 'Lead Gen', 'Advanced analytics', 'CSV export'],
    excluded: [],
    highlight: true,
  },
  {
    name: 'Enterprise',
    monthly: 'Custom',
    yearly: 'Custom',
    suffix: '',
    cta: 'Get in Touch',
    included: ['Manage multiple accounts', 'Dedicated account manager', 'Custom solutions', 'Early access features', 'Higher custom DM limits', 'Custom integrations'],
    excluded: [],
    highlight: false,
  },
]

export function Pricing() {
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly')
  const [pricing, setPricing] = useState<PricingConfig>(defaultPricing)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [inquiryOpen, setInquiryOpen] = useState(false)
  const [inquiryName, setInquiryName] = useState('')
  const [inquiryPhone, setInquiryPhone] = useState('')
  const [inquiryEmail, setInquiryEmail] = useState('')
  const [inquiryBusy, setInquiryBusy] = useState(false)
  const [inquiryError, setInquiryError] = useState('')
  const [inquirySent, setInquirySent] = useState(false)
  const { session } = useAuth()
  const navigate = useNavigate()

  const currency: Currency = pricing.currency
  const fmt = (amount: number) => formatPrice(currency, amount)

  useEffect(() => {
    let cancelled = false
    fetch(apiUrl(`/api/billing?action=pricing&currency=${detectCurrency()}`), {
      headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
    })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!cancelled && data) setPricing(data)
      })
      .catch(() => {
        if (!cancelled) setNotice('Pricing loaded with local fallback. Checkout will verify live pricing.')
      })
    const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setInquiryError('')
    const name = inquiryName.trim()
    const phone = inquiryPhone.trim()
    const email = inquiryEmail.trim()

    if (name.length < 2) {
      setInquiryError('Please enter your full name.')
      return
    }
    if (phone.replace(/\D/g, '').length < 6) {
      setInquiryError('Please enter a valid phone number.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInquiryError('Please enter a valid email address.')
      return
    }

    setInquiryBusy(true)
    try {
      const response = await fetch(apiUrl('/api/me?action=enterprise-inquiry'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'Unable to submit your request.')
      }
      setInquirySent(true)
      setInquiryName('')
      setInquiryPhone('')
      setInquiryEmail('')
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Unable to submit your request.')
    } finally {
      setInquiryBusy(false)
    }
  }

  return () => {
      cancelled = true
    }
  }, [session?.access_token])

  const proMonthly = pricing.plans.pro.monthlyPrice
  const proAnnual = pricing.plans.pro.annualMonthlyPrice
  const introAmount = pricing.proIntroOffer.amount

  const handlePlanCta = async (planName: string) => {
    setNotice('')
    if (planName === 'Free') {
      navigate('/signup')
      return
    }
    if (planName === 'Enterprise') {
      setInquiryError('')
      setInquirySent(false)
      if (session?.user?.email && !inquiryEmail) setInquiryEmail(session.user.email)
      const metaName = String(session?.user?.user_metadata?.full_name || '').trim()
      if (metaName && !inquiryName) setInquiryName(metaName)
      setInquiryOpen(true)
      return
    }
    if (planName === 'Pro' && pricing.proIntroOffer.isPro) {
      setNotice('You are already on Pro.')
      return
    }
    if (!session?.access_token) {
      navigate('/signup?mode=signin')
      return
    }

    setCheckoutLoading(true)
    try {
      const response = await fetch(apiUrl('/api/billing?action=checkout'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          plan: 'pro',
          billingCycle: billing === 'yearly' ? 'annual' : 'monthly',
          currency: detectCurrency(),
        }),
      })
      const data = await response.json()
      if (response.ok && data.checkoutUrl) {
        window.location.href = data.checkoutUrl
        return
      }
      setNotice(data.message || 'Checkout is not ready yet. Please contact support.')
    } catch {
      setNotice('Unable to start checkout. Please try again.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setInquiryError('')
    const name = inquiryName.trim()
    const phone = inquiryPhone.trim()
    const email = inquiryEmail.trim()

    if (name.length < 2) {
      setInquiryError('Please enter your full name.')
      return
    }
    if (phone.replace(/\D/g, '').length < 6) {
      setInquiryError('Please enter a valid phone number.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInquiryError('Please enter a valid email address.')
      return
    }

    setInquiryBusy(true)
    try {
      const response = await fetch(apiUrl('/api/me?action=enterprise-inquiry'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'Unable to submit your request.')
      }
      setInquirySent(true)
      setInquiryName('')
      setInquiryPhone('')
      setInquiryEmail('')
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Unable to submit your request.')
    } finally {
      setInquiryBusy(false)
    }
  }

  return (
    <section id="pricing" className="relative overflow-hidden bg-background py-16 sm:py-20 lg:py-24">
      <div className="container relative mx-auto px-6 sm:px-8 lg:px-12">
        {/* Above the fold on /pricing: rendered visible on first paint (no fade-in) so the
            prices show immediately instead of waiting for an entrance animation. */}
        <div className="mx-auto mb-10 max-w-3xl text-center">
          <div className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-brand">Pricing</div>
          <h2 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
            Simple pricing for <span className="font-serif italic font-normal text-brand">serious</span> growth
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg font-medium leading-relaxed text-muted-foreground">
            Start free, upgrade when your Instagram automation volume grows, and stay protected with fair usage.
          </p>
        </div>

        <div className="mx-auto mb-16 flex w-fit items-center gap-4 rounded-card border border-border bg-card/80 px-5 py-3 shadow-rest backdrop-blur">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`text-base font-bold transition-colors ${billing === 'monthly' ? 'text-foreground' : 'text-muted-foreground'}`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling(billing === 'monthly' ? 'yearly' : 'monthly')}
            className={`relative h-9 w-16 rounded-full border-2 p-1 transition-all ${
              billing === 'yearly' ? 'border-brand bg-brand' : 'border-brand bg-brand-soft'
            }`}
            aria-label="Toggle annual pricing"
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white shadow-rest transition-transform ${
                billing === 'yearly' ? 'translate-x-7' : 'translate-x-0'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => setBilling('yearly')}
            className={`text-base font-bold transition-colors ${billing === 'yearly' ? 'text-foreground' : 'text-muted-foreground'}`}
          >
            Annual
          </button>
          <span className="rounded-control bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">20% Off</span>
        </div>

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-7 lg:grid-cols-3">
          {plans.map((plan) => (
            (() => {
              const isPro = plan.name === 'Pro'
              const proActive = isPro && pricing.proIntroOffer.isPro
              const paymentPending = isPro && Boolean(pricing.proIntroOffer.isPaymentPending)
              const showIntroOffer = isPro && billing === 'monthly' && !proActive && !paymentPending && (!session?.access_token || pricing.proIntroOffer.eligible)
              const price = isPro
                ? proActive
                  ? fmt(proMonthly)
                  : billing === 'monthly'
                  ? showIntroOffer ? fmt(introAmount) : fmt(proMonthly)
                  : fmt(proAnnual)
                : plan.name === 'Free'
                  ? fmt(0)
                  : 'Custom'
              const helper = isPro
                ? proActive
                  ? pricing.proIntroOffer.currentPeriodEnd ? `Pro active. Renews on ${new Date(pricing.proIntroOffer.currentPeriodEnd).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}.` : 'Pro active.'
                  : paymentPending
                    ? 'Payment pending. Complete payment to unlock Pro.'
                    : billing === 'monthly'
                  ? showIntroOffer ? `Then ${fmt(proMonthly)}/month after the first month.` : pricing.proIntroOffer.reason || `${fmt(proMonthly)}/month.`
                  : `Billed annually at the equivalent of ${fmt(proAnnual)}/month.`
                : undefined
              const cta = isPro
                ? proActive
                  ? 'Current plan'
                  : paymentPending
                    ? 'Complete payment'
                    : billing === 'monthly'
                  ? showIntroOffer ? `Start Pro for ${fmt(introAmount)}` : 'Upgrade to Pro'
                  : 'Get Pro'
                : plan.name === 'Free'
                  ? 'Create a Free Account'
                  : 'Get in Touch'

              const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setInquiryError('')
    const name = inquiryName.trim()
    const phone = inquiryPhone.trim()
    const email = inquiryEmail.trim()

    if (name.length < 2) {
      setInquiryError('Please enter your full name.')
      return
    }
    if (phone.replace(/\D/g, '').length < 6) {
      setInquiryError('Please enter a valid phone number.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInquiryError('Please enter a valid email address.')
      return
    }

    setInquiryBusy(true)
    try {
      const response = await fetch(apiUrl('/api/me?action=enterprise-inquiry'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'Unable to submit your request.')
      }
      setInquirySent(true)
      setInquiryName('')
      setInquiryPhone('')
      setInquiryEmail('')
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Unable to submit your request.')
    } finally {
      setInquiryBusy(false)
    }
  }

  return (
            <motion.div
              key={plan.name}
              whileHover={{ y: -4 }}
              className={`relative flex min-h-[580px] flex-col overflow-hidden rounded-panel border p-8 transition-colors duration-200 sm:p-10 ${
                plan.highlight
                  ? 'border-brand bg-brand text-white shadow-raised lg:-mt-5 lg:min-h-[640px]'
                  : 'border-border bg-card text-foreground shadow-rest'
              }`}
            >
              {plan.highlight && (
                <>
                  <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                </>
              )}

              {plan.highlight && (
                <div className="relative mx-auto mb-7 inline-flex items-center rounded-full border border-white/20 bg-white/14 px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#f9dfb5] backdrop-blur">
                  {proActive ? 'Pro active' : paymentPending ? 'Payment pending' : (!session?.access_token || pricing.proIntroOffer.eligible) ? `Limited offer · ${fmt(introAmount)} first month` : 'Most Popular'}
                </div>
              )}
              {!plan.highlight && <div className="mb-7 h-8" />}

              <div className="relative text-center">
                <h3 className={`text-3xl font-semibold ${plan.highlight ? 'text-white' : 'text-foreground'}`}>
                  {plan.name}
                </h3>
                <div className="mt-8">
                  <span className={`text-6xl font-semibold tracking-tight sm:text-7xl ${
                    plan.highlight ? 'text-white' : plan.name === 'Enterprise' ? 'text-5xl sm:text-6xl text-foreground' : 'text-foreground'
                  }`}>
                    {price}
                  </span>
                </div>
                {plan.suffix && (
                  <div className={`mt-3 text-lg font-semibold ${plan.highlight ? 'text-white/78' : 'text-muted-foreground'}`}>
                    {showIntroOffer ? 'for first month' : plan.suffix}
                  </div>
                )}
                {showIntroOffer && (
                  <div className="mt-3 inline-flex flex-wrap justify-center gap-2">
                    <span className="rounded-full bg-white/14 px-3 py-1 text-xs font-semibold text-[#f9dfb5] ring-1 ring-white/18">Limited offer</span>
                    <span className="rounded-full bg-white/14 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/18">{fmt(introAmount)} first month</span>
                  </div>
                )}
                {plan.highlight && billing === 'yearly' && (
                  <div className="mt-1 text-sm font-semibold text-white/65">billed annually</div>
                )}
              </div>

              <div className="relative">
                <button
                  onClick={() => handlePlanCta(plan.name)}
                  disabled={(checkoutLoading && isPro) || proActive}
                  className={`mt-12 w-full rounded-full px-6 py-4 text-base font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-70 ${
                  plan.highlight
                    ? 'bg-white text-brand shadow-raised hover:bg-white'
                    : 'bg-brand text-white hover:bg-brand-hover'
                }`}>
                  {checkoutLoading && isPro ? 'Starting checkout...' : cta}
                </button>
              </div>
              {helper && (
                <div className={`mt-3 text-center text-sm font-semibold ${plan.highlight ? 'text-white/72' : 'text-slate-500'}`}>
                  {helper}
                </div>
              )}
              {showIntroOffer && (
                <p className="relative mt-2 text-center text-xs font-semibold leading-5 text-white/90">
                  {pricing.proIntroOffer.disclaimer}
                </p>
              )}

              <div className="relative mt-12 space-y-5">
                {plan.included.map((feature) => (
                  <div key={feature} className={`flex items-start gap-4 text-base font-bold ${plan.highlight ? 'text-white' : 'text-foreground/85'}`}>
                    <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      plan.highlight ? 'bg-white/15 text-white' : 'bg-brand-soft text-brand'
                    }`}>
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span>{feature}</span>
                  </div>
                ))}
                {plan.excluded.map((feature) => (
                  <div key={feature} className="flex items-start gap-4 text-base font-bold text-slate-500 line-through decoration-slate-300 dark:text-slate-400">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <X className="h-3.5 w-3.5" />
                    </span>
                    <span>{feature}</span>
                  </div>
                ))}
              </div>
            </motion.div>
              )
            })()
          ))}
        </div>
        {notice && (
          <div className="mx-auto mt-8 max-w-3xl rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-800">
            {notice}
          </div>
        )}
      </div>

      {inquiryOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => !inquiryBusy && setInquiryOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="enterprise-inquiry-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-panel border border-border bg-card p-6 text-foreground shadow-overlay sm:p-7"
          >
            <button
              type="button"
              onClick={() => !inquiryBusy && setInquiryOpen(false)}
              aria-label="Close modal"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            {inquirySent ? (
              <div className="py-4 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Check className="h-6 w-6" />
                </span>
                <h3 id="enterprise-inquiry-title" className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
                  Request received
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Thank you! Our team has your contact details and will reach out shortly to set up your Enterprise plan.
                </p>
                <button
                  type="button"
                  onClick={() => setInquiryOpen(false)}
                  className="fx-btn mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-hover"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <span className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
                    Enterprise
                  </span>
                  <h3 id="enterprise-inquiry-title" className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
                    Get in Touch
                  </h3>
                  <p className="mt-1.5 text-sm text-ink-muted">
                    Share your details and our team will contact you with a custom plan.
                  </p>
                </div>

                {inquiryError && (
                  <div className="mb-4 rounded-control border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
                    {inquiryError}
                  </div>
                )}

                <form onSubmit={handleInquirySubmit} className="space-y-3.5" noValidate>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Full Name</label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                      <input
                        type="text"
                        placeholder="Your full name"
                        value={inquiryName}
                        onChange={(e) => setInquiryName(e.target.value)}
                        className="h-11 w-full rounded-control border border-border bg-background pl-10 pr-3.5 text-sm font-medium text-foreground outline-none transition placeholder:text-ink-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/15"
                        autoComplete="name"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Phone Number</label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                      <input
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={inquiryPhone}
                        onChange={(e) => setInquiryPhone(e.target.value)}
                        className="h-11 w-full rounded-control border border-border bg-background pl-10 pr-3.5 text-sm font-medium text-foreground outline-none transition placeholder:text-ink-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/15"
                        autoComplete="tel"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Email Address</label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                      <input
                        type="email"
                        placeholder="you@company.com"
                        value={inquiryEmail}
                        onChange={(e) => setInquiryEmail(e.target.value)}
                        className="h-11 w-full rounded-control border border-border bg-background pl-10 pr-3.5 text-sm font-medium text-foreground outline-none transition placeholder:text-ink-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/15"
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={inquiryBusy}
                    className="fx-btn mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {inquiryBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      'Submit Request'
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
