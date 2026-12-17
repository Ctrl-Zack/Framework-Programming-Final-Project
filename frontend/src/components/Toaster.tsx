import { cn } from '@/lib/cn';
import { useUiStore } from '@/stores/ui';

/** Renders the toasts; `aria-live` makes screen readers announce them. */
export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  return (
    <div aria-live="polite" className="fixed right-4 bottom-24 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'rounded-md border px-4 py-2 text-sm shadow-lg',
            t.tone === 'error' ? 'border-danger bg-ink' : 'border-shelf-line bg-shelf',
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
