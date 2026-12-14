export interface ReviewerPermission {
  permission: string
  reason: string
  status?: 'approved' | 'pending'
}

/**
 * Displays a single Meta API permission and its App Review justification.
 */
export function PermissionCard({ permission, reason }: ReviewerPermission) {
  return (
    <div className="flex items-start gap-4 p-4 bg-card border border-border rounded-control">
      <div className="flex-shrink-0 w-2 h-2 rounded-full bg-accent-blue mt-2" />
      <div>
        <code className="text-accent-blue font-mono text-sm font-semibold">{permission}</code>
        <p className="text-muted-foreground text-sm mt-1 leading-relaxed">{reason}</p>
      </div>
    </div>
  )
}

