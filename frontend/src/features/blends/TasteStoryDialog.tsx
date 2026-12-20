import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { BlendDetail } from '@/api/types';
import { Artwork } from '@/components/Artwork';
import { Avatar } from '@/components/Cards';
import { Modal } from '@/components/Modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fadeRise } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { playerStore } from '@/stores/player';
import { BlendArtwork } from './BlendArtwork';

type Props = {
  blend: BlendDetail;
  open: boolean;
  onClose: () => void;
};

const SLIDE_COUNT = 4;

export function TasteStoryDialog({ blend, open, onClose }: Props) {
  const [slide, setSlide] = useState(0);
  const prev = () => setSlide((s) => Math.max(0, s - 1));
  const next = () => setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1));

  const handleClose = () => {
    setSlide(0);
    onClose();
  };

  const unifying = blend.insights?.unifyingTrack ?? null;
  const sharedArtists = blend.insights?.sharedArtists ?? [];
  const sharedGenres = blend.insights?.sharedGenres ?? [];

  return (
    <Modal open={open} onClose={handleClose} title="Taste story">
      <div
        className="flex min-h-64 flex-col justify-between gap-6 outline-none"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') prev();
          if (e.key === 'ArrowRight') next();
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={slide}
            {...fadeRise}
            className="flex flex-1 flex-col items-center justify-center gap-4 text-center"
          >
            {slide === 0 && (
              <>
                <BlendArtwork colorA={blend.colorA} colorB={blend.colorB} className="size-24" />
                <div className="flex -space-x-2">
                  {blend.members.map((member) => (
                    <Avatar
                      key={member.id}
                      name={member.displayName}
                      url={member.avatarUrl}
                      className="size-10 ring-2 ring-popover"
                    />
                  ))}
                </div>
                <p className="text-4xl font-extrabold tracking-tight tabular-nums">
                  {blend.matchScore ?? 0}% match
                </p>
                <p className="text-sm text-muted-foreground">
                  How closely your listening tastes overlap in {blend.title}.
                </p>
              </>
            )}

            {slide === 1 && (
              <>
                <p className="text-sm font-medium text-muted-foreground">
                  The song that brings you together
                </p>
                {unifying ? (
                  <>
                    <Artwork
                      src={unifying.album.coverUrl}
                      name={unifying.album.title}
                      color={unifying.album.cassette.color}
                      className="size-28 rounded-lg shadow-lg"
                    />
                    <div>
                      <p className="text-xl font-bold">{unifying.title}</p>
                      <p className="text-sm text-muted-foreground">{unifying.artist.artistName}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        playerStore.getState().playList([unifying], 0);
                        handleClose();
                      }}
                    >
                      <Play className="size-4 fill-current" />
                      Play track
                    </Button>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Play more music together to discover your unifying track.
                  </p>
                )}
              </>
            )}

            {slide === 2 && (
              <>
                <p className="text-sm font-medium text-muted-foreground">Artists you both love</p>
                {sharedArtists.length > 0 ? (
                  <ul className="flex flex-col gap-2">
                    {sharedArtists.map((artist) => (
                      <li key={artist.id}>
                        <Link
                          to={`/artist/${artist.slug}`}
                          onClick={handleClose}
                          className="text-xl font-bold hover:underline"
                        >
                          {artist.artistName}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No shared artists yet—listen to a few more tracks to match.
                  </p>
                )}
              </>
            )}

            {slide === 3 && (
              <>
                <p className="text-sm font-medium text-muted-foreground">Shared genres</p>
                {sharedGenres.length > 0 ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {sharedGenres.map((genre) => (
                      <Badge key={genre.id} variant="secondary" className="px-3 py-1 text-sm">
                        {genre.name}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Different genres so far—great for exploring new sounds together.
                  </p>
                )}
              </>
            )}
          </m.div>
        </AnimatePresence>

        <div className="flex items-center justify-between border-t pt-3">
          <Button type="button" variant="ghost" size="sm" onClick={prev} disabled={slide === 0}>
            <ChevronLeft className="size-4" />
            Previous
          </Button>
          <div
            className="flex items-center gap-1.5"
            aria-label={`Slide ${slide + 1} of ${SLIDE_COUNT}`}
          >
            {Array.from({ length: SLIDE_COUNT }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSlide(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === slide ? 'true' : undefined}
                className={cn(
                  'h-2 rounded-full transition-all',
                  i === slide
                    ? 'w-6 bg-foreground'
                    : 'w-2 bg-muted-foreground/40 hover:bg-muted-foreground',
                )}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={next}
            disabled={slide === SLIDE_COUNT - 1}
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </Modal>
  );
}
