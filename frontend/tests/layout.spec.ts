import { expect, test } from '@playwright/test';
import { LISTENER, logIn } from './helpers.ts';

// Layout checks that need a real browser (jsdom has no CSS grid).

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ritmo.lite', 'true'));
});

test('phone: the deck panel fills the page area and the player bar stays at the bottom', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page, LISTENER);

  // Play the first trending track, then open the deck from the player bar.
  await page
    .getByRole('button', { name: /^Play / })
    .first()
    .click();
  await page.locator('#deck-toggle').click();

  const deck = page.getByRole('region', { name: 'Tape deck' });
  await expect(deck).toBeVisible();
  const deckBox = (await deck.boundingBox())!;
  // The page stays mounted (hidden) under the deck, so it still has its box.
  const pageBox = (await page.locator('#main').boundingBox())!;
  const barBox = (await page.getByRole('contentinfo', { name: 'Player' }).boundingBox())!;

  // Exactly the page's area: full width inside the frame's margin, above the player bar.
  const MARGIN = 8; // .app-frame padding
  expect(deckBox).toEqual(pageBox);
  expect(deckBox.x).toBe(MARGIN);
  expect(deckBox.width).toBe(390 - 2 * MARGIN);
  expect(barBox.x).toBe(MARGIN);
  expect(barBox.width).toBe(390 - 2 * MARGIN);
  expect(barBox.y + barBox.height).toBe(844 - MARGIN);
  expect(deckBox.y + deckBox.height).toBeLessThanOrEqual(barBox.y);

  // Stop the tape so the next spec starts clean.
  await page.getByRole('button', { name: 'Stop' }).first().click();
});

/** Starts the first trending track (Lite mode, so no 3D is needed). */
async function playFirst(page: import('@playwright/test').Page) {
  await page
    .getByRole('button', { name: /^Play / })
    .first()
    .click();
  await expect(
    page.getByRole('contentinfo', { name: 'Player' }).getByRole('button', { name: 'Pause' }),
  ).toBeVisible();
}

test('laptop: Your tapes, the page and Now playing side by side; Now playing closes and reopens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await logIn(page, LISTENER);
  await playFirst(page);

  const tapes = (await page.getByRole('complementary', { name: 'Your tapes' }).boundingBox())!;
  const main = page.getByRole('main');
  const mainBox = (await main.boundingBox())!;
  const nowPlaying = page.getByRole('complementary', { name: 'Now playing' });
  const npBox = (await nowPlaying.boundingBox())!;
  expect(tapes.x + tapes.width).toBeLessThanOrEqual(mainBox.x);
  expect(mainBox.x + mainBox.width).toBeLessThanOrEqual(npBox.x);
  expect(npBox.x + npBox.width).toBeLessThanOrEqual(1440);

  // Closing gives its column to the page; the bar's toggle brings it back.
  await nowPlaying.getByRole('button', { name: 'Close Now playing' }).click();
  await expect(nowPlaying).toHaveCount(0);
  expect((await main.boundingBox())!.width).toBeGreaterThan(mainBox.width);
  const toggle = page.getByRole('button', { name: 'Now playing' });
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(nowPlaying).toBeVisible();
});

test('1100 px: Now playing opens over the page, Esc closes it and focus goes back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await logIn(page, LISTENER);
  await playFirst(page);

  const nowPlaying = page.getByRole('complementary', { name: 'Now playing' });
  await expect(nowPlaying).toHaveCount(0); // closed until opened on narrower screens
  const toggle = page.getByRole('button', { name: 'Now playing' });
  await toggle.click();
  await expect(nowPlaying).toBeVisible();
  await expect(nowPlaying.getByRole('button', { name: 'Close Now playing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(nowPlaying).toHaveCount(0);
  await expect(toggle).toBeFocused();
});
