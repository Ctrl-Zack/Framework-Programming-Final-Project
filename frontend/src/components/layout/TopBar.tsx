import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  History,
  Home,
  Library,
  LogOut,
  Mail,
  Menu,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import { GlassLink } from '@/components/glass/GlassLink';
import { Dialog } from '@/components/Dialog';
import { useLogout } from '@/features/auth/useLogout';
import { Collection } from '@/features/collection/Collection';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/auth';

const ICON_BUTTON =
  'relative grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-paper/8 hover:text-paper';

/**
 * The top bar (FRONTEND_ITERATIVE 3): the wordmark and Home, the search pill in the middle, then
 * invites and the account menu. Under 64rem a Menu button replaces the wordmark; its dialog holds
 * the navigation and Your tapes.
 */
export function TopBar() {
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  return (
    <header className="flex items-center gap-2 py-2 [grid-area:top] lg:gap-3 lg:px-2">
      <PhoneMenu />
      <Link
        to="/"
        aria-label="Ritmo"
        className="hidden px-2 text-3xl font-extrabold tracking-tight [font-stretch:80%] lg:block"
      >
        <span aria-hidden="true">Ritmo</span>
      </Link>
      <NavLink
        to="/"
        end
        aria-label="Home"
        title="Home"
        className={({ isActive }) =>
          cn(ICON_BUTTON, 'hidden bg-paper/8 lg:grid', isActive && 'text-paper')
        }
      >
        <Home size={20} />
      </NavLink>
      <SearchPill />
      {loggedIn ? (
        <div className="flex shrink-0 items-center gap-1">
          <InvitesBell />
          <AccountMenu />
        </div>
      ) : (
        <div className="flex shrink-0 gap-1 lg:gap-2">
          <GlassLink to="/login" className="whitespace-nowrap">
            Log in
          </GlassLink>
          <GlassLink to="/register" tone="primary" className="whitespace-nowrap">
            Sign up
          </GlassLink>
        </div>
      )}
    </header>
  );
}

function SearchPill() {
  const navigate = useNavigate();
  const onSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q')?.toString().trim() ?? '';
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };
  return (
    <form role="search" onSubmit={onSearch} className="flex min-w-0 flex-1 justify-center">
      <label htmlFor="top-search" className="sr-only">
        Search tracks, albums, artists and mixtapes
      </label>
      <div className="relative w-full max-w-lg">
        <Search
          size={18}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
        />
        <input
          id="top-search"
          name="q"
          type="search"
          placeholder="Search tracks, albums, artists, mixtapes"
          className="min-h-11 w-full rounded-full border border-paper/12 bg-shelf/70 py-2 pr-4 pl-11 placeholder:text-muted"
        />
      </div>
    </form>
  );
}

/** Under 64rem: the navigation and Your tapes in a dialog. */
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
        className={cn(ICON_BUTTON, 'text-paper lg:hidden')}
      >
        <Menu size={20} />
      </button>
      <Dialog open={open} onClose={close} title="Ritmo">
        <div className="flex flex-col gap-6">
          <nav aria-label="Main" className="flex flex-col gap-1">
            <NavLinks onNavigate={close} />
          </nav>
          <Collection onNavigate={close} />
        </div>
      </Dialog>
    </>
  );
}

/** The navigation links of the phone menu. */
function NavLinks({ onNavigate }: { onNavigate: () => void }) {
  const user = useAuthStore((s) => s.user);
  const link = { onNavigate };
  return (
    <>
      <MenuLink to="/" icon={<Home size={18} />} label="Home" end {...link} />
      <MenuLink to="/search" icon={<Search size={18} />} label="Search" {...link} />
      {user && (
        <>
          <MenuLink to="/library" icon={<Library size={18} />} label="Library" {...link} />
          <MenuLink to="/history" icon={<History size={18} />} label="History" {...link} />
          <MenuLink to="/invites" icon={<Mail size={18} />} label="Invites" {...link} />
        </>
      )}
    </>
  );
}

type MenuLinkProps = {
  to: string;
  icon: ReactNode;
  label: string;
  end?: boolean;
  onNavigate: () => void;
};

function MenuLink({ to, icon, label, end, onNavigate }: MenuLinkProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      // NavLink sets aria-current="page", which glass-row tints.
      className={({ isActive }) =>
        cn(
          'glass-row flex min-h-11 items-center gap-3 px-3 py-2 text-muted hover:text-paper',
          isActive && 'font-semibold text-paper',
        )
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}

/** Invites with the number of pending ones (ADR-057); refreshed when the window gets focus. */
function InvitesBell() {
  const invites = useQuery({ queryKey: queryKeys.invites, queryFn: playlistsApi.invites });
  const count = invites.data?.length ?? 0;
  const label = count > 0 ? `Invites, ${count} pending` : 'Invites';
  return (
    <NavLink
      to="/invites"
      aria-label={label}
      title={label}
      className={({ isActive }) => cn(ICON_BUTTON, isActive && 'text-paper')}
    >
      <Bell size={20} />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 min-w-5 rounded-full bg-paper px-1 text-center text-xs font-bold text-ink tabular-nums"
        >
          {count}
        </span>
      )}
    </NavLink>
  );
}

/**
 * The account button and its menu: Library, History, Invites, Studio or Admin, Settings, Log out.
 * A disclosure (a button that shows a list of links), so Tab moves through it as usual. Esc,
 * a click outside or following a link closes it.
 */
function AccountMenu() {
  const user = useAuthStore((s) => s.user)!;
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    // Pointer or focus moving outside the menu closes it.
    const onOutside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('focusin', onOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('focusin', onOutside);
    };
  }, [open]);

  const close = () => setOpen(false);
  const item = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-paper/8';
  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Account"
        aria-expanded={open}
        aria-controls={menuId}
        className="grid size-11 place-items-center rounded-full hover:bg-paper/8"
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="size-8 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-full bg-accent font-bold text-ink"
          >
            {user.displayName.charAt(0).toUpperCase()}
          </span>
        )}
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute top-full right-0 z-40 mt-2 w-64 glass-float rounded-2xl p-2"
        >
          <p className="truncate px-3 pt-1 font-semibold">{user.displayName}</p>
          <p className="mb-2 truncate px-3 text-sm text-muted">@{user.username}</p>
          <nav aria-label="Account" className="flex flex-col">
            <Link to="/library" onClick={close} className={item}>
              <Library size={18} aria-hidden /> Library
            </Link>
            <Link to="/history" onClick={close} className={item}>
              <History size={18} aria-hidden /> History
            </Link>
            <Link to="/invites" onClick={close} className={item}>
              <Mail size={18} aria-hidden /> Invites
            </Link>
            {user.role === 'ARTIST' && (
              <Link to="/studio" onClick={close} className={item}>
                <SlidersHorizontal size={18} aria-hidden /> Studio
              </Link>
            )}
            {user.role === 'ADMIN' && (
              <Link to="/admin" onClick={close} className={item}>
                <Shield size={18} aria-hidden /> Admin
              </Link>
            )}
            <Link to="/settings" onClick={close} className={item}>
              <Settings size={18} aria-hidden /> Settings
            </Link>
          </nav>
          <div className="my-1 border-t border-paper/10" />
          <button type="button" onClick={logout} className={item}>
            <LogOut size={18} aria-hidden /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
