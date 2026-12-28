'use client'

import { Link, useParams } from 'react-router-dom'
import { useEffect } from 'react'
import { Check, ChevronRight, Home, Medal, ShieldCheck, X, Zap } from 'lucide-react'
import { Footer } from '@/components/Footer'
import { PageHeader } from '@/components/PageHeader'
import { TrustChips } from '@/components/TrustChips'

type Status = boolean | 'Limited' | 'Complex' | 'Not confirmed' | string

type Competitor = {
  name: string
  slug: string
  price: string
  intro: string
  note?: string
  rows: Array<{ feature: string; dmgenie: Status; competitor: Status }>
}

const baseRows = [
  { feature: 'Meta Business Partner workflow', dmgenie: true, competitor: false },
  { feature: 'Forever free starter plan', dmgenie: true, competitor: false },
  { feature: 'Remove branding', dmgenie: true, competitor: true },
  { feature: 'Send non-brand URLs', dmgenie: true, competitor: false },
  { feature: 'Instagram DM automation', dmgenie: true, competitor: true },
  { feature: 'Facebook DM automation', dmgenie: true, competitor: false },
  { feature: 'Comment auto-reply', dmgenie: true, competitor: true },
  { feature: 'Rewind missed DMs', dmgenie: true, competitor: false },
  { feature: 'DM overflow queue', dmgenie: true, competitor: false },
  { feature: 'Slow down mode', dmgenie: true, competitor: false },
  { feature: 'Story DM automation', dmgenie: true, competitor: false },
  { feature: 'Fast customer support', dmgenie: true, competitor: 'Not confirmed' },
]

const competitors: Record<string, Competitor> = {
  'beacons-ai': {
    slug: 'beacons-ai',
    name: 'Smart Reply by Beacons.ai',
    price: '$30',
    intro:
      'DM-GENIE is a focused Instagram DM automation alternative for creators who want quick comment-to-DM campaigns, flexible links, and simple setup without being tied to a broader commerce platform.',
    rows: baseRows,
  },
  'high-level': {
    slug: 'high-level',
    name: 'High Level',
    price: '$99',
    intro:
      'DM-GENIE keeps Instagram automation lightweight and creator-friendly, while larger workflow tools can feel expensive and restrictive for straightforward DM campaigns.',
    rows: baseRows.map((row) =>
      ['Send non-brand URLs', 'Instagram DM automation', 'Facebook DM automation'].includes(row.feature)
        ? { ...row, competitor: true }
        : row
    ),
  },
  manychat: {
    slug: 'manychat',
    name: 'ManyChat',
    price: '$199',
    intro:
      'DM-GENIE gives creators a simpler path to launch Instagram and Facebook DM automations without wrestling with a heavy flow builder for every campaign.',
    note: 'ManyChat is a trademark of ManyChat Inc. DM-GENIE is not affiliated with ManyChat.',
    rows: baseRows.map((row) =>
      ['Meta Business Partner workflow', 'Forever free starter plan', 'Send non-brand URLs', 'Facebook DM automation'].includes(row.feature)
        ? { ...row, competitor: true }
        : row
    ),
  },
  'mobile-monkey': {
    slug: 'mobile-monkey',
    name: 'MobileMonkey',
    price: '$125',
    intro:
      'DM-GENIE is built for fast, flexible Instagram engagement. It keeps costs low while giving creators practical automation controls for comments, stories, inboxes, and campaigns.',
    rows: baseRows.map((row) =>
      ['Meta Business Partner workflow', 'Forever free starter plan', 'Send non-brand URLs', 'Facebook DM automation', 'Story DM automation'].includes(row.feature)
        ? { ...row, competitor: true }
        : row
    ),
  },
  'stan-autodm': {
    slug: 'stan-autodm',
    name: 'Stan AutoDM',
    price: '$29',
    intro:
      'DM-GENIE is a more complete automation option for creators who need external links, broader trigger support, and reliable campaign controls beyond store-only replies.',
    note: 'Stan is a trademark of Find Community, Inc. DM-GENIE is not affiliated with Stan.',
    rows: baseRows.map((row) =>
      row.feature === 'Instagram DM automation' || row.feature === 'Comment auto-reply'
        ? { ...row, competitor: true }
        : row
    ),
  },
}

const compareLinks = Object.values(competitors)

function StatusBadge({ value }: { value: Status }) {
  if (value === true) {
    return (
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15">
        <Check className="h-5 w-5 stroke-[3]" />
      </span>
    )
  }

  if (value === false) {
    return (
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/10 text-rose-500 ring-1 ring-rose-500/15">
        <X className="h-5 w-5 stroke-[3]" />
      </span>
    )
  }

  return <span className="text-sm font-bold text-muted-foreground">{value}</span>
}

export default function Compare() {
  const { slug } = useParams()
  const page = slug ? competitors[slug] : undefined

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [slug])

  if (!page) {
    return (
      <div className="premium-gradient min-h-screen text-foreground">
        <PageHeader />
        <main className="mx-auto max-w-4xl px-6 pb-20 pt-36 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Compare</p>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Comparison not found</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">Choose one of the available DM-GENIE comparisons below.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {compareLinks.map((item) => (
              <Link key={item.slug} to={`/compare/${item.slug}`} className="rounded-full border border-border bg-card/70 px-4 py-2 text-sm font-bold text-muted-foreground shadow-rest backdrop-blur transition-all hover:text-brand">
                {item.name}
              </Link>
            ))}
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="premium-gradient min-h-screen text-foreground">
      <PageHeader />

      <main className="relative overflow-hidden pb-20 pt-36">

        <section className="relative mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
          <div className="mb-10 flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-muted-foreground">
            <Link to="/" className="inline-flex items-center gap-1 rounded-full border border-border bg-card/62 px-3 py-1.5 backdrop-blur transition-colors hover:text-brand">
              <Home className="h-4 w-4" />
              Home
            </Link>
            <ChevronRight className="h-4 w-4 text-muted-foreground/70" />
            <span>Compare</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground/70" />
            <span className="text-foreground">{page.name}</span>
          </div>

          <div className="mx-auto max-w-5xl text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-brand">Platform Comparison</p>
            <h1 className="mt-7 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-6xl">
              DM-GENIE vs <span className="type-accent pr-1">{page.name}</span>
            </h1>
            <p className="mx-auto mt-6 max-w-4xl text-lg font-medium leading-8 text-muted-foreground sm:text-xl">
              {page.intro}
            </p>
            {page.note && <p className="mt-5 text-sm font-bold text-brand-hover dark:text-brand/40">{page.note}</p>}
          </div>

          <div className="mx-auto mt-10 flex max-w-5xl flex-wrap items-center justify-center gap-3">
            {compareLinks.map((item) => {
              const active = item.slug === page.slug
              return (
                <Link
                  key={item.slug}
                  to={`/compare/${item.slug}`}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
                    active
                      ? 'border-brand bg-brand text-white'
                      : 'border-border bg-card/66 text-muted-foreground shadow-rest backdrop-blur hover:text-brand'
                  }`}
                >
                  {item.name}
                </Link>
              )
            })}
          </div>

          <div className="mx-auto mt-16 max-w-6xl overflow-x-auto rounded-panel border border-border bg-card/74 backdrop-blur-xl">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[1.2fr_1fr_1fr] bg-card/80">
                <div className="px-7 py-7 text-2xl font-semibold text-foreground">Features</div>
                <div className="border-x border-border bg-card/72 px-7 py-7 text-center">
                  <div className="inline-flex items-center gap-2 text-2xl font-semibold">
                    DM-GENIE
                    <Medal className="h-5 w-5 text-brand" />
                  </div>
                  <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-brand">Best for creators</div>
                </div>
                <div className="px-7 py-7 text-center text-2xl font-semibold text-foreground">{page.name}</div>
              </div>

              <div className="divide-y divide-border">
                <div className="grid grid-cols-[1.2fr_1fr_1fr] items-center">
                  <div className="px-7 py-5 text-lg font-bold">Cost to send 25,000 DMs</div>
                  <div className="border-x border-border px-7 py-5 text-center text-xl font-semibold text-brand">$0+</div>
                  <div className="px-7 py-5 text-center text-xl font-bold text-muted-foreground">{page.price}</div>
                </div>

                {page.rows.map((row) => (
                  <div key={row.feature} className="grid grid-cols-[1.2fr_1fr_1fr] items-center">
                    <div className="px-7 py-5 text-base font-bold text-foreground">{row.feature}</div>
                    <div className="border-x border-border px-7 py-5 text-center">
                      <StatusBadge value={row.dmgenie} />
                    </div>
                    <div className="px-7 py-5 text-center">
                      <StatusBadge value={row.competitor} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
            {[
              { icon: <Zap className="h-5 w-5" />, title: 'Launch quickly', text: 'Create keyword automations without a heavy builder.' },
              { icon: <ShieldCheck className="h-5 w-5" />, title: 'API-safe flow', text: 'Built around official Instagram connection patterns.' },
              { icon: <Medal className="h-5 w-5" />, title: 'Creator-first', text: 'Simple campaign controls for links, offers, and replies.' },
            ].map((item) => (
              <div key={item.title} className="rounded-card border border-border bg-card/62 p-6 backdrop-blur">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-control bg-brand/10 text-brand">
                  {item.icon}
                </div>
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm font-medium leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-16 max-w-4xl rounded-panel border border-border bg-card/68 p-8 text-center backdrop-blur-xl sm:p-10">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">Get started with DM-GENIE for <span className="type-accent pr-1">free</span></h2>
            <p className="mx-auto mt-3 max-w-2xl text-lg font-medium text-muted-foreground">Create your account and launch your first automation in minutes.</p>
            <Link to="/signup" className="fx-btn premium-button mt-8 inline-flex rounded-full px-8 py-3.5 text-sm font-semibold text-white transition-all">
              Create Free Account
            </Link>
            <TrustChips className="mt-6 justify-center" />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
