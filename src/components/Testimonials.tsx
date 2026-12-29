'use client'

import { MaskedHeadline, Reveal } from '@/components/motion'

export function Testimonials() {
  const testimonials = [
    {
      name: 'Saswati',
      handle: '@fit.saswati',
      text: "I absolutely love DM-GENIE! As a creator, I have used a lot of automated DM services but none of them had a UI as user friendly as DM-GENIE. The amazing customer support is their USP — issues were quickly resolved. I'll happily pay the monthly subscription!",
    },
    {
      name: 'Manvi',
      handle: '@manvihiranwal',
      text: "This platform is genuinely one of the easiest and cleanest I've used. It's super beginner-friendly, smooth to navigate, and everything feels so direct and well-structured. I'd definitely recommend it to anyone looking for a hassle-free automation experience!",
    },
    {
      name: 'Kushank',
      handle: '@khushankmathurcuet',
      text: "Excellent technical support and smooth automation, far better than most other platforms. Using their tool, I gained 6000+ followers in just 20 days. Deliveries to viewers are always timely. 100% recommended!",
    },
    {
      name: 'Manoj',
      handle: '@missionudyog',
      text: "DM-GENIE is a must-have for creators and entrepreneurs. Seriously a game-changer!",
    },
    {
      name: 'Shruti',
      handle: '@desi.potatoo',
      text: "It's one of the best platforms for automating your replies. As a creator, I find the services very helpful because of their easy to use UI and multiple features. Would definitely recommend it to other creators and businesses.",
    },
    {
      name: 'Dream AI Lab',
      handle: '@Dreamailab01',
      text: "I've been using it for 1 month and it's been a game changer for my growth. The interface is simple and easy to setup. The price is also very affordable compared to others. I gained 10k+ followers in just 1 month using DM-GENIE!",
    },
  ]

  return (
    <section id="testimonials" className="relative overflow-hidden py-16 sm:py-20 lg:py-24 bg-muted/45">
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-80" />
      <div className="container relative mx-auto px-6 sm:px-8 lg:px-12">
        <div className="mb-12 text-center">
          <MaskedHeadline className="mb-4 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
            See What Creators Are{' '}
            <span className="type-accent pr-1">Saying</span>
          </MaskedHeadline>
        </div>

      </div>

      <Reveal className="space-y-5">
        {[testimonials.slice(0, 3), testimonials.slice(3)].map((row, rowIndex) => (
          <div key={rowIndex} className="marquee-mask">
            <div
              className={`marquee-track [&>*]:mr-5 ${rowIndex === 1 ? 'marquee-reverse' : ''}`}
              style={{ ['--marquee-duration' as string]: rowIndex === 1 ? '64s' : '56s' }}
            >
              {[...row, ...row, ...row, ...row].map((t, i) => (
                <figure
                  key={`${t.handle}-${i}`}
                  aria-hidden={i >= row.length}
                  className="ring-gradient relative flex w-[320px] shrink-0 flex-col rounded-card border border-transparent bg-card p-6 shadow-rest sm:w-[380px]"
                >
                  <span aria-hidden="true" className="mb-1 h-9 font-serif text-6xl leading-none text-brand/30">&ldquo;</span>
                  <blockquote className="flex-1 text-[15px] leading-relaxed text-foreground/85">{t.text}</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">{t.name.charAt(0)}</span>
                    <span>
                      <span className="block text-sm font-semibold text-foreground">{t.name}</span>
                      <span className="block text-xs text-muted-foreground">{t.handle}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </Reveal>
    </section>
  )
}
