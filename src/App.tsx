import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'framer-motion'
import type { ReactNode } from 'react'
import { Hero } from './components/Hero'
import { Footer } from './components/Footer'
import { PageHeader } from './components/PageHeader'
import { Pricing } from './components/Pricing'
import { LoadingScreen } from './components/Loading'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import { apiUrl } from './lib/api'
import { Toaster } from './lib/toast'
import { applySeo, resolveRouteSeo } from './lib/seo'
import { SmoothScroll } from './lib/useSmoothScroll'

const HomeSections = lazy(() => import('./components/HomeSections'))
const Signup = lazy(() => import('./pages/Signup'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const FlowBuilderPage = lazy(() => import('./pages/flows/FlowBuilderPage'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
const RefundPolicy = lazy(() => import('./pages/RefundPolicy'))
const DeleteData = lazy(() => import('./pages/DeleteData'))
const ReviewerDemo = lazy(() => import('./pages/ReviewerDemo'))
const Compare = lazy(() => import('./pages/Compare'))
const Referral = lazy(() => import('./pages/Referral'))
const BioPage = lazy(() => import('./pages/BioPage'))
const NotFound = lazy(() => import('./pages/NotFound'))

function ScrollProgressBar() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 })
  return (
    <motion.div
      style={{ scaleX }}
      className="fixed left-0 right-0 top-0 z-[130] h-[2.5px] origin-left bg-brand"
      aria-hidden="true"
    />
  )
}

// A persisted Supabase session lives under sb-<project>-auth-token. Only visitors who have
// one wait for the auth check (to be redirected); everyone else sees the landing page at once.
function hasStoredSession() {
  try {
    return Object.keys(localStorage).some((key) => /^sb-.+-auth-token$/.test(key))
  } catch {
    return false
  }
}

function HomePage() {
  const { session, loading } = useAuth();
  if (session) return <Navigate to="/dashboard" replace />;
  if (loading && hasStoredSession()) return <LoadingScreen title="Loading DM-GENIE" subtitle="Opening your dashboard..." />;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <ScrollProgressBar />
      <main className="relative" role="main">
        <section id="hero" aria-label="Hero section">
          <Hero />
        </section>
        <DeferredHomeSections />
      </main>
      <Footer />
    </div>
  )
}

// Mounts the below-the-fold sections right after first paint: on browser idle, or at once
// if the visitor scrolls/taps/types first or arrived with a #hash (e.g. /#how-it-works).
function DeferredHomeSections() {
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && Boolean(window.location.hash))

  useEffect(() => {
    if (ready) return
    const show = () => setReady(true)
    const events = ['scroll', 'pointerdown', 'keydown', 'touchstart'] as const
    events.forEach((name) => window.addEventListener(name, show, { once: true, passive: true }))
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(show, { timeout: 800 })
      : window.setTimeout(show, 600)
    return () => {
      events.forEach((name) => window.removeEventListener(name, show))
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number)
      else window.clearTimeout(idle as number)
    }
  }, [ready])

  // Reserve space so the footer doesn't jump up and down while the chunk loads.
  const placeholder = <div aria-hidden="true" style={{ minHeight: '100vh' }} />
  if (!ready) return placeholder
  return (
    <Suspense fallback={placeholder}>
      <HomeSections />
    </Suspense>
  )
}

function PricingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageHeader />
      <main className="pt-24">
        <Pricing />
      </main>
      <Footer />
    </div>
  )
}

// The very first render of a page load paints immediately; only in-app navigations fade.
let hasNavigated = false

function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const section = pathname.split('/')[1] || 'home'
  const firstRender = !hasNavigated
  useEffect(() => {
    hasNavigated = true
  }, [])
  return (
    <motion.div
      key={section}
      // opacity only: a transform here would break position:fixed/sticky children (nav, sidebar, modals)
      initial={firstRender ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

function RouteSeoManager() {
  const location = useLocation()

  useEffect(() => {
    applySeo(resolveRouteSeo(location.pathname))
  }, [location.pathname])

  return null
}

const REFERRAL_KEY = 'dmgennie_referral_code'
const REFERRAL_CODE_RE = /^[A-Za-z0-9]{4,32}$/

function clearStoredReferral() {
  localStorage.removeItem(REFERRAL_KEY)
  document.cookie = `${REFERRAL_KEY}=; path=/; max-age=0; SameSite=Lax`
}

function ReferralCodeTracker() {
  const location = useLocation()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const referralCode = params.get('ref')?.trim().toUpperCase()

    if (!referralCode || !REFERRAL_CODE_RE.test(referralCode)) {
      return
    }

    // First-touch attribution: the first valid link a visitor opens wins. The backend
    // validates the code and only credits brand-new accounts when it is claimed.
    if (!localStorage.getItem(REFERRAL_KEY)) {
      localStorage.setItem(REFERRAL_KEY, referralCode)
      document.cookie = `${REFERRAL_KEY}=${encodeURIComponent(referralCode)}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`
    }
  }, [location.search])

  return null
}

// Once a visitor who arrived via a referral link is signed in (email or Google), ask the
// backend to attribute the account. The stored code is cleared after any definitive answer
// so the claim runs once; network errors keep it for the next page load.
function ReferralClaimer() {
  const { session } = useAuth()
  const token = session?.access_token
  const userId = session?.user?.id
  const metadataCode = session?.user?.user_metadata?.referral_code

  useEffect(() => {
    if (!token || !userId) return
    const storedCode = localStorage.getItem(REFERRAL_KEY)
    const doneKey = `dmgennie_referral_claimed_${userId}`
    if (localStorage.getItem(doneKey)) {
      if (storedCode) clearStoredReferral()
      return
    }
    const code = storedCode || metadataCode
    if (!code) return

    let cancelled = false
    fetch(apiUrl('/api/me?action=referral-claim'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code }),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then(() => {
        if (cancelled) return
        localStorage.setItem(doneKey, '1')
        clearStoredReferral()
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [token, userId, metadataCode])

  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster />
        <RouteSeoManager />
        <ReferralCodeTracker />
        <ReferralClaimer />
        <SmoothScroll />
        <Suspense fallback={<LoadingScreen title="Loading DM-GENIE" subtitle="Preparing page..." />}>
          <PageTransition>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />
          <Route path="/delete-data" element={<DeleteData />} />
          <Route path="/reviewer-demo" element={<ReviewerDemo />} />
          <Route path="/compare/:slug" element={<Compare />} />
          <Route path="/referral" element={<Referral />} />
          <Route path="/bio" element={<BioPage />} />
          <Route path="/bio/:slug" element={<BioPage />} />
          <Route path="/dashboard-preview" element={<Dashboard preview />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/flows/:id"
            element={
              <ProtectedRoute>
                <FlowBuilderPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/settings"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
          </PageTransition>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}
