'use client'

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Send,
  Shield,
} from 'lucide-react'
import { LoadingScreen } from '@/components/Loading'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useAuth, beginSession } from '@/context/AuthContext'
import { apiUrl } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import { BrandMark } from '@/components/BrandMark'

function DMGenieLogo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 group">
      <BrandMark size={38} />
      <span className="text-2xl font-black tracking-tight text-slate-900 transition-colors group-hover:text-brand">DM-GENIE</span>
    </Link>
  )
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  )
}

function getSavedReferralCode() {
  if (typeof window === 'undefined') return ''

  const localCode = localStorage.getItem('dmgennie_referral_code')
  if (localCode) return localCode

  const cookieCode = document.cookie
    .split('; ')
    .find((row) => row.startsWith('dmgennie_referral_code='))
    ?.split('=')[1]

  return cookieCode ? decodeURIComponent(cookieCode) : ''
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}


function SignupTrustBadges() {
  const badges = [
    {
      title: 'Meta Approved',
      subtitle: 'Business Partner',
      logo: true,
    },
    {
      title: 'Official API Connection',
      subtitle: 'Secure OAuth Authentication',
      logo: false,
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {badges.map((badge) => (
        <div
          key={badge.title}
          className="flex min-h-[3.65rem] items-start gap-2 rounded-control border border-slate-200 bg-white/[0.66] px-2.5 py-2.5"
        >
          {badge.logo ? (
            <span className="flex h-8 w-14 shrink-0 items-center justify-center rounded-control border border-slate-200 bg-white px-1">
              <img
                src="/brand-assets/meta-business-partner.png"
                alt="Meta Business Partner"
                className="h-full w-full object-contain"
                loading="lazy"
              />
            </span>
          ) : (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/[0.10] text-emerald-600">
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
          )}
          <span className="min-w-0">
            <span className="block text-[10px] font-black leading-tight text-brand">{badge.title}</span>
            <span className="mt-0.5 block text-[9px] font-bold leading-tight text-slate-500">{badge.subtitle}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

function CreatorProof() {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
      <div className="flex -space-x-2">
        {['A', 'M', 'R', 'S', 'K'].map((initial, index) => (
          <span
            key={initial}
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-brand text-[11px] font-black text-white"
            style={{ opacity: 1 - index * 0.045 }}
          >
            {initial}
          </span>
        ))}
      </div>
      <p className="text-xs font-bold text-slate-500">Joined by 2,000+ Instagram creators</p>
    </div>
  )
}

function AuthShowcase() {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden px-2 py-8 sm:py-10 lg:px-4 lg:py-0">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-[min(76vw,18.5rem)] sm:w-[min(50vw,18.75rem)] lg:w-[min(27vw,17.25rem)] xl:w-[18rem]"
      >
        <div className="relative aspect-[390/812] rounded-[2.75rem] border border-white/30 bg-slate-900 p-[7px] shadow-raised">
          <div className="absolute -right-5 top-24 z-30 rounded-card border border-white/70 bg-white/90 px-3 py-2 text-center backdrop-blur-xl">
            <p className="text-sm font-black leading-none text-brand">+2.3K</p>
            <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-slate-500">followers</p>
          </div>
          <div className="pointer-events-none absolute inset-x-14 top-1.5 h-px bg-gradient-to-r from-transparent via-white/22 to-transparent" />
          <div className="relative h-full overflow-hidden rounded-panel border border-white/[0.055] bg-slate-950">
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#111016_0%,#09090d_56%,#080609_100%)]" />
            <div className="pointer-events-none absolute inset-0 opacity-[0.02] [background-image:linear-gradient(rgba(255,255,255,0.9)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:32px_32px]" />
            <div className="absolute left-1/2 top-0 z-20 h-6 w-28 -translate-x-1/2 rounded-b-card bg-slate-950" />

            <div className="relative z-10 flex h-full flex-col px-4 pb-4 pt-3 text-white">
              <div className="flex h-7 items-center justify-between px-1 text-[10px] font-semibold text-white/70">
                <span>9:41</span>
                <div className="flex items-center gap-1.5 opacity-75">
                  <span className="h-1.5 w-3.5 rounded-full bg-white" />
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  <span className="h-2.5 w-5 rounded-[4px] border border-white/70">
                    <span className="block h-full w-3 rounded-[3px] bg-white/80" />
                  </span>
                </div>
              </div>

              <div className="mt-3 rounded-card border border-white/[0.06] bg-white/[0.04] p-2.5">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BrandMark size={32} className="shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold leading-tight">DM-GENIE</p>
                      <p className="mt-0.5 text-[10px] font-medium text-white/[0.44]">Instagram Connected</p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/[0.12] bg-emerald-400/[0.065] px-1.5 py-0.5 text-[7.5px] font-bold text-emerald-300">
                    <span className="h-1 w-1 rounded-full bg-emerald-300" />
                    Automation Active
                  </span>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                <div className="rounded-card border border-white/[0.06] bg-white/[0.032] px-2 py-2 text-center">
                  <p className="text-[15px] font-black leading-none text-white">1,247</p>
                  <p className="mt-1 text-[8px] font-bold uppercase tracking-wide text-white/[0.34]">Leads</p>
                </div>
                <div className="rounded-card border border-white/[0.06] bg-white/[0.032] px-2 py-2 text-center">
                  <p className="text-[15px] font-black leading-none text-white">98%</p>
                  <p className="mt-1 text-[8px] font-bold uppercase tracking-wide text-white/[0.34]">Reply Rate</p>
                </div>
                <div className="rounded-card border border-white/[0.06] bg-white/[0.032] px-2 py-2 text-center">
                  <p className="text-[15px] font-black leading-none text-white">3</p>
                  <p className="mt-1 text-[8px] font-bold uppercase tracking-wide text-white/[0.34]">Active Triggers</p>
                </div>
              </div>

              <div className="mt-2.5 rounded-card border border-white/[0.06] bg-white/[0.032] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/[0.38]">Incoming comment</p>
                  <span className="rounded-full bg-white/[0.055] px-2 py-0.5 text-[9px] font-medium text-white/[0.46]">now</span>
                </div>
                <p className="text-[13px] leading-relaxed text-white/[0.86]">
                  <span className="font-semibold text-white">@creator</span> commented "drop the link 🔥"
                </p>
              </div>

              <div className="mt-2.5 rounded-card bg-brand p-3">
                <div className="flex items-center gap-2">
                  <Send className="h-3.5 w-3.5 text-white/[0.72]" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/[0.62]">AI Auto Reply</span>
                </div>
                <p className="mt-2 text-[13px] font-medium leading-snug text-white/[0.94]">
                  Here's your guide. Tap below to open it.
                </p>
                <button type="button" className="mt-2.5 flex w-full items-center justify-center rounded-control bg-white px-3 py-1.5 text-xs font-black text-brand-hover">
                  Open Guide
                </button>
              </div>

              <div className="mt-auto space-y-2 pt-3">
                <div className="rounded-card border border-white/[0.06] bg-white/[0.035] p-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/[0.09] text-emerald-300">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">Lead captured</p>
                      <p className="text-[10px] font-medium text-white/[0.42]">Saved to campaign</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-card border border-white/[0.06] bg-white/[0.035] p-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <Shield className="h-3.5 w-3.5 shrink-0 text-brand/40" />
                      <span className="truncate text-[11px] font-bold text-white/[0.76]">Meta API Connected</span>
                    </div>
                    <span className="rounded-full border border-emerald-400/[0.12] bg-emerald-400/[0.07] px-2 py-0.5 text-[8px] font-bold text-emerald-300">Verified</span>
                  </div>
                  <p className="mt-1.5 text-[9px] font-medium text-white/[0.42]">Secure OAuth &middot; Password-free</p>
                </div>
              </div>

              <div className="mx-auto mt-2.5 h-1.5 w-24 rounded-full bg-white/[0.18]" />
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

export default function Signup() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { session, loading: authLoading } = useAuth()
  const initialMode = searchParams.get('mode') === 'signin' ? 'signin' : 'signup'

  const [authMode, setAuthMode] = useState<'signup' | 'signin'>(initialMode)
  const [sessionRedirecting, setSessionRedirecting] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showSignUpPassword, setShowSignUpPassword] = useState(false)
  const [signUpError, setSignUpError] = useState('')
  const [signUpLoading, setSignUpLoading] = useState(false)
  const [signUpSuccess, setSignUpSuccess] = useState(false)

  const [signInEmail, setSignInEmail] = useState('')
  const [signInPassword, setSignInPassword] = useState('')
  const [showSignInPassword, setShowSignInPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [signInError, setSignInError] = useState('')
  const [signInNotice, setSignInNotice] = useState('')
  const [signInLoading, setSignInLoading] = useState(false)
  const [passwordResetLoading, setPasswordResetLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  useEffect(() => {
    const nextMode = searchParams.get('mode') === 'signin' ? 'signin' : 'signup'
    setAuthMode(nextMode)

    const authError = searchParams.get('auth_error')
    if (authError) {
      if (nextMode === 'signin') setSignInError(authError)
      else setSignUpError(authError)
    }
  }, [searchParams])

  useEffect(() => {
    if (authLoading) return
    if (!session?.access_token) {
      setSessionRedirecting(false)
      return
    }

    let cancelled = false
    setSessionRedirecting(true)

    fetch(apiUrl('/api/me'), {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load profile')
        return response.json()
      })
      .then((profile) => {
        if (!cancelled) navigate(profile.role === 'admin' ? '/admin' : '/dashboard', { replace: true })
      })
      .catch(() => {
        if (!cancelled) navigate('/dashboard', { replace: true })
      })

    return () => {
      cancelled = true
    }
  }, [authLoading, navigate, session?.access_token])

  const switchAuthMode = (mode: 'signup' | 'signin') => {
    setAuthMode(mode)
    setSearchParams(mode === 'signin' ? { mode: 'signin' } : {})
    setSignUpError('')
    setSignInError('')
    setSignInNotice('')
    if (mode === 'signup') setSignUpSuccess(false)
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setSignUpError('')

    if (!email.trim()) {
      setSignUpError('Email is required.')
      return
    }

    if (!isValidEmail(email)) {
      setSignUpError('Enter a valid email address.')
      return
    }

    if (!password) {
      setSignUpError('Password is required.')
      return
    }

    if (password.length < 8) {
      setSignUpError('Password must be at least 8 characters.')
      return
    }

    setSignUpLoading(true)

    const referralCode = getSavedReferralCode()
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          ...(referralCode ? { referral_code: referralCode } : {}),
          // TODO: attach referral code during signup and validate/create the referral relation on the backend.
        },
      },
    })

    setSignUpLoading(false)

    if (error) {
      const code = error.code || ''
      const message = (error.message || '').toLowerCase()
      if (code === 'user_already_exists' || message.includes('already registered') || message.includes('already exists')) {
        setSignUpError('An account with this email already exists. Try signing in instead.')
      } else if (message.includes('rate limit')) {
        setSignUpError('Too many attempts. Please wait a minute and try again.')
      } else {
        setSignUpError(error.message)
      }
      return
    }

    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      navigate('/dashboard')
    } else {
      setSignUpSuccess(true)
    }
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setSignInError('')
    setSignInNotice('')

    if (!signInEmail.trim()) {
      setSignInError('Email is required.')
      return
    }

    if (!isValidEmail(signInEmail)) {
      setSignInError('Enter a valid email address.')
      return
    }

    if (!signInPassword) {
      setSignInError('Password is required.')
      return
    }

    setSignInLoading(true)

    const { data, error } = await supabase.auth.signInWithPassword({
      email: signInEmail.trim(),
      password: signInPassword,
    })

    setSignInLoading(false)

    if (error) {
      const code = error.code || ''
      const message = (error.message || '').toLowerCase()
      if (code === 'email_not_confirmed' || message.includes('not confirmed')) {
        setSignInError('Please confirm your email first — check your inbox for the verification link.')
      } else if (code === 'over_request_rate_limit' || message.includes('rate limit')) {
        setSignInError('Too many attempts. Please wait a minute and try again.')
      } else {
        setSignInError('Invalid email or password. Please try again.')
      }
      return
    }

    // Start the session clock and capture the "remember me" preference.
    beginSession(rememberMe)

    try {
      const token = data.session?.access_token
      if (token) {
        const roleRes = await fetch(apiUrl('/api/me'), {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (roleRes.ok) {
          const profile = await roleRes.json()
          navigate(profile.role === 'admin' ? '/admin' : '/dashboard')
          return
        }
      }
    } catch {
      // Fall through to the normal dashboard if role lookup is temporarily unavailable.
    }

    navigate('/dashboard')
  }

  const handlePasswordReset = async () => {
    setSignInError('')
    setSignInNotice('')

    if (!signInEmail.trim()) {
      setSignInError('Enter your email above to receive a password reset link.')
      return
    }

    setPasswordResetLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(signInEmail.trim(), {
      redirectTo: `${window.location.origin}/signup`,
    })
    setPasswordResetLoading(false)

    if (error) {
      setSignInError('Unable to send a reset link. Please try again.')
      return
    }

    setSignInNotice('Password reset link sent. Please check your email.')
  }

  const handleGoogleSignIn = async () => {
    // TODO: attach saved referral code to OAuth signup during the auth callback/profile creation flow.
    setSignUpError('')
    setSignInError('')
    setSignInNotice('')

    setGoogleLoading(true)
    // Capture the session preference before redirecting out to Google.
    beginSession(rememberMe)

    window.location.href = apiUrl(`/api/auth/google?mode=${authMode}`)
  }

  const inputCls = 'h-12 w-full rounded-control border border-slate-200/90 bg-slate-50/75 pl-11 pr-4 text-sm font-medium text-slate-900 outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:border-white/25 dark:focus:border-indigo-400/70 dark:focus:bg-slate-900 dark:focus:ring-indigo-500/20'

  if (authLoading || sessionRedirecting) {
    return (
      <LoadingScreen
        title="Signing you in..."
        subtitle="Preparing your dashboard..."
        detail="Checking your secure DM-GENIE session..."
      />
    )
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-200">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.65),rgba(245,247,255,0.92))] dark:opacity-0" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.16] [background-image:linear-gradient(rgba(49,43,229,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(49,43,229,0.08)_1px,transparent_1px)] [background-size:56px_56px]" />

      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="relative z-10 mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[0.92fr_1fr] lg:gap-12 lg:px-10 lg:py-10">
        <div className="dmg-auth flex items-center justify-center lg:justify-start">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-[25.5rem]"
          >
            <DMGenieLogo />

            <div className="mt-7 rounded-panel border border-white/80 bg-white/[0.78] p-5 backdrop-blur-xl sm:p-6">
              <div className="mb-5 grid grid-cols-2 rounded-card border border-slate-200/80 bg-slate-100/80 p-1 dark:border-white/12 dark:bg-slate-950/70">
                {(['signup', 'signin'] as const).map((mode) => {
                  const active = authMode === mode
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => switchAuthMode(mode)}
                      className={`relative h-10 rounded-control text-sm font-black transition-colors duration-200 ${
                        active
                          ? 'text-white'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="authModePill"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-control bg-gradient-to-r from-brand via-accent-violet to-accent-cyan shadow-[0_6px_18px_-4px_rgba(49,43,229,0.55)]"
                        />
                      )}
                      <span className="relative z-10">{mode === 'signup' ? 'Sign Up' : 'Sign In'}</span>
                    </button>
                  )
                })}
              </div>

              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/[0.74] px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-brand">
                {authMode === 'signin' ? <Shield className="h-3.5 w-3.5 text-emerald-600" /> : <Check className="h-3.5 w-3.5 stroke-[3] text-emerald-600" />}
                {authMode === 'signin' ? 'Secure sign in' : 'Secure signup'}
              </div>

              <AnimatePresence mode="wait">
                {authMode === 'signup' ? (
                  <motion.div
                    key="signup"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                  >
                    <h1 className="text-[1.65rem] font-black tracking-[-0.02em] text-slate-900 sm:text-3xl">Get Started Free</h1>
                    <p className="mt-2.5 text-sm font-medium leading-6 text-slate-500">
                      Create your account and start automating Instagram DMs in minutes.
                    </p>

                    {signUpSuccess ? (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-8 rounded-card border border-emerald-500/20 bg-emerald-500/10 p-6 text-center"
                      >
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-card bg-emerald-500/10 text-emerald-600">
                          <Send className="h-6 w-6" />
                        </div>
                        <h3 className="text-lg font-black text-slate-900">Check your inbox</h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">
                          We sent a confirmation email to <strong>{email}</strong>. Click the link to activate your account.
                        </p>
                        <button
                          type="button"
                          onClick={() => switchAuthMode('signin')}
                          className="mt-5 inline-flex items-center gap-1 text-sm font-black text-brand hover:underline"
                        >
                          Already confirmed? Sign in <ArrowRight className="h-4 w-4" />
                        </button>
                      </motion.div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleGoogleSignIn}
                          disabled={googleLoading || signUpLoading}
                          className="mt-6 flex h-11 w-full items-center justify-center gap-3 rounded-control border border-slate-200 bg-white/[0.82] px-4 text-sm font-black text-slate-900 transition-all duration-200 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
                          {googleLoading ? 'Connecting...' : 'Continue with Google'}
                        </button>

                        <div className="my-5 flex items-center gap-4">
                          <div className="h-px flex-1 bg-slate-200" />
                          <span className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">or</span>
                          <div className="h-px flex-1 bg-slate-200" />
                        </div>

                        {signUpError && (
                          <div className="mb-4 rounded-control border border-red-500/20 bg-red-500/10 p-3 text-center text-sm font-semibold text-red-600">
                            {signUpError}
                          </div>
                        )}

                        <form onSubmit={handleSignUp} className="space-y-3.5" noValidate>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input type="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} autoComplete="email" />
                          </div>
                          <div className="relative">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input type={showSignUpPassword ? 'text' : 'password'} placeholder="Password (min. 6 characters)" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} pr-11`} autoComplete="new-password" />
                            <button
                              type="button"
                              onClick={() => setShowSignUpPassword((v) => !v)}
                              aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 transition-colors hover:text-brand"
                            >
                              {showSignUpPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>

                          <p className="text-center text-[11px] leading-relaxed text-slate-500">
                            By joining you agree to our{' '}
                            <Link to="/terms" className="font-bold text-brand hover:underline">Terms</Link>
                            {' '}&amp;{' '}
                            <Link to="/privacy" className="font-bold text-brand hover:underline">Privacy Policy</Link>
                          </p>

                          <button
                            type="submit"
                            disabled={signUpLoading || googleLoading}
                            className="premium-button flex h-12 w-full items-center justify-center gap-2 rounded-control text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {signUpLoading ? (
                              <><Loader2 className="h-5 w-5 animate-spin" /> Creating account...</>
                            ) : (
                              'Create Free Account'
                            )}
                          </button>
                          <p className="text-center text-[11px] font-semibold text-slate-500">No credit card required &bull; Cancel anytime</p>
                          <SignupTrustBadges />
                        </form>

                        <p className="mt-5 text-center text-sm font-medium text-slate-500">
                          Already have an account?{' '}
                          <button type="button" onClick={() => switchAuthMode('signin')} className="border-none bg-transparent font-black text-brand hover:underline">
                            Sign in
                          </button>
                        </p>
                        <CreatorProof />
                      </>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="signin"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                  >
                    <h1 className="text-[1.65rem] font-black tracking-[-0.02em] text-slate-900 sm:text-3xl">Welcome Back</h1>
                    <p className="mt-2.5 text-sm font-medium leading-6 text-slate-500">
                      Sign in to continue to your DM-GENIE dashboard.
                    </p>

                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={googleLoading || signInLoading || passwordResetLoading}
                      className="mt-6 flex h-11 w-full items-center justify-center gap-3 rounded-control border border-slate-200 bg-white/[0.82] px-4 text-sm font-black text-slate-900 transition-all duration-200 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
                      {googleLoading ? 'Connecting...' : 'Continue with Google'}
                    </button>

                    <div className="my-5 flex items-center gap-4">
                      <div className="h-px flex-1 bg-slate-200" />
                      <span className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">or</span>
                      <div className="h-px flex-1 bg-slate-200" />
                    </div>

                    {signInError && (
                      <div className="mb-4 rounded-control border border-red-500/20 bg-red-500/10 p-3 text-center text-sm font-semibold text-red-600">{signInError}</div>
                    )}
                    {signInNotice && (
                      <div className="mb-4 rounded-control border border-emerald-500/20 bg-emerald-500/10 p-3 text-center text-sm font-semibold text-emerald-700">{signInNotice}</div>
                    )}

                    <form onSubmit={handleSignIn} className="space-y-3.5" noValidate>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input type="email" placeholder="Email Address" value={signInEmail} onChange={(e) => setSignInEmail(e.target.value)} className={inputCls} autoComplete="email" />
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input type={showSignInPassword ? 'text' : 'password'} placeholder="Password" value={signInPassword} onChange={(e) => setSignInPassword(e.target.value)} className={`${inputCls} pr-11`} autoComplete="current-password" />
                        <button
                          type="button"
                          onClick={() => setShowSignInPassword((v) => !v)}
                          aria-label={showSignInPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 transition-colors hover:text-brand"
                        >
                          {showSignInPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex cursor-pointer select-none items-center gap-2 text-sm font-bold text-slate-500">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-brand accent-brand focus:ring-brand"
                          />
                          Remember me on this device
                        </label>
                        <button
                          type="button"
                          onClick={handlePasswordReset}
                          disabled={signInLoading || googleLoading || passwordResetLoading}
                          className="text-sm font-bold text-brand transition-colors hover:text-brand-hover hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {passwordResetLoading ? 'Sending reset link...' : 'Forgot password?'}
                        </button>
                      </div>
                      <button
                        type="submit"
                        disabled={signInLoading || googleLoading || passwordResetLoading}
                        className="premium-button flex h-12 w-full items-center justify-center gap-2 rounded-control text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {signInLoading ? <><Loader2 className="h-5 w-5 animate-spin" /> Signing in...</> : 'Sign In'}
                      </button>
                    </form>

                    <p className="mt-5 text-center text-sm font-medium text-slate-500">
                      Don&apos;t have an account?{' '}
                      <button type="button" onClick={() => switchAuthMode('signup')} className="border-none bg-transparent font-black text-brand hover:underline">
                        Create account
                      </button>
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>

        <AuthShowcase />
      </div>
    </div>
  )
}
