import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Instagram, Mail, MapPin } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { BrandMark } from '@/components/BrandMark'

function FooterLogo() {
  return (
    <Link to="/" onClick={() => window.scrollTo(0, 0)} className="inline-flex items-center gap-2.5 group">
      <BrandMark size={30} />
      <span className="text-lg font-extrabold tracking-tight text-slate-900 transition-colors group-hover:text-brand">DM-GENIE</span>
    </Link>
  )
}

const productLinks = [
  { label: 'Pricing', href: '/pricing' },
  { label: 'Features', href: '/#features' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Referral Program', href: '/referral' },
  { label: 'FAQ', href: '/#faq' },
]

const compareLinks = [
  { label: 'Beacons.ai', href: '/compare/beacons-ai' },
  { label: 'High Level', href: '/compare/high-level' },
  { label: 'ManyChat', href: '/compare/manychat' },
  { label: 'MobileMonkey', href: '/compare/mobile-monkey' },
  { label: 'Stan AutoDM', href: '/compare/stan-autodm' },
]

const legalLinks = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Service', href: '/terms' },
  { label: 'Refund Policy', href: '/refund-policy' },
  { label: 'Data Deletion', href: '/delete-data' },
]

const supportLinks = [
  { label: 'Contact Support', href: 'mailto:support@dmgennie.in' },
  { label: 'Reviewer Guide', href: '/reviewer-demo' },
]

export function Footer() {
  const { session } = useAuth();
  const filteredLegalLinks = session ? legalLinks : legalLinks.filter(l => l.href !== '/delete-data');

  const footerRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: footerRef, offset: ['start end', 'end end'] })
  const markY = useTransform(scrollYProgress, [0, 1], ['60%', '0%'])
  const markOpacity = useTransform(scrollYProgress, [0, 1], [0, 1])
  const markSpacing = useTransform(scrollYProgress, [0, 1], ['0.12em', '-0.02em'])

  return (
    <footer ref={footerRef} className="relative overflow-hidden border-t border-slate-200 bg-slate-100 text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200">
      <div className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgba(193,53,132,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(193,53,132,0.08)_1px,transparent_1px)] [background-size:42px_42px]" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/25 to-transparent" />
      <motion.div
        style={{ y: markY, opacity: markOpacity, letterSpacing: markSpacing }}
        className="pointer-events-none absolute inset-x-0 bottom-2 select-none text-center text-[12vw] font-semibold leading-none text-brand/[0.06] dark:text-white/[0.05] sm:-bottom-1 sm:text-[11vw] lg:-bottom-3 lg:text-[9vw]"
        aria-hidden="true"
      >
        DM-GENIE
      </motion.div>

      <div className="relative mx-auto max-w-[1320px] px-6 pb-16 pt-12 sm:pb-20 sm:pt-14 lg:pb-24">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <FooterLogo />
            <p className="mt-6 max-w-sm text-base leading-relaxed text-slate-600">
              Automate your Instagram DMs and grow with clean, compliant, 24/7 engagement.
            </p>
            <address className="mt-5 flex max-w-sm items-start gap-3 not-italic text-sm font-medium leading-relaxed text-slate-600">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/55 text-brand shadow-rest backdrop-blur">
                <MapPin className="h-4 w-4" />
              </span>
              <span>
                A-10 Suncity, Sector 54,<br />
                Gurgaon, Haryana
              </span>
            </address>
            <div className="mt-7 flex items-center gap-3">
              <a
                href="https://www.instagram.com/dmgennie.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/55 text-brand shadow-rest backdrop-blur transition-all hover:bg-white hover:text-slate-900"
                aria-label="DM-GENIE on Instagram"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href="mailto:support@dmgennie.in"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/55 text-brand shadow-rest backdrop-blur transition-all hover:bg-white hover:text-slate-900"
                aria-label="Email support"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
            <a
              href="https://www.parameterx.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-3 rounded-card border border-white/80 bg-white/58 px-4 py-3 text-sm font-bold text-slate-900 backdrop-blur transition-all hover:bg-white"
              aria-label="ParameterX security partner"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-control bg-black p-1.5">
                <img
                  src="/brand-assets/parameter-x-logo.jpg"
                  alt=""
                  className="h-full w-full object-contain"
                  loading="lazy"
                />
              </span>
              <span>
                <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Secured by</span>
                <span className="block text-sm font-semibold text-slate-900">ParameterX</span>
              </span>
            </a>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-5 text-sm font-semibold uppercase tracking-[0.16em] text-brand">Product</h3>
            <ul className="space-y-3">
              {productLinks.map((l) => (
                <li key={l.label}>
                  {l.href.startsWith('/') && !l.href.includes('#') ? (
                    <Link
                      to={l.href}
                      onClick={() => window.scrollTo(0, 0)}
                      className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                    >
                      {l.label}
                    </Link>
                  ) : (
                    <a
                      href={l.href}
                      className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                    >
                      {l.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-5 text-sm font-semibold uppercase tracking-[0.16em] text-brand">Compare</h3>
            <ul className="space-y-3">
              {compareLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    onClick={() => window.scrollTo(0, 0)}
                    className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="mb-5 text-sm font-semibold uppercase tracking-[0.16em] text-brand">Support</h3>
            <ul className="space-y-3">
              {supportLinks.map((l) => (
                <li key={l.label}>
                  {l.href.startsWith('/') ? (
                    <Link
                      to={l.href}
                      onClick={() => window.scrollTo(0, 0)}
                      className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                    >
                      {l.label}
                    </Link>
                  ) : (
                    <a
                      href={l.href}
                      className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                    >
                      {l.label}
                    </a>
                  )}
                </li>
              ))}
              {filteredLegalLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    onClick={() => window.scrollTo(0, 0)}
                    className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-slate-300 pt-8 sm:flex-row">
          <div className="max-w-2xl text-center sm:text-left">
            <p className="text-xs leading-relaxed text-slate-500">
              © {new Date().getFullYear()} DM-GENIE. All rights reserved.
              {' '}DM-GENIE is not affiliated with or endorsed by Meta Platforms, Inc.
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              Developed by Vaedra Global
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/privacy" onClick={() => window.scrollTo(0, 0)} className="text-xs text-slate-500 transition-colors hover:text-slate-900">Privacy</Link>
            <Link to="/terms" onClick={() => window.scrollTo(0, 0)} className="text-xs text-slate-500 transition-colors hover:text-slate-900">Terms</Link>
            <Link to="/refund-policy" onClick={() => window.scrollTo(0, 0)} className="text-xs text-slate-500 transition-colors hover:text-slate-900">Refunds</Link>
            {session && <Link to="/delete-data" onClick={() => window.scrollTo(0, 0)} className="text-xs text-slate-500 transition-colors hover:text-slate-900">Delete Data</Link>}
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
