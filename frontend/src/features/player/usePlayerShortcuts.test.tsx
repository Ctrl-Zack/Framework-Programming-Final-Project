import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackSummary } from '@/api/types';
import { playerStore } from '@/stores/player';
import { usePlayerShortcuts } from './usePlayerShortcuts';

const press = (target: HTMLElement, key: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('usePlayerShortcuts', () => {
  const seek = vi.fn();
  const original = playerStore.getState().seek;
  beforeEach(() => {
    seek.mockClear();
    playerStore.setState({
      queue: [{ key: 'q0', track: { id: 't1' } as TrackSummary }],
      index: 0,
      currentTime: 20,
      seek,
    });
    renderHook(() => usePlayerShortcuts());
  });
  afterEach(() => {
    playerStore.setState({ queue: [], index: -1, seek: original });
    document.body.replaceChildren();
  });

  it('seeks 5 s with the arrow keys when no control has the focus', () => {
    press(document.body, 'ArrowRight');
    expect(seek).toHaveBeenCalledWith(25);
  });

  it.each(['slider', 'radiogroup', 'menu'])(
    'leaves the arrow keys to a focused %s, which moves itself',
    (role) => {
      const control = document.createElement('div');
      control.setAttribute('role', role);
      const inner = document.createElement('span');
      control.append(inner);
      document.body.append(control);
      press(inner, 'ArrowRight');
      press(inner, 'ArrowLeft');
      expect(seek).not.toHaveBeenCalled();
    },
  );
});
