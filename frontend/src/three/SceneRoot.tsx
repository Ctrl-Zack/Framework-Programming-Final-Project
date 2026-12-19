import { View } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { lazy, Suspense, useEffect } from 'react';
import { NeutralToneMapping } from 'three';
import { resolveLite, useLiteStore } from '@/stores/lite';

// The r3f performance panel, in development only, with ?perf in the URL (FRONTEND_PLAN F2).
const Perf = import.meta.env.DEV
  ? lazy(() => import('r3f-perf').then((m) => ({ default: m.Perf })))
  : null;
const showPerf = new URLSearchParams(window.location.search).has('perf');

/**
 * The one WebGL canvas (FRONTEND_PLAN 5.4). It sits fixed behind the page (z-index -1); pages
 * place drei `<View>`s and each one draws into its own rectangle of this canvas. Frames render
 * on demand only. Pointer events come from #root, so the canvas itself never blocks clicks.
 */
export default function SceneRoot() {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      eventSource={document.getElementById('root')!}
      style={{ position: 'fixed', inset: 0, zIndex: -1 }}
      // Soft shadow maps (PCFSoftShadowMap), cast only by each View's key light (R4).
      shadows="soft"
      onCreated={({ gl }) => {
        // Shader checks read compiler logs (a GPU stall, and harmless driver notes on Windows):
        // on in development to catch real errors, off in the production build.
        gl.debug.checkShaderErrors = import.meta.env.DEV;
        // Neutral (Khronos PBR Neutral) keeps base colours true and only compresses highlights,
        // so chrome and clear coats do not blow out to flat white. The plan's AgX turned every
        // tape colour pastel (FRONTEND_ITERATIVE 5.1, ADR-085).
        gl.toneMapping = NeutralToneMapping;
        gl.toneMappingExposure = 1;
      }}
    >
      <View.Port />
      <RedrawOnScroll />
      <LiteOnContextLoss />
      {Perf && showPerf && (
        <Suspense fallback={null}>
          {/* Over the page's open area: the canvas sits behind the sidebar and bars. */}
          <Perf style={{ top: 88, right: 24, bottom: 'auto', left: 'auto' }} />
        </Suspense>
      )}
    </Canvas>
  );
}

/**
 * A lost WebGL context (driver reset, too many contexts) switches the visit to Lite mode. When
 * the user switches to Lite, the canvas unmounts and three.js drops the context on purpose:
 * by then the app no longer wants 3D, so that loss is not a failure.
 */
function LiteOnContextLoss() {
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    const onLost = () => {
      const lite = useLiteStore.getState();
      if (!resolveLite(lite)) lite.fail();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    return () => canvas.removeEventListener('webglcontextlost', onLost);
  }, [canvas]);
  return null;
}

/** Views follow their page element, so redraw when the page scrolls or the window resizes. */
function RedrawOnScroll() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const redraw = () => invalidate();
    // Capture: scroll events of <main> do not bubble up to window.
    window.addEventListener('scroll', redraw, true);
    window.addEventListener('resize', redraw);
    return () => {
      window.removeEventListener('scroll', redraw, true);
      window.removeEventListener('resize', redraw);
    };
  }, [invalidate]);
  return null;
}
