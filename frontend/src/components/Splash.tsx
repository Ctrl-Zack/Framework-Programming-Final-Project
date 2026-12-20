import { Spinner } from '@/components/ui/spinner';

/** Shown while the app checks the refresh cookie on start-up. */
export function Splash() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-live="polite">
      <p className="flex items-center gap-3 text-2xl font-bold tracking-tight">
        <Spinner className="size-6 text-muted-foreground" aria-hidden="true" />
        Ritmo
        <span className="sr-only">is loading</span>
      </p>
    </div>
  );
}
