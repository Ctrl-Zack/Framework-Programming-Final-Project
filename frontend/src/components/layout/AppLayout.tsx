import {
  Disc3,
  Home,
  History,
  Library,
  Mail,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import { Dialog } from '@/components/Dialog';
import { Toaster } from '@/components/Toaster';
import { useLogout } from '@/features/auth/useLogout';
import { DeckPanel } from '@/features/player/DeckPanel';
import { PlayerBar } from '@/features/player/PlayerBar';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';

/**
 * The main frame: sidebar navigation, top search bar, page content (or the tape deck), player bar.
 * Laptops get the full sidebar, tablets an icon sidebar, phones a menu button (ADR-072).
 */
export function AppLayout() {
  const deckOpen = useUiStore((s) => s.deckOpen);
  const { pathname } = useLocation();
  // Following a link (sidebar, now-playing title) closes the deck to show the new page.
  useEffect(() => useUiStore.getState().setDeckOpen(false), [pathname]);

  return (
    // dvh: on phones the height follows the browser's toolbars as they show and hide.
    <div className="grid h-dvh grid-rows-[auto_1fr_auto] md:grid-cols-[4.5rem_1fr] lg:grid-cols-[14rem_1fr]">
      <SkipLink />
      <Sidebar />
      <TopBar />
      {/* While the deck is open the page stays mounted (scroll, forms) but hidden and inert. */}
      <main
        id="main"
        // Focusable by script only, for the skip link; it is not a control, so no outline.
        tabIndex={-1}
        inert={deckOpen}
        className={cn(
          'row-start-2 overflow-y-auto p-4 outline-none md:col-start-2 md:p-6',
          deckOpen && 'invisible',
        )}
      >
        <Outlet />
      </main>
      {deckOpen && <DeckPanel />}
      <footer
        aria-label="Player"
        className="sticky bottom-0 border-t border-shelf-line bg-shelf md:col-span-2"
      >
        <PlayerBar />
      </footer>
      <Toaster />
    </div>
  );
}

/**
 * The first Tab stop: jumps past the navigation to the page content. It waits above the top of
 * the window and slides in when focused.
 * Focus moves by script, so the URL keeps no #main.
 */
function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById('main')?.focus();
      }}
      className="fixed top-2 left-2 z-50 -translate-y-[200%] rounded-md bg-accent px-3 py-2 font-semibold text-ink focus:translate-y-0"
    >
      Skip to content
    </a>
  );
}

/** Tablets and up: icons only on tablets, icons and names on laptops. */
function Sidebar() {
  return (
    <nav
      aria-label="Main"
      className="row-span-2 hidden flex-col gap-1 border-r border-shelf-line bg-shelf p-3 md:flex lg:p-4"
    >
      <Link
        to="/"
        aria-label="Ritmo"
        className="mb-6 text-center font-display text-3xl tracking-widest uppercase lg:text-left"
      >
        <span aria-hidden="true" className="lg:hidden">
          R
        </span>
        <span aria-hidden="true" className="hidden lg:inline">
          Ritmo
        </span>
      </Link>
      <NavLinks compact />
    </nav>
  );
}

/**
 * The navigation links, in the sidebar and in the phone menu. `compact` hides the names on
 * tablets (still read by screen readers, and shown as a tooltip); `onNavigate` closes the menu.
 */
function NavLinks({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const user = useAuthStore((s) => s.user);
  const link = { compact, onNavigate };
  return (
    <>
      <SideLink to="/" icon={<Home size={18} />} label="Home" end {...link} />
      <SideLink to="/search" icon={<Search size={18} />} label="Search" {...link} />
      {user && (
        <>
          <SideLink to="/library" icon={<Library size={18} />} label="Library" {...link} />
          <SideLink to="/history" icon={<History size={18} />} label="History" {...link} />
          <InvitesLink {...link} />
        </>
      )}
      {user?.role === 'ARTIST' && (
        <SideLink to="/studio" icon={<SlidersHorizontal size={18} />} label="Studio" {...link} />
      )}
      {user?.role === 'ADMIN' && (
        <SideLink to="/admin" icon={<Shield size={18} />} label="Admin" {...link} />
      )}
    </>
  );
}

type SideLinkProps = {
  to: string;
  icon: ReactNode;
  label: string;
  end?: boolean;
  compact?: boolean;
  onNavigate?: () => void;
  /** A count shown beside the name (on the icon on tablets). */
  badge?: ReactNode;
};

function SideLink({ to, icon, label, end, compact, onNavigate, badge }: SideLinkProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      title={compact ? label : undefined}
      className={({ isActive }) =>
        cn(
          'relative flex items-center gap-3 rounded-md px-3 py-2 hover:bg-ink',
          compact && 'justify-center lg:justify-start',
          isActive && 'bg-ink text-accent',
        )
      }
    >
      {icon}
      <span className={cn(compact && 'sr-only lg:not-sr-only')}>{label}</span>
      {badge}
    </NavLink>
  );
}

/** Phones: a menu button that opens the navigation in a dialog. */
function PhoneMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Menu"
        aria-haspopup="dialog"
        className="rounded-md p-2 hover:bg-shelf md:hidden"
      >
        <Menu size={20} />
      </button>
      <Dialog open={open} onClose={close} title="Ritmo">
        <nav aria-label="Main" className="flex flex-col gap-1">
          <NavLinks onNavigate={close} />
        </nav>
      </Dialog>
    </>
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
    <header className="flex items-center gap-2 border-b border-shelf-line bg-ink px-3 py-3 md:col-start-2 md:gap-4 md:px-6">
      <PhoneMenu />
      <form role="search" onSubmit={onSearch} className="min-w-0 flex-1">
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
      <div className="flex shrink-0 gap-1 md:gap-2">
        <Link to="/login" className="rounded-md px-2 py-2 whitespace-nowrap hover:bg-shelf md:px-3">
          Log in
        </Link>
        <Link
          to="/register"
          className="rounded-md bg-accent px-2 py-2 font-semibold whitespace-nowrap text-ink md:px-3"
        >
          Sign up
        </Link>
      </div>
    );
  }
  return (
    <div className="flex shrink-0 items-center gap-1 md:gap-2">
      {/* The name only where there is room; the settings page shows it too. */}
      <Disc3 size={18} aria-hidden className="hidden text-accent sm:block" />
      <span className="hidden text-sm sm:inline">{user.displayName}</span>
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
function InvitesLink(link: { compact: boolean; onNavigate?: () => void }) {
  const invites = useQuery({ queryKey: queryKeys.invites, queryFn: playlistsApi.invites });
  const count = invites.data?.length ?? 0;
  const badge = count > 0 && (
    <span
      className={cn(
        'ml-auto rounded-full bg-accent px-2 text-xs font-bold text-ink',
        // Icon-only sidebar: on the icon's corner.
        link.compact && 'absolute top-0 right-0 lg:static',
      )}
      aria-label={`${count} pending`}
    >
      {count}
    </span>
  );
  return (
    <SideLink to="/invites" icon={<Mail size={18} />} label="Invites" badge={badge} {...link} />
  );
}
