import { useId, useRef, type ReactNode } from 'react';
import { fileProblem } from '@/lib/uploadLimits';
import { toast } from '@/stores/ui';

type Props = {
  label: ReactNode;
  /** MIME types for the file dialog and the quick check. */
  accept: string[];
  maxBytes: number;
  onFile: (file: File) => void;
  disabled?: boolean;
  className?: string;
};

/**
 * A button that opens the file dialog. It checks type and size first, so obviously wrong files
 * are refused without an upload; the server still does the real checks.
 */
export function FilePicker({ label, accept, maxBytes, onFile, disabled, className }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // choosing the same file again fires change again
          if (!file) return;
          const problem = fileProblem(file, accept, maxBytes);
          if (problem) return toast(problem, 'error');
          onFile(file);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className={
          className ??
          'inline-flex items-center gap-2 rounded-md border border-shelf-line px-4 py-2 text-sm font-semibold hover:bg-shelf disabled:opacity-60'
        }
      >
        {label}
      </button>
    </>
  );
}

/** A thin progress bar for uploads; `value` from 0 to 1. */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <progress
        value={Math.round(value * 100)}
        max={100}
        aria-label={label}
        className="h-2 flex-1 accent-accent"
      />
      <span className="w-10 text-right tabular-nums">{Math.round(value * 100)}%</span>
    </div>
  );
}
