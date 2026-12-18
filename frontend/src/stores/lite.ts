import { create } from 'zustand';
import { hasWebGL } from '@/lib/webgl';
import { toast } from '@/stores/ui';

/** localStorage key for the user's choice (a UI preference, never anything private). */
export const LITE_KEY = 'ritmo.lite';

type LiteInputs = {
  /** The browser can draw 3D at all. */
  webgl: boolean;
  /** 3D failed during this visit (error boundary or lost context). */
  failed: boolean;
  /** The Settings toggle: true = Lite, false = 3D, null = never touched. */
  choice: boolean | null;
  /** The system asks for reduced motion. */
  reducedMotion: boolean;
};

/**
 * The Lite mode rule (ADR-064): without WebGL, or after a 3D failure, always Lite. Otherwise the
 * user's toggle decides; until they touch it, reduced motion turns Lite on.
 */
export function resolveLite({ webgl, failed, choice, reducedMotion }: LiteInputs): boolean {
  if (!webgl || failed) return true;
  return choice ?? reducedMotion;
}

type LiteState = LiteInputs & {
  setChoice: (lite: boolean) => void;
  /** Switches to Lite for the rest of this visit and tells the user why. */
  fail: () => void;
};

function readChoice(): boolean | null {
  try {
    const value = localStorage.getItem(LITE_KEY);
    return value === null ? null : value === 'true';
  } catch {
    return null; // storage blocked: behave as if never set
  }
}

const motionQuery =
  typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

export const useLiteStore = create<LiteState>()((set, get) => ({
  webgl: hasWebGL(),
  failed: false,
  choice: readChoice(),
  reducedMotion: motionQuery?.matches ?? false,
  setChoice: (lite) => {
    try {
      localStorage.setItem(LITE_KEY, String(lite));
    } catch {
      // Not saved, but still applied for this visit.
    }
    set({ choice: lite });
  },
  fail: () => {
    if (get().failed) return;
    set({ failed: true });
    toast('3D stopped working, so Lite mode is on for this visit.', 'error');
  },
}));

// Follow the system setting while the app is open.
motionQuery?.addEventListener('change', (e) => useLiteStore.setState({ reducedMotion: e.matches }));

/** True when the app shows 2D cassettes instead of 3D. Changes apply without a reload. */
export const useLite = () => useLiteStore(resolveLite);

/** True when motion should stay still (auto-rotation), even in 3D mode. */
export const useReducedMotion = () => useLiteStore((s) => s.reducedMotion);
