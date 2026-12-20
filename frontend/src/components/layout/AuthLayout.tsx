import { Link, Outlet } from 'react-router';

/**
 * Frame for the login, register, verify and reset pages (SHADCN_PLAN S1): the wordmark on top
 * and the form in one card, centred on the frame colour.
 */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 block text-center text-4xl font-bold tracking-tight">
          Ritmo
        </Link>
        <main id="main" className="rounded-xl border bg-card p-6 shadow-xl shadow-black/30">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
