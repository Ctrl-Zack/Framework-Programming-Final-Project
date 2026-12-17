/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

// The API runs on :3000. Proxying /api and /uploads keeps everything same-origin, so the
// refresh cookie (Path=/api/auth, SameSite=Strict) works without CORS (FRONTEND_PLAN 5.2).
const backend = { target: 'http://localhost:3000', xfwd: true };

/** Absolute path of a React Router ESM file (test alias below). */
const reactRouterFile = (file: string) =>
  fileURLToPath(new URL(`./node_modules/react-router/dist/development/${file}`, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': backend, '/uploads': backend },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // In tests (Node), 'react-router' and 'react-router/dom' resolve to different builds (ESM and
    // CommonJS), so hooks would not find the <Router>. Load both from the ESM files: one copy.
    alias: [
      { find: /^react-router\/dom$/, replacement: reactRouterFile('dom-export.mjs') },
      { find: /^react-router$/, replacement: reactRouterFile('index.mjs') },
    ],
  },
});
