// Every screen loads for each role, on desktop and phone.
import { expect, test } from '@playwright/test';
import { CAMILA, expectPageOk, signIn, THEO } from './helpers';

const STUDENT_PAGES = ['/', '/lessons', '/capture', '/inbox', '/export', '/homework', '/calendar', '/notifications', '/settings', '/feedback'];
const TEACHER_PAGES = ['/', '/lessons', '/lessons/new', '/homework', '/calendar', '/notifications', '/settings'];

test('signed-out visitors go to sign in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/sign-in/);
});

test('a wrong password is refused', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('textbox', { name: /^email$/i }).fill(THEO);
  await page.getByRole('textbox', { name: /^password$/i }).fill('not-the-password');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByText(/don’t match an account/i)).toBeVisible();
});

test('student screens load', async ({ page }) => {
  await signIn(page, THEO);
  for (const path of STUDENT_PAGES) await expectPageOk(page, path);
});

test('teacher screens load', async ({ page }) => {
  await signIn(page, CAMILA);
  for (const path of TEACHER_PAGES) await expectPageOk(page, path);
});
