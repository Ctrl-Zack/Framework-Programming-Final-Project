/** Shown while the app checks the refresh cookie on start-up. */
export function Splash() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-live="polite">
      <p className="text-2xl font-semibold text-muted-foreground">Loading tape…</p>
    </div>
  );
}
