import { AlertTriangle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/BrandMark";

type LoadingCardProps = {
  title?: string;
  subtitle?: string;
  detail?: string;
  className?: string;
};

function DMGenieLoadingMark() {
  return (
    <div className="relative mx-auto flex h-16 w-16 items-center justify-center" aria-hidden="true">
      <div className="absolute inset-0 rounded-card border border-brand/20 bg-brand-soft" />
      <div className="absolute inset-[-6px] rounded-card border-2 border-brand/15 border-t-brand animate-spin" />
      <BrandMark size={36} className="relative" />
    </div>
  );
}

export function LoadingCard({
  title = "Loading DM-GENIE",
  subtitle = "Preparing your Instagram automation workspace...",
  detail,
  className,
}: LoadingCardProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[420px] rounded-card border border-border bg-card px-8 py-9 text-center shadow-overlay",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <DMGenieLoadingMark />
      <div className="mt-6">
        <p className="text-sm font-extrabold uppercase tracking-[0.24em] text-brand">DM-GENIE</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-foreground">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">{subtitle}</p>
        {detail ? (
          <p className="mt-4 rounded-full border border-border bg-secondary/70 px-4 py-2 text-xs font-bold text-ink-muted">
            {detail}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function LoadingScreen(props: LoadingCardProps) {
  return (
    <div className="fixed inset-0 z-[100] flex min-h-screen items-center justify-center overflow-hidden bg-background px-5 text-foreground">
      <div className="relative flex w-full justify-center">
        <LoadingCard {...props} />
      </div>
    </div>
  );
}

type SkeletonCardProps = {
  className?: string;
  rows?: number;
  showIcon?: boolean;
};

export function SkeletonCard({ className, rows = 3, showIcon = false }: SkeletonCardProps) {
  return (
    <div className={cn("rounded-card border border-border bg-card p-5 shadow-raised", className)}>
      <div className="flex items-start gap-3">
        {showIcon ? <div className="dmgenie-shimmer h-11 w-11 rounded-card" /> : null}
        <div className="flex-1 space-y-3">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className={cn(
                "dmgenie-shimmer h-3 rounded-full",
                index === 0 && "w-2/3",
                index === 1 && "w-full",
                index >= 2 && "w-1/2",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

type ErrorStateProps = {
  title?: string;
  text?: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
};

export function ErrorState({
  title = "Something went wrong",
  text = "We couldn’t load your dashboard. Please refresh or try again.",
  retryLabel = "Retry",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div className={cn("flex min-h-screen items-center justify-center bg-background px-5 text-foreground", className)}>
      <div className="w-full max-w-[440px] rounded-card border border-red-500/20 bg-card p-8 text-center shadow-overlay">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-red-500/10 text-red-500">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-foreground">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">{text}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="fx-btn mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            <RefreshCw className="h-4 w-4" />
            {retryLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
