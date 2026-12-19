import { Pause, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { GlassButton } from '@/components/glass/GlassButton';
import { MoreMenu, type MoreItem } from './MoreMenu';

type Props = {
  /** What Play plays, for its accessible name: "Play Chrome Weather". */
  name: string;
  /** Plays the list, or pauses it when this page's list is the one playing. */
  onPlay: () => void;
  /** This page's list is the one playing: the button shows Pause. */
  playing?: boolean;
  /** Nothing playable (every track hidden or without audio). */
  playDisabled?: boolean;
  /** The one toggle next to Play: Save or Follow. */
  toggle?: ReactNode;
  /** Everything else, in the "more" menu; Delete goes last (audit F7). */
  more?: MoreItem[];
  /** Extra controls after the menu (the admin's moderation buttons). */
  children?: ReactNode;
};

/**
 * The action row under a hero (audit F7): one big round Play, one toggle, the rest in "more".
 * Fewer equal buttons, so the main action stands out.
 */
export function ActionRow({
  name,
  onPlay,
  playing = false,
  playDisabled = false,
  toggle,
  more = [],
  children,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <GlassButton
        tone="primary"
        onClick={onPlay}
        disabled={playDisabled}
        aria-label={`${playing ? 'Pause' : 'Play'} ${name}`}
        className="size-14 px-0 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {playing ? <Pause size={24} /> : <Play size={24} className="ml-0.5" />}
      </GlassButton>
      {toggle}
      <MoreMenu label={`More actions for ${name}`} items={more} size="lg" />
      {children}
    </div>
  );
}
