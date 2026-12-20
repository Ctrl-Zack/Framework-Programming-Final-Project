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
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import { Avatar } from '@/components/Cards';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useLogout } from '@/features/auth/useLogout';
import { Collection } from '@/features/collection/Collection';
import { spring } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth';

/** The round icon buttons of the bar: muted until hovered or active. */
const ICON_BUTTON = 'relative size-10 rounded-full text-muted-foreground hover:text-foreground';

/**
 * The top bar (SHADCN_PLAN S1): the wordmark and Home, the search field in the middle, then
 * invites and the account menu. Under 64rem a Menu button replaces the wordmark; its sheet holds
 * the navigation and Your library.
 */
export function TopBar() {
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  return (
    <header className="flex items-center gap-2 py-2 [grid-area:top] lg:gap-3 lg:px-2">
      <PhoneMenu />
      <Link
        to="/"
        aria-label="Ritmo"
        className="hidden px-2 text-2xl font-bold tracking-tight lg:block"
      >
        <span aria-hidden="true">Ritmo</span>
      </Link>
      <Button
        asChild
        variant="secondary"
        size="icon"
        className={cn(ICON_BUTTON, 'hidden lg:inline-flex')}
      >
        <NavLink
          to="/"
          end
          aria-label="Home"
          title="Home"
          className={({ isActive }) => cn(isActive && 'text-foreground')}
        >
          <Home className="size-5" />
        </NavLink>
      </Button>
      <SearchField />
      {loggedIn ? (
        <div className="flex shrink-0 items-center gap-1">
          <InvitesBell />
          <AccountMenu />
        </div>
      ) : (
        <div className="flex shrink-0 gap-1 lg:gap-2">
          <Button asChild variant="ghost" className="rounded-full px-4">
            <Link to="/login">Log in</Link>
          </Button>
          <Button asChild className="rounded-full px-4">
            <Link to="/register">Sign up</Link>
          </Button>
        </div>
      )}
    </header>
  );
}

function SearchField() {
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
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id="top-search"
          name="q"
          type="search"
          placeholder="Search tracks, albums, artists, mixtapes"
          className="h-10 rounded-full border-transparent bg-secondary pl-10 transition-colors hover:bg-accent focus-visible:bg-accent"
        />
      </div>
    </form>
  );
}

/** Under 64rem: the navigation and Your library in a sheet from the left. */
function PhoneMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Menu"
          className={cn(ICON_BUTTON, 'text-foreground lg:hidden')}
        >
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 gap-0 overflow-y-auto p-2">
        <SheetHeader className="px-2">
          <SheetTitle>Ritmo</SheetTitle>
          <SheetDescription className="sr-only">Navigation and your library</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6">
          <nav aria-label="Main" className="flex flex-col gap-1">
            <NavLinks onNavigate={close} />
          </nav>
          <Collection onNavigate={close} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** The navigation links of the phone menu. */
function NavLinks({ onNavigate }: { onNavigate: () => void }) {
  const user = useAuthStore((s) => s.user);
  const link = { onNavigate };
  return (
    <>
      <MenuLink to="/" icon={<Home />} label="Home" end {...link} />
      <MenuLink to="/search" icon={<Search />} label="Search" {...link} />
      {user && (
        <>
          <MenuLink to="/library" icon={<Library />} label="Library" {...link} />
          <MenuLink to="/history" icon={<History />} label="History" {...link} />
          <MenuLink to="/invites" icon={<Mail />} label="Invites" {...link} />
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
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-md px-3 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-5',
          isActive && 'bg-accent font-semibold text-foreground',
        )
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}

/** Invites with the number of pending ones (ADR-057); the badge pops in when the count changes. */
function InvitesBell() {
  const invites = useQuery({ queryKey: queryKeys.invites, queryFn: playlistsApi.invites });
  const count = invites.data?.length ?? 0;
  const label = count > 0 ? `Invites, ${count} pending` : 'Invites';
  return (
    <Button asChild variant="ghost" size="icon" className={ICON_BUTTON}>
      <NavLink
        to="/invites"
        aria-label={label}
        title={label}
        className={({ isActive }) => cn(isActive && 'text-foreground')}
      >
        <Bell className="size-5" />
        <AnimatePresence>
          {count > 0 && (
            <motion.span
              key={count}
              aria-hidden="true"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={spring}
              className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-primary px-1 text-center text-xs leading-5 font-bold text-primary-foreground tabular-nums"
            >
              {count}
            </motion.span>
          )}
        </AnimatePresence>
      </NavLink>
    </Button>
  );
}

/**
 * The account button and its menu: Library, History, Invites, Studio or Admin, Settings, Log out.
 * shadcn's DropdownMenu: arrow keys move through it, Esc closes it and gives focus back.
 */
function AccountMenu() {
  const user = useAuthStore((s) => s.user)!;
  const logout = useLogout();
  const item = (to: string, icon: ReactNode, label: string) => (
    <DropdownMenuItem asChild>
      <Link to={to}>
        {icon} {label}
      </Link>
    </DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Account" className="size-10 rounded-full">
          <Avatar name={user.displayName} url={user.avatarUrl} className="size-8 text-sm" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate font-semibold">{user.displayName}</p>
          <p className="truncate text-muted-foreground">@{user.username}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {item('/library', <Library />, 'Library')}
        {item('/history', <History />, 'History')}
        {item('/invites', <Mail />, 'Invites')}
        {user.role === 'ARTIST' && item('/studio', <SlidersHorizontal />, 'Studio')}
        {user.role === 'ADMIN' && item('/admin', <Shield />, 'Admin')}
        {item('/settings', <Settings />, 'Settings')}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
