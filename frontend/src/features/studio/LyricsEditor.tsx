import { Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { TextareaField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDuration } from '@/lib/format';
import { MAX_LRC_CHARS, validateLrcClient } from '@/lib/lyrics';

type Props = {
  plainRegister: UseFormRegisterReturn;
  plainError?: string;
  lrcValue: string;
  onLrcChange: (value: string) => void;
  lrcError?: string;
  durationSec: number;
  defaultTab: 'plain' | 'synced';
};

export function LyricsEditor({
  plainRegister,
  plainError,
  lrcValue,
  onLrcChange,
  lrcError,
  durationSec,
  defaultTab,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const check = validateLrcClient(lrcValue, durationSec);
  const shownError = importError ?? lrcError ?? check.error ?? undefined;
  const lastMs = check.lines.length ? check.lines[check.lines.length - 1]!.timeMs : 0;

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    if (file.size > MAX_LRC_CHARS) {
      setImportError('LRC file must be 30 KB or smaller');
      return;
    }
    try {
      const text = await file.text();
      onLrcChange(text);
    } catch {
      setImportError('Could not read the selected file');
    }
  };

  return (
    <Tabs defaultValue={defaultTab} className="w-full gap-3">
      <TabsList>
        <TabsTrigger value="plain">Plain</TabsTrigger>
        <TabsTrigger value="synced">Synced (LRC)</TabsTrigger>
      </TabsList>

      <TabsContent value="plain">
        <TextareaField
          label="Plain lyrics (optional)"
          rows={6}
          error={plainError}
          {...plainRegister}
        />
      </TabsContent>

      <TabsContent value="synced" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".lrc,.txt,text/plain"
            aria-label="Import .lrc file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void handleImport(file);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="size-4" />
            Import .lrc
          </Button>
          {lrcValue.trim().length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setImportError(null);
                onLrcChange('');
              }}
            >
              <Trash2 className="size-4" />
              Clear
            </Button>
          )}
        </div>
        <TextareaField
          label="Synced lyrics (LRC)"
          rows={8}
          className="font-mono text-xs"
          placeholder={'[00:02.00] First line\n[00:08.50] Second line'}
          value={lrcValue}
          onChange={(e) => {
            setImportError(null);
            onLrcChange(e.target.value);
          }}
          error={shownError}
          hint={
            !shownError && check.lines.length > 0
              ? `${check.lines.length} synced lines ready · ends at ${formatDuration(lastMs / 1000)}`
              : undefined
          }
        />
      </TabsContent>
    </Tabs>
  );
}
