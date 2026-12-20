import { useId } from 'react';
import { Slider } from '@/components/ui/slider';
import { formatDuration } from '@/lib/format';
import { PEAK_COUNT } from '@/lib/peaks';
import { cn } from '@/lib/utils';
import { PREVIEW_SEC } from './engine';

const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 40;
const BAR_STEP = 3;
const BAR_WIDTH = 2;
const BAR_MIN_HEIGHT = 3;
const BAR_MAX_HEIGHT = 36;

type Props = {
  peaks: number[] | null | undefined;
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
  previewOnly?: boolean;
  height?: number;
  ariaLabel?: string;
  className?: string;
};

export function WaveformScrubber({
  peaks,
  currentTime,
  duration,
  onSeek,
  previewOnly = false,
  height = 28,
  ariaLabel = 'Seek',
  className,
}: Props) {
  const clipId = useId();
  const safeDuration = Math.max(1, duration);
  const clamped = Math.min(Math.max(0, currentTime), safeDuration);
  const valueText = `${formatDuration(currentTime)} of ${formatDuration(duration)}`;

  if (!peaks || peaks.length !== PEAK_COUNT) {
    return (
      <Slider
        min={0}
        max={safeDuration}
        step={1}
        value={[clamped]}
        onValueChange={([seconds]) => onSeek(seconds!)}
        aria-label={ariaLabel}
        aria-valuetext={valueText}
        className={cn('flex-1', className)}
      />
    );
  }

  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const progressX = progress * VIEW_WIDTH;
  const hasPreviewCap = previewOnly && duration > PREVIEW_SEC;
  const previewRatio = hasPreviewCap ? PREVIEW_SEC / duration : 1;
  const previewX = previewRatio * VIEW_WIDTH;

  const bars = peaks.map((peak, i) => {
    const normalized = Math.min(100, Math.max(0, peak));
    const barHeight = Math.max(BAR_MIN_HEIGHT, (normalized / 100) * BAR_MAX_HEIGHT);
    const y = (VIEW_HEIGHT - barHeight) / 2;
    const x = i * BAR_STEP + 0.5;
    const pastPreview = hasPreviewCap && (i + 0.5) / PEAK_COUNT > previewRatio;
    return { i, x, y, barHeight, pastPreview };
  });

  return (
    <div
      className={cn(
        'relative flex-1 rounded-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
        className,
      )}
    >
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block w-full select-none"
        style={{ height }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width={progressX} height={VIEW_HEIGHT} />
          </clipPath>
        </defs>
        <g data-testid="waveform-unplayed">
          {bars.map(({ i, x, y, barHeight, pastPreview }) => (
            <rect
              key={i}
              x={x}
              y={y}
              width={BAR_WIDTH}
              height={barHeight}
              rx={1}
              fill="var(--muted-foreground)"
              fillOpacity={pastPreview ? 0.14 : 0.35}
            />
          ))}
        </g>
        <g data-testid="waveform-played" clipPath={`url(#${clipId})`}>
          {bars.map(({ i, x, y, barHeight }) => (
            <rect
              key={i}
              x={x}
              y={y}
              width={BAR_WIDTH}
              height={barHeight}
              rx={1}
              fill="var(--primary)"
            />
          ))}
        </g>
        {hasPreviewCap && (
          <line
            x1={previewX}
            x2={previewX}
            y1="2"
            y2="38"
            stroke="var(--muted-foreground)"
            strokeOpacity="0.6"
            strokeDasharray="2 2"
            strokeWidth="1"
            data-testid="waveform-preview-marker"
          />
        )}
        <line
          x1={progressX}
          x2={progressX}
          y1="2"
          y2="38"
          stroke="var(--primary)"
          strokeWidth="1.5"
        />
      </svg>
      <input
        type="range"
        min={0}
        max={safeDuration}
        step={1}
        value={clamped}
        aria-label={ariaLabel}
        aria-valuenow={Math.floor(clamped)}
        aria-valuetext={valueText}
        onChange={(e) => onSeek(Number(e.target.value))}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </div>
  );
}
