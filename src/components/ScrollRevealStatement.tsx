'use client'

import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'

interface WordToken {
  text: string
  highlight?: boolean
}

const STATEMENT_WORDS: WordToken[] = [
  { text: 'Help' },
  { text: 'your' },
  { text: 'followers' },
  { text: 'discover' },
  { text: 'your' },
  { text: 'best' },
  { text: 'links' },
  { text: 'and' },
  { text: 'convert', highlight: true },
  { text: 'comments', highlight: true },
  { text: 'into', highlight: true },
  { text: 'DMs', highlight: true },
  { text: 'automatically.', highlight: true },
  { text: 'With' },
  { text: 'DM-GENIE,' },
  { text: 'you' },
  { text: 'can' },
  { text: 'grow' },
  { text: 'your' },
  { text: 'reach,' },
  { text: 'capture' },
  { text: 'warm' },
  { text: 'leads,' },
  { text: 'and' },
  { text: 'effortlessly' },
  { text: 'manage' },
  { text: 'every' },
  { text: 'flow' },
  { text: 'from' },
  { text: 'one' },
  { text: 'workspace.' },
]

function RevealWord({
  word,
  highlight,
  progress,
  range,
}: {
  word: string
  highlight?: boolean
  progress: MotionValue<number>
  range: [number, number]
}) {
  // Opacity + translate only: these stay on the compositor. A per-word filter: blur() here
  // repainted all 31 words on every scroll frame and made scrolling stutter.
  const opacity = useTransform(progress, range, [0.18, 1])
  const y = useTransform(progress, range, [10, 0])

  return (
    <span className="relative mr-[0.26em] inline-block">
      <motion.span
        style={{ opacity, y }}
        className={`inline-block ${highlight ? 'font-serif italic font-normal text-[#B3AEFF]' : 'text-white'}`}
      >
        {word}
      </motion.span>
    </span>
  )
}

export function ScrollRevealStatement() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.82', 'end 0.42'],
  })

  const total = STATEMENT_WORDS.length

  return (
    <section ref={containerRef} className="bg-background px-3 py-10 sm:px-6 sm:py-14">
      <div className="ink-band mx-auto max-w-[1320px] overflow-hidden rounded-[2rem] px-6 py-20 text-center sm:rounded-[2.75rem] sm:px-8 sm:py-28 lg:py-32">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-40" />
        <div className="mx-auto max-w-4xl">
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white/70 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-[#B3AEFF]" />
          Your launchpad to creator growth
        </p>

        <h2 className="text-balance text-2xl font-semibold leading-[1.32] tracking-[-0.025em] sm:text-4xl lg:text-[2.65rem]">
          {STATEMENT_WORDS.map((item, idx) => {
            const start = idx / total
            const end = Math.min(1, start + 1.8 / total)
            return (
              <RevealWord
                key={`${item.text}-${idx}`}
                word={item.text}
                highlight={item.highlight}
                progress={scrollYProgress}
                range={[start, end]}
              />
            )
          })}
        </h2>
        </div>
      </div>
    </section>
  )
}

