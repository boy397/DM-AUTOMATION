'use client'

import { Fragment } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Mail, MousePointerClick, Send } from 'lucide-react'

export function HowItWorks() {
  const steps = [
    { number: '1', title: 'Choose Trigger', description: 'Choose which keywords activate your automation.', icon: MousePointerClick },
    { number: '2', title: 'Automate Response', description: 'Set up custom responses with links and offers to share.', icon: Mail },
    { number: '3', title: 'Go Viral', description: 'Let automations do the work while you focus on creating.', icon: Send },
  ]

  return (
    <section id="how-it-works" className="relative bg-muted py-16 sm:py-20 lg:py-24">
      <div className="container mx-auto px-6 sm:px-8 lg:px-12">
        <div className="mb-16 text-center">
          <div className="mb-5 text-sm font-black uppercase tracking-[0.18em] text-brand">How it works</div>
          <h2 className="text-4xl font-black leading-tight text-foreground sm:text-5xl lg:text-6xl">
            3 Easy Steps, <span className="brand-gradient-text">Unlimited</span> Possibilities
          </h2>
        </div>

        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-center">
          {steps.map((step, index) => {
            const Icon = step.icon

            return (
              <Fragment key={step.number}>
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.12 }}
                  viewport={{ once: true }}
                  className="text-center"
                >
                  <div className="mb-7 inline-flex rounded-control bg-gradient-to-r from-brand via-accent-violet to-accent-cyan px-4 py-1.5 text-sm font-black uppercase tracking-wide text-white shadow-rest">
                    Step {step.number}
                  </div>
                  <div className="mx-auto mb-7 flex h-16 w-16 items-center justify-center rounded-card border border-brand/15 bg-gradient-to-br from-brand/10 via-accent-violet/10 to-accent-cyan/10 text-brand">
                    <Icon className="h-9 w-9 stroke-[1.8]" />
                  </div>
                  <h3 className="mb-4 text-3xl font-black text-foreground">{step.title}</h3>
                  <p className="mx-auto max-w-xs text-lg leading-relaxed text-muted-foreground">{step.description}</p>
                </motion.div>

                {index < steps.length - 1 && (
                  <ArrowRight aria-hidden="true" className="hidden h-8 w-8 shrink-0 text-slate-300 md:block" />
                )}
              </Fragment>
            )
          })}
        </div>
      </div>
    </section>
  )
}
