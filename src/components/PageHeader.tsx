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
      <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-white/75 bg-white/70 px-5 py-2.5 shadow-[0_8px_32px_rgba(17,18,22,0.08),inset_0_1px_0_rgba(255,255,255,0.85)] ring-1 ring-black/[0.04] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 hover:border-brand/25 hover:shadow-[0_12px_36px_rgba(49,43,229,0.12)] dark:border-white/15 dark:bg-zinc-900/70 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] dark:ring-white/[0.06]">
        <Link to="/" className="flex items-center gap-2.5 transition-transform duration-200 hover:scale-[1.03]">
          <BrandMark size={32} />
          <span className="text-xl font-extrabold tracking-tight text-foreground">DM-GENIE</span>
        </Link>

        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map((item) => (
            <Link key={item.label} to={item.href} className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink-muted transition-all duration-200 hover:bg-brand-soft hover:text-brand dark:hover:bg-white/10 dark:hover:text-white">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/signup" className="fx-btn hidden rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[0_10px_24px_-6px_rgb(var(--brand)/0.45)] sm:block">
            Get Started Free
          </Link>
        </div>
      </div>
    </header>
  )
}
