import { BadgeCheck, Heart, Link2, MessageCircle, Radio, Repeat2, UserPlus, Mail, Inbox } from 'lucide-react'
import { MaskedHeadline, Reveal } from '@/components/motion'

// Creators already quoted in Testimonials; the strip is a lighter "who uses it" preview.
const creators = [
  { name: 'Saswati', handle: '@fit.saswati', niche: 'Fitness' },
  { name: 'Manvi', handle: '@manvihiranwal', niche: 'Lifestyle' },
  { name: 'Kushank', handle: '@khushankmathurcuet', niche: 'Education' },
  { name: 'Manoj', handle: '@missionudyog', niche: 'Careers' },
  { name: 'Shruti', handle: '@desi.potatoo', niche: 'Food' },
  { name: 'Dream AI Lab', handle: '@Dreamailab01', niche: 'Tech' },
]

const capabilities = [
  { label: 'Reel comments', icon: MessageCircle },
  { label: 'Post comments', icon: Heart },
  { label: 'Story replies', icon: Repeat2 },
  { label: 'Live automation', icon: Radio },
  { label: 'Inbox starters', icon: Inbox },
  { label: 'Ask for follow', icon: UserPlus },
  { label: 'Link buttons', icon: Link2 },
  { label: 'Lead capture', icon: Mail },
]

// Soft, distinct avatar tints that all sit inside the cobalt family.
const tints = ['from-brand to-[#7C76FF]', 'from-[#5C54FF] to-[#9A95FF]', 'from-[#312BE5] to-[#5C54FF]']

export function CreatorMarquee() {
  return (
    <section aria-label="Creators using DM-GENIE" className="relative overflow-hidden bg-background pb-6 pt-4 sm:pb-10">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <Reveal>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">Loved by creators</p>
        </Reveal>
        <MaskedHeadline className="text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-foreground sm:text-4xl">
          Creators across every niche run on <span className="type-accent pr-1">DM-GENIE</span>
        </MaskedHeadline>
      </div>

      <div className="marquee-mask mt-10">
        <div className="marquee-track [&>*]:mr-4" style={{ ['--marquee-duration' as string]: '42s' }}>
          {[...creators, ...creators].map((c, i) => (
            <div
              key={`${c.handle}-${i}`}
              aria-hidden={i >= creators.length}
              className="flex w-[250px] shrink-0 items-center gap-3 rounded-card border border-border bg-card p-3 pr-4 shadow-rest"
            >
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-base font-semibold text-white ${tints[i % tints.length]}`}>
                {c.name.charAt(0)}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  <span className="truncate">{c.name}</span>
                  <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-brand" />
                </div>
                <div className="truncate text-xs text-ink-muted">{c.handle}</div>
              </div>
              <span className="ml-auto rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">{c.niche}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="marquee-mask mt-4">
        <div className="marquee-track marquee-reverse [&>*]:mr-3" style={{ ['--marquee-duration' as string]: '36s' }}>
          {[...capabilities, ...capabilities].map((cap, i) => {
            const Icon = cap.icon
            return (
              <span
                key={`${cap.label}-${i}`}
                aria-hidden={i >= capabilities.length}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-2 text-sm font-semibold text-ink-muted"
              >
                <Icon className="h-4 w-4 text-brand" />
                {cap.label}
              </span>
            )
          })}
        </div>
      </div>
    </section>
  )
}
