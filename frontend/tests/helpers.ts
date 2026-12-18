import { expect, type Page } from '@playwright/test';

/** Seed accounts (backend/prisma/seed.ts); development values only. */
export const LISTENER = { email: 'listener@ritmo.local', password: 'Listener#12345' };
export const ARTIST = { email: 'artist@ritmo.local', password: 'Artist#12345' };

export async function logIn(page: Page, account: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/');
}
