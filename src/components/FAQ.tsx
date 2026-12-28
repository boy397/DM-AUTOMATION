'use client'

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { TrustChips } from './TrustChips'
import { MaskedHeadline, Reveal } from '@/components/motion'

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  const faqs = [
    {
      question: 'Is DM-GENIE free?',
      answer: 'Yes! DM-GENIE offers a free plan to get started. You can create automations and start growing your Instagram presence without any credit card required.',
    },
    {
      question: 'Is DM-GENIE safe to use?',
      answer: 'Absolutely. DM-GENIE uses official Meta APIs and follows all Instagram API guidelines. Your account security is our top priority.',
    },
    {
      question: 'How does the DM automation work?',
      answer: 'When someone comments a specific keyword on your post, DM-GENIE automatically sends them a DM with your pre-configured message, link, or offer.',
    },
    {
      question: 'Will this get my account banned?',
      answer: 'No. DM-GENIE uses official Meta APIs and operates We operate within Instagram\'s terms of service.',
    },
    {
      question: 'How quickly can I set it up?',
      answer: 'Setup takes less than 5 minutes. Connect your Instagram account, choose your keywords, set your response, and you\'re live!',
    },
  ]

  return (
    <section id="faq" className="relative py-16 sm:py-20 lg:py-24 bg-background">
      <div className="container mx-auto px-6 sm:px-8 lg:px-12">
        <div className="mb-16 text-center">
          <Reveal><span className="mb-3 block text-xs font-semibold uppercase tracking-[0.16em] text-brand">FAQs</span></Reveal>
          <MaskedHeadline className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
            All Questions{' '}
            <span className="type-accent pr-1">Answered</span>
          </MaskedHeadline>
        </div>

        <div className="max-w-3xl mx-auto space-y-4">
          {faqs.map((faq, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: index * 0.07, ease: [0.22, 1, 0.36, 1] }}
              className={`bg-card clean-border rounded-card overflow-hidden subtle-shadow transition-colors duration-300 ${openIndex === index ? 'border-brand/40' : 'hover:border-brand/25'}`}
            >
              <button
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
                className="w-full px-6 py-5 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="font-semibold text-foreground text-lg">{faq.question}</span>
                <motion.span animate={{ rotate: openIndex === index ? 135 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className={`text-2xl transition-colors ${openIndex === index ? 'text-brand' : 'text-muted-foreground'}`}>+</motion.span>
              </button>
              <AnimatePresence>
                {openIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-5 text-muted-foreground leading-relaxed">{faq.answer}</div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>

        {/* Final CTA */}
        <Reveal className="mx-auto mt-20 max-w-5xl">
          <div className="ink-band overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:rounded-[2.5rem] sm:px-12 sm:py-20">
            <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-40" />
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B3AEFF]">Ready when you are</p>
            <h2 className="mx-auto mt-4 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl">
              Turn every comment into a <span className="font-serif font-normal italic text-[#B3AEFF]">conversation</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/65">
              Set up your first automation in under five minutes. Free to start, no card required.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link to="/signup">
                <motion.button whileTap={{ scale: 0.97 }} className="fx-btn fx-btn-light rounded-full bg-white px-8 py-4 text-sm font-semibold text-ink-deep">
                  Start For Free
                </motion.button>
              </Link>
              <Link to="/pricing">
                <motion.button whileTap={{ scale: 0.97 }} className="fx-btn fx-btn-light rounded-full border border-white/20 bg-white/[0.06] px-8 py-4 text-sm font-semibold text-white backdrop-blur">
                  See Pricing
                </motion.button>
              </Link>
            </div>
            <TrustChips variant="dark" className="mt-8 justify-center" />
          </div>
        </Reveal>
      </div>
    </section>
  )
}
