import { useAuthStore } from '@/stores/auth';

/** Home: new releases, trending and genres come in F1. */
export function HomePage() {
  const user = useAuthStore((s) => s.user);
  return (
    <section>
      <h1 className="text-4xl">
        {user ? `Welcome back, ${user.displayName}` : 'Welcome to Ritmo'}
      </h1>
      <p className="mt-2 font-hand text-2xl text-muted">press play, flip the tape.</p>
      {user && !user.emailVerified && (
        <p className="mt-4 rounded-md border border-warn/60 bg-warn/10 px-3 py-2 text-sm">
          Your email is not verified yet. Open the link we emailed you.
        </p>
      )}
    </section>
  );
}
