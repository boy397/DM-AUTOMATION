import { ReactNode } from 'react'
import { CheckCircle } from 'lucide-react'

export interface ReviewerTestStep {
  step: string
  icon: ReactNode
  title: string
  detail: string
  permissions?: string[]
  note?: string
}

/**
 * Displays a numbered step in the Meta App Review test walkthrough.
 */
export function TestStepCard({ step, icon, title, detail, permissions, note }: ReviewerTestStep) {
  return (
    <div className="flex gap-6">
      <div className="flex-shrink-0 text-4xl font-semibold text-accent-blue/20 leading-none mt-1 w-12 text-right">
        {step}
      </div>
      <div className="flex-1 pb-8 border-b border-border last:border-0">
        <div className="flex items-center gap-2 text-accent-blue mb-2">
          {icon}
          <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        </div>
        <p className="text-muted-foreground text-sm leading-relaxed mb-3">{detail}</p>
        {permissions && permissions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {permissions.map((permission) => (
              <code
                key={permission}
                className="text-xs bg-accent-blue/10 text-accent-blue px-2 py-1 rounded-control font-mono"
              >
                {permission}
              </code>
            ))}
          </div>
        )}
        {note && (
          <div className="mt-3 flex items-start gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-control">
            <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">{note}</p>
          </div>
        )}
      </div>
    </div>
  )
}

