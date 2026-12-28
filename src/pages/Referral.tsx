import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgeIndianRupee, Calculator, Check, Copy, Gift, Handshake, Mail, Share2, Users } from 'lucide-react'
import { Footer } from '@/components/Footer'
import { ThemeToggle } from '@/components/ThemeToggle'
import { BrandMark } from '@/components/BrandMark'

const earnings = [
  { creators: '10', value: '₹998', label: 'monthly commission' },
  { creators: '50', value: '₹4,988', label: 'monthly commission' },
  { creators: '100', value: '₹9,975', label: 'monthly commission' },
]

const steps = [
  {
    icon: Share2,
    title: 'Share your link',
    text: 'Promote DM-GENIE to creators, agencies, coaches, and ecommerce brands.',
  },
  {
    icon: Users,
    title: 'They become customers',
    text: 'Your referral starts using DM-GENIE for Instagram DM automation.',
  },
  {
    icon: BadgeIndianRupee,
    title: 'Earn commission',
    text: 'Get recurring commission for every active paid account you refer.',
  },
]

const perks = [
  '25% recurring commission',
  'Monthly payouts',
  'Real-time referral tracking',
  'Premium partner support',
  'Ready-to-share creatives',
  'No cap on qualified referrals',
]

const commissionPerReferral = 99.75

function formatRupees(value: number) {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
    style: 'currency',
    currency: 'INR',
  }).format(value)
}

function ReferralLogo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5">
      <BrandMark size={32} />
      <span className="text-xl font-extrabold tracking-tight text-slate-900">DM-GENIE</span>
    </Link>
  )
}

export default function Referral() {
  const [referralCount, setReferralCount] = useState(50)
  const monthlyEstimate = referralCount * commissionPerReferral
  const yearlyEstimate = monthlyEstimate * 12

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-50 border-b border-white/70 bg-white/72 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 sm:px-8 lg:px-12">
          <ReferralLogo />
          <nav className="hidden items-center gap-8 text-sm font-bold text-slate-500 md:flex">
            <Link to="/pricing" className="transition-colors hover:text-brand">Pricing</Link>
            <a href="#how-referrals-work" className="transition-colors hover:text-brand">How it Works</a>
            <Link to="/referral" className="text-brand">Affiliate</Link>
          </nav>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link to="/signup" className="fx-btn rounded-control bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover">
              Join Program
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden px-6 pb-20 pt-16 sm:px-8 sm:pb-24 sm:pt-20 lg:px-12">
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.78fr_1.1fr]">
            <div>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-4 py-2 text-sm font-semibold uppercase tracking-[0.16em] text-brand shadow-rest backdrop-blur">
                <Handshake className="h-4 w-4" />
                Partner Program
              </div>
              <h1 className="max-w-3xl text-5xl font-semibold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-6xl lg:text-7xl">
                Earn commission by sharing <span className="type-accent pr-1">DM-GENIE</span>
              </h1>
              <p className="mt-7 max-w-2xl text-xl font-medium leading-relaxed text-slate-600">
                Refer creators and businesses to DM-GENIE and earn recurring commission when they grow with Instagram DM automation.
              </p>
              <div className="mt-9 flex flex-wrap gap-4">
                <Link to="/signup" className="fx-btn inline-flex items-center gap-2 rounded-control bg-brand px-7 py-4 text-base font-semibold text-white transition-all hover:bg-brand-hover">
                  Become a Partner
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a href="#how-referrals-work" className="inline-flex items-center gap-2 rounded-control border border-white/80 bg-white/70 px-7 py-4 text-base font-semibold text-slate-900 shadow-rest backdrop-blur transition-all hover:bg-white">
                  See How It Works
                </a>
              </div>
            </div>

            <div className="relative">
              <div className="relative overflow-hidden rounded-panel border border-white/80 bg-white/78 backdrop-blur-xl">
                <img
                  src="/brand-assets/referral-partner-program.webp"
                  alt="DM-GENIE partner program"
                  className="h-full min-h-[420px] w-full object-cover"
                />
                <div className="absolute left-5 top-5 inline-flex items-center gap-3 rounded-card border border-white/55 bg-white/78 px-4 py-3 backdrop-blur">
                  <div className="flex h-11 w-11 items-center justify-center rounded-control bg-brand">
                    <Handshake className="h-5 w-5 text-[#f0c7a6]" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Golden partner</div>
                    <div className="text-sm font-semibold text-slate-900">25% recurring</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mx-auto mt-10 max-w-7xl">
            <div className="grid gap-6 rounded-panel border border-white/80 bg-white/72 p-5 backdrop-blur-xl lg:grid-cols-[0.9fr_1.1fr] lg:p-7">
              <div className="rounded-panel bg-brand p-7 text-white">
                <div className="mb-8 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold uppercase tracking-[0.16em] text-white/58">Commission</div>
                    <div className="mt-3 text-6xl font-semibold tracking-tight">25%</div>
                    <div className="mt-2 text-lg font-bold text-white/72">recurring revenue share</div>
                  </div>
                  <div className="rounded-card border border-white/15 bg-white/12 p-4 backdrop-blur">
                    <Gift className="h-7 w-7 text-[#f0c7a6]" />
                  </div>
                </div>

                <div className="rounded-card border border-white/15 bg-white/10 p-4">
                  <div className="mb-4 flex items-center justify-between text-sm font-bold text-white/66">
                    <span>Your referral link</span>
                    <Copy className="h-4 w-4 text-[#f0c7a6]" />
                  </div>
                  <div className="truncate rounded-control bg-white px-4 py-3 text-sm font-semibold text-brand">
                    dmgennie.in/ref/partner
                  </div>
                </div>
              </div>

              <div className="rounded-panel border border-slate-200 bg-white p-6">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-brand">
                      <Calculator className="h-4 w-4" />
                      Earnings Calculator
                    </div>
                    <div className="mt-2 text-2xl font-semibold text-slate-900">
                      {formatRupees(monthlyEstimate)} / month
                    </div>
                    <div className="text-sm font-bold text-slate-500">
                      {formatRupees(yearlyEstimate)} estimated yearly
                    </div>
                  </div>
                  <div className="rounded-card bg-white px-4 py-3 text-center shadow-rest">
                    <div className="text-3xl font-semibold text-slate-900">{referralCount}</div>
                    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">referrals</div>
                  </div>
                </div>

                <input
                  type="range"
                  min="10"
                  max="100"
                  step="10"
                  value={referralCount}
                  onChange={(event) => setReferralCount(Number(event.target.value))}
                  className="mb-6 h-2 w-full cursor-pointer accent-brand"
                  aria-label="Paid referral count"
                />

                <div className="grid gap-3">
                  {earnings.map((item) => (
                    <button
                      key={item.creators}
                      type="button"
                      onClick={() => setReferralCount(Number(item.creators))}
                      className={`flex items-center justify-between rounded-card border px-4 py-4 text-left shadow-rest transition-all ${
                        referralCount === Number(item.creators)
                          ? 'border-brand/25 bg-white'
                          : 'border-white/80 bg-white/70 hover:border-brand/20 hover:bg-white'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-500">{item.creators} paid referrals</div>
                        <div className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{item.label}</div>
                      </div>
                      <div className="text-2xl font-semibold text-slate-900">{item.value}</div>
                    </button>
                  ))}
                </div>
                <p className="mt-5 text-xs font-semibold leading-relaxed text-slate-500">
                  Example based on 25% commission on the annual Pro price. Actual earnings depend on active paid accounts.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="how-referrals-work" className="bg-white px-6 py-20 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto mb-12 max-w-3xl text-center">
              <div className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-brand">How It Works</div>
              <h2 className="text-4xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-5xl">Three simple steps</h2>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {steps.map((step, index) => {
                const Icon = step.icon
                return (
                  <div key={step.title} className="rounded-card border border-slate-200 bg-white p-7">
                    <div className="mb-6 flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-card bg-brand text-white">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-400">Step {index + 1}</span>
                    </div>
                    <h3 className="text-2xl font-semibold text-slate-900">{step.title}</h3>
                    <p className="mt-3 text-base font-medium leading-relaxed text-slate-600">{step.text}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden px-6 py-20 sm:px-8 lg:px-12">
          <div className="relative mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.85fr_1fr]">
            <div>
              <div className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-brand">Why Partners Like It</div>
              <h2 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-5xl">
                A clean commission program for <span className="type-accent pr-1">creator tools</span>
              </h2>
              <p className="mt-5 text-lg font-medium leading-relaxed text-slate-600">
                DM-GENIE is easy to explain: creators comment-trigger DMs, capture leads, send links, and save hours every week.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {perks.map((perk) => (
                <div key={perk} className="flex items-center gap-3 rounded-card border border-white/80 bg-white/72 p-4 shadow-rest backdrop-blur">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                    <Check className="h-4 w-4" />
                  </span>
                  <span className="font-bold text-slate-800">{perk}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden px-6 py-20 sm:px-8 lg:px-12">
          <div className="relative mx-auto max-w-6xl rounded-panel border border-white/80 bg-white/72 p-7 backdrop-blur-xl sm:p-10 lg:p-12">
            <div className="grid items-center gap-8 lg:grid-cols-[0.82fr_1fr]">
              <div className="relative overflow-hidden rounded-panel bg-brand p-8 text-white">
                <div className="relative">
                  <div className="mb-10 inline-flex h-14 w-14 items-center justify-center rounded-card border border-white/15 bg-white/12 backdrop-blur">
                    <Handshake className="h-7 w-7 text-[#f0c7a6]" />
                  </div>
                  <div className="text-sm font-semibold uppercase tracking-[0.18em] text-white/55">Partner Program</div>
                  <div className="mt-4 text-6xl font-semibold tracking-tight">25%</div>
                  <div className="mt-2 text-lg font-bold text-white/70">recurring commission</div>
                </div>
              </div>

              <div>
                <h2 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-5xl">
                  Ready to become a DM-GENIE <span className="type-accent pr-1">partner?</span>
                </h2>
                <p className="mt-5 max-w-2xl text-lg font-medium leading-relaxed text-slate-600">
                  Join the referral program and start earning from creators who need simple, premium Instagram DM automation.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  {['Fast approval', 'Monthly payouts', 'Creator-friendly offer'].map((item) => (
                    <span key={item} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand">
                      {item}
                    </span>
                  ))}
                </div>
                <div className="mt-8 flex flex-wrap gap-4">
                  <Link to="/signup" className="fx-btn rounded-control bg-brand px-7 py-4 text-base font-semibold text-white transition-all hover:bg-brand-hover">
                    Apply Now
                  </Link>
                  <a href="mailto:support@dmgennie.in" className="inline-flex items-center gap-2 rounded-control border border-slate-200 bg-white px-7 py-4 text-base font-semibold text-slate-900 shadow-rest transition-all hover:border-brand/30">
                    <Mail className="h-4 w-4 text-brand" />
                    Contact Us
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
