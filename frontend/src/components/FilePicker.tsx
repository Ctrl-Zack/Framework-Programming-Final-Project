import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { pickFiles } from '@/lib/pickFiles';

type Props = {
  /** The button's text; not used with `renderTrigger`. */
  label?: ReactNode;
  /** MIME types for the file dialog and the quick check. */
  accept: string[];
  maxBytes: number;
  /** Called with the files that pass the checks (at least one). */
  onFiles: (files: File[]) => void;
  /** More than 1 allows choosing several files (bulk upload). */
  maxFiles?: number;
  disabled?: boolean;
  /** Draws the trigger instead of the secondary button (an icon button); call `open` on click. */
  renderTrigger?: (open: () => void) => ReactNode;
};

/**
 * A button that opens the file dialog. It checks type and size first, so obviously wrong files
 * are refused without an upload; the server still does the real checks.
 */
export function FilePicker({
  label,
  accept,
  maxBytes,
  onFiles,
  maxFiles = 1,
  disabled,
  renderTrigger,
}: Props) {
  // The input in state (a callback ref), not useRef: `open` goes to renderTrigger during render,
  // and a function that reads a ref must not be handed out while rendering.
  const [input, setInput] = useState<HTMLInputElement | null>(null);
  const open = () => input?.click();
  return (
    <>
      {/* Only the mechanism behind the button (the real control), so hidden from everyone. */}
      <input
        ref={setInput}
        type="file"
        accept={accept.join(',')}
        hidden
        multiple={maxFiles > 1}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ''; // choosing the same file again fires change again
          pickFiles(files, accept, maxBytes, maxFiles, onFiles);
        }}
      />
      {renderTrigger ? (
        renderTrigger(open)
      ) : (
        <Button type="button" variant="secondary" disabled={disabled} onClick={open}>
          {label}
        </Button>
      )}
    </>
  );
}

/** A thin progress bar for uploads (shadcn Progress); `value` from 0 to 1. */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground duration-200 animate-in fade-in-0">
      <Progress value={pct} aria-label={label} className="h-1.5 flex-1" />
      <span className="w-10 text-right tabular-nums">{pct}%</span>
    </div>
  );
}
