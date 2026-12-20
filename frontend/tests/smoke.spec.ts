import { expect, test } from '@playwright/test';
import { ARTIST, LISTENER, logIn } from './helpers.ts';

test('listener: search, play for 3 s, make a mixtape with the track, log out', async ({ page }) => {
  const tape = `Smoke Tape ${Date.now()}`;
  await logIn(page, LISTENER);

  await page.getByPlaceholder('Search tracks, albums, artists, mixtapes').fill('Rewind Morning');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=Rewind/);

  await page.getByRole('button', { name: 'Play Rewind Morning' }).first().click();
  const player = page.getByRole('contentinfo', { name: 'Player' });
  await expect(player.getByRole('link', { name: 'Rewind Morning' })).toBeVisible();
  await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.waitForTimeout(3000);
  expect(
    Number(await player.getByRole('slider', { name: 'Seek' }).getAttribute('aria-valuenow')),
  ).toBeGreaterThanOrEqual(2);
  await expect(player.getByText('Preview', { exact: true })).toHaveCount(0);

  await page.getByLabel('More actions for Rewind Morning').first().click();
  await page.getByRole('menuitem', { name: 'Add to mixtape…' }).click();
  await page
    .getByRole('dialog', { name: 'Add to mixtape' })
    .getByRole('button', { name: 'New mixtape' })
    .click();
  const form = page.getByRole('dialog', { name: 'New mixtape' });
  await form.getByLabel('Title').fill(tape);
  await form.getByRole('button', { name: 'Create mixtape' }).click();
  await expect(page.getByText(`Added "Rewind Morning" to ${tape}`)).toBeVisible();

  await page.goto('/library?tab=mixtapes');
  await expect(
    page.getByRole('complementary', { name: 'Your library' }).getByRole('link', { name: tape }),
  ).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: tape }).click();
  await expect(page.getByRole('heading', { name: tape })).toBeVisible();
  await expect(page.getByRole('main').getByText('Rewind Morning')).toBeVisible();

  await page.getByLabel(`More actions for ${tape}`).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page
    .getByRole('alertdialog', { name: 'Delete mixtape' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page).toHaveURL(/\/library\?tab=mixtapes/);
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();
});

test('artist: the studio dashboard shows the KPIs', async ({ page }) => {
  await logIn(page, ARTIST);
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  const kpis = page.getByRole('region', { name: 'Key figures' });
  for (const label of ['Plays', 'Unique listeners', 'New followers', 'New likes'])
    await expect(kpis.getByText(label, { exact: true })).toBeVisible();
  await expect(page.getByRole('figure').first()).toBeVisible();
});
