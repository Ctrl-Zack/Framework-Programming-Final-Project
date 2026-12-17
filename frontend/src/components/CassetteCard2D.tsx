import { useId } from 'react';
import type { CassetteStyle } from '@/api/types';
import { cn } from '@/lib/cn';

type Props = {
  color: string;
  style: CassetteStyle;
  /** Cover image shown on the paper label. */
  coverUrl?: string | null;
  /** Handwritten text on the label (mixtapes). */
  label?: string;
  spinning?: boolean;
  className?: string;
};

/**
 * The 2D cassette (Lite mode, FRONTEND_PLAN 8): an SVG shell in the tape's colour with a paper
 * label and two reels. Each style changes the material look: CHROME a glossy streak, METAL a dark
 * smoked shell, CLEAR a see-through shell. Purely decorative, so it is hidden from screen readers.
 */
export function CassetteCard2D({
  color,
  style,
  coverUrl,
  label,
  spinning = false,
  className,
}: Props) {
  const shellOpacity = style === 'CLEAR' ? 0.45 : 1;
  const streakId = useId(); // SVG ids are global in the page; each card needs its own
  return (
    <svg
      viewBox="0 0 160 100"
      className={cn('w-full drop-shadow-lg', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={streakId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Shell */}
      <rect x="2" y="2" width="156" height="96" rx="8" fill={color} fillOpacity={shellOpacity} />
      {style === 'METAL' && (
        <rect x="2" y="2" width="156" height="96" rx="8" fill="#000" fillOpacity="0.45" />
      )}
      {style === 'CHROME' && (
        <rect x="2" y="2" width="156" height="96" rx="8" fill={`url(#${streakId})`} />
      )}
      {style === 'CLEAR' && (
        <rect
          x="2"
          y="2"
          width="156"
          height="96"
          rx="8"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.5"
        />
      )}

      {/* Paper label with the cover on the left */}
      <rect
        x="12"
        y="10"
        width="136"
        height="52"
        rx="3"
        fill={style === 'METAL' ? '#c9c4bb' : '#f2e9d8'}
      />
      {coverUrl && (
        <image
          href={coverUrl}
          x="15"
          y="13"
          width="46"
          height="46"
          preserveAspectRatio="xMidYMid slice"
        />
      )}
      {label && (
        <text
          x={coverUrl ? 104 : 80}
          y="30"
          textAnchor="middle"
          fontFamily="Caveat, cursive"
          fontSize="13"
          fill="#15120e"
        >
          {label.length > 22 ? `${label.slice(0, 21)}…` : label}
        </text>
      )}

      {/* Tape window and reels */}
      <rect x="66" y="36" width="76" height="22" rx="10" fill="#15120e" />
      {[84, 124].map((cx) => (
        <g key={cx} className={cn('reel', spinning && 'reel-spin')}>
          <circle cx={cx} cy="47" r="9" fill="#f2e9d8" />
          <circle cx={cx} cy="47" r="3" fill="#15120e" />
          {[0, 60, 120].map((a) => (
            <rect
              key={a}
              x={cx - 1}
              y="39"
              width="2"
              height="5"
              fill="#15120e"
              transform={`rotate(${a} ${cx} 47)`}
            />
          ))}
        </g>
      ))}

      {/* Bottom edge with the tape guide holes */}
      <path d="M30 98 L38 76 H122 L130 98 Z" fill="#000" fillOpacity="0.25" />
      {[52, 108].map((cx) => (
        <circle key={cx} cx={cx} cy="88" r="3" fill="#15120e" />
      ))}
    </svg>
  );
}
