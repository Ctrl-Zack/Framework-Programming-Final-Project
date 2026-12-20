import { expect, test } from '@playwright/test';
import { LISTENER, logIn } from './helpers.ts';

// Layout checks that need a real browser (jsdom has no CSS grid).

test('phone: the page fills the width and the player bar stays at the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page, LISTENER);
  await playFirst(page);

  const pageBox = (await page.locator('#main').boundingBox())!;
  const barBox = (await page.getByRole('contentinfo', { name: 'Player' }).boundingBox())!;
  const MARGIN = 8; // .app-frame padding
  // Your library is in the Menu sheet on phones, so the page takes the full width.
  await expect(page.getByRole('complementary', { name: 'Your library' })).toHaveCount(0);
  expect(pageBox.x).toBe(MARGIN);
  expect(pageBox.width).toBe(390 - 2 * MARGIN);
  expect(barBox.y + barBox.height).toBe(844 - MARGIN);
  expect(pageBox.y + pageBox.height).toBeLessThanOrEqual(barBox.y);
});

/** Starts the first trending track on Home. */
async function playFirst(page: import('@playwright/test').Page) {
  await page
    .getByRole('button', { name: /^Play / })
    .first()
    .click();
  await expect(
    page.getByRole('contentinfo', { name: 'Player' }).getByRole('button', { name: 'Pause' }),
  ).toBeVisible();
}

test('laptop: Your library, the page and Now playing side by side; Now playing closes and reopens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await logIn(page, LISTENER);
  await playFirst(page);

  const library = (await page.getByRole('complementary', { name: 'Your library' }).boundingBox())!;
  const main = page.getByRole('main');
  const mainBox = (await main.boundingBox())!;
  const nowPlaying = page.getByRole('complementary', { name: 'Now playing' });
  const npBox = (await nowPlaying.boundingBox())!;
  expect(library.x + library.width).toBeLessThanOrEqual(mainBox.x);
  expect(mainBox.x + mainBox.width).toBeLessThanOrEqual(npBox.x);
  expect(npBox.x + npBox.width).toBeLessThanOrEqual(1440);

  // Closing gives its column to the page; the bar's toggle brings it back.
  await nowPlaying.getByRole('button', { name: 'Close Now playing' }).click();
  await expect(nowPlaying).toHaveCount(0); // after its slide-out
  expect((await main.boundingBox())!.width).toBeGreaterThan(mainBox.width);
  const toggle = page.getByRole('button', { name: 'Now playing' });
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(nowPlaying).toBeVisible();
});

test('1100 px: Now playing opens in a sheet over the page, Esc closes it and focus goes back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await logIn(page, LISTENER);
  await playFirst(page);

  // A modal sheet here (shadcn Sheet), so it is a dialog rather than a side panel.
  const nowPlaying = page.getByRole('dialog', { name: 'Now playing' });
  await expect(nowPlaying).toHaveCount(0); // closed until opened on narrower screens
  const toggle = page.getByRole('button', { name: 'Now playing' });
  await toggle.click();
  await expect(nowPlaying).toBeVisible();
  await expect(nowPlaying.getByRole('button', { name: 'Close Now playing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(nowPlaying).toHaveCount(0);
  await expect(toggle).toBeFocused();
});
