import { useParams } from 'react-router-dom'
import { Globe, Instagram, Mail, Youtube } from 'lucide-react'
import { BIO_THEMES, loadBioConfig, type BioConfig, type BioSocialItem } from '@/components/LinkInBioSection'

function readBioForSlug(slug?: string): BioConfig {
  if (slug) {
    try {
      const raw = localStorage.getItem(`dmgennie_bio_slug_${slug}`)
      if (raw) return JSON.parse(raw)
    } catch {
      // fallback below
    }
  }
  return loadBioConfig(slug || 'creator', slug || 'DM-GENIE Creator')
}

export default function BioPage() {
  const { slug } = useParams<{ slug?: string }>()
  const config = readBioForSlug(slug)
  const theme = BIO_THEMES.find((t) => t.id === config.themeId) || BIO_THEMES[1]

  const renderSocialIcon = (platform: BioSocialItem['platform']) => {
    if (platform === 'instagram') return <Instagram className="h-4 w-4" />
    if (platform === 'youtube') return <Youtube className="h-4 w-4" />
    if (platform === 'email') return <Mail className="h-4 w-4" />
    return <Globe className="h-4 w-4" />
  }

  return (
    <div className={`flex min-h-screen flex-col items-center px-4 py-14 text-center ${theme.bgClass}`}>
      <div className="w-full max-w-md">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/20 text-2xl font-semibold text-white ring-2 ring-white/30 backdrop-blur">
          {(config.displayName || config.slug || 'C').charAt(0).toUpperCase()}
        </div>
        <h1 className={`mt-4 text-2xl font-semibold tracking-tight ${theme.textClass}`}>
          {config.displayName || config.slug}
        </h1>
        <p className={`mt-1.5 text-sm font-medium ${theme.subtextClass}`}>{config.bio}</p>

        <div className="mt-8 space-y-3">
          {config.links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`block w-full rounded-control border px-5 py-3.5 text-sm font-semibold transition ${theme.cardClass}`}
            >
              {link.title}
            </a>
          ))}
        </div>

        {config.socials.length > 0 && (
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {config.socials.map((soc) => (
              <a
                key={soc.id}
                href={soc.platform === 'email' ? `mailto:${soc.url}` : soc.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${theme.cardClass}`}
              >
                {renderSocialIcon(soc.platform)}
              </a>
            ))}
          </div>
        )}

        <div className="mt-12">
          <a
            href="/"
            className="inline-flex items-center rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-slate-900 shadow-sm transition hover:opacity-90"
          >
            Made with DM-GENIE
          </a>
        </div>
      </div>
    </div>
  )
}

