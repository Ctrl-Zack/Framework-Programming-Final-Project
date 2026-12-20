import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { playerAudio, playerStore } from '@/stores/player';
import { usePlaybackTime } from './usePlaybackTime';

describe('usePlaybackTime', () => {
  afterEach(() => {
    vi.useRealTimers();
    playerStore.setState({ status: 'idle', currentTime: 0 });
  });

  it('follows the audio clock on every frame while playing, the store otherwise', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    const clock = vi.spyOn(playerAudio, 'currentTime', 'get').mockReturnValue(10.25);
    playerStore.setState({ status: 'paused', currentTime: 10 });
    const { result } = renderHook(() => usePlaybackTime());
    expect(result.current).toBe(10);

    act(() => playerStore.setState({ status: 'playing' }));
    act(() => vi.advanceTimersToNextFrame());
    expect(result.current).toBe(10.25);
    clock.mockReturnValue(10.27);
    act(() => vi.advanceTimersToNextFrame());
    expect(result.current).toBe(10.27);

    act(() => playerStore.setState({ status: 'paused', currentTime: 42 }));
    expect(result.current).toBe(42);
  });
});
