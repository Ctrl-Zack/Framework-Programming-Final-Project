/** Shown while the app checks the refresh cookie on start-up. */
export function Splash() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-live="polite">
      <p className="font-display text-2xl tracking-widest text-muted uppercase">Loading tape…</p>
    </div>
  );
}
