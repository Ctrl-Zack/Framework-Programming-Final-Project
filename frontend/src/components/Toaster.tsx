import { cn } from '@/lib/utils';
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
            // Level 3 glass (11.4); errors keep a red edge as well as role="alert".
            'glass-float rounded-2xl px-4 py-3 text-sm',
            t.tone === 'error' && 'border-danger/70',
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
