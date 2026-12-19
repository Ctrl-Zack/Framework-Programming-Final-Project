import { Link, Outlet } from 'react-router';
import { Tape } from '@/components/Tape';
import { AppBackdrop } from './AppBackdrop';

/**
 * Frame for the login, register, verify and reset pages: brand on top, the form in a card, and
 * on wide screens a slowly turning tape beside it (a still 2D tape in Lite mode). The same
 * background layer as the app, so the glass buttons refract it (ADR-075).
 */
export function AuthLayout() {
  return (
    <div data-lg-backdrop="#app-backdrop" className="grid min-h-screen place-items-center p-6">
      <AppBackdrop />
      <div className="flex w-full max-w-4xl items-center justify-center gap-12">
        <Tape
          className="hidden w-full max-w-sm lg:block"
          color="#2E86AB"
          style="CLASSIC"
          title="Ritmo"
          artistName="Press play"
          autoRotate
        />
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-6 block text-center text-4xl font-extrabold tracking-tight [font-stretch:80%]"
          >
            Ritmo
          </Link>
          <main id="main" className="glass-raised rounded-3xl p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
