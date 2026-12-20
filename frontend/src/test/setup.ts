// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect.
import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { afterEach } from 'vitest';

// Testing Library cleans up automatically only with Vitest globals, which this project does not use.
afterEach(cleanup);

// findBy* waits up to 3 s (default 1 s): with every file running in parallel, a page that renders
// 20 list rows can take longer than 1 s to appear. Only the wait changes, not what is checked.
configure({ asyncUtilTimeout: 3000 });

// Animations finish at once in tests: a removed row or closed panel leaves the DOM right away.
MotionGlobalConfig.skipAnimations = true;

// jsdom has no canvas drawing; without this stub it logs "Not implemented" for every getContext.
HTMLCanvasElement.prototype.getContext = () => null;

// jsdom has no ResizeObserver; Radix (slider, popovers) only needs it to exist, as nothing resizes.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
