import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { Hero } from './components/Hero'
import { FeatureShowcase } from './components/FeatureShowcase'
import { Features } from './components/Features'
import { TrustSection } from './components/TrustSection'
import { HowItWorks } from './components/HowItWorks'
import { FeatureBreakdown } from './components/FeatureBreakdown'
import { Pricing } from './components/Pricing'
import { Testimonials } from './components/Testimonials'
import { FAQ } from './components/FAQ'
import { Footer } from './components/Footer'
import { PageHeader } from './components/PageHeader'
import { LoadingScreen } from './components/Loading'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import { Toaster } from './lib/toast'
import { applySeo, resolveRouteSeo } from './lib/seo'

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

function HomePage() {
  const { session } = useAuth();
  if (session) return <Navigate to="/dashboard" replace />;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="relative" role="main">
        <section id="hero" aria-label="Hero section">
          <Hero />
        </section>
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

function RouteSeoManager() {
  const location = useLocation()

  useEffect(() => {
    applySeo(resolveRouteSeo(location.pathname))
  }, [location.pathname])

  return null
}

function ReferralCodeTracker() {
  const location = useLocation()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const referralCode = params.get('ref')?.trim()

    if (!referralCode || !/^[a-zA-Z0-9_-]{3,64}$/.test(referralCode)) {
      return
    }

    const existingCode = localStorage.getItem('dmgennie_referral_code')

    // TODO: validate referral code with backend before storing permanently.
    if (!existingCode || existingCode === referralCode) {
      localStorage.setItem('dmgennie_referral_code', referralCode)
      document.cookie = `dmgennie_referral_code=${encodeURIComponent(referralCode)}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`
    }
  }, [location.search])

  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster />
        <RouteSeoManager />
        <ReferralCodeTracker />
        <Suspense fallback={<LoadingScreen title="Loading..." subtitle="Preparing DM-GENIE..." />}>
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
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}
