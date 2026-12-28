'use client'

import { motion } from 'framer-motion'
import { EASE_OUT } from '@/components/motion'

// Plays once as it enters view. It used to scale with scroll position, which re-rasterised
// this large image on every scroll frame and made the page hitch here.
export function TrustSection() {
  return (
    <section className="relative overflow-hidden bg-background py-14 sm:py-16 lg:py-20" aria-label="Meta Tech Provider trust section">
      <div className="container relative mx-auto px-4 sm:px-8 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: EASE_OUT }}
          className="relative mx-auto w-full max-w-[1180px]"
        >
          <img
            src="/brand-assets/meta-tech-provider-section.webp"
            alt="Safe and compliant Meta Tech Provider section for official Instagram API automation"
            width={1400}
            height={874}
            className="block h-auto w-full rounded-panel object-contain shadow-overlay sm:rounded-[2.5rem] lg:rounded-[3rem]"
            loading="lazy"
            decoding="async"
          />
        </motion.div>
      </div>
    </section>
  )
}
