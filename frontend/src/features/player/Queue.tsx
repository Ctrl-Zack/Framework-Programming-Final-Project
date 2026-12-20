import { X } from 'lucide-react';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { Artwork } from '@/components/Artwork';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatDuration } from '@/lib/format';
import { cn } from '@/lib/utils';
import { playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';

/**
 * The queue (SHADCN_PLAN S1): a sheet from the right with what plays now and next. Click a row to
 * jump to it; removed rows fade out and the rest glide up.
 */
export function Queue() {
  const open = useUiStore((s) => s.queueOpen);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);

  return (
    <Sheet open={open} onOpenChange={(next) => useUiStore.getState().setQueueOpen(next)}>
      <SheetContent className="w-full gap-0 sm:max-w-sm" showCloseButton={false}>
        <SheetHeader className="flex-row items-center justify-between border-b">
          <SheetTitle>Queue</SheetTitle>
          <SheetDescription className="sr-only">What plays now and next</SheetDescription>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => useUiStore.getState().setQueueOpen(false)}
            aria-label="Close queue"
            className="rounded-full"
          >
            <X className="size-5" />
          </Button>
        </SheetHeader>
        <AnimatedList as="ol" className="flex-1 overflow-y-auto p-2">
          {queue.map((item, i) => (
            <AnimatedItem
              key={item.key}
              className={cn(
                'flex items-center gap-2 rounded-md p-1.5 transition-colors hover:bg-accent/60',
                i === index && 'bg-accent/40',
              )}
            >
              <button
                type="button"
                onClick={() => playerStore.getState().jumpTo(item.key)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                aria-current={i === index ? 'true' : undefined}
              >
                <Artwork
                  src={item.track.album.coverUrl}
                  name={item.track.album.title}
                  color={item.track.album.cassette.color}
                  className="size-10"
                />
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block truncate text-sm font-medium',
                      i === index && 'text-primary',
                    )}
                  >
                    {i === index && <span className="sr-only">Now playing: </span>}
                    {item.track.title}
                  </span>
                  {/* Read as "Bus Ride, Pita Kaset". */}
                  <span className="sr-only">, </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.track.artist.artistName}
                  </span>
                </span>
              </button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatDuration(item.track.durationSec)}
              </span>
              {i !== index && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => playerStore.getState().remove(item.key)}
                  aria-label={`Remove ${item.track.title} from the queue`}
                  className="rounded-full text-muted-foreground hover:text-foreground"
                >
                  <X />
                </Button>
              )}
            </AnimatedItem>
          ))}
        </AnimatedList>
      </SheetContent>
    </Sheet>
  );
}
