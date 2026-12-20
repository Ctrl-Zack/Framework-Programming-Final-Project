import { Skeleton } from '@/components/ui/skeleton';

export function Bone({ className }: { className?: string }) {
  return <Skeleton aria-hidden="true" className={className} />;
}

export function CardGridSkeleton({
  count = 6,
  round = false,
}: {
  count?: number;
  round?: boolean;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-1 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2 p-3">
          <Bone className={round ? 'aspect-square w-full rounded-full' : 'aspect-square w-full'} />
          <Bone className="h-4 w-3/4" />
          <Bone className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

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

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <Bone key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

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

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end gap-6">
        <Bone className="aspect-square w-44 lg:w-52" />
        <div className="flex flex-col gap-3">
          <Bone className="h-3 w-32" />
          <Bone className="h-12 w-72" />
          <Bone className="h-4 w-48" />
        </div>
      </div>
      <Bone className="size-14 rounded-full" />
      <TrackListSkeleton />
    </div>
  );
}
