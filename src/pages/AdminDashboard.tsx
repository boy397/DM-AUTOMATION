import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Bot,
  CreditCard,
  Gift,
  Globe,
  Home,
  LogOut,
  Menu,
  Phone,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { apiUrl } from '@/lib/api'
import { ErrorState, LoadingCard, SkeletonCard } from '@/components/Loading'
import { toast } from '@/lib/toast'
import {
  Badge,
  downloadCsv,
  formatDate,
  formatNumber,
  InfoTile,
  Metric,
  PaginationControls,
  Panel,
  SimpleTable,
  TableControls,
} from '@/components/admin/adminShared'

type AdminSection = 'overview' | 'users' | 'automations' | 'contacts' | 'billing' | 'referrals' | 'inquiries' | 'settings'

const navItems: Array<{ key: AdminSection; label: string; path: string; icon: ReactNode }> = [
  { key: 'overview', label: 'Overview', path: '/admin', icon: <Home className="h-4 w-4" /> },
  { key: 'users', label: 'Users', path: '/admin/users', icon: <Users className="h-4 w-4" /> },
  { key: 'automations', label: 'Automations', path: '/admin/automations', icon: <Bot className="h-4 w-4" /> },
  { key: 'contacts', label: 'Contacts', path: '/admin/contacts', icon: <Activity className="h-4 w-4" /> },
  { key: 'billing', label: 'Billing', path: '/admin/billing', icon: <CreditCard className="h-4 w-4" /> },
  { key: 'referrals', label: 'Referrals', path: '/admin/referrals', icon: <Gift className="h-4 w-4" /> },
  { key: 'inquiries', label: 'Get in Touch', path: '/admin/get-in-touch', icon: <Phone className="h-4 w-4" /> },
  { key: 'settings', label: 'Settings', path: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
]

function endpointWithoutPage(endpoint: string) {
  return endpoint.replace(/[?&]page=\d+/, '')
}

function sectionFromPath(pathname: string): AdminSection {
  if (pathname.includes('/users')) return 'users'
  if (pathname.includes('/automations')) return 'automations'
  if (pathname.includes('/contacts')) return 'contacts'
  if (pathname.includes('/billing')) return 'billing'
  if (pathname.includes('/referrals')) return 'referrals'
  if (pathname.includes('/get-in-touch')) return 'inquiries'
  if (pathname.includes('/settings')) return 'settings'
  return 'overview'
}

export default function AdminDashboard() {
  const { session, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const section = sectionFromPath(location.pathname)
  // Data is tagged with the endpoint it came from, so a tab never renders another tab's payload.
  const [result, setResult] = useState<{ endpoint: string; data: any } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  // Page is scoped to a section, so switching tabs starts at page 1 without a second fetch.
  const [pageState, setPageState] = useState<{ section: AdminSection; page: number }>({ section, page: 1 })
  const page = pageState.section === section ? pageState.page : 1
  const setPage = useCallback((next: number) => setPageState({ section, page: next }), [section])
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const requestIdRef = useRef(0)

  const tokenRef = useRef(session?.access_token)
  tokenRef.current = session?.access_token

  const authFetch = useCallback((url: string, options: RequestInit = {}) => {
    return fetch(apiUrl(url), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}),
        ...(options.headers || {}),
      },
    })
  }, [])

  useEffect(() => {
    setSearch('')
    setMobileNavOpen(false)
  }, [section])

  const endpoint = useMemo(() => {
    if (section === 'overview' || section === 'billing') return '/api/admin?action=overview'
    if (section === 'settings') return '/api/me'
    if (section === 'referrals') return '/api/admin?action=referrals'
    const params = new URLSearchParams({ action: section, page: String(page), limit: '50' })
    return `/api/admin?${params.toString()}`
  }, [section, page])

  const loadData = useCallback(async () => {
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError('')
    try {
      const response = await authFetch(endpoint)
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload?.error || 'Unable to load admin data.')
      if (requestId === requestIdRef.current) setResult({ endpoint, data: payload })
    } catch (err) {
      if (requestId === requestIdRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to load admin data.')
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }, [authFetch, endpoint])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Overview and Billing share one endpoint, so switching between them is instant.
  // On refresh or paging the current table stays visible instead of flashing a skeleton.
  const sameSection = result && endpointWithoutPage(result.endpoint) === endpointWithoutPage(endpoint)
  const data = result && (result.endpoint === endpoint || sameSection) ? result.data : null
  const showSkeleton = !data && (loading || !error)

  const handleLogout = async () => {
    await signOut()
    navigate('/signup')
  }

  return (
    <div className="dmg-dash min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 p-4 lg:flex-row xl:p-5">
        {/* Mobile navigation drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileNavOpen(false)} />
            <aside className="relative z-10 flex h-full w-[274px] flex-col bg-white p-5 shadow-raised">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="premium-button flex h-10 w-10 items-center justify-center rounded-card text-white">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <p className="text-lg font-semibold">DM-GENIE Admin</p>
                </div>
                <button type="button" onClick={() => setMobileNavOpen(false)} className="rounded-lg p-1.5 text-slate-500">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-6 space-y-2">
                {navItems.map((item) => (
                  <Link
                    key={item.key}
                    to={item.path}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex h-11 items-center gap-3 rounded-card px-3 text-sm font-semibold transition ${
                      section === item.key ? 'premium-button text-white' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                ))}
              </nav>
            </aside>
          </div>
        )}

        {/* Desktop sidebar */}
        <aside className="hidden h-[calc(100vh-2rem)] w-[274px] shrink-0 flex-col rounded-panel border border-slate-200 bg-white p-5 shadow-raised lg:sticky lg:top-4 lg:flex">
          <div className="flex items-center gap-3">
            <div className="premium-button flex h-11 w-11 items-center justify-center rounded-card text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold tracking-tight">DM-GENIE</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">Admin Console</p>
            </div>
          </div>

          <nav className="mt-8 space-y-2">
            {navItems.map((item) => (
              <Link
                key={item.key}
                to={item.path}
                className={`flex h-11 items-center gap-3 rounded-card px-3 text-sm font-semibold transition ${
                  section === item.key
                    ? 'premium-button text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-auto pt-8">
            <Link
              to="/dashboard"
              className="flex h-10 items-center justify-center rounded-card border border-slate-200 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Back to App
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-card border border-rose-200 bg-rose-50/90 text-sm font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="flex flex-col gap-4 rounded-card border border-white bg-white p-5 shadow-raised sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open admin menu"
                className="mt-1 rounded-card border border-slate-200 p-2 text-slate-600 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Secure Admin</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] capitalize">
                  {section === 'overview' ? 'Admin Overview' : section}
                </h1>
                <p className="mt-1 text-sm font-semibold text-slate-500">
                  Manage users, automations, contacts, Razorpay/Dodo billing, and platform health.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-card border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-70"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <Link
                to="/dashboard"
                className="fx-btn premium-button inline-flex h-10 items-center rounded-card px-4 text-sm font-semibold text-white"
              >
                Back to App
              </Link>
            </div>
          </header>

          <div className="mt-5">
            {error && !loading ? (
              <ErrorState title="Something went wrong" text={error} onRetry={loadData} className="min-h-[520px]" />
            ) : showSkeleton ? (
              <AdminLoading />
            ) : (
              <AdminContent
                section={section}
                data={data}
                search={search}
                setSearch={setSearch}
                onPageChange={setPage}
                authFetch={authFetch}
                onRefresh={loadData}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

function AdminLoading() {
  return (
    <div className="space-y-4">
      <LoadingCard title="Loading Admin" subtitle="Preparing platform controls..." detail="Fetching secure admin data..." className="mx-auto" />
      <div className="grid gap-4 md:grid-cols-3">
        <SkeletonCard rows={3} showIcon />
        <SkeletonCard rows={3} showIcon />
        <SkeletonCard rows={3} showIcon />
      </div>
      <SkeletonCard rows={6} className="min-h-[300px]" />
    </div>
  )
}

function AdminContent({
  section,
  data,
  search,
  setSearch,
  onPageChange,
  authFetch,
  onRefresh,
}: {
  section: AdminSection
  data: any
  search: string
  setSearch: (value: string) => void
  onPageChange: (page: number) => void
  authFetch: (url: string, options?: RequestInit) => Promise<Response>
  onRefresh: () => void
}) {
  if (section === 'overview') return <Overview data={data} />
  if (section === 'users') return <UsersPage data={data} search={search} setSearch={setSearch} onPageChange={onPageChange} authFetch={authFetch} onRefresh={onRefresh} />
  if (section === 'automations') return <AutomationsPage data={data} search={search} setSearch={setSearch} onPageChange={onPageChange} authFetch={authFetch} onRefresh={onRefresh} />
  if (section === 'contacts') return <ContactsPage data={data} search={search} setSearch={setSearch} onPageChange={onPageChange} />
  if (section === 'billing') return <BillingPage data={data} />
  if (section === 'referrals') return <ReferralsAdminPage data={data} authFetch={authFetch} onRefresh={onRefresh} />
  if (section === 'inquiries') return <InquiriesPage data={data} search={search} setSearch={setSearch} onPageChange={onPageChange} authFetch={authFetch} onRefresh={onRefresh} />
  return <AdminSettings data={data} />
}

function Overview({ data }: { data: any }) {
  const metrics = data?.metrics || {}
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total users" value={formatNumber(metrics.totalUsers)} helper="All registered accounts" icon={<Users className="h-5 w-5" />} />
        <Metric label="Active users" value={formatNumber(metrics.activeUsers)} helper="Instagram connected" icon={<ShieldCheck className="h-5 w-5" />} />
        <Metric
          label="Automations"
          value={formatNumber(metrics.totalAutomations)}
          helper={`${formatNumber(metrics.totalTriggers)} triggers · ${formatNumber(metrics.totalFlows)} flows`}
          icon={<Bot className="h-5 w-5" />}
        />
        <Metric label="DMs sent" value={formatNumber(metrics.totalDmsSent)} helper={`${formatNumber(metrics.failedMessages)} failed`} icon={<BarChart3 className="h-5 w-5" />} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Recent signups">
          <SimpleTable
            rows={(data?.recentSignups || []).map((user: any) => ({
              User: user.email,
              Name: user.name,
              Plan: user.plan,
              Joined: formatDate(user.createdAt),
            }))}
          />
        </Panel>
        <Panel title="Recent activity">
          <SimpleTable
            rows={(data?.recentActivity || []).map((item: any) => ({
              Owner: item.ownerEmail,
              Contact: item.user,
              Keyword: item.keyword,
              Status: item.status,
              Time: formatDate(item.createdAt),
            }))}
          />
        </Panel>
      </div>
    </div>
  )
}

function UsersPage({ data, search, setSearch, onPageChange, authFetch, onRefresh }: any) {
  const users = (data?.users || []).filter((user: any) =>
    `${user.email} ${user.name} ${user.instagramHandle}`.toLowerCase().includes(search.toLowerCase())
  )

  const [busyId, setBusyId] = useState<string | null>(null)
  const updateUser = async (userId: string, action: string, extra: Record<string, unknown> = {}) => {
    if (busyId) return
    setBusyId(userId)
    try {
      const res = await authFetch('/api/admin?action=users', {
        method: 'PUT',
        body: JSON.stringify({ userId, action, ...extra }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.error || 'Unable to update user.')
      toast.success(
        action === 'plan'
          ? `Plan changed to ${extra.plan}.`
          : action === 'role'
            ? `Role changed to ${extra.role}.`
            : action === 'suspend'
              ? 'User suspended.'
              : 'User activated.'
      )
      await onRefresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update user.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Panel
      title="User management"
      action={
        <TableControls
          search={search}
          setSearch={setSearch}
          onExport={() =>
            downloadCsv(
              'dmgennie-admin-users.csv',
              users.map((u: any) => ({
                Name: u.name,
                Email: u.email,
                Role: u.role,
                Plan: u.plan,
                Gateway: u.paymentGateway,
                Status: u.subscriptionStatus,
                Instagram: u.instagramHandle,
                DMsSent: u.dmsSent,
                Created: u.createdAt,
              }))
            )
          }
        />
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1140px] text-left text-sm">
          <thead className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
            <tr>
              <th className="px-3 py-3">User</th>
              <th className="px-3 py-3">Role</th>
              <th className="px-3 py-3">Instagram</th>
              <th className="px-3 py-3">Plan &amp; Gateway</th>
              <th className="px-3 py-3">Intro Offer</th>
              <th className="px-3 py-3">Usage</th>
              <th className="px-3 py-3">Created</th>
              <th className="px-3 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((user: any) => (
              <tr key={user.id} className="hover:bg-slate-50">
                <td className="px-3 py-4">
                  <strong>{user.name}</strong>
                  <br />
                  <span className="text-slate-500">{user.email}</span>
                </td>
                <td className="px-3 py-4">
                  <Badge tone={user.role === 'admin' ? 'purple' : 'gray'}>{user.role}</Badge>
                </td>
                <td className="px-3 py-4">
                  <Badge tone={user.connectedInstagram ? 'green' : 'gray'}>{user.instagramHandle}</Badge>
                </td>
                <td className="px-3 py-4">
                  <span className="font-bold">{user.plan}</span>
                  <br />
                  <span className="text-xs text-slate-500">{user.paymentGateway}</span>
                </td>
                <td className="px-3 py-4">
                  <Badge tone={user.introOfferUsed ? 'green' : 'gray'}>{user.introOfferUsed ? 'Used' : 'Not used'}</Badge>
                  <br />
                  <span className="text-xs text-slate-500">
                    {user.proIntroStartedAt ? formatDate(user.proIntroStartedAt) : user.subscriptionStatus || 'free'}
                  </span>
                </td>
                <td className="px-3 py-4">
                  {formatNumber(user.dmsSent)} DMs
                  <br />
                  <span className="text-slate-500">{formatNumber(user.contacts)} leads</span>
                </td>
                <td className="px-3 py-4">{formatDate(user.createdAt)}</td>
                <td className="px-3 py-4">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-full border px-3 py-1.5 font-bold disabled:cursor-wait disabled:opacity-50"
                      disabled={busyId !== null}
                      onClick={() => updateUser(user.id, user.suspended ? 'activate' : 'suspend')}
                    >
                      {busyId === user.id ? 'Saving...' : user.suspended ? 'Activate' : 'Suspend'}
                    </button>
                    <button
                      type="button"
                      className="rounded-full border px-3 py-1.5 font-bold disabled:cursor-wait disabled:opacity-50"
                      disabled={busyId !== null}
                      onClick={() => updateUser(user.id, 'plan', { plan: user.plan === 'Pro' ? 'Starter' : 'Pro' })}
                    >
                      Toggle plan
                    </button>
                    <button
                      type="button"
                      className="rounded-full border px-3 py-1.5 font-bold disabled:cursor-wait disabled:opacity-50"
                      disabled={busyId !== null}
                      onClick={() => updateUser(user.id, 'role', { role: user.role === 'admin' ? 'user' : 'admin' })}
                    >
                      {user.role === 'admin' ? 'Revoke admin' : 'Make admin'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationControls pagination={data?.pagination} onPageChange={onPageChange} />
    </Panel>
  )
}

function AutomationsPage({ data, search, setSearch, onPageChange, authFetch, onRefresh }: any) {
  const automations = (data?.automations || []).filter((item: any) =>
    `${item.ownerEmail} ${item.keyword} ${item.replyMessage} ${item.kind}`.toLowerCase().includes(search.toLowerCase())
  )
  const [busyId, setBusyId] = useState<string | null>(null)
  const toggle = async (item: any) => {
    if (busyId) return
    setBusyId(item.id)
    try {
      const res = await authFetch('/api/admin?action=automations', {
        method: 'PUT',
        body: JSON.stringify({ id: item.id, kind: item.kind, enabled: item.status !== 'Live' }),
      })
      if (!res.ok) throw new Error()
      toast.success(item.status === 'Live' ? 'Automation paused.' : 'Automation resumed.')
      await onRefresh()
    } catch {
      toast.error('Unable to update automation.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Panel
      title="Automation management (Triggers & Flows)"
      action={
        <TableControls
          search={search}
          setSearch={setSearch}
          onExport={() =>
            downloadCsv(
              'dmgennie-admin-automations.csv',
              automations.map((a: any) => ({
                Type: a.kind,
                Owner: a.ownerEmail,
                Keyword: a.keyword,
                Message: a.replyMessage,
                Status: a.status,
                DMsSent: a.dmsSent,
                Failed: a.failed,
                Modified: a.updatedAt,
              }))
            )
          }
        />
      }
    >
      <SimpleTable
        rows={automations.map((item: any) => ({
          Type: <Badge tone={item.kind === 'Flow' ? 'purple' : 'gray'}>{item.kind || 'Trigger'}</Badge>,
          Owner: item.ownerEmail,
          Keyword: item.keyword,
          Message: item.replyMessage,
          Status: <Badge tone={item.status === 'Live' ? 'green' : 'amber'}>{item.status}</Badge>,
          'DMs sent': item.dmsSent,
          Failed: item.failed,
          Modified: formatDate(item.updatedAt),
          Action: (
            <button
              type="button"
              className="rounded-full border px-3 py-1.5 font-bold disabled:cursor-wait disabled:opacity-50"
              disabled={busyId !== null}
              onClick={() => toggle(item)}
            >
              {busyId === item.id ? 'Saving...' : item.status === 'Live' ? 'Pause' : 'Resume'}
            </button>
          ),
        }))}
      />
      <PaginationControls pagination={data?.pagination} onPageChange={onPageChange} />
    </Panel>
  )
}

function ContactsPage({ data, search, setSearch, onPageChange }: any) {
  const contacts = (data?.contacts || []).filter((item: any) =>
    `${item.ownerEmail} ${item.instagramUser} ${item.source} ${item.keyword}`.toLowerCase().includes(search.toLowerCase())
  )
  return (
    <Panel
      title="Unique contacts & leads"
      action={
        <TableControls
          search={search}
          setSearch={setSearch}
          onExport={() =>
            downloadCsv(
              'dmgennie-admin-contacts.csv',
              contacts.map((c: any) => ({
                Owner: c.ownerEmail,
                Contact: c.instagramUser,
                Email: c.email,
                Source: c.source,
                Keyword: c.keyword,
                Interactions: c.interactions,
                Status: c.status,
                LastSeen: c.joinedAt,
              }))
            )
          }
        />
      }
    >
      <SimpleTable
        rows={contacts.map((item: any) => ({
          Owner: item.ownerEmail,
          Contact: item.instagramUser,
          Email: item.email,
          Source: item.source,
          Interactions: item.interactions || 1,
          Status: item.status,
          'Last Seen': formatDate(item.joinedAt),
        }))}
      />
      <PaginationControls pagination={data?.pagination} onPageChange={onPageChange} />
    </Panel>
  )
}

function BillingPage({ data }: { data: any }) {
  const { session } = useAuth()
  const metrics = data?.metrics || {}
  const subscribers = data?.subscribers || []
  const [pricingForm, setPricingForm] = useState({
    proMonthlyInr: '',
    proAnnualMonthlyInr: '',
    proIntroInr: '',
    razorpayMonthlyPlanId: '',
    razorpayAnnualPlanId: '',
    razorpayIntroOfferId: '',
    proMonthlyUsd: '',
    proAnnualMonthlyUsd: '',
    proIntroUsd: '',
    dodoMonthlyProductId: '',
    dodoAnnualProductId: '',
    dodoIntroDiscountCode: '',
  })
  const [pricingLoading, setPricingLoading] = useState(true)
  const [pricingSaving, setPricingSaving] = useState(false)
  const [pricingNotice, setPricingNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!session?.access_token) return
    fetch(apiUrl('/api/admin?action=pricing'), {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then((res) => res.json())
      .then((payload) => {
        if (cancelled || !payload?.pricing) return
        const p = payload.pricing
        setPricingForm({
          proMonthlyInr: String(p.proMonthlyInr ?? 499),
          proAnnualMonthlyInr: String(p.proAnnualMonthlyInr ?? 399),
          proIntroInr: String(p.proIntroInr ?? 1),
          razorpayMonthlyPlanId: String(p.razorpayMonthlyPlanId ?? ''),
          razorpayAnnualPlanId: String(p.razorpayAnnualPlanId ?? ''),
          razorpayIntroOfferId: String(p.razorpayIntroOfferId ?? ''),
          proMonthlyUsd: String(p.proMonthlyUsd ?? 15),
          proAnnualMonthlyUsd: String(p.proAnnualMonthlyUsd ?? 12),
          proIntroUsd: String(p.proIntroUsd ?? 1),
          dodoMonthlyProductId: String(p.dodoMonthlyProductId ?? ''),
          dodoAnnualProductId: String(p.dodoAnnualProductId ?? ''),
          dodoIntroDiscountCode: String(p.dodoIntroDiscountCode ?? ''),
        })
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPricingLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [session?.access_token])

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!session?.access_token) return
    setPricingSaving(true)
    setPricingNotice(null)
    try {
      const res = await fetch(apiUrl('/api/admin?action=pricing'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(pricingForm),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) {
        setPricingNotice({ tone: 'warn', text: payload.error || 'Unable to save pricing.' })
        return
      }
      if (payload.pricing) {
        const p = payload.pricing
        setPricingForm((prev) => ({
          ...prev,
          razorpayMonthlyPlanId: String(p.razorpayMonthlyPlanId ?? prev.razorpayMonthlyPlanId),
          razorpayAnnualPlanId: String(p.razorpayAnnualPlanId ?? prev.razorpayAnnualPlanId),
        }))
      }
      const warnings = [
        ...(payload.sync?.razorpay?.warnings || []),
        ...(payload.sync?.dodo?.warnings || []),
      ]
      setPricingNotice(
        warnings.length
          ? { tone: 'warn', text: `Saved to database. Gateway note: ${warnings.join(' · ')}` }
          : { tone: 'ok', text: 'Pricing saved and synced with Razorpay & Dodo Payments.' }
      )
    } catch {
      setPricingNotice({ tone: 'warn', text: 'Network error while saving pricing.' })
    } finally {
      setPricingSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="India MRR (Razorpay)"
          value={`₹${formatNumber(metrics.revenueInr)}`}
          helper={`${formatNumber(metrics.razorpaySubscribers)} active INR subscribers`}
          icon={<CreditCard className="h-5 w-5" />}
        />
        <Metric
          label="Global MRR (Dodo)"
          value={`$${formatNumber(metrics.revenueUsd)}`}
          helper={`${formatNumber(metrics.dodoSubscribers)} active USD subscribers`}
          icon={<Globe className="h-5 w-5" />}
        />
        <Metric
          label="Active Subscriptions"
          value={formatNumber(metrics.activeSubscriptions)}
          helper={`${formatNumber(metrics.paymentFailedUsers)} failed · ${formatNumber(metrics.cancelledUsers)} cancelled`}
          icon={<ShieldCheck className="h-5 w-5" />}
        />
        <Metric
          label="Total Users"
          value={formatNumber(metrics.totalUsers)}
          helper="All registered accounts"
          icon={<Users className="h-5 w-5" />}
        />
      </div>

      <Panel title="Live Pricing & Gateway Sync">
        {pricingLoading ? (
          <div className="text-sm font-medium text-slate-500">Loading current pricing...</div>
        ) : (
          <form onSubmit={handleSavePricing} className="space-y-5">
            {pricingNotice && (
              <div
                className={`rounded-control border px-4 py-3 text-sm font-semibold ${
                  pricingNotice.tone === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {pricingNotice.text}
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-3 rounded-card border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-sm font-black text-slate-900">India Pricing (INR · Razorpay)</div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-bold text-slate-600">
                    Monthly (₹)
                    <input
                      type="number"
                      min={1}
                      value={pricingForm.proMonthlyInr}
                      onChange={(e) => setPricingForm((p) => ({ ...p, proMonthlyInr: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Annual / mo (₹)
                    <input
                      type="number"
                      min={1}
                      value={pricingForm.proAnnualMonthlyInr}
                      onChange={(e) => setPricingForm((p) => ({ ...p, proAnnualMonthlyInr: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    First Month (₹)
                    <input
                      type="number"
                      min={0}
                      value={pricingForm.proIntroInr}
                      onChange={(e) => setPricingForm((p) => ({ ...p, proIntroInr: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900"
                    />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-600">
                    Monthly Plan ID (auto-created on price change)
                    <input
                      type="text"
                      value={pricingForm.razorpayMonthlyPlanId}
                      onChange={(e) => setPricingForm((p) => ({ ...p, razorpayMonthlyPlanId: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-mono text-slate-800"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Annual Plan ID (auto-created on price change)
                    <input
                      type="text"
                      value={pricingForm.razorpayAnnualPlanId}
                      onChange={(e) => setPricingForm((p) => ({ ...p, razorpayAnnualPlanId: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-mono text-slate-800"
                    />
                  </label>
                </div>
                <label className="block text-xs font-bold text-slate-600">
                  Razorpay Intro Offer ID (optional)
                  <input
                    type="text"
                    placeholder="offer_..."
                    value={pricingForm.razorpayIntroOfferId}
                    onChange={(e) => setPricingForm((p) => ({ ...p, razorpayIntroOfferId: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-mono text-slate-800"
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-card border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-sm font-black text-slate-900">Global Pricing (USD · Dodo Payments)</div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-bold text-slate-600">
                    Monthly ($)
                    <input
                      type="number"
                      step="0.01"
                      min={1}
                      value={pricingForm.proMonthlyUsd}
                      onChange={(e) => setPricingForm((p) => ({ ...p, proMonthlyUsd: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Annual / mo ($)
                    <input
                      type="number"
                      step="0.01"
                      min={1}
                      value={pricingForm.proAnnualMonthlyUsd}
                      onChange={(e) => setPricingForm((p) => ({ ...p, proAnnualMonthlyUsd: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    First Month ($)
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={pricingForm.proIntroUsd}
                      onChange={(e) => setPricingForm((p) => ({ ...p, proIntroUsd: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900"
                    />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-600">
                    Dodo Monthly Product ID
                    <input
                      type="text"
                      value={pricingForm.dodoMonthlyProductId}
                      onChange={(e) => setPricingForm((p) => ({ ...p, dodoMonthlyProductId: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-mono text-slate-800"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Dodo Annual Product ID
                    <input
                      type="text"
                      value={pricingForm.dodoAnnualProductId}
                      onChange={(e) => setPricingForm((p) => ({ ...p, dodoAnnualProductId: e.target.value }))}
                      className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-mono text-slate-800"
                    />
                  </label>
                </div>
                <label className="block text-xs font-bold text-slate-600">
                  Dodo Intro Discount Code (optional)
                  <input
                    type="text"
                    value={pricingForm.dodoIntroDiscountCode}
                    onChange={(e) => setPricingForm((p) => ({ ...p, dodoIntroDiscountCode: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-mono text-slate-800"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={pricingSaving}
                className="inline-flex h-10 items-center justify-center rounded-control bg-brand px-5 text-sm font-black text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {pricingSaving ? 'Saving & Syncing...' : 'Save & Sync Gateways'}
              </button>
            </div>
          </form>
        )}
      </Panel>

      <Panel
        title="Subscribers & Payment Gateways"
        action={
          <button
            type="button"
            onClick={() => downloadCsv('dmgennie-admin-billing.csv', subscribers)}
            className="inline-flex h-10 items-center gap-2 rounded-card border border-slate-200 px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50"
          >
            Export Billing CSV
          </button>
        }
      >
        <SimpleTable
          rows={subscribers.map((sub: any) => ({
            User: sub.email,
            Plan: sub.plan,
            Gateway: <Badge tone={sub.gateway === 'dodo' ? 'purple' : 'green'}>{sub.gateway}</Badge>,
            Amount: sub.currency === 'USD' ? `$${sub.amount}/mo` : `₹${sub.amount}/mo`,
            Status: (
              <Badge tone={sub.status === 'active' ? 'green' : sub.status === 'payment_failed' ? 'amber' : 'gray'}>
                {sub.status}
              </Badge>
            ),
            Renews: formatDate(sub.currentPeriodEnd),
          }))}
        />
      </Panel>
    </div>
  )
}

function AdminSettings({ data }: { data: any }) {
  return (
    <Panel title="Admin settings">
      <div className="grid gap-4 md:grid-cols-2">
        <InfoTile label="Signed in as" value={data?.email || 'Admin'} />
        <InfoTile label="Role" value={data?.role || 'admin'} />
        <InfoTile label="India Gateway" value="Razorpay (INR)" />
        <InfoTile label="International Gateway" value="Dodo Payments (USD)" />
        <InfoTile label="Admin routes" value="/admin, /admin/users, /admin/automations, /admin/billing" />
        <InfoTile label="Security" value="Backend role checks + CSV sanitization enabled" />
      </div>
    </Panel>
  )
}

function formatMoney(amount: number, currency: string) {
  const value = Number(amount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
  return currency === 'USD' ? `$${value}` : `₹${value}`
}

function describePayoutMethod(method: any) {
  if (!method) return '—'
  if (method.type === 'upi') return `UPI: ${method.upi_id || '—'} (${method.holder_name || '—'})`
  return `${method.bank_name || 'Bank'} · A/C ${method.account_number || '—'} · IFSC ${method.ifsc || '—'} (${method.holder_name || '—'})`
}

function ReferralsAdminPage({
  data,
  authFetch,
  onRefresh,
}: {
  data: any
  authFetch: (url: string, options?: RequestInit) => Promise<Response>
  onRefresh: () => void
}) {
  const [references, setReferences] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const payouts: any[] = data?.payouts || []
  const open = payouts.filter((p) => p.status === 'requested')
  const settled = payouts.filter((p) => p.status !== 'requested')
  const totals = data?.totals || {}

  const settle = async (payout: any, status: 'paid' | 'rejected') => {
    if (busyId) return
    const referenceId = (references[payout.id] || '').trim()
    if (status === 'paid' && !referenceId) {
      toast.error('Enter the UTR / transaction reference before marking as paid.')
      return
    }
    setBusyId(payout.id)
    try {
      const res = await authFetch('/api/admin?action=referrals', {
        method: 'PUT',
        body: JSON.stringify({ payoutId: payout.id, status, referenceId }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || 'Unable to update payout.')
      toast.success(status === 'paid' ? 'Payout marked as paid.' : 'Payout rejected; balance released to the referrer.')
      await onRefresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update payout.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-4">
        <Metric label="Total referrals" value={formatNumber(data?.totalReferrals || 0)} helper="Accounts attributed to a referrer" icon={<Users className="h-4 w-4" />} />
        <Metric label="Commission earned (INR)" value={formatMoney(totals.INR?.earned || 0, 'INR')} helper={`${formatMoney(totals.INR?.paid || 0, 'INR')} paid out`} icon={<Gift className="h-4 w-4" />} />
        <Metric label="Commission earned (USD)" value={formatMoney(totals.USD?.earned || 0, 'USD')} helper={`${formatMoney(totals.USD?.paid || 0, 'USD')} paid out`} icon={<Gift className="h-4 w-4" />} />
        <Metric label="Open payout requests" value={formatNumber(open.length)} helper="Awaiting manual transfer" icon={<CreditCard className="h-4 w-4" />} />
      </div>

      <Panel title="Payout requests to process">
        <SimpleTable
          rows={open.map((p) => ({
            Requested: formatDate(p.createdAt),
            Referrer: p.userEmail,
            Amount: formatMoney(p.amount, p.currency),
            'Pay to': describePayoutMethod(p.method),
            'UTR / reference': (
              <input
                value={references[p.id] || ''}
                onChange={(e) => setReferences((prev) => ({ ...prev, [p.id]: e.target.value }))}
                placeholder="UTR number"
                className="h-9 w-40 rounded-control border border-slate-200 px-2 text-sm"
              />
            ),
            Action: (
              <div className="flex gap-2">
                <button type="button" disabled={busyId !== null} onClick={() => settle(p, 'paid')} className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
                  {busyId === p.id ? 'Saving...' : 'Mark paid'}
                </button>
                <button type="button" disabled={busyId !== null} onClick={() => settle(p, 'rejected')} className="rounded-full border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 disabled:opacity-50">
                  Reject
                </button>
              </div>
            ),
          }))}
        />
      </Panel>

      <Panel title="Top referrers">
        <SimpleTable
          rows={(data?.topReferrers || []).map((r: any) => ({
            Referrer: r.email,
            Referrals: r.referrals,
            Paying: r.paying,
            'Earned (INR)': formatMoney(r.INR, 'INR'),
            'Earned (USD)': formatMoney(r.USD, 'USD'),
          }))}
        />
      </Panel>

      <Panel title="Payout history">
        <SimpleTable
          rows={settled.map((p) => ({
            Requested: formatDate(p.createdAt),
            Processed: formatDate(p.processedAt),
            Referrer: p.userEmail,
            Amount: formatMoney(p.amount, p.currency),
            Status: <Badge tone={p.status === 'paid' ? 'green' : 'amber'}>{p.status}</Badge>,
            Reference: p.referenceId || '—',
          }))}
        />
      </Panel>
    </div>
  )
}

function InquiriesPage({
  data,
  search,
  setSearch,
  onPageChange,
  authFetch,
  onRefresh,
}: {
  data: any
  search: string
  setSearch: (value: string) => void
  onPageChange: (page: number) => void
  authFetch: (url: string, options?: RequestInit) => Promise<Response>
  onRefresh: () => void
}) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const inquiries: Array<any> = data?.inquiries || []
  const pagination = data?.pagination
  const needle = search.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!needle) return inquiries
    return inquiries.filter((row) =>
      `${row.name || ''} ${row.phone || ''} ${row.email || ''} ${row.status || ''}`.toLowerCase().includes(needle)
    )
  }, [inquiries, needle])

  const updateStatus = async (id: string, status: 'new' | 'contacted' | 'closed') => {
    setBusyId(id)
    try {
      const response = await authFetch('/api/admin?action=inquiries', {
        method: 'PUT',
        body: JSON.stringify({ id, status }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload?.error || 'Unable to update inquiry status.')
      toast.success(`Marked as ${status}.`)
      onRefresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update inquiry status.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Total inquiries" value={formatNumber(pagination?.total ?? inquiries.length)} helper="Enterprise Get in Touch submissions" icon={<Phone className="h-5 w-5" />} />
        <Metric label="New leads" value={formatNumber(data?.newCount ?? 0)} helper="Awaiting follow-up" icon={<Users className="h-5 w-5" />} />
        <Metric label="Showing" value={formatNumber(filtered.length)} helper="On this page" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      {data?.migrationPending && (
        <div className="rounded-card border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-800">
          Run the Supabase migration <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">20261229000000_enterprise_inquiries.sql</code> to store Get in Touch submissions.
        </div>
      )}

      <Panel
        title="Get in Touch Leads"
        action={
          <TableControls
            search={search}
            setSearch={setSearch}
            placeholder="Search name, phone, email"
            onExport={() =>
              downloadCsv(
                'dmgenie-get-in-touch.csv',
                filtered.map((row) => ({
                  name: row.name,
                  phone: row.phone,
                  email: row.email,
                  status: row.status,
                  submitted: row.created_at,
                }))
              )
            }
          />
        }
      >
        <SimpleTable
          rows={filtered.map((row) => ({
            Name: <span className="font-semibold text-slate-900">{row.name}</span>,
            Phone: (
              <a href={`tel:${row.phone}`} className="font-semibold text-brand hover:underline">
                {row.phone}
              </a>
            ),
            Email: (
              <a href={`mailto:${row.email}`} className="font-semibold text-slate-700 hover:text-brand hover:underline">
                {row.email}
              </a>
            ),
            Status: (
              <Badge tone={row.status === 'contacted' ? 'green' : row.status === 'closed' ? 'gray' : 'amber'}>
                {row.status || 'new'}
              </Badge>
            ),
            Submitted: formatDate(row.created_at),
            Action: (
              <div className="flex flex-wrap gap-2">
                {row.status !== 'contacted' && (
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => updateStatus(row.id, 'contacted')}
                    className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Mark contacted
                  </button>
                )}
                {row.status !== 'closed' ? (
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => updateStatus(row.id, 'closed')}
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Close
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => updateStatus(row.id, 'new')}
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Reopen
                  </button>
                )}
              </div>
            ),
          }))}
        />
        <PaginationControls pagination={pagination} onPageChange={onPageChange} />
      </Panel>
    </div>
  )
}
