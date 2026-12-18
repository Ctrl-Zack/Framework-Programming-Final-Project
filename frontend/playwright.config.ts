import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests (FRONTEND_PLAN 9). They run against the local backend with the seed loaded
 * (`docker compose up -d`, then `pnpm start:dev` in backend/); Playwright starts the Vite dev
 * server itself unless one is already running. Browser: Playwright's bundled Chromium
 * (`pnpm exec playwright install chromium` once).
 */
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  fullyParallel: false, // the specs share one seeded dev database
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    // Playing audio needs no click-to-play prompt in headless runs.
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
