import { CircleAlert, LoaderCircle } from 'lucide-react';
import { Button } from './ui/button';

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/20 bg-card p-4 text-sm"
    >
      <CircleAlert
        className="size-5 shrink-0 text-destructive"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-lg bg-muted motion-safe:animate-pulse ${className ?? ''}`}
    />
  );
}

export function LoadingScreen() {
  return (
    <div
      role="status"
      className="grid min-h-dvh place-content-center text-muted-foreground"
    >
      <div className="flex items-center gap-3">
        <LoaderCircle className="size-5 motion-safe:animate-spin" /> Loading
        Sweety…
      </div>
    </div>
  );
}
