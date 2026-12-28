import type { ReactNode } from 'react'

/**
 * Aesthetic iPhone-style frame on a soft studio stage (#F4F5FF / dark slate)
 * for showcasing Instagram DM automation flows without people photos.
 */
export function AestheticPhoneFrame({
  children,
  stageClassName = '',
  phoneHeightClass = 'h-[420px] sm:h-[460px]',
}: {
  children: ReactNode
  stageClassName?: string
  phoneHeightClass?: string
}) {
  return (
    <div
      className={`relative flex items-end justify-center overflow-hidden rounded-[2rem] border border-border/60 bg-gradient-to-b from-[#F4F5FF] via-[#EEF0FF] to-[#E6E9FF] px-6 pt-8 dark:from-[#161826] dark:via-[#141624] dark:to-[#111320] ${stageClassName}`}
    >
      {/* Subtle studio rim light */}
      <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-80 dark:via-white/20" />

      {/* Sleek iPhone Bezel */}
      <div
        className={`relative w-full max-w-[265px] overflow-hidden rounded-t-[2.4rem] border-x-[7px] border-t-[7px] border-zinc-900 bg-white shadow-[0_24px_60px_-15px_rgba(17,18,22,0.28)] dark:border-zinc-800 dark:bg-zinc-950 ${phoneHeightClass}`}
      >
        {/* Status Bar + Dynamic Island */}
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <span className="text-[10px] font-semibold text-zinc-900 dark:text-zinc-200">9:41</span>
          <div className="h-4 w-16 rounded-full bg-zinc-950 dark:bg-zinc-800" />
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-2.5 rounded-sm bg-zinc-900/80 dark:bg-zinc-300/80" />
          </div>
        </div>

        {/* Screen Content */}
        <div className="h-full px-3.5 pb-6 pt-1">{children}</div>
      </div>
    </div>
  )
}

