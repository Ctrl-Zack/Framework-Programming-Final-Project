import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/format';
import { playerStore, usePlayer } from '@/stores/player';

/** The queue drawer: what plays now and next; click to jump, remove upcoming items. */
export function Queue({ onClose }: { onClose: () => void }) {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);

  return (
    // Just above the player bar (its footer is the positioned parent), whatever the bar's height.
    <aside
      aria-label="Queue"
      className="absolute right-0 bottom-full z-30 flex max-h-[70vh] w-full flex-col rounded-tl-xl border border-shelf-line bg-shelf shadow-2xl sm:w-96"
    >
      <div className="flex items-center justify-between border-b border-shelf-line p-4">
        <h2 className="text-lg">Queue</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close queue"
          className="rounded-md p-1 hover:bg-ink"
        >
          <X size={18} />
        </button>
      </div>
      <ol className="overflow-y-auto p-2">
        {queue.map((item, i) => (
          <li
            key={item.key}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1 hover:bg-ink',
              i === index && 'text-accent',
            )}
          >
            <button
              type="button"
              onClick={() => playerStore.getState().jumpTo(item.key)}
              className="min-w-0 flex-1 text-left"
              aria-current={i === index ? 'true' : undefined}
            >
              <span className="block truncate text-sm font-medium">
                {i === index && <span className="sr-only">Now playing: </span>}
                {item.track.title}
              </span>
              <span className="block truncate text-xs text-muted">
                {item.track.artist.artistName}
              </span>
            </button>
            <span className="text-xs text-muted tabular-nums">
              {formatDuration(item.track.durationSec)}
            </span>
            {i !== index && (
              <button
                type="button"
                onClick={() => playerStore.getState().remove(item.key)}
                aria-label={`Remove ${item.track.title} from the queue`}
                className="rounded p-1 text-muted hover:text-paper"
              >
                <X size={14} />
              </button>
            )}
          </li>
        ))}
      </ol>
    </aside>
  );
}
