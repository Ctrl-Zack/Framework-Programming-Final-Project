/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import { LISTENER, logIn } from './helpers.ts';

test('phone: the page fills the width and the player bar stays at the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page, LISTENER);
  await playFirst(page);

  const pageBox = (await page.locator('#main').boundingBox())!;
  const barBox = (await page.getByRole('contentinfo', { name: 'Player' }).boundingBox())!;
  const MARGIN = 8;
  await expect(page.getByRole('complementary', { name: 'Your library' })).toHaveCount(0);
  expect(pageBox.x).toBe(MARGIN);
  expect(pageBox.width).toBe(390 - 2 * MARGIN);
  expect(barBox.y + barBox.height).toBe(844 - MARGIN);
  expect(pageBox.y + pageBox.height).toBeLessThanOrEqual(barBox.y);
});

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

  await nowPlaying.getByRole('button', { name: 'Close Now playing' }).click();
  await expect(nowPlaying).toHaveCount(0);
  expect((await main.boundingBox())!.width).toBeGreaterThan(mainBox.width);
  const toggle = page.getByRole('button', { name: 'Now playing' });
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(nowPlaying).toBeVisible();
});

test('1280 x 800: opening and closing Now playing never gives the page a scrollbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await logIn(page, LISTENER);
  await playFirst(page);
  const toggle = page.getByRole('button', { name: 'Now playing', exact: true });

  const scrollbars = page.evaluate(async () => {
    const d = document.documentElement;
    const seen = new Set<string>();
    const until = performance.now() + 2500;
    while (performance.now() < until) {
      await new Promise((r) => requestAnimationFrame(r));
      if (d.scrollWidth > d.clientWidth) seen.add('horizontal');
      if (d.scrollHeight > d.clientHeight) seen.add('vertical');
    }
    return [...seen];
  });
  await toggle.click();
  await expect(page.getByRole('complementary', { name: 'Now playing' })).toHaveCount(0);
  await toggle.click();
  await expect(page.getByRole('complementary', { name: 'Now playing' })).toBeVisible();
  expect(await scrollbars).toEqual([]);
});

test('1100 px: Now playing opens in a sheet over the page, Esc closes it and focus goes back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await logIn(page, LISTENER);
  await playFirst(page);

  const nowPlaying = page.getByRole('dialog', { name: 'Now playing' });
  await expect(nowPlaying).toHaveCount(0);
  const toggle = page.getByRole('button', { name: 'Now playing' });
  await toggle.click();
  await expect(nowPlaying).toBeVisible();
  await expect(nowPlaying.getByRole('button', { name: 'Close Now playing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(nowPlaying).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

test('phone: menu sheet closes on navigation and Now playing sheet returns focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page, LISTENER);
  await playFirst(page);

  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Ritmo' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(menu.getByRole('heading', { name: 'Your library' })).toBeVisible();
  await menu.getByRole('link', { name: 'Library', exact: true }).click();
  await expect(menu).toHaveCount(0);

  const toggle = page.getByRole('button', { name: 'Now playing', exact: true });
  await toggle.click();
  const nowPlaying = page.getByRole('dialog', { name: 'Now playing' });
  await expect(nowPlaying).toBeVisible();
  await nowPlaying.getByRole('button', { name: 'Close Now playing' }).click();
  await expect(nowPlaying).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

test('tablet: sidebar is hidden, no horizontal overflow, and Now playing opens as a sheet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await logIn(page, LISTENER);
  await playFirst(page);

  await expect(page.getByRole('complementary', { name: 'Your library' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);

  const toggle = page.getByRole('button', { name: 'Now playing', exact: true });
  await toggle.click();
  const nowPlaying = page.getByRole('dialog', { name: 'Now playing' });
  await expect(nowPlaying).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nowPlaying).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

test('reduced motion: toggling Now playing keeps the page free of scrollbars', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await logIn(page, LISTENER);
  await playFirst(page);

  const toggle = page.getByRole('button', { name: 'Now playing', exact: true });
  await toggle.click();
  await expect(page.getByRole('complementary', { name: 'Now playing' })).toHaveCount(0);
  await toggle.click();
  await expect(page.getByRole('complementary', { name: 'Now playing' })).toBeVisible();
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    y: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));
  expect(overflow).toEqual({ x: false, y: false });
});
