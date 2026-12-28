'use client'

import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'

export function TrustSection() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] })
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1])
  const y = useTransform(scrollYProgress, [0, 1], [60, 0])
  const opacity = useTransform(scrollYProgress, [0, 0.4], [0, 1])

  return (
    <section ref={ref} className="relative overflow-hidden bg-background py-14 sm:py-16 lg:py-20" aria-label="Meta Tech Provider trust section">
      <div className="container relative mx-auto px-4 sm:px-8 lg:px-12">
        <motion.div
          style={{ scale, y, opacity }}
          className="relative mx-auto w-full max-w-[1180px] will-change-transform"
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
