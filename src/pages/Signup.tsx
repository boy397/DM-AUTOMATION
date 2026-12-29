'use client'

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Send,
} from 'lucide-react'
import { LoadingScreen } from '@/components/Loading'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useAuth, beginSession } from '@/context/AuthContext'
import { apiUrl } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import { BrandMark } from '@/components/BrandMark'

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


const rotatingPhrases = [
  'creator launches.',
  'comment-to-DM.',
  'lead capture.',
  'instant replies.',
]

function TypewriterPhrase() {
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [charCount, setCharCount] = useState(rotatingPhrases[0].length)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return

    const current = rotatingPhrases[phraseIndex]
    const delay = !deleting && charCount === current.length
      ? 1800
      : deleting && charCount === 0
        ? 300
        : deleting
          ? 38
          : 62

    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (charCount < current.length) {
          setCharCount((c) => c + 1)
        } else {
          setDeleting(true)
        }
      } else if (charCount > 0) {
        setCharCount((c) => c - 1)
      } else {
        setDeleting(false)
        setPhraseIndex((i) => (i + 1) % rotatingPhrases.length)
      }
    }, delay)

    return () => window.clearTimeout(timer)
  }, [charCount, deleting, phraseIndex])

  return (
    <span className="font-medium text-ink-muted">
      {rotatingPhrases[phraseIndex].slice(0, charCount)}
      <span className="ml-0.5 inline-block h-[1em] w-[1.5px] translate-y-[2px] animate-pulse bg-ink-muted/60" aria-hidden="true" />
    </span>
  )
}

// Minimalist editorial auth layout; all auth handlers live in Signup() below.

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

  // Start downloading the dashboard bundle while the user types their credentials, so
  // the redirect after sign-in doesn't wait on a ~270 KB chunk. Same module id as the
  // lazy() import in App.tsx, so the browser reuses this request.
  useEffect(() => {
    const prefetch = () => { void import('./Dashboard').catch(() => {}) }
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(prefetch, { timeout: 1500 })
      : window.setTimeout(prefetch, 500)
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number)
      else window.clearTimeout(idle as number)
    }
  }, [])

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
    if (!cancelled) navigate('/dashboard', { replace: true })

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
          // Fallback for the claim in App.tsx (ReferralClaimer) if this browser's
          // localStorage is gone by the time the user confirms their email.
          ...(referralCode ? { referral_code: referralCode } : {}),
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
    // Referral attribution for Google sign-ups happens after redirect (ReferralClaimer in App.tsx).
    setSignUpError('')
    setSignInError('')
    setSignInNotice('')

    setGoogleLoading(true)
    // Capture the session preference before redirecting out to Google.
    beginSession(rememberMe)

    window.location.href = apiUrl(`/api/auth/google?mode=${authMode}`)
  }

  const inputCls = 'h-10 w-full rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground outline-none transition placeholder:text-ink-muted/60 hover:border-ink-muted/40 focus:border-brand focus:ring-2 focus:ring-brand/15'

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
    <div className="relative min-h-screen bg-background text-foreground">
      <Link
        to="/"
        className="absolute left-4 top-4 z-20 inline-flex items-center gap-2 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:border dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-secondary/80 sm:left-6 sm:top-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to home
      </Link>
      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="mx-auto grid min-h-screen max-w-[1440px] grid-cols-1 lg:grid-cols-2">
        {/* Left editorial column */}
        <div className="hidden flex-col justify-center border-r border-border/70 px-12 xl:px-20 lg:flex">
          <div className="max-w-lg">
            <h1 className="text-5xl font-extrabold leading-[1.05] tracking-[-0.035em] text-foreground xl:text-[3.5rem]">
              <span className="block">Grow your</span>
              <span className="block">audience,</span>
              <span className="block">
                <span className="type-accent font-normal pr-1">effortlessly.</span>
              </span>
            </h1>

            <p className="mt-6 text-lg font-bold tracking-tight text-foreground">
              Built for <TypewriterPhrase />
            </p>

            <div className="my-5 h-px w-10 bg-border" />

            <p className="text-sm font-medium leading-relaxed text-ink-muted">
              Reply in seconds and capture warm leads.
              <br />
              DM-GENIE runs quietly in the background while you create.
            </p>
          </div>
        </div>

        {/* Right minimalist auth card column */}
        <div className="flex items-center justify-center px-5 py-12 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[400px]"
          >
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-raised">
              <div className="p-7 sm:p-8">
                <div className="mb-5 flex justify-center">
                  <Link to="/" aria-label="DM-GENIE Home" className="inline-flex items-center transition-transform hover:scale-105">
                    <BrandMark size={32} />
                  </Link>
                </div>

                <AnimatePresence mode="wait">
                  {authMode === 'signup' ? (
                    <motion.div
                      key="signup"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                    >
                      <div className="text-center">
                        <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">
                          Get Started <span className="type-accent pr-1">Free</span>
                        </h2>
                        <p className="mt-1.5 text-xs font-medium leading-relaxed text-ink-muted">
                          Create your account and start automating Instagram DMs in minutes.
                        </p>
                      </div>

                      {signUpSuccess ? (
                        <div className="mt-6 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-5 text-center">
                          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            <Send className="h-5 w-5" />
                          </div>
                          <h3 className="text-base font-semibold text-foreground">Check your inbox</h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                            We sent a confirmation link to <strong className="text-foreground">{email}</strong>.
                          </p>
                          <button
                            type="button"
                            onClick={() => switchAuthMode('signin')}
                            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                          >
                            Already confirmed? Sign in <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleGoogleSignIn}
                            disabled={googleLoading || signUpLoading}
                            className="mt-6 flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-foreground shadow-sm transition hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
                            {googleLoading ? 'Connecting...' : 'Continue with Google'}
                          </button>

                          <div className="my-5 flex items-center gap-3">
                            <div className="h-px flex-1 bg-border" />
                            <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">or</span>
                            <div className="h-px flex-1 bg-border" />
                          </div>

                          {signUpError && (
                            <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-2.5 text-center text-xs font-semibold text-red-600 dark:text-red-400">
                              {signUpError}
                            </div>
                          )}

                          <form onSubmit={handleSignUp} className="space-y-3.5" noValidate>
                            <div>
                              <label className="mb-1.5 block text-xs font-semibold text-foreground">Email address</label>
                              <input
                                type="email"
                                placeholder="Enter your email address"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className={inputCls}
                                autoComplete="email"
                              />
                            </div>

                            <div>
                              <label className="mb-1.5 block text-xs font-semibold text-foreground">Password</label>
                              <div className="relative">
                                <input
                                  type={showSignUpPassword ? 'text' : 'password'}
                                  placeholder="Create a password"
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  className={`${inputCls} pr-10`}
                                  autoComplete="new-password"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowSignUpPassword((v) => !v)}
                                  aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-muted transition-colors hover:text-foreground"
                                >
                                  {showSignUpPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </div>

                            <p className="pt-0.5 text-[11px] leading-relaxed text-ink-muted">
                              By continuing, you agree to the{' '}
                              <Link to="/terms" className="font-medium text-foreground underline underline-offset-2 hover:text-brand">Terms of Service</Link>
                              {' '}and{' '}
                              <Link to="/privacy" className="font-medium text-foreground underline underline-offset-2 hover:text-brand">Privacy Policy</Link>.
                            </p>

                            <button
                              type="submit"
                              disabled={signUpLoading || googleLoading}
                              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-brand dark:hover:bg-brand-hover"
                            >
                              {signUpLoading ? (
                                <><Loader2 className="h-4 w-4 animate-spin" /> Creating account...</>
                              ) : (
                                <>Continue <span aria-hidden="true">▸</span></>
                              )}
                            </button>
                          </form>
                        </>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="signin"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                    >
                      <div className="text-center">
                        <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">
                          Welcome <span className="type-accent pr-1">Back</span>
                        </h2>
                        <p className="mt-1.5 text-xs font-medium leading-relaxed text-ink-muted">
                          Sign in to continue to your DM-GENIE dashboard.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={googleLoading || signInLoading || passwordResetLoading}
                        className="mt-6 flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-foreground shadow-sm transition hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
                        {googleLoading ? 'Connecting...' : 'Continue with Google'}
                      </button>

                      <div className="my-5 flex items-center gap-3">
                        <div className="h-px flex-1 bg-border" />
                        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">or</span>
                        <div className="h-px flex-1 bg-border" />
                      </div>

                      {signInError && (
                        <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-2.5 text-center text-xs font-semibold text-red-600 dark:text-red-400">
                          {signInError}
                        </div>
                      )}
                      {signInNotice && (
                        <div className="mb-4 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-center text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          {signInNotice}
                        </div>
                      )}

                      <form onSubmit={handleSignIn} className="space-y-3.5" noValidate>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-foreground">Email address</label>
                          <input
                            type="email"
                            placeholder="Enter your email address"
                            value={signInEmail}
                            onChange={(e) => setSignInEmail(e.target.value)}
                            className={inputCls}
                            autoComplete="email"
                          />
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label className="block text-xs font-semibold text-foreground">Password</label>
                            <button
                              type="button"
                              onClick={handlePasswordReset}
                              disabled={signInLoading || googleLoading || passwordResetLoading}
                              className="text-[11px] font-medium text-ink-muted transition-colors hover:text-brand disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {passwordResetLoading ? 'Sending...' : 'Forgot password?'}
                            </button>
                          </div>
                          <div className="relative">
                            <input
                              type={showSignInPassword ? 'text' : 'password'}
                              placeholder="Enter your password"
                              value={signInPassword}
                              onChange={(e) => setSignInPassword(e.target.value)}
                              className={`${inputCls} pr-10`}
                              autoComplete="current-password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowSignInPassword((v) => !v)}
                              aria-label={showSignInPassword ? 'Hide password' : 'Show password'}
                              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-muted transition-colors hover:text-foreground"
                            >
                              {showSignInPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        <label className="flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-ink-muted">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-border accent-brand focus:ring-brand"
                          />
                          Remember me on this device
                        </label>

                        <button
                          type="submit"
                          disabled={signInLoading || googleLoading || passwordResetLoading}
                          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-brand dark:hover:bg-brand-hover"
                        >
                          {signInLoading ? (
                            <><Loader2 className="h-4 w-4 animate-spin" /> Signing in...</>
                          ) : (
                            <>Continue <span aria-hidden="true">▸</span></>
                          )}
                        </button>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="border-t border-border bg-secondary/40 px-6 py-3.5 text-center text-xs text-ink-muted">
                {authMode === 'signup' ? (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchAuthMode('signin')}
                      className="font-semibold text-foreground hover:text-brand hover:underline"
                    >
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchAuthMode('signup')}
                      className="font-semibold text-foreground hover:text-brand hover:underline"
                    >
                      Sign up
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
