import { useRef, type ReactNode } from 'react';
import { pickFiles } from '@/lib/pickFiles';

type Props = {
  label: ReactNode;
  /** MIME types for the file dialog and the quick check. */
  accept: string[];
  maxBytes: number;
  /** Called with the files that pass the checks (at least one). */
  onFiles: (files: File[]) => void;
  /** More than 1 allows choosing several files (bulk upload). */
  maxFiles?: number;
  disabled?: boolean;
  className?: string;
  /** Accessible name when the label is only an icon. */
  ariaLabel?: string;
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
  className,
  ariaLabel,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      {/* Only the mechanism behind the button (the real control), so hidden from everyone. */}
      <input
        ref={input}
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
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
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
