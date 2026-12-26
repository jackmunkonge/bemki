// The main things people do in Bemki, end to end against the seeded data.
import { expect, test } from '@playwright/test';
import { CAMILA, expectPageOk, signIn, THEO } from './helpers';

test('student approves a suggested card', async ({ page }) => {
  await signIn(page, THEO);
  await page.goto('/inbox');
  const suggested = page.getByRole('radio', { name: /^Suggested \d+$/ });
  const approved = page.getByRole('radio', { name: /^Approved \d+$/ });
  // The count is part of the radio's accessible name, e.g. radio "Suggested 24".
  const count = async (r: typeof suggested) => Number((await r.ariaSnapshot()).match(/(\d+)"/)![1]);
  const [s0, a0] = [await count(suggested), await count(approved)];
  await page.getByRole('button', { name: 'Approve and next' }).click();
  // The segmented control keeps its radio inputs visually hidden, so check they exist.
  await expect(page.getByRole('radio', { name: `Suggested ${s0 - 1}` })).toHaveCount(1);
  await expect(page.getByRole('radio', { name: `Approved ${a0 + 1}` })).toHaveCount(1);
});

test('teacher sets homework and the student sees it', async ({ browser }) => {
  const title = `E2E homework ${Date.now()}`;
  const teacher = await browser.newPage();
  await signIn(teacher, CAMILA);
  await teacher.goto('/homework');
  await teacher.getByRole('button', { name: 'Novo dever de casa' }).click();
  const dialog = teacher.getByRole('dialog', { name: 'Novo dever de casa' });
  await dialog.getByRole('textbox', { name: 'Título' }).fill(title);
  await dialog.getByRole('button', { name: 'Novo dever de casa' }).click();
  // Saving opens the new homework.
  await expect(teacher.getByRole('heading', { name: title })).toBeVisible();

  const student = await browser.newPage();
  await signIn(student, THEO);
  await student.goto('/homework');
  await student.getByRole('link', { name: title }).click();
  await expect(student.getByRole('heading', { name: title })).toBeVisible();
  await Promise.all([teacher.context().close(), student.context().close()]);
});

test('lesson and homework detail pages open', async ({ page }) => {
  await signIn(page, THEO);
  for (const list of ['/lessons', '/homework']) {
    await page.goto(list);
    const href = await page.locator(`main a[href^="${list}/"]`).first().getAttribute('href');
    expect(href, `a link on ${list}`).toBeTruthy();
    await expectPageOk(page, href!);
  }
});

test('admin turns admin features off and back on', async ({ page }) => {
  await signIn(page, THEO);
  await page.goto('/settings');
  await expect(page.getByText('Courses and invites')).toBeVisible();
  await page.getByRole('button', { name: 'Turn off admin features' }).click();
  await expect(page.getByRole('button', { name: 'Turn on admin features' })).toBeVisible();
  await expect(page.getByText('Courses and invites')).toHaveCount(0);
  await page.goto('/feedback');
  await expect(page).not.toHaveURL(/feedback/);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Turn on admin features' }).click();
  await expect(page.getByText('Courses and invites')).toBeVisible();
});
