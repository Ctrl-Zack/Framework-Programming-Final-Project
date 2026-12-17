import { Link, Outlet } from 'react-router';

/** Frame for the login, register, verify and reset pages: brand on top, the form in a card. */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-6 block text-center font-display text-4xl tracking-widest uppercase"
        >
          Ritmo
        </Link>
        {/* F2 adds a slowly rotating tape beside the form here. */}
        <main id="main" className="rounded-xl border border-shelf-line bg-shelf p-6 shadow-xl">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
