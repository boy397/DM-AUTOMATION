import type { ReactNode } from 'react'
import { Download, Search } from 'lucide-react'

export function formatNumber(value: unknown) {
  return Number(value || 0).toLocaleString()
}

export function formatDate(value?: string | null) {
  if (!value) return 'Unknown'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unknown'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function csvSafeCell(value: unknown) {
  let text = String(value ?? '')
  // Prevent CSV formula/DDE injection in spreadsheet apps.
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`
  }
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function downloadCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return
  const headers = Object.keys(rows[0])
  const csv = [
    headers.map(csvSafeCell).join(','),
    ...rows.map((row) => headers.map((header) => csvSafeCell(row[header])).join(',')),
  ].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function Metric({ label, value, helper, icon }: { label: string; value: string; helper: string; icon: ReactNode }) {
  return (
    <div className="rounded-card border border-white bg-white p-5 shadow-raised">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
          <p className="mt-1 text-sm font-semibold text-slate-500">{helper}</p>
        </div>
        <span className="flex h-11 w-11 items-center justify-center rounded-card bg-brand-soft text-brand">{icon}</span>
      </div>
    </div>
  )
}

export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-card border border-white bg-white p-5 shadow-raised">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function SimpleTable({ rows }: { rows: Array<Record<string, unknown>> }) {
  if (!rows.length) {
    return (
      <div className="rounded-card border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm font-bold text-slate-500">
        No admin data found.
      </div>
    )
  }
  const headers = Object.keys(rows[0])
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
          <tr>{headers.map((header) => <th key={header} className="px-3 py-3">{header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, index) => (
            <tr key={index} className="hover:bg-slate-50">
              {headers.map((header) => (
                <td key={header} className="max-w-[320px] truncate px-3 py-4">
                  {row[header] as ReactNode}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function TableControls({
  search,
  setSearch,
  onExport,
}: {
  search: string
  setSearch: (value: string) => void
  onExport: () => void
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <label className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search..."
          className="h-10 rounded-card border border-slate-200 bg-white pl-9 pr-3 text-sm font-bold outline-none focus:ring-4 focus:ring-brand/10"
        />
      </label>
      <button
        type="button"
        onClick={onExport}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-card border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
      >
        <Download className="h-4 w-4" />
        Export
      </button>
    </div>
  )
}

export function PaginationControls({
  pagination,
  onPageChange,
}: {
  pagination?: { total: number; page: number; totalPages: number }
  onPageChange: (nextPage: number) => void
}) {
  if (!pagination || pagination.totalPages <= 1) return null
  return (
    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-bold text-slate-500">
      <span>
        Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(pagination.page - 1)}
          className="rounded-full border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={pagination.page >= pagination.totalPages}
          onClick={() => onPageChange(pagination.page + 1)}
          className="rounded-full border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  )
}

export function Badge({ children, tone }: { children: ReactNode; tone: 'green' | 'purple' | 'gray' | 'amber' }) {
  const classes = {
    green: 'bg-emerald-50 text-emerald-700',
    purple: 'bg-brand-soft text-brand',
    gray: 'bg-slate-100 text-slate-600',
    amber: 'bg-amber-50 text-amber-700',
  }
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${classes[tone]}`}>{children}</span>
}

export function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-semibold">{value}</p>
    </div>
  )
}

