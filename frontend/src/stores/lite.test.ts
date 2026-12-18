import { beforeEach, describe, expect, it } from 'vitest';
import { LITE_KEY, resolveLite, useLiteStore } from './lite';
import { useUiStore } from './ui';

const base = { webgl: true, failed: false, choice: null, reducedMotion: false };

describe('resolveLite (ADR-064)', () => {
  it('is 3D by default when WebGL works', () => {
    expect(resolveLite(base)).toBe(false);
  });

  it('is always Lite without WebGL or after a failure, whatever the toggle says', () => {
    expect(resolveLite({ ...base, webgl: false, choice: false })).toBe(true);
    expect(resolveLite({ ...base, failed: true, choice: false })).toBe(true);
  });

  it('follows reduced motion until the user chooses', () => {
    expect(resolveLite({ ...base, reducedMotion: true })).toBe(true);
    expect(resolveLite({ ...base, reducedMotion: true, choice: false })).toBe(false);
    expect(resolveLite({ ...base, choice: true })).toBe(true);
  });
});

describe('useLiteStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useLiteStore.setState({ ...base });
    useUiStore.setState({ toasts: [] });
  });

  it('saves the choice in localStorage', () => {
    useLiteStore.getState().setChoice(true);
    expect(localStorage.getItem(LITE_KEY)).toBe('true');
    expect(useLiteStore.getState().choice).toBe(true);
  });

  it('fail() switches to Lite once, with one toast', () => {
    useLiteStore.getState().fail();
    useLiteStore.getState().fail();
    expect(resolveLite(useLiteStore.getState())).toBe(true);
    expect(useUiStore.getState().toasts).toHaveLength(1);
    expect(localStorage.getItem(LITE_KEY)).toBeNull(); // not saved: only for this visit
  });
});
