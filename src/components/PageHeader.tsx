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
      <div className="mx-auto flex max-w-7xl items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.12)] backdrop-blur-xl transition-all duration-200 hover:border-slate-300/90 hover:bg-white/95 hover:shadow-[0_14px_36px_-10px_rgba(15,23,42,0.18)] dark:border-white/10 dark:bg-slate-900/85 dark:hover:border-white/20 dark:hover:bg-slate-900/95">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark size={32} />
          <span className="text-xl font-black tracking-tight text-foreground">DM-GENIE</span>
        </Link>

        <nav className="hidden items-center gap-2 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className="rounded-lg px-3.5 py-2 text-sm font-bold text-slate-700 transition-all duration-150 hover:bg-slate-100 hover:text-brand dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            to="/signup"
            className="hidden rounded-xl bg-brand px-5 py-2.5 text-sm font-black text-white shadow-sm shadow-brand/25 transition-all duration-150 hover:-translate-y-0.5 hover:opacity-95 hover:shadow-md hover:shadow-brand/30 sm:block"
          >
            Get Started Free
          </Link>
        </div>
      </div>
    </header>
  )
}
