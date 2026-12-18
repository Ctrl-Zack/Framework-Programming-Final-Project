import {
  Disc3,
  Home,
  History,
  Library,
  Mail,
  LogOut,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { useEffect, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import { Toaster } from '@/components/Toaster';
import { useLogout } from '@/features/auth/useLogout';
import { DeckPanel } from '@/features/player/DeckPanel';
import { PlayerBar } from '@/features/player/PlayerBar';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';

/** The main frame: sidebar navigation, top search bar, page content (or the tape deck), player bar. */
export function AppLayout() {
  const deckOpen = useUiStore((s) => s.deckOpen);
  const { pathname } = useLocation();
  // Following a link (sidebar, now-playing title) closes the deck to show the new page.
  useEffect(() => useUiStore.getState().setDeckOpen(false), [pathname]);

  return (
    <div className="grid h-screen grid-cols-[14rem_1fr] grid-rows-[auto_1fr_auto]">
      <Sidebar />
      <TopBar />
      {/* While the deck is open the page stays mounted (scroll, forms) but hidden and inert. */}
      <main
        id="main"
        inert={deckOpen}
        className={cn('col-start-2 row-start-2 overflow-y-auto p-6', deckOpen && 'invisible')}
      >
        <Outlet />
      </main>
      {deckOpen && <DeckPanel />}
      <footer
        aria-label="Player"
        className="sticky bottom-0 col-span-2 border-t border-shelf-line bg-shelf"
      >
        <PlayerBar />
      </footer>
      <Toaster />
    </div>
  );
}

function Sidebar() {
  const user = useAuthStore((s) => s.user);
  return (
    <nav
      aria-label="Main"
      className="row-span-2 flex flex-col gap-1 border-r border-shelf-line bg-shelf p-4"
    >
      <Link to="/" className="mb-6 font-display text-3xl tracking-widest uppercase">
        Ritmo
      </Link>
      <SideLink to="/" icon={<Home size={18} />} end>
        Home
      </SideLink>
      <SideLink to="/search" icon={<Search size={18} />}>
        Search
      </SideLink>
      {user && (
        <>
          <SideLink to="/library" icon={<Library size={18} />}>
            Library
          </SideLink>
          <SideLink to="/history" icon={<History size={18} />}>
            History
          </SideLink>
          <InvitesLink />
        </>
      )}
      {user?.role === 'ARTIST' && (
        <SideLink to="/studio" icon={<SlidersHorizontal size={18} />}>
          Studio
        </SideLink>
      )}
      {user?.role === 'ADMIN' && (
        <SideLink to="/admin" icon={<Shield size={18} />}>
          Admin
        </SideLink>
      )}
    </nav>
  );
}

function SideLink({
  to,
  icon,
  end,
  children,
}: {
  to: string;
  icon: ReactNode;
  end?: boolean;
  children: ReactNode;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-md px-3 py-2 hover:bg-ink',
          isActive && 'bg-ink text-accent',
        )
      }
    >
      {icon}
      {children}
    </NavLink>
  );
}

function TopBar() {
  const navigate = useNavigate();
  const onSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q')?.toString().trim() ?? '';
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };
  return (
    // Opaque, so a 3D tape scrolling up under it stays hidden (the canvas is behind the page).
    <header className="col-start-2 flex items-center gap-4 border-b border-shelf-line bg-ink px-6 py-3">
      <form role="search" onSubmit={onSearch} className="flex-1">
        <label htmlFor="top-search" className="sr-only">
          Search tracks, albums, artists and mixtapes
        </label>
        <input
          id="top-search"
          name="q"
          type="search"
          placeholder="Search tracks, albums, artists, mixtapes"
          className="w-full max-w-lg rounded-full border border-shelf-line bg-shelf px-4 py-2 placeholder:text-muted"
        />
      </form>
      <AccountMenu />
    </header>
  );
}

function AccountMenu() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  if (!user) {
    return (
      <div className="flex gap-2">
        <Link to="/login" className="rounded-md px-3 py-2 hover:bg-shelf">
          Log in
        </Link>
        <Link to="/register" className="rounded-md bg-accent px-3 py-2 font-semibold text-ink">
          Sign up
        </Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Disc3 size={18} aria-hidden className="text-accent" />
      <span className="text-sm">{user.displayName}</span>
      <Link to="/settings" className="rounded-md p-2 hover:bg-shelf" aria-label="Settings">
        <Settings size={18} />
      </Link>
      <button
        type="button"
        onClick={logout}
        className="rounded-md p-2 hover:bg-shelf"
        aria-label="Log out"
      >
        <LogOut size={18} />
      </button>
    </div>
  );
}

/** Invites with the number of pending ones (ADR-057); refreshed when the window gets focus. */
function InvitesLink() {
  const invites = useQuery({ queryKey: queryKeys.invites, queryFn: playlistsApi.invites });
  const count = invites.data?.length ?? 0;
  return (
    <SideLink to="/invites" icon={<Mail size={18} />}>
      Invites
      {count > 0 && (
        <span
          className="ml-auto rounded-full bg-accent px-2 text-xs font-bold text-ink"
          aria-label={`${count} pending`}
        >
          {count}
        </span>
      )}
    </SideLink>
  );
}
