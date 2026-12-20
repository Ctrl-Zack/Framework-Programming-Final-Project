import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { blendsApi } from '@/api/endpoints/blends';
import { queryKeys } from '@/api/queryKeys';
import { Avatar, CardGrid } from '@/components/Cards';
import { EmptyState } from '@/components/EmptyState';
import { PageTitle } from '@/components/PageTitle';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { CardGridSkeleton } from '@/components/Skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { plural } from '@/lib/format';
import { BlendArtwork } from './BlendArtwork';
import { CreateBlendDialog } from './CreateBlendDialog';

export function BlendsPage() {
  const [url, setUrl] = useSearchParams();
  const page = Math.max(1, Number(url.get('page')) || 1);
  const [creating, setCreating] = useState(false);

  const blends = useQuery({
    queryKey: queryKeys.myBlendsPage(page),
    queryFn: () => blendsApi.mine(page, 20),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageTitle
        action={
          <Button type="button" onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            New Blend
          </Button>
        }
      >
        Blends
      </PageTitle>

      <QueryState
        isPending={blends.isPending}
        error={blends.error}
        what="Blends"
        skeleton={<CardGridSkeleton count={4} />}
      />

      {blends.data?.meta.total === 0 && (
        <EmptyState
          icon={<Sparkles />}
          title="No Blends yet"
          action={
            <Button type="button" onClick={() => setCreating(true)}>
              Create a Blend
            </Button>
          }
        >
          Invite a friend to combine your listening tastes into one shared playlist.
        </EmptyState>
      )}

      {blends.data && blends.data.data.length > 0 && (
        <CardGrid>
          {blends.data.data.map((blend) => (
            <Link
              key={blend.id}
              to={`/blend/${blend.id}`}
              className="group flex min-w-0 flex-col gap-2 rounded-lg p-2 transition-[background-color,scale] duration-150 hover:bg-accent/60 focus-visible:bg-accent/60 motion-safe:active:scale-[0.98]"
            >
              <BlendArtwork
                colorA={blend.colorA}
                colorB={blend.colorB}
                className="w-full shadow-lg shadow-black/30 transition-transform duration-200 ease-out motion-safe:group-hover:-translate-y-0.5"
              />
              <span className="w-full truncate font-semibold">{blend.title}</span>
              <span className="-mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                {blend.status === 'ACTIVE' && blend.matchScore !== null ? (
                  <Badge variant="secondary" className="tabular-nums">
                    {blend.matchScore}% match
                  </Badge>
                ) : (
                  <span>Waiting for a friend</span>
                )}
              </span>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="flex -space-x-1.5">
                  {blend.members.slice(0, 3).map((m) => (
                    <Avatar
                      key={m.id}
                      name={m.displayName}
                      url={m.avatarUrl}
                      className="size-5 text-[0.55rem] ring-1 ring-card"
                    />
                  ))}
                </span>
                <span>{plural(blend.memberCount, 'member')}</span>
              </div>
            </Link>
          ))}
        </CardGrid>
      )}

      {blends.data && (
        <Pagination
          page={blends.data.meta.page}
          totalPages={blends.data.meta.totalPages}
          onPage={(p) => setUrl(p === 1 ? {} : { page: String(p) })}
        />
      )}

      <CreateBlendDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
