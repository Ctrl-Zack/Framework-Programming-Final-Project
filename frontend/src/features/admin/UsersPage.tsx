import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { adminApi, type UserFilters } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { AdminUser, Role } from '@/api/types';
import { Avatar } from '@/components/Cards';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { SelectField, TextField } from '@/components/FormField';
import { PageTitle } from '@/components/PageTitle';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NativeSelectOption } from '@/components/ui/native-select';
import { formatDate } from '@/lib/format';
import { LIST_ROW } from '@/lib/styles';
import { useLastValue } from '@/lib/useLastValue';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth';
import { FilterBar } from './FilterBar';
import { useSetSuspended } from './useModeration';

const ROLE_LABEL: Record<Role, string> = { LISTENER: 'Listener', ARTIST: 'Artist', ADMIN: 'Admin' };
const ROLES = Object.keys(ROLE_LABEL) as Role[];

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
  const apply = (d: FormData) => {
    const suspended = String(d.get('suspended') ?? '');
    write({
      q: String(d.get('q') ?? '').trim() || undefined,
      role: (String(d.get('role') ?? '') || undefined) as Role | undefined,
      suspended: suspended === '' ? undefined : suspended === 'true',
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>Users</PageTitle>
      <FilterBar
        key={url.toString()}
        label="User filters"
        onSubmit={apply}
        onClear={() => setUrl({})}
      >
        <TextField
          label="Search"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Name, username or email"
          className="w-64"
        />
        <SelectField label="Role" name="role" defaultValue={filters.role ?? ''} className="w-36">
          <NativeSelectOption value="">Any</NativeSelectOption>
          {ROLES.map((r) => (
            <NativeSelectOption key={r} value={r}>
              {ROLE_LABEL[r]}
            </NativeSelectOption>
          ))}
        </SelectField>
        <SelectField
          label="State"
          name="suspended"
          defaultValue={filters.suspended === undefined ? '' : String(filters.suspended)}
          className="w-36"
        >
          <NativeSelectOption value="">Any</NativeSelectOption>
          <NativeSelectOption value="false">Active</NativeSelectOption>
          <NativeSelectOption value="true">Suspended</NativeSelectOption>
        </SelectField>
      </FilterBar>
      <QueryState
        isPending={users.isPending}
        error={users.error}
        what="users"
        skeleton={<TableSkeleton />}
      />
      {users.data?.meta.total === 0 && (
        <EmptyState icon={<Users />} title="No users match">
          Try another name or clear the filters.
        </EmptyState>
      )}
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
    </div>
  );
}

function UserRow({ user, onChange }: { user: AdminUser; onChange: () => void }) {
  const me = useAuthStore((s) => s.user?.id);
  return (
    <li className={cn(LIST_ROW, 'grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 py-2')}>
      <Avatar name={user.displayName} url={user.avatarUrl} className="size-10" />
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium">
          <span className="truncate">
            {user.displayName} <span className="text-muted-foreground">@{user.username}</span>
          </span>
          {user.suspended && <Badge variant="destructive">Suspended</Badge>}
        </p>
        {/* Separate items, not a dot-joined string (audit F9). */}
        <ul className="flex flex-wrap gap-x-3 text-muted-foreground">
          <li className="truncate">{user.email}</li>
          <li>{ROLE_LABEL[user.role]}</li>
          <li>{user.emailVerified ? 'Verified' : 'Not verified'}</li>
          <li>Joined {formatDate(user.createdAt.slice(0, 10))}</li>
        </ul>
      </div>
      {/* Admins cannot suspend themselves (the API answers 409). */}
      {user.id === me ? (
        <span className="text-muted-foreground">You</span>
      ) : (
        <Button variant={user.suspended ? 'secondary' : 'destructive'} onClick={onChange}>
          {user.suspended ? 'Unsuspend' : 'Suspend'}
        </Button>
      )}
    </li>
  );
}

/** Asks before a suspend or unsuspend; the row's user is the target. */
function SuspendDialog({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const change = useSetSuspended(onClose);
  const shown = useLastValue(user); // keeps its wording while it fades out
  const suspending = !shown?.suspended;
  return (
    <ConfirmDialog
      open={user !== null}
      onClose={() => {
        change.reset(); // a later dialog does not show this one's error
        onClose();
      }}
      title={suspending ? 'Suspend user' : 'Unsuspend user'}
      confirmLabel={suspending ? 'Suspend' : 'Unsuspend'}
      tone={suspending ? 'destructive' : 'default'}
      onConfirm={() => shown && change.mutate(shown)}
      pending={change.isPending}
      error={<FormAlert error={change.error} />}
    >
      {shown &&
        (suspending
          ? `@${shown.username} is signed out everywhere at once and cannot use Ritmo until unsuspended.`
          : `@${shown.username} can log in again.`)}
    </ConfirmDialog>
  );
}
