import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { adminApi, type UserFilters } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { AdminUser, Role } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/Cards';
import { Modal } from '@/components/Modal';
import { FormAlert } from '@/components/FormAlert';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { formatDate } from '@/lib/format';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/lib/toast';

const ROLES: Role[] = ['LISTENER', 'ARTIST', 'ADMIN'];
const field = 'rounded-xl border border-input bg-input/30 px-2 py-1';

/** Users with search and filters; suspend and unsuspend (US-08). */
export function UsersPage() {
  const [url, setUrl] = useSearchParams();
  const filters: UserFilters = {
    q: url.get('q') || undefined,
    role: ROLES.find((r) => r === url.get('role')),
    suspended:
      url.get('suspended') === 'true' ? true : url.get('suspended') === 'false' ? false : undefined,
  };
  const page = Math.max(1, Number(url.get('page')) || 1);
  const [changing, setChanging] = useState<AdminUser | null>(null);
  const users = useQuery({
    queryKey: queryKeys.adminUsers(filters, page),
    queryFn: () => adminApi.users(filters, page),
    placeholderData: keepPreviousData,
  });

  const write = (next: UserFilters & { page?: number }) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next))
      if (v !== undefined && v !== '') params.set(k, String(v));
    setUrl(params);
  };
  const apply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const suspended = String(d.get('suspended') ?? '');
    write({
      q: String(d.get('q') ?? '').trim() || undefined,
      role: (String(d.get('role') ?? '') || undefined) as Role | undefined,
      suspended: suspended === '' ? undefined : suspended === 'true',
    });
  };

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl">Users</h1>
      <form
        key={url.toString()}
        onSubmit={apply}
        aria-label="User filters"
        className="flex flex-wrap items-end gap-3 text-sm"
      >
        <label className="flex flex-col gap-1">
          Search
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Name, username or email"
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1">
          Role
          <select name="role" defaultValue={filters.role ?? ''} className={field}>
            <option value="">Any</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          State
          <select
            name="suspended"
            defaultValue={filters.suspended === undefined ? '' : String(filters.suspended)}
            className={field}
          >
            <option value="">Any</option>
            <option value="false">Active</option>
            <option value="true">Suspended</option>
          </select>
        </label>
        <Button type="submit">Filter</Button>
        <Button type="button" variant="secondary" onClick={() => setUrl({})}>
          Clear
        </Button>
      </form>
      <QueryState
        isPending={users.isPending}
        error={users.error}
        what="users"
        skeleton={<TableSkeleton />}
      />
      {users.data?.meta.total === 0 && <p className="text-muted-foreground">No users match.</p>}
      <ul className="flex flex-col">
        {users.data?.data.map((u) => (
          <UserRow key={u.id} user={u} onChange={() => setChanging(u)} />
        ))}
      </ul>
      {users.data && (
        <Pagination
          page={users.data.meta.page}
          totalPages={users.data.meta.totalPages}
          onPage={(p) => write({ ...filters, page: p })}
        />
      )}
      <SuspendDialog user={changing} onClose={() => setChanging(null)} />
    </section>
  );
}

function UserRow({ user, onChange }: { user: AdminUser; onChange: () => void }) {
  const me = useAuthStore((s) => s.user?.id);
  return (
    <li className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 rounded-md transition-colors hover:bg-accent/60 px-2 py-2 text-sm">
      <Avatar name={user.displayName} url={user.avatarUrl} className="size-9 text-sm" />
      <div className="min-w-0">
        <p className="truncate font-medium">
          {user.displayName} <span className="text-muted-foreground">@{user.username}</span>
          {user.suspended && (
            <span className="ml-2 rounded-full border border-destructive px-2 text-xs text-destructive">
              suspended
            </span>
          )}
        </p>
        {/* Separate items, not a dot-joined string (audit F9). */}
        <ul className="flex flex-wrap gap-x-3 text-muted-foreground">
          <li className="truncate">{user.email}</li>
          <li className="first-letter:uppercase">{user.role.toLowerCase()}</li>
          <li>{user.emailVerified ? 'Verified' : 'Not verified'}</li>
          <li>Joined {formatDate(user.createdAt.slice(0, 10))}</li>
        </ul>
      </div>
      {/* Admins cannot suspend themselves (the API answers 409). */}
      {user.id === me ? (
        <span className="text-xs text-muted-foreground">you</span>
      ) : (
        <Button
          variant="secondary"
          onClick={onChange}
          className={user.suspended ? '' : 'border-destructive text-destructive'}
        >
          {user.suspended ? 'Unsuspend' : 'Suspend'}
        </Button>
      )}
    </li>
  );
}

function SuspendDialog({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (u: AdminUser) => adminApi.setSuspended(u.id, !u.suspended),
    onSuccess: (u) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(u.suspended ? `Suspended @${u.username}` : `Unsuspended @${u.username}`);
      onClose();
    },
  });
  const suspending = !user?.suspended;
  return (
    <Modal
      open={user !== null}
      onClose={onClose}
      title={suspending ? 'Suspend user' : 'Unsuspend user'}
    >
      {user && (
        <div className="flex flex-col gap-3 text-sm">
          <p>
            {suspending
              ? `@${user.username} is signed out everywhere at once and cannot use Ritmo until unsuspended.`
              : `@${user.username} can log in again.`}
          </p>
          <FormAlert error={change.error} />
          <Button
            onClick={() => change.mutate(user)}
            loading={change.isPending}
            className={suspending ? 'bg-destructive' : ''}
          >
            {suspending ? 'Suspend' : 'Unsuspend'}
          </Button>
        </div>
      )}
    </Modal>
  );
}
