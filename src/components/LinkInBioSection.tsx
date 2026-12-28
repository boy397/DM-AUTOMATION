import { useEffect, useState } from 'react'
import {
  ChevronDown,
  Copy,
  ExternalLink,
  Instagram,
  Link2,
  Mail,
  Palette,
  Plus,
  Share2,
  Trash2,
  User,
  Youtube,
  Globe,
} from 'lucide-react'
import { toast } from '@/lib/toast'

export interface BioLinkItem {
  id: string
  title: string
  url: string
  enabled: boolean
}

export interface BioSocialItem {
  id: string
  platform: 'instagram' | 'youtube' | 'twitter' | 'website' | 'email'
  url: string
}

export interface BioTheme {
  id: string
  name: string
  bgClass: string
  cardClass: string
  textClass: string
  subtextClass: string
}

export const BIO_THEMES: BioTheme[] = [
  {
    id: 'indigo-aurora',
    name: 'Indigo Aurora',
    bgClass: 'bg-gradient-to-br from-[#312be5] via-[#6d28d9] to-[#06b6d4]',
    cardClass: 'bg-white/15 hover:bg-white/25 border-white/25 text-white',
    textClass: 'text-white',
    subtextClass: 'text-white/80',
  },
  {
    id: 'violet-dream',
    name: 'Violet Dream',
    bgClass: 'bg-gradient-to-br from-[#4f46e5] via-[#7c3aed] to-[#a855f7]',
    cardClass: 'bg-white/15 hover:bg-white/25 border-white/25 text-white',
    textClass: 'text-white',
    subtextClass: 'text-white/80',
  },
  {
    id: 'ocean-cyan',
    name: 'Ocean Cyan',
    bgClass: 'bg-gradient-to-br from-[#0f172a] via-[#1d4ed8] to-[#06b6d4]',
    cardClass: 'bg-white/15 hover:bg-white/25 border-white/25 text-white',
    textClass: 'text-white',
    subtextClass: 'text-white/80',
  },
  {
    id: 'midnight-dark',
    name: 'Midnight Dark',
    bgClass: 'bg-gradient-to-b from-[#090b14] to-[#161d2e]',
    cardClass: 'bg-white/10 hover:bg-white/15 border-white/15 text-white',
    textClass: 'text-white',
    subtextClass: 'text-slate-300',
  },
  {
    id: 'minimal-light',
    name: 'Minimal Light',
    bgClass: 'bg-gradient-to-b from-[#f8faff] to-[#eef2ff]',
    cardClass: 'bg-white hover:bg-slate-50 border-slate-200 text-slate-900 shadow-sm',
    textClass: 'text-slate-900',
    subtextClass: 'text-slate-500',
  },
]

export interface BioConfig {
  slug: string
  displayName: string
  bio: string
  themeId: string
  links: BioLinkItem[]
  socials: BioSocialItem[]
}

const STORAGE_KEY = 'dmgennie_bio_config'

export function loadBioConfig(defaultSlug = 'creator', defaultName = 'Creator'): BioConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        return {
          slug: parsed.slug || defaultSlug,
          displayName: parsed.displayName || defaultName,
          bio: parsed.bio ?? 'Automating Instagram DMs with DM-GENIE',
          themeId: parsed.themeId || 'violet-dream',
          links: Array.isArray(parsed.links) ? parsed.links : [],
          socials: Array.isArray(parsed.socials) ? parsed.socials : [],
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    slug: defaultSlug,
    displayName: defaultName,
    bio: 'Automating Instagram DMs with DM-GENIE',
    themeId: 'violet-dream',
    links: [],
    socials: [],
  }
}

export function LinkInBioSection({
  defaultHandle,
  defaultName,
}: {
  defaultHandle: string
  defaultName: string
}) {
  const cleanHandle = defaultHandle.replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '') || 'creator'
  const [config, setConfig] = useState<BioConfig>(() => loadBioConfig(cleanHandle, defaultName || cleanHandle))
  const [openSection, setOpenSection] = useState<'profile' | 'appearance' | 'socials' | null>(null)
  const [addingLink, setAddingLink] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const [addingSocial, setAddingSocial] = useState(false)
  const [newSocialPlatform, setNewSocialPlatform] = useState<BioSocialItem['platform']>('instagram')
  const [newSocialUrl, setNewSocialUrl] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
      localStorage.setItem(`dmgennie_bio_slug_${config.slug}`, JSON.stringify(config))
    } catch {
      // ignore storage errors
    }
  }, [config])

  const theme = BIO_THEMES.find((t) => t.id === config.themeId) || BIO_THEMES[1]
  const livePath = `/bio/${config.slug || 'creator'}`
  const displayDomainUrl = `dmgennie.in${livePath}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${livePath}`)
      toast.success('Bio link copied to clipboard')
    } catch {
      toast.error('Unable to copy link')
    }
  }

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !newUrl.trim()) {
      toast.error('Enter both a title and a URL')
      return
    }
    const normalizedUrl = /^https?:\/\//i.test(newUrl.trim()) ? newUrl.trim() : `https://${newUrl.trim()}`
    setConfig((prev) => ({
      ...prev,
      links: [
        ...prev.links,
        { id: String(Date.now()), title: newTitle.trim(), url: normalizedUrl, enabled: true },
      ],
    }))
    setNewTitle('')
    setNewUrl('')
    setAddingLink(false)
    toast.success('Link added to your bio page')
  }

  const handleAddSocial = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSocialUrl.trim()) {
      toast.error('Enter a profile URL or email')
      return
    }
    setConfig((prev) => ({
      ...prev,
      socials: [
        ...prev.socials,
        { id: String(Date.now()), platform: newSocialPlatform, url: newSocialUrl.trim() },
      ],
    }))
    setNewSocialUrl('')
    setAddingSocial(false)
    toast.success('Social link added')
  }

  const toggleSection = (key: 'profile' | 'appearance' | 'socials') => {
    setOpenSection((cur) => (cur === key ? null : key))
  }

  const renderSocialIcon = (platform: BioSocialItem['platform']) => {
    if (platform === 'instagram') return <Instagram className="h-4 w-4" />
    if (platform === 'youtube') return <Youtube className="h-4 w-4" />
    if (platform === 'email') return <Mail className="h-4 w-4" />
    return <Globe className="h-4 w-4" />
  }

  return (
    <div className="space-y-4">
      <div className="rounded-card border border-white bg-white p-5 shadow-raised">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Dashboard</p>
        <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">Link in Bio</h1>
        <p className="mt-1 text-sm font-semibold text-slate-500">
          Create a single branded mini-page for your Instagram bio with your links, social profiles, and theme.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr]">
        {/* Left Editor Panel */}
        <div className="space-y-3">
          {/* Page Live Banner */}
          <div className="flex items-center justify-between gap-3 rounded-card border border-brand/25 bg-brand-soft p-3.5 shadow-rest">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Page Live
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-900">{displayDomainUrl}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                title="Copy link"
                className="flex h-8 w-8 items-center justify-center rounded-control border border-slate-200 bg-white text-slate-600 transition hover:text-brand"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <a
                href={livePath}
                target="_blank"
                rel="noopener noreferrer"
                title="Open live page"
                className="flex h-8 w-8 items-center justify-center rounded-control border border-slate-200 bg-white text-slate-600 transition hover:text-brand"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Profile */}
          <div className="rounded-card border border-slate-200 bg-white shadow-rest">
            <button
              type="button"
              onClick={() => toggleSection('profile')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                <span className="flex h-7 w-7 items-center justify-center rounded-control bg-brand-soft text-brand">
                  <User className="h-4 w-4" />
                </span>
                Profile
              </span>
              <span className="flex items-center gap-2 text-xs font-bold text-slate-500">
                @{config.slug}
                <ChevronDown className={`h-4 w-4 transition-transform ${openSection === 'profile' ? 'rotate-180' : ''}`} />
              </span>
            </button>
            {openSection === 'profile' && (
              <div className="space-y-3 border-t border-slate-100 px-4 py-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">Handle / Slug</label>
                  <input
                    type="text"
                    value={config.slug}
                    onChange={(e) => setConfig({ ...config, slug: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '') })}
                    className="h-9 w-full rounded-control border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">Display Name</label>
                  <input
                    type="text"
                    value={config.displayName}
                    onChange={(e) => setConfig({ ...config, displayName: e.target.value })}
                    className="h-9 w-full rounded-control border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">Bio</label>
                  <textarea
                    rows={2}
                    value={config.bio}
                    onChange={(e) => setConfig({ ...config, bio: e.target.value })}
                    className="w-full rounded-control border border-slate-200 bg-slate-50 p-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-brand"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Appearance */}
          <div className="rounded-card border border-slate-200 bg-white shadow-rest">
            <button
              type="button"
              onClick={() => toggleSection('appearance')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                <span className="flex h-7 w-7 items-center justify-center rounded-control bg-brand-soft text-brand">
                  <Palette className="h-4 w-4" />
                </span>
                Appearance
              </span>
              <span className="flex items-center gap-2 text-xs font-bold text-slate-500">
                {theme.name}
                <ChevronDown className={`h-4 w-4 transition-transform ${openSection === 'appearance' ? 'rotate-180' : ''}`} />
              </span>
            </button>
            {openSection === 'appearance' && (
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-4 py-3.5">
                {BIO_THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConfig({ ...config, themeId: item.id })}
                    className={`flex items-center gap-2 rounded-control border px-2.5 py-2 text-left text-xs font-semibold transition ${
                      config.themeId === item.id
                        ? 'border-brand bg-brand-soft text-brand'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className={`h-4 w-4 shrink-0 rounded-full ${item.bgClass}`} />
                    <span className="truncate">{item.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Social Links */}
          <div className="rounded-card border border-slate-200 bg-white shadow-rest">
            <button
              type="button"
              onClick={() => toggleSection('socials')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                <span className="flex h-7 w-7 items-center justify-center rounded-control bg-brand-soft text-brand">
                  <Share2 className="h-4 w-4" />
                </span>
                Social Links
              </span>
              <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${openSection === 'socials' ? 'rotate-180' : ''}`} />
            </button>
            <div className="border-t border-slate-100 px-4 py-3.5">
              {config.socials.length > 0 && (
                <div className="mb-3 space-y-2">
                  {config.socials.map((soc) => (
                    <div key={soc.id} className="flex items-center justify-between gap-2 rounded-control border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
                      <span className="flex min-w-0 items-center gap-2">
                        {renderSocialIcon(soc.platform)}
                        <span className="truncate">{soc.url}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, socials: prev.socials.filter((s) => s.id !== soc.id) }))}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {addingSocial ? (
                <form onSubmit={handleAddSocial} className="space-y-2">
                  <select
                    value={newSocialPlatform}
                    onChange={(e) => setNewSocialPlatform(e.target.value as BioSocialItem['platform'])}
                    className="h-9 w-full rounded-control border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 outline-none"
                  >
                    <option value="instagram">Instagram</option>
                    <option value="youtube">YouTube</option>
                    <option value="website">Website</option>
                    <option value="email">Email</option>
                  </select>
                  <input
                    type="text"
                    placeholder="https://instagram.com/yourhandle"
                    value={newSocialUrl}
                    onChange={(e) => setNewSocialUrl(e.target.value)}
                    className="h-9 w-full rounded-control border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none focus:border-brand"
                  />
                  <div className="flex gap-2">
                    <button type="submit" className="fx-btn premium-button h-8 flex-1 rounded-control text-xs font-semibold text-white">Save</button>
                    <button type="button" onClick={() => setAddingSocial(false)} className="h-8 rounded-control border border-slate-200 px-3 text-xs font-bold text-slate-600">Cancel</button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingSocial(true)}
                  className="flex h-9 w-full items-center justify-center gap-1.5 rounded-control border border-dashed border-slate-300 text-xs font-bold text-slate-500 transition hover:border-brand hover:text-brand"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Social Link
                </button>
              )}
            </div>
          </div>

          {/* Your Links */}
          <div className="rounded-card border border-slate-200 bg-white p-4 shadow-rest">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span className="flex h-7 w-7 items-center justify-center rounded-control bg-brand-soft text-brand">
                  <Link2 className="h-4 w-4" />
                </span>
                Your Links
              </span>
              <button
                type="button"
                onClick={() => setAddingLink(true)}
                className="premium-button inline-flex h-8 items-center gap-1 rounded-control px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Link
              </button>
            </div>

            {addingLink && (
              <form onSubmit={handleAddLink} className="mb-3 space-y-2 rounded-control border border-brand/25 bg-brand-soft/40 p-3">
                <input
                  type="text"
                  placeholder="Link title (e.g. Free Growth Guide)"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="h-9 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 outline-none focus:border-brand"
                />
                <input
                  type="text"
                  placeholder="URL (e.g. https://dmgennie.in/guide)"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  className="h-9 w-full rounded-control border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 outline-none focus:border-brand"
                />
                <div className="flex gap-2">
                  <button type="submit" className="fx-btn premium-button h-8 flex-1 rounded-control text-xs font-semibold text-white">Add</button>
                  <button type="button" onClick={() => setAddingLink(false)} className="h-8 rounded-control border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600">Cancel</button>
                </div>
              </form>
            )}

            {config.links.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-control border border-dashed border-slate-200 px-4 py-8 text-center">
                <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-control bg-slate-100 text-slate-400">
                  <Link2 className="h-4 w-4" />
                </span>
                <p className="text-xs font-semibold text-slate-600">No links yet</p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">Click Add Link to get started</p>
              </div>
            ) : (
              <div className="space-y-2">
                {config.links.map((link) => (
                  <div key={link.id} className="flex items-center justify-between gap-2 rounded-control border border-slate-200 bg-slate-50 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{link.title}</p>
                      <p className="truncate text-[11px] font-medium text-slate-500">{link.url}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, links: prev.links.filter((l) => l.id !== link.id) }))}
                      className="shrink-0 text-slate-400 transition hover:text-rose-500"
                      title="Remove link"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Live Preview Canvas */}
        <div className="flex min-h-[540px] items-center justify-center rounded-panel border border-slate-200 bg-slate-100/70 p-6 sm:p-10">
          <div className="w-full max-w-[300px] overflow-hidden rounded-card border border-slate-200 bg-white shadow-overlay">
            {/* Mini browser bar */}
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
              <div className="flex gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <div className="flex-1 truncate rounded-full bg-white px-3 py-0.5 text-center text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                {displayDomainUrl}
              </div>
            </div>

            {/* Bio preview body */}
            <div className={`flex min-h-[430px] flex-col items-center px-5 py-8 text-center ${theme.bgClass}`}>
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-lg font-semibold text-white ring-2 ring-white/30 backdrop-blur">
                {(config.displayName || config.slug || 'C').charAt(0).toUpperCase()}
              </div>
              <h2 className={`mt-3 text-base font-semibold ${theme.textClass}`}>{config.displayName || config.slug}</h2>
              <p className={`mt-1 text-xs font-medium ${theme.subtextClass}`}>{config.bio}</p>

              <div className="mt-5 w-full space-y-2.5">
                {config.links.length === 0 ? (
                  <div className="rounded-control border border-dashed border-white/35 bg-white/10 px-4 py-3 text-[11px] font-semibold text-white/75">
                    Your links appear here
                  </div>
                ) : (
                  config.links.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`block w-full rounded-control border px-4 py-2.5 text-xs font-semibold transition ${theme.cardClass}`}
                    >
                      {link.title}
                    </a>
                  ))
                )}
              </div>

              {config.socials.length > 0 && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {config.socials.map((soc) => (
                    <a
                      key={soc.id}
                      href={soc.platform === 'email' ? `mailto:${soc.url}` : soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${theme.cardClass}`}
                    >
                      {renderSocialIcon(soc.platform)}
                    </a>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-8">
                <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-[10px] font-semibold text-slate-900 shadow-sm">
                  Made with DM-GENIE
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

