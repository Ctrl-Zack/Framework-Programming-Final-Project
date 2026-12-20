import { expect, test } from '@playwright/test';
import { ARTIST, LISTENER, logIn } from './helpers.ts';

test('blend: view seeded Blend, open Taste Story, create and join via invite link', async ({
  page,
}) => {
  await logIn(page, LISTENER);
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Blends' }).click();
  await expect(page).toHaveURL(/\/blends/);

  // Open the seeded active Blend and inspect Taste Story.
  await page.getByRole('link', { name: /Demo Listener \+ Pita Kaset/ }).click();
  await expect(page.getByText(/% taste match/)).toBeVisible();
  await page.getByRole('button', { name: 'View taste story' }).click();
  await expect(page.getByRole('dialog', { name: 'Taste story' })).toBeVisible();
  await page.keyboard.press('Escape');

  // Create a temporary Blend and capture its invite link.
  await page.goto('/blends');
  await page.getByRole('button', { name: 'New Blend' }).click();
  const dialog = page.getByRole('dialog', { name: 'New Blend' });
  await dialog.getByLabel('Title (optional)').fill('Smoke Blend');
  await dialog.getByRole('button', { name: 'Create Blend' }).click();
  const inviteUrl = await page.getByLabel('Invite link').inputValue();
  const invitePath = new URL(inviteUrl).pathname;
  await page.getByRole('button', { name: 'Open Blend' }).click();
  await expect(page.getByRole('heading', { name: 'Smoke Blend' })).toBeVisible();
  const blendPath = new URL(page.url()).pathname;

  // Log out and join as the second seeded account.
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();
  await logIn(page, ARTIST);
  await page.goto(invitePath);
  await page.getByRole('button', { name: 'Join Blend' }).click();
  await expect(page).toHaveURL(new RegExp(blendPath));
  await expect(page.getByText(/% taste match/)).toBeVisible();

  // Clean up: both users leave the temporary Blend.
  await page.getByLabel('More actions for Smoke Blend').click();
  await page.getByRole('menuitem', { name: 'Leave Blend' }).click();
  await page
    .getByRole('alertdialog', { name: 'Leave Blend' })
    .getByRole('button', { name: 'Leave' })
    .click();
  await expect(page).toHaveURL(/\/blends/);

  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();
  await logIn(page, LISTENER);
  await page.goto(blendPath);
  await page.getByLabel('More actions for Smoke Blend').click();
  await page.getByRole('menuitem', { name: 'Leave Blend' }).click();
  await page
    .getByRole('alertdialog', { name: 'Leave Blend' })
    .getByRole('button', { name: 'Leave' })
    .click();
  await expect(page).toHaveURL(/\/blends/);
});
