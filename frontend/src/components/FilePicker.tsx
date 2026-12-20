import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { pickFiles } from '@/lib/pickFiles';

type Props = {
  label?: ReactNode;
  accept: string[];
  maxBytes: number;
  onFiles: (files: File[]) => void;
  maxFiles?: number;
  disabled?: boolean;
  renderTrigger?: (open: () => void) => ReactNode;
};

export function FilePicker({
  label,
  accept,
  maxBytes,
  onFiles,
  maxFiles = 1,
  disabled,
  renderTrigger,
}: Props) {
  const [input, setInput] = useState<HTMLInputElement | null>(null);
  const open = () => input?.click();
  return (
    <>
      <input
        ref={setInput}
        type="file"
        accept={accept.join(',')}
        hidden
        multiple={maxFiles > 1}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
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

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground duration-200 animate-in fade-in-0">
      <Progress value={pct} aria-label={label} className="h-1.5 flex-1" />
      <span className="w-10 text-right tabular-nums">{pct}%</span>
    </div>
  );
}
