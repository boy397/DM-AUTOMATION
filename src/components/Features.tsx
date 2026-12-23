'use client'

import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BrandMark } from '@/components/BrandMark'
import { TrustChips } from './TrustChips'

export function Features() {
  const features = [
    {
      id: 'comment',
      title: 'Comment Automation',
      description: 'Reply to comments and send a DM to engage your followers.',
      image: '/brand-assets/features/comment-automation.webp',
    },
    {
      id: 'story',
      title: 'Story Automation',
      description: 'Auto respond to story replies and reactions.',
      image: '/brand-assets/features/story-automation.webp',
    },
    {
      id: 'live',
      title: 'Live Automation',
      description: 'Send a message to followers who are active during lives.',
      image: '/brand-assets/features/live-automation.webp',
    },
    {
      id: 'dm',
      title: 'DM Automation',
      description: 'Automatically reply to the followers who message you.',
      image: '/brand-assets/features/dm-automation.webp',
    },
    {
      id: 'follow',
      title: 'Ask For Follow',
      description: 'Ask users to follow you before sending the message.',
      image: '/brand-assets/features/ask-follow.webp',
    },
    {
      id: 'retrigger',
      title: 'Re-trigger',
      description: 'Re-trigger automations for old posts and never lose customers.',
      image: '/brand-assets/features/retrigger.webp',
    },
    {
      id: 'collect',
      title: 'Collect User Data',
      description: 'Create your email list to re-target your audience.',
      image: '/brand-assets/features/collect-user-data.webp',
    },
    {
      id: 'ai',
      title: 'AI Replies Coming Soon',
      description: 'Convert more users with the help of AI.',
      comingSoon: true,
    },
  ]

  return (
    <section id="features" className="relative overflow-hidden bg-slate-950 py-16 text-white sm:py-20 lg:py-24">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_25%_0%,rgba(49,43,229,0.28),transparent_70%),radial-gradient(ellipse_50%_40%_at_80%_10%,rgba(6,182,212,0.18),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.065] [background-image:linear-gradient(rgba(255,255,255,0.9)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:46px_46px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_76%)]" />
      <div className="container relative mx-auto px-6 sm:px-8 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="relative mx-auto mb-16 max-w-5xl text-center sm:mb-18 lg:mb-20"
        >
          <div className="relative mb-6 inline-flex items-center gap-3 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-indigo-200 shadow-raised backdrop-blur-xl">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
            All the features you need
          </div>
          <h2 className="relative mx-auto max-w-5xl text-balance text-4xl font-black leading-[0.96] tracking-tight text-white sm:text-5xl lg:text-7xl">
            Unlock the Full Power of{' '}
            <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
              Instagram
            </span>
          </h2>
          <p className="relative mx-auto mt-6 max-w-2xl text-lg font-medium leading-relaxed text-white/62">
            Automate comments, stories, live replies, follow gates, re-triggers, and lead capture from one polished workspace.
          </p>
          <div className="relative mx-auto mt-8 h-px max-w-2xl bg-gradient-to-r from-transparent via-cyan-400/45 to-transparent" />

        </motion.div>

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 lg:gap-7">
          {features.map((feature, index) => {
            return (
              <motion.div
                key={feature.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.45, delay: index * 0.05 }}
                whileHover={{ y: -5 }}
                className="group relative overflow-hidden rounded-panel border border-white/[0.11] bg-white/[0.06] p-2 shadow-overlay backdrop-blur-xl transition-all duration-300 hover:border-cyan-400/45 hover:bg-white/[0.09] hover:shadow-[0_16px_44px_-12px_rgba(6,182,212,0.28)]"
              >
                <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/50 to-transparent" />
                <div className="relative aspect-[1.42] overflow-hidden rounded-card bg-white">
                  {feature.image ? (
                    <img
                      src={feature.image}
                      alt={`${feature.title} preview`}
                      className="h-full w-full object-cover transition-transform duration-500"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white text-slate-900">
                      <div className="flex items-center gap-3 rounded-card border border-slate-200 bg-white px-5 py-4 shadow-rest">
                        <BrandMark size={32} />
                        <div className="text-2xl font-black tracking-tight">DM-GENIE AI</div>
                      </div>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/18 via-transparent to-white/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                </div>
                <div className="min-h-[184px] px-4 pb-5 pt-5 sm:px-5 sm:pb-6">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <h3 className="text-xl font-black tracking-tight text-white">{feature.title}</h3>
                    {feature.comingSoon && (
                      <span className="rounded-full border border-[#f1bd51]/20 bg-[#f1bd51]/12 px-2.5 py-1 text-[10px] font-black uppercase text-[#f1bd51]">Coming Soon</span>
                    )}
                  </div>
                  <p className="text-sm font-medium leading-relaxed text-white/60">{feature.description}</p>
                </div>
              </motion.div>
            )
          })}
        </div>

        <div className="mt-14 text-center">
          <Link to="/signup">
            <motion.button whileTap={{ scale: 0.97 }} className="rounded-control bg-white px-9 py-4 text-lg font-black text-brand shadow-raised transition-all hover:bg-white">
              Start For Free
            </motion.button>
          </Link>
          <TrustChips variant="dark" className="mt-6 justify-center" />
        </div>
      </div>
    </section>
  )
}
