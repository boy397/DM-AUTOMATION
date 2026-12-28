'use client'

import { MaskedHeadline, Stagger, StaggerItem } from '@/components/motion'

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
        <div className="mb-16 text-center">
          <MaskedHeadline className="mb-4 text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
            See What Creators Are{' '}
            <span className="type-accent pr-1">Saying</span>
          </MaskedHeadline>
        </div>

        <Stagger stagger={0.1} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {testimonials.map((t) => (
            <StaggerItem key={t.handle} hoverLift className="h-full">
            <div className="ring-gradient relative h-full overflow-hidden rounded-card border border-transparent bg-card p-6 subtle-shadow transition-shadow duration-300 hover:elevated-shadow">
              <span aria-hidden="true" className="pointer-events-none absolute right-5 top-4 h-12 font-serif text-[96px] leading-[0.9] text-brand/15">&ldquo;</span>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-brand rounded-full flex items-center justify-center text-white font-semibold">
                  {t.name.charAt(0)}
                </div>
                <div>
                  <div className="font-semibold text-foreground">{t.name}</div>
                  <div className="text-muted-foreground text-sm">{t.handle}</div>
                </div>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">{t.text}</p>
            </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  )
}
