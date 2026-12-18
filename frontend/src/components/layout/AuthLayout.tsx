import { Link, Outlet } from 'react-router';
import { Tape } from '@/components/Tape';

/**
 * Frame for the login, register, verify and reset pages: brand on top, the form in a card, and
 * on wide screens a slowly turning tape beside it (a still 2D tape in Lite mode).
 */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="flex w-full max-w-4xl items-center justify-center gap-12">
        <Tape
          className="hidden w-full max-w-sm lg:block"
          color="#e4572e"
          style="CLASSIC"
          title="Ritmo"
          artistName="Press play"
          autoRotate
        />
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-6 block text-center font-display text-4xl tracking-widest uppercase"
          >
            Ritmo
          </Link>
          <main id="main" className="rounded-xl border border-shelf-line bg-shelf p-6 shadow-xl">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
