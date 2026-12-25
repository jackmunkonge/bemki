import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'bemki-dev-password';
export const THEO = 'theo@example.com'; // student, admin, English
export const CAMILA = 'camila@example.com'; // teacher, Portuguese

export async function signIn(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByRole('textbox', { name: /^e-?mail$/i }).fill(email);
  await page.getByRole('textbox', { name: /^(password|senha)$/i }).fill(PASSWORD);
  await page.getByRole('button', { name: /sign in|entrar/i }).click();
  await expect(page).not.toHaveURL(/sign-in/);
}

// Fails on server errors and on the Next.js error screens.
export async function expectPageOk(page: Page, path: string) {
  const res = await page.goto(path);
  expect(res?.status(), `${path} status`).toBeLessThan(400);
  await expect(page.getByText(/application error|internal server error|this page could not be found/i)).toHaveCount(0);
}
