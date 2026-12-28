import { useEffect, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { apiUrl } from '@/lib/api'
import { LoadingScreen } from '@/components/Loading'

type AdminStatus = 'checking' | 'allowed' | 'denied' | 'unauthenticated'

export default function AdminRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth()
  const [status, setStatus] = useState<AdminStatus>('checking')

  useEffect(() => {
    if (loading) return
    if (!session?.access_token) {
      setStatus('unauthenticated')
      return
    }

    let cancelled = false

    fetch(apiUrl('/api/me'), {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to verify admin access')
        return response.json()
      })
      .then((data) => {
        if (!cancelled) setStatus(data.role === 'admin' ? 'allowed' : 'denied')
      })
      .catch(() => {
        if (!cancelled) setStatus('denied')
      })

    return () => {
      cancelled = true
    }
  }, [loading, session?.access_token])

  if (loading || status === 'checking') {
    return (
      <LoadingScreen
        title="Loading Admin"
        subtitle="Verifying your DM-GENIE admin access..."
        detail="Checking secure role permissions..."
      />
    )
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/signup" replace />
  }

  if (status === 'denied') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5">
        <div className="w-full max-w-md rounded-card border border-slate-200 bg-white p-8 text-center shadow-overlay">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Access denied</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-900">Admin only</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            This area is restricted to DM-GENIE admins. Your regular dashboard is still available.
          </p>
          <Link
            to="/dashboard"
            className="fx-btn mt-6 inline-flex h-11 items-center justify-center rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
