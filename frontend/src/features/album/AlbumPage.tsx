import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, Flag, Play } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { libraryApi } from '@/api/endpoints/library';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { AdminAlbumActions } from '@/features/admin/AdminAlbumActions';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { Tape } from '@/components/Tape';
import { usePageTape } from '@/components/layout/usePageTape';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { toTrackSummary } from '@/features/player/toTrackSummary';
import { TrackList } from '@/features/player/TrackList';
import { ReportDialog } from '@/features/report/ReportDialog';
import { STATUS_LABEL } from '@/features/studio/editRules';
import { formatDate, formatLength } from '@/lib/format';
import { playerStore, usePlayer } from '@/stores/player';
import { toast } from '@/stores/ui';

const TYPE_LABEL: Record<AlbumDetail['type'], string> = {
  ALBUM: 'Album',
  EP: 'EP',
  SINGLE: 'Single',
};

/** Album page (FRONTEND_PLAN 6): the tape (3D, or 2D in Lite mode), tracks, play all, save, report. */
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
  const spinning = usePlayer(
    (s) => s.status === 'playing' && s.queue[s.index]?.track.album.id === album.id,
  );
  const [reporting, setReporting] = useState(false);
  const requireLogin = useRequireLogin();
  usePageTape(album.cassette.color);

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end gap-6">
        <Tape
          className="w-80"
          color={album.cassette.color}
          style={album.cassette.style}
          coverUrl={album.coverUrl}
          title={album.title}
          artistName={album.artist.artistName}
          spinning={spinning}
          hoverTilt
          dragRotate
        />
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            {TYPE_LABEL[album.type]}, {album.genre.name}
            {album.status && album.status !== 'PUBLISHED' && (
              <span className="ml-2 rounded-full bg-warn px-2 text-xs font-bold text-ink">
                {STATUS_LABEL[album.status]}
              </span>
            )}
          </p>
          <h1 className="text-5xl">{album.title}</h1>
          <p>
            <Link to={`/artist/${album.artist.slug}`} className="font-semibold hover:underline">
              {album.artist.artistName}
            </Link>
            <span className="text-muted">
              {' '}
              · {formatDate(album.releaseDate)} · {album.trackCount} tracks ·{' '}
              {formatLength(album.totalDurationSec)}
            </span>
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              onClick={() => playerStore.getState().playList(playable)}
              disabled={playable.length === 0}
            >
              <Play size={16} /> Play
            </Button>
            <SaveButton album={album} />
            <Button variant="ghost" onClick={requireLogin(() => setReporting(true))}>
              <Flag size={16} /> Report
            </Button>
            <AdminAlbumActions album={album} />
          </div>
        </div>
      </header>
      {album.description && (
        <p className="max-w-2xl whitespace-pre-line text-muted">{album.description}</p>
      )}
      <TrackList
        tracks={tracks}
        numbering="trackNumber"
        showAlbum={false}
        showPlays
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
  return (
    <Button
      variant="ghost"
      aria-pressed={saved}
      loading={save.isPending}
      onClick={requireLogin(() => save.mutate(!saved))}
    >
      {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />} {saved ? 'Saved' : 'Save'}
    </Button>
  );
}
