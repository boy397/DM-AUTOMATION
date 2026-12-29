import { Link } from 'react-router-dom'
import { ThemeToggle } from './ThemeToggle'
import { BrandMark } from '@/components/BrandMark'

const navItems = [
  { label: 'Pricing', href: '/pricing' },
  { label: 'How it Works', href: '/#how-it-works' },
  { label: 'Affiliate', href: '/referral' },
]

export function PageHeader() {
  return (
    <header className="fixed left-0 right-0 top-0 z-50 w-full px-4 py-4 sm:px-6 lg:px-8">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between overflow-hidden rounded-full border border-slate-900/[0.09] bg-gradient-to-b from-white/60 via-slate-100/40 to-slate-200/30 px-5 py-2.5 shadow-[0_12px_34px_-6px_rgba(15,23,42,0.14),inset_0_1px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(15,23,42,0.06)] backdrop-blur-2xl backdrop-saturate-[1.9] transition-all duration-300 hover:border-brand/30 hover:shadow-[0_14px_38px_rgba(49,43,229,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:border-white/20 dark:from-white/[0.14] dark:via-zinc-900/75 dark:to-zinc-950/85 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.2)]">
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-brand/[0.04] dark:from-white/[0.05] dark:to-brand/[0.08]" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-95 dark:via-white/35" />
        <Link to="/" className="flex items-center gap-2.5 transition-transform duration-200 hover:scale-[1.03]">
          <BrandMark size={32} />
          <span className="text-xl font-extrabold tracking-tight text-foreground">DM-GENIE</span>
        </Link>

        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map((item) => (
            <Link key={item.label} to={item.href} className="fx-btn fx-btn-light rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink-muted transition-all duration-200">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle className="fx-btn fx-btn-light" />
          <Link to="/signup" className="fx-btn hidden rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-6px_rgb(var(--brand)/0.45)] sm:block">
            Get Started Free
          </Link>
        </div>
      </div>
    </header>
  )
}
