import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

interface BannerProps {
  children: ReactNode;
  className?: string;
}

export function ErrorBanner({ children, className = '' }: BannerProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-400/50 bg-rose-950/50 px-4 py-3 text-xs text-rose-100 ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export function WarningBanner({ children, className = '' }: BannerProps) {
  return (
    <div
      role="status"
      className={`rounded-xl border border-amber-400/50 bg-amber-950/35 px-4 py-3 text-xs text-amber-100 flex items-start gap-2.5 ${className}`.trim()}
    >
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function SuccessBanner({ children, className = '' }: BannerProps) {
  return (
    <div
      role="status"
      className={`rounded-xl border border-emerald-400/50 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-100 flex items-center gap-2 ${className}`.trim()}
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function ModuleSkeleton() {
  return (
    <div role="status" aria-label="Loading workspace module" className="space-y-6 animate-pulse">
      <div className="surface-card-accent rounded-2xl p-6 sm:p-7 space-y-3">
        <div className="h-3 w-40 rounded bg-slate-800" />
        <div className="h-7 w-72 max-w-full rounded bg-slate-800" />
        <div className="h-4 w-96 max-w-full rounded bg-slate-800/80" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl h-28 bg-slate-900/60" />
        <div className="surface-card rounded-2xl h-28 bg-slate-900/60" />
        <div className="surface-card rounded-2xl h-28 bg-slate-900/60" />
      </div>
      <div className="surface-card rounded-2xl h-64 bg-slate-900/60" />
    </div>
  );
}
