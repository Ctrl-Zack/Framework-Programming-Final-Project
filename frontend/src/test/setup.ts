// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library cleans up automatically only with Vitest globals, which this project does not use.
afterEach(cleanup);

// jsdom has no canvas drawing; without this stub it logs "Not implemented" for every getContext.
HTMLCanvasElement.prototype.getContext = () => null;
