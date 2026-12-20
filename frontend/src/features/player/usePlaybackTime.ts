import { useEffect, useState } from 'react';
import { playerAudio, usePlayer } from '@/stores/player';

export function usePlaybackTime(): number {
  const storeTime = usePlayer((s) => s.currentTime);
  const playing = usePlayer((s) => s.status === 'playing');
  const [frameTime, setFrameTime] = useState<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      setFrameTime(playerAudio.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setFrameTime(null);
    };
  }, [playing]);

  return playing && frameTime !== null ? frameTime : storeTime;
}
