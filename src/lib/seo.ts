const SITE_URL = 'https://www.dmgennie.in'
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`

export interface SeoConfig {
  title: string
  description: string
  path: string
  keywords?: string
  robots?: 'index, follow' | 'noindex, nofollow'
  ogType?: 'website' | 'article' | 'profile'
}

const COMPARE_META: Record<string, { name: string; title: string; description: string }> = {
  'beacons-ai': {
    name: 'Beacons.ai',
    title: 'DM-GENIE vs Beacons.ai – Instagram DM Automation Comparison',
    description:
      'Compare DM-GENIE and Beacons.ai Smart Reply. Get instant comment-to-DM automation, external links, and Meta-compliant flows for free.',
  },
  'high-level': {
    name: 'HighLevel',
    title: 'DM-GENIE vs HighLevel – Creator Instagram DM Automation',
    description:
      'See why creators choose DM-GENIE over HighLevel for fast, affordable Instagram comment-to-DM automation and lead capture.',
  },
  manychat: {
    name: 'ManyChat',
    title: 'DM-GENIE vs ManyChat – Simpler Instagram DM Automation',
    description:
      'Compare DM-GENIE and ManyChat pricing and features. Launch Instagram comment-to-DM flows, follow gates, and Link in Bio in minutes.',
  },
  'mobile-monkey': {
    name: 'MobileMonkey',
    title: 'DM-GENIE vs MobileMonkey – Instagram DM Automation Alternative',
    description:
      'Compare DM-GENIE vs MobileMonkey for Instagram comment replies, story triggers, and creator lead generation.',
  },
  'stan-autodm': {
    name: 'Stan AutoDM',
    title: 'DM-GENIE vs Stan AutoDM – Full Instagram DM Automation',
    description:
      'Compare DM-GENIE and Stan AutoDM. Send non-brand links, capture emails, and automate Instagram comments and stories.',
  },
}

const ROUTE_SEO: Record<string, Omit<SeoConfig, 'path'>> = {
  '/': {
    title: 'DM-GENIE – Instagram Comment-to-DM Automation for Creators & Businesses',
    description:
      'DM-GENIE automatically sends Instagram direct messages when users comment keywords on your posts and reels. Built on official Meta APIs. Trusted by 25k+ creators.',
    keywords:
      'Instagram DM automation, comment to DM, Instagram auto reply, ManyChat alternative, creator lead generation, Meta Tech Provider, DM-GENIE',
    robots: 'index, follow',
  },
  '/pricing': {
    title: 'Pricing – DM-GENIE Instagram DM Automation',
    description:
      'Start free with 1,000 automated Instagram DMs/month or upgrade to DM-GENIE Pro for unlimited contacts, lead capture, re-triggers, and advanced analytics.',
    keywords: 'DM-GENIE pricing, Instagram DM automation pricing, ManyChat cheaper alternative',
    robots: 'index, follow',
  },
  '/referral': {
    title: 'Affiliate & Referral Program – DM-GENIE',
    description:
      'Earn recurring commissions by referring creators and businesses to DM-GENIE Instagram DM automation.',
    robots: 'index, follow',
  },
  '/privacy': {
    title: 'Privacy Policy – DM-GENIE',
    description: 'Read how DM-GENIE protects your Instagram account data, contacts, and privacy.',
    robots: 'index, follow',
  },
  '/terms': {
    title: 'Terms of Service – DM-GENIE',
    description: 'Review the DM-GENIE Terms of Service and acceptable use guidelines.',
    robots: 'index, follow',
  },
  '/refund-policy': {
    title: 'Refund Policy – DM-GENIE',
    description: 'Learn about DM-GENIE subscription billing, cancellations, and refund eligibility.',
    robots: 'index, follow',
  },
  '/delete-data': {
    title: 'Data Deletion – DM-GENIE',
    description: 'Request permanent deletion of your DM-GENIE account and Instagram automation data.',
    robots: 'index, follow',
  },
  '/signup': {
    title: 'Sign Up or Sign In – DM-GENIE',
    description: 'Create your free DM-GENIE account or sign in to manage your Instagram DM automations.',
    robots: 'noindex, nofollow',
  },
  '/dashboard': {
    title: 'Dashboard – DM-GENIE',
    description: 'Manage your Instagram DM automations, contacts, analytics, and Link in Bio.',
    robots: 'noindex, nofollow',
  },
  '/dashboard-preview': {
    title: 'Dashboard Preview – DM-GENIE',
    description: 'Interactive preview of the DM-GENIE Instagram automation workspace.',
    robots: 'noindex, nofollow',
  },
  '/reviewer-demo': {
    title: 'Meta App Reviewer Demo – DM-GENIE',
    description: 'Reviewer demonstration environment for DM-GENIE Meta API permissions.',
    robots: 'noindex, nofollow',
  },
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(url: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', url)
}

export function resolveRouteSeo(pathname: string): SeoConfig {
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '')

  if (ROUTE_SEO[cleanPath]) {
    return { ...ROUTE_SEO[cleanPath], path: cleanPath }
  }

  if (cleanPath.startsWith('/compare/')) {
    const slug = cleanPath.slice('/compare/'.length)
    const meta = COMPARE_META[slug]
    if (meta) {
      return {
        title: meta.title,
        description: meta.description,
        path: `/compare/${slug}`,
        keywords: `DM-GENIE vs ${meta.name}, ${meta.name} alternative, Instagram DM automation`,
        robots: 'index, follow',
      }
    }
  }

  if (cleanPath.startsWith('/bio')) {
    const slug = cleanPath.split('/')[2] || 'creator'
    return {
      title: `@${slug} – Links | DM-GENIE`,
      description: `Explore @${slug}'s featured links and social profiles powered by DM-GENIE.`,
      path: cleanPath,
      robots: 'index, follow',
      ogType: 'profile',
    }
  }

  if (
    cleanPath.startsWith('/dashboard') ||
    cleanPath.startsWith('/admin')
  ) {
    return {
      title: cleanPath.startsWith('/admin') ? 'Admin Console – DM-GENIE' : 'Dashboard – DM-GENIE',
      description: 'DM-GENIE workspace.',
      path: cleanPath,
      robots: 'noindex, nofollow',
    }
  }

  return {
    title: 'Page Not Found – DM-GENIE',
    description: 'The requested page could not be found on DM-GENIE.',
    path: cleanPath,
    robots: 'noindex, nofollow',
  }
}

export function applySeo(config: SeoConfig) {
  const canonicalUrl = `${SITE_URL}${config.path === '/' ? '/' : config.path}`
  const robots = config.robots || 'index, follow'
  const ogType = config.ogType || 'website'

  document.title = config.title
  upsertMeta('name', 'description', config.description)
  upsertMeta('name', 'robots', robots)
  if (config.keywords) {
    upsertMeta('name', 'keywords', config.keywords)
  }
  upsertCanonical(canonicalUrl)

  upsertMeta('property', 'og:type', ogType)
  upsertMeta('property', 'og:url', canonicalUrl)
  upsertMeta('property', 'og:title', config.title)
  upsertMeta('property', 'og:description', config.description)
  upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE)

  upsertMeta('name', 'twitter:title', config.title)
  upsertMeta('name', 'twitter:description', config.description)
  upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE)
}

