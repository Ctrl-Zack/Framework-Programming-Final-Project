import type { TrackSummary } from '@/api/types';
import { CassetteCard2D } from '@/components/CassetteCard2D';

type Props = { track: TrackSummary; inserted: boolean; playing: boolean };

/**
 * The deck in Lite mode (FRONTEND_PLAN 6): a flat front panel with the tape in its bay (reels
 * turn with CSS while playing), resting meters and keys. Decorative; the controls are buttons.
 */
export function Deck2D({ track, inserted, playing }: Props) {
  return (
    <div className="flex size-full items-center gap-6 rounded-2xl border border-shelf-line bg-gradient-to-b from-[#262a32] to-[#111318] p-6 shadow-2xl">
      <div className="flex h-full w-1/2 items-center justify-center rounded-lg border-4 border-ink bg-black/50 p-3">
        {inserted ? (
          <CassetteCard2D
            color={track.album.cassette.color}
            style={track.album.cassette.style}
            coverUrl={track.album.coverUrl}
            spinning={playing}
          />
        ) : (
          <span className="text-sm text-muted">Empty</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-6">
        <div className="grid grid-cols-2 gap-3">
          {['L', 'R'].map((side) => (
            <div
              key={side}
              className="relative h-20 overflow-hidden rounded bg-[#f5dba0] shadow-inner"
            >
              <span className="absolute bottom-1 left-2 text-xs font-bold text-ink">{side}</span>
              {/* Needle at rest on the left. */}
              <span className="absolute bottom-0 left-1/2 h-16 w-0.5 origin-bottom -rotate-40 bg-[#bf2619]" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {['◀◀', '▶', '▶▶', '■', '⏏'].map((symbol) => (
            <span
              key={symbol}
              className="rounded bg-gradient-to-b from-[#a19b93] to-[#6f6a63] py-2 text-center text-sm text-ink"
            >
              {symbol}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
