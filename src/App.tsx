import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'framer-motion'
import type { ReactNode } from 'react'
import { Hero } from './components/Hero'
import { ScrollRevealStatement } from './components/ScrollRevealStatement'
import { CreatorSpotlight } from './components/CreatorSpotlight'
import { FeatureShowcase } from './components/FeatureShowcase'
import { Features } from './components/Features'
import { TrustSection } from './components/TrustSection'
import { HowItWorks } from './components/HowItWorks'
import { FeatureBreakdown } from './components/FeatureBreakdown'
import { Testimonials } from './components/Testimonials'
import { FAQ } from './components/FAQ'
import { Footer } from './components/Footer'
import { PageHeader } from './components/PageHeader'
import { LoadingScreen } from './components/Loading'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import { apiUrl } from './lib/api'
import { Toaster } from './lib/toast'
import { applySeo, resolveRouteSeo } from './lib/seo'
import { SmoothScroll } from './lib/useSmoothScroll'

const Pricing = lazy(() => import('./components/Pricing').then((m) => ({ default: m.Pricing })))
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

function HomePage() {
  const { session } = useAuth();
  if (session) return <Navigate to="/dashboard" replace />;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <ScrollProgressBar />
      <main className="relative" role="main">
        <section id="hero" aria-label="Hero section">
          <Hero />
        </section>
        <ScrollRevealStatement />
        <CreatorSpotlight />
        <FeatureShowcase />
        <TrustSection />
        <Features />
        <HowItWorks />
        <FeatureBreakdown />
        <Testimonials />
        <FAQ />
      </main>
      <Footer />
    </div>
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

function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const section = pathname.split('/')[1] || 'home'
  return (
    <motion.div
      key={section}
      // opacity only: a transform here would break position:fixed/sticky children (nav, sidebar, modals)
      initial={{ opacity: 0 }}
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
