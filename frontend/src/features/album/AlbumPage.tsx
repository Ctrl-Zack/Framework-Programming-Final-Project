import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, Flag } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { libraryApi } from '@/api/endpoints/library';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail } from '@/api/types';
import { ActionRow } from '@/components/ActionRow';
import { Hero } from '@/components/Hero';
import { AdminAlbumActions } from '@/features/admin/AdminAlbumActions';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { Tape } from '@/components/Tape';
import { usePageTape } from '@/components/layout/usePageTape';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { toTrackSummary } from '@/features/player/toTrackSummary';
import { TrackList } from '@/features/player/TrackList';
import { useListPlayback } from '@/features/player/useListPlayback';
import { ReportDialog } from '@/features/report/ReportDialog';
import { STATUS_LABEL, TYPE_LABEL } from '@/features/studio/editRules';
import { formatLength, formatYear, plural } from '@/lib/format';
import { toast } from '@/stores/ui';

/** Album page (FRONTEND_PLAN 6, R3): hero with the tape, play, save, report in "more", tracks. */
export function AlbumPage() {
  const { id = '' } = useParams();
  const album = useQuery({ queryKey: queryKeys.album(id), queryFn: () => catalogApi.album(id) });
  if (!album.data)
    return (
      <QueryState
        isPending={album.isPending}
        error={album.error}
        what="album"
        skeleton={<PageSkeleton />}
      />
    );
  return <Album album={album.data} />;
}

function Album({ album }: { album: AlbumDetail }) {
  const tracks = album.tracks.map((t) => toTrackSummary(album, t));
  // Owners and admins also see hidden tracks and tracks without audio; those cannot be played.
  const unavailable = new Set(
    album.tracks.filter((t) => t.hidden || t.hasAudio === false).map((t) => t.id),
  );
  const playable = tracks.filter((t) => !unavailable.has(t.id));
  const playback = useListPlayback(playable);
  const spinning = playback.playing;
  const [reporting, setReporting] = useState(false);
  const requireLogin = useRequireLogin();
  usePageTape(album.cassette.color);
  // Audit F8: the artist under each row only when a track is by someone else.
  const oneArtist = tracks.every((t) => t.artist.id === album.artist.id);

  return (
    <article className="flex flex-col gap-6">
      <Hero
        color={album.cassette.color}
        coverUrl={album.coverUrl}
        art={
          <Tape
            color={album.cassette.color}
            style={album.cassette.style}
            coverUrl={album.coverUrl}
            title={album.title}
            artistName={album.artist.artistName}
            spinning={spinning}
            hoverTilt
            dragRotate
          />
        }
        kicker={
          <>
            {TYPE_LABEL[album.type]}, {album.genre.name}
            {album.status && album.status !== 'PUBLISHED' && (
              <span className="ml-2 rounded-full bg-warn px-2 text-xs font-bold text-ink">
                {STATUS_LABEL[album.status]}
              </span>
            )}
          </>
        }
        title={album.title}
        meta={[
          <Link
            key="artist"
            to={`/artist/${album.artist.slug}`}
            className="font-semibold text-paper hover:underline"
          >
            {album.artist.artistName}
          </Link>,
          <time key="date" dateTime={album.releaseDate}>
            {formatYear(album.releaseDate)}
          </time>,
          plural(album.trackCount, 'track'),
          formatLength(album.totalDurationSec),
        ]}
        actions={
          <ActionRow
            name={album.title}
            playing={playback.playing}
            onPlay={playback.onPlay}
            playDisabled={playable.length === 0}
            toggle={<SaveButton album={album} />}
            more={[
              {
                label: 'Report',
                icon: <Flag size={16} />,
                onSelect: requireLogin(() => setReporting(true)),
              },
            ]}
          >
            <AdminAlbumActions album={album} />
          </ActionRow>
        }
      />
      {album.description && (
        <p className="max-w-2xl whitespace-pre-line text-muted">{album.description}</p>
      )}
      <TrackList
        tracks={tracks}
        numbering="trackNumber"
        showAlbum={false}
        showArtist={!oneArtist}
        unavailableIds={unavailable}
      />
      <ReportDialog
        target={reporting ? { type: 'ALBUM', id: album.id, name: album.title } : null}
        onClose={() => setReporting(false)}
      />
    </article>
  );
}

/** Save or unsave the album (idempotent PUT / DELETE); `saved` is null for guests. */
function SaveButton({ album }: { album: AlbumDetail }) {
  const queryClient = useQueryClient();
  const requireLogin = useRequireLogin();
  const save = useMutation({
    mutationFn: (saved: boolean) => libraryApi.saveAlbum(album.id, saved),
    onSuccess: (_, saved) => {
      queryClient.setQueryData<AlbumDetail>(
        queryKeys.album(album.id),
        (old) => old && { ...old, saved },
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.libraryAll });
      toast(saved ? 'Saved to your library' : 'Removed from your library');
    },
    onError: () => toast('Could not update your library. Try again.', 'error'),
  });
  const saved = album.saved === true;
  // An icon toggle beside Play (audit F7); the name says what pressing it means.
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? 'Saved to your library' : 'Save to your library'}
      title={saved ? 'Saved to your library' : 'Save to your library'}
      disabled={save.isPending}
      onClick={requireLogin(() => save.mutate(!saved))}
      className="grid size-11 place-items-center rounded-full border border-paper/15 hover:bg-paper/8 disabled:opacity-50"
    >
      {saved ? <BookmarkCheck size={20} className="text-accent" /> : <Bookmark size={20} />}
    </button>
  );
}
