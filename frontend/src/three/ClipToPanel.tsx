import { useThree } from '@react-three/fiber';
import { useLayoutEffect, type RefObject } from 'react';
import { Vector4 } from 'three';

const scissor = new Vector4();

/**
 * Keeps a View's drawing inside the panel that holds it (the closest `[data-view-clip]`).
 * drei's View draws its whole rectangle, so a tape scrolled half out of the main panel would
 * otherwise draw over the top bar or a side panel. Just before this View's scene renders, its
 * scissor box (bottom-left origin, CSS pixels) is cut down to the part inside the panel.
 */
export function ClipToPanel({ track }: { track: RefObject<HTMLElement | null> }) {
  const get = useThree((s) => s.get);

  useLayoutEffect(() => {
    // Inside a View this is the View's own scene, rendered only for this View.
    const scene = get().scene;
    scene.onBeforeRender = (gl) => {
      const panel = track.current?.closest('[data-view-clip]');
      if (!panel) return;
      const clip = panel.getBoundingClientRect();
      const height = gl.domElement.clientHeight; // the canvas covers the window
      gl.getScissor(scissor);
      const left = Math.max(scissor.x, clip.left);
      const right = Math.min(scissor.x + scissor.z, clip.right);
      const bottom = Math.max(scissor.y, height - clip.bottom);
      const top = Math.min(scissor.y + scissor.w, height - clip.top);
      // Fully outside the panel: an empty box draws nothing.
      gl.setScissor(left, bottom, Math.max(0, right - left), Math.max(0, top - bottom));
    };
    return () => {
      scene.onBeforeRender = () => {};
    };
  }, [get, track]);

  return null;
}
