import { useEffect, useState } from 'react'
import { Check, Loader2, Mail, Phone, User, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { apiUrl } from '@/lib/api'

/**
 * Shared Get in Touch modal used by Enterprise Pricing and Partner Contact Us CTAs.
 * Submits name, phone, and email to `/api/me?action=enterprise-inquiry`.
 */
export function GetInTouchModal({
  open,
  onClose,
  badge = 'Enterprise',
  subtitle = 'Share your details and our team will contact you shortly.',
}: {
  open: boolean
  onClose: () => void
  badge?: string
  subtitle?: string
}) {
  const { session } = useAuth()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setSent(false)
    if (session?.user?.email) {
      setEmail((prev) => prev || session.user.email || '')
    }
    const metaName = String(session?.user?.user_metadata?.full_name || '').trim()
    if (metaName) {
      setName((prev) => prev || metaName)
    }
  }, [open, session?.user])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const cleanName = name.trim()
    const cleanPhone = phone.trim()
    const cleanEmail = email.trim()

    if (cleanName.length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (cleanPhone.replace(/\D/g, '').length < 6) {
      setError('Please enter a valid phone number.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.')
      return
    }

    setBusy(true)
    try {
      const response = await fetch(apiUrl('/api/me?action=enterprise-inquiry'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName, phone: cleanPhone, email: cleanEmail }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || 'Unable to submit your request.')
      }
      setSent(true)
      setName('')
      setPhone('')
      setEmail('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit your request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="get-in-touch-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-panel border border-border bg-card p-6 text-foreground shadow-overlay sm:p-7"
      >
        <button
          type="button"
          onClick={() => !busy && onClose()}
          aria-label="Close modal"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-secondary hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        {sent ? (
          <div className="py-4 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Check className="h-6 w-6" />
            </span>
            <h3 id="get-in-touch-title" className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
              Request received
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Thank you! Our team has your contact details and will reach out shortly.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="fx-btn mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <span className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
                {badge}
              </span>
              <h3 id="get-in-touch-title" className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
                Get in Touch
              </h3>
              <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>
            </div>

            {error && (
              <div className="mb-4 rounded-control border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Full Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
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
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 w-full rounded-control border border-border bg-background pl-10 pr-3.5 text-sm font-medium text-foreground outline-none transition placeholder:text-ink-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/15"
                    autoComplete="email"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="fx-btn mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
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
  )
}

