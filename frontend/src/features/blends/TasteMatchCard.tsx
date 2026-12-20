import { Sparkles } from 'lucide-react';
import type { BlendDetail } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

type Props = {
  blend: BlendDetail;
  onOpenStory: () => void;
};

export function TasteMatchCard({ blend, onOpenStory }: Props) {
  const score = blend.matchScore ?? 0;
  const insights = blend.insights;
  const hasColdStart = Boolean(insights?.coldStartUserIds.length);

  return (
    <Card className="bg-secondary/40">
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-muted-foreground">Taste match</p>
            <p className="text-3xl font-extrabold tracking-tight tabular-nums">
              {score}% taste match
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={onOpenStory}>
            <Sparkles className="size-4" />
            View taste story
          </Button>
        </div>

        <Progress value={score} aria-label={`Taste match ${score} percent`} />

        {insights && (insights.sharedArtists.length > 0 || insights.sharedGenres.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {insights.sharedArtists.map((artist) => (
              <Badge key={artist.id} variant="secondary">
                {artist.artistName}
              </Badge>
            ))}
            {insights.sharedGenres.map((genre) => (
              <Badge key={genre.id} variant="outline">
                {genre.name}
              </Badge>
            ))}
          </div>
        )}

        {hasColdStart && (
          <p className="text-xs text-muted-foreground">
            Still learning everyone’s taste—discovery picks fill in the gaps until you play more
            tracks.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
