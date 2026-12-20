import type { ReactNode } from 'react';
import { MoreMenu, type MoreItem } from './MoreMenu';
import { PlayButton } from './PlayButton';

type Props = {
  name: string;
  onPlay: () => void;
  playing?: boolean;
  playDisabled?: boolean;
  toggle?: ReactNode;
  more?: MoreItem[];
  children?: ReactNode;
};

export function ActionBar({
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
      <PlayButton
        size="lg"
        playing={playing}
        onClick={onPlay}
        disabled={playDisabled}
        aria-label={`${playing ? 'Pause' : 'Play'} ${name}`}
      />
      {toggle}
      <MoreMenu label={`More actions for ${name}`} items={more} size="lg" />
      {children}
    </div>
  );
}
