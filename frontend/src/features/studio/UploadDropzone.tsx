import { Upload } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { FilePicker } from '@/components/FilePicker';
import { pickFiles } from '@/lib/pickFiles';
import { cn } from '@/lib/utils';

type Props = {
  accept: string[];
  maxBytes: number;
  maxFiles: number;
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  hint: string;
};

/** A drop area for files, with a button for people who do not drag (keyboard, touch). */
export function UploadDropzone({ accept, maxBytes, maxFiles, onFiles, disabled, hint }: Props) {
  const [over, setOver] = useState(false);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!disabled) pickFiles([...e.dataTransfer.files], accept, maxBytes, maxFiles, onFiles);
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault(); // allows dropping
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn(
        'flex flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center text-sm text-muted-foreground transition-[border-color,background-color,scale] duration-150',
        over ? 'scale-[1.01] border-primary bg-primary/10' : 'border-border',
      )}
    >
      <Upload size={24} aria-hidden />
      <p>Drop audio files here, or</p>
      <FilePicker
        label="Choose files"
        accept={accept}
        maxBytes={maxBytes}
        maxFiles={maxFiles}
        onFiles={onFiles}
        disabled={disabled}
      />
      <p className="text-xs">{hint}</p>
    </div>
  );
}
