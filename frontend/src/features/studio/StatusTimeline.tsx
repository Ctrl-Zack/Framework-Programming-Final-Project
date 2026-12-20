import type { StatusLogEntry } from '@/api/types';
import { formatDateTime } from '@/lib/format';
import { STATUS_LABEL } from './editRules';

/** Every status change with who made it and why, newest first (US-07). */
export function StatusTimeline({ entries }: { entries: StatusLogEntry[] }) {
  const newestFirst = [...entries].reverse();
  return (
    <section aria-labelledby="timeline-title" className="flex flex-col gap-3">
      <h2 id="timeline-title" className="text-2xl">
        Status history
      </h2>
      <ol className="flex flex-col gap-3 border-l border-shelf-line pl-4">
        {newestFirst.map((e) => (
          <li key={e.id} className="relative text-sm">
            <span
              className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-primary"
              aria-hidden
            />
            <p>
              <strong>
                {e.from
                  ? `${STATUS_LABEL[e.from]} → ${STATUS_LABEL[e.to]}`
                  : `Created as ${STATUS_LABEL[e.to].toLowerCase()}`}
              </strong>
              <span className="ml-3 text-muted-foreground">
                {e.actor ? e.actor.displayName : 'Scheduled job'}, {formatDateTime(e.createdAt)}
              </span>
            </p>
            {e.reason && <p className="mt-1 text-muted-foreground">“{e.reason}”</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
