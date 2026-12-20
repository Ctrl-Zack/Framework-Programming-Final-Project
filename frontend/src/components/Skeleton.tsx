import { cn } from '@/lib/utils';

/**
 * Loading placeholders shaped like what is coming (ADR-072), so the page does not jump when the
 * data arrives. They are decoration: `QueryState` announces "Loading …" for screen readers.
 * The pulse stops with reduced motion.
 */
export function Bone({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-xl bg-paper/6 motion-safe:animate-pulse', className)}
    />
  );
}

/** A grid of tape cards (albums, mixtapes) or round artist cards. */
export function CardGridSkeleton({
  count = 6,
  round = false,
}: {
  count?: number;
  round?: boolean;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2 p-2">
          <Bone className={round ? 'mx-auto size-24 rounded-full' : 'aspect-[8/5] w-full'} />
          <Bone className="h-4 w-3/4" />
          <Bone className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

/** Rows of a track list. */
export function TrackListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="flex flex-col">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-2 py-2">
          <Bone className="size-8 rounded-full" />
          <div className="flex flex-col gap-1.5">
            <Bone className="h-4 w-2/5" />
            <Bone className="h-3 w-1/4" />
          </div>
          <Bone className="h-3 w-10" />
        </div>
      ))}
    </div>
  );
}

/** Table rows (studio and admin lists). */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <Bone key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

/** A row of figure cards (dashboards); `className` sets the cards' height. */
export function FiguresSkeleton({
  count = 4,
  className = 'h-28',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <Bone key={i} className={className} />
      ))}
    </div>
  );
}

/** A detail page: the tape, a title block, then a track list (album, artist, mixtape, editor). */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end gap-6">
        <Bone className="aspect-[8/5] w-72" />
        <div className="flex flex-col gap-3">
          <Bone className="h-3 w-32" />
          <Bone className="h-10 w-72" />
          <Bone className="h-4 w-48" />
          <Bone className="h-10 w-40" />
        </div>
      </div>
      <TrackListSkeleton />
    </div>
  );
}
