// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { afterEach, vi } from 'vitest';

// Testing Library cleans up automatically only with Vitest globals, which this project does not use.
afterEach(cleanup);

// Animations finish at once in tests: a removed row or closed panel leaves the DOM right away.
MotionGlobalConfig.skipAnimations = true;

// jsdom has no canvas drawing; without this stub it logs "Not implemented" for every getContext.
HTMLCanvasElement.prototype.getContext = () => null;

// jsdom cannot run the SVG filters of the liquid glass library (ADR-075): every test gets a stand-in
// Surface that only adds its hidden span, like the real one, and no custom elements are registered.
vi.mock('@/vendor/liquidglass/components.js', () => ({
  engine: 'unknown',
  Surface: class {
    // The same class as the real span, so tests can find the glass body.
    root = Object.assign(document.createElement('span'), { className: 'lg-surface' });
    mode = null;
    constructor(host: HTMLElement) {
      host.prepend(this.root);
    }
    attach() {}
    detach() {}
    setDelta() {}
    update() {}
  },
  // No frames in jsdom: the spring goes straight to its target.
  createSpring: (initial: number, onUpdate: (value: number, velocity: number) => void) => {
    let value = initial;
    return {
      set(target: number) {
        value = target;
        onUpdate(value, 0);
      },
      get value() {
        return value;
      },
      stop() {},
    };
  },
}));

// jsdom has no layout, so nothing ever resizes; GlassTabs only needs the constructor to exist.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
