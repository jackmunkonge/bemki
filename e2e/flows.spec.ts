// The main things people do in Bemki, end to end against the seeded data.
import { expect, test } from '@playwright/test';
import { CAMILA, expectPageOk, PASSWORD, signIn, THEO } from './helpers';

test('student approves a suggested card', async ({ page }) => {
  await signIn(page, THEO);
  await page.goto('/inbox');
  const suggested = page.getByRole('radio', { name: /^To check \d+$/ });
  const approved = page.getByRole('radio', { name: /^Approved \d+$/ });
  // The count is part of the radio's accessible name, e.g. radio "To check 24".
  const count = async (r: typeof suggested) => Number((await r.ariaSnapshot()).match(/(\d+)"/)![1]);
  const [s0, a0] = [await count(suggested), await count(approved)];
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  // The segmented control keeps its radio inputs visually hidden, so check they exist.
  await expect(page.getByRole('radio', { name: `To check ${s0 - 1}` })).toHaveCount(1);
  await expect(page.getByRole('radio', { name: `Approved ${a0 + 1}` })).toHaveCount(1);
  // Undo puts it back.
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('radio', { name: `To check ${s0}` })).toHaveCount(1);
});

test('a class shows only its own lessons', async ({ page }) => {
  await signIn(page, THEO);
  const lessons = page.locator('main a[href^="/lessons/"]');
  const hrefs = () => lessons.evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  await page.goto('/lessons');
  await expect(lessons.first()).toBeVisible();
  const before = await hrefs();
  const other = (await page.getByRole('button', { name: /Camila/ }).count()) ? /Mwila/ : /Camila/;
  await page.getByRole('button', { name: /Camila|Mwila/ }).first().click();
  await page.getByRole('menuitem', { name: other }).or(page.getByRole('menuitemradio', { name: other })).click();
  await expect(page.getByRole('button', { name: other })).toBeVisible();
  await expect.poll(async () => (await hrefs()).filter((h) => before.includes(h)).length).toBe(0);
  // A link into the first class switches back by itself.
  await page.goto(before[0]!);
  await expect(page.getByRole('button', { name: other })).toHaveCount(0);
});

test('teacher adds an item to a lesson and takes it back to a draft', async ({ page }) => {
  const word = `palavra ${Date.now()}`;
  await signIn(page, CAMILA);
  await page.goto('/lessons');
  await page.locator('main a[href^="/lessons/"]').first().click();
  await page.getByRole('textbox', { name: 'Português' }).fill(word);
  await page.getByRole('textbox', { name: 'Inglês' }).fill('a test word');
  await page.keyboard.press('Enter');
  const more = page.getByRole('button', { name: `Mais opções para ${word}` });
  await more.click();
  await page.getByRole('menuitem', { name: 'Voltar para rascunho' }).click();
  await more.click();
  await expect(page.getByRole('menuitem', { name: 'Marcar como pronto' })).toBeVisible();
});

test('teacher sets homework and the student sees it', async ({ browser }) => {
  const title = `E2E homework ${Date.now()}`;
  const teacher = await browser.newPage();
  await signIn(teacher, CAMILA);
  await teacher.goto('/homework');
  await teacher.getByRole('button', { name: 'Novo dever de casa' }).click();
  const dialog = teacher.getByRole('dialog', { name: 'Novo dever de casa' });
  await dialog.getByRole('textbox', { name: 'Título' }).fill(title);
  await dialog.getByRole('button', { name: 'Adicionar dever de casa' }).click();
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
  // The switch's real input is visually hidden, so toggle it with the keyboard.
  const features = page.getByRole('switch', { name: 'Admin features' });
  await features.press('Space');
  await expect(features).not.toBeChecked();
  await expect(page.getByText('Courses and invites')).toHaveCount(0);
  await page.goto('/feedback');
  await expect(page).not.toHaveURL(/feedback/);
  await page.goto('/settings');
  await features.press('Space');
  await expect(page.getByText('Courses and invites')).toBeVisible();
});

test('a removed teacher rejoins with their old email', async ({ page, browser }) => {
  await signIn(page, THEO);
  await page.goto('/settings');
  const links = page.getByText(/\/invite\/\w+/).or(page.locator('input[value*="/invite/"]'));
  await expect(links).toHaveCount(1); // Chibemba has no teacher
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(links).toHaveCount(2);
  // Portuguese comes first.
  const url = await links.first().evaluate((el) => (el as HTMLInputElement).value ?? el.textContent);

  const teacher = await (await browser.newContext({ locale: 'en-GB' })).newPage();
  await teacher.goto(url!);
  await teacher.getByRole('textbox', { name: 'Email' }).fill(CAMILA);
  // The seeded password, so later tests can still sign in.
  await teacher.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
  await teacher.getByRole('button', { name: 'Continue' }).click();
  // Straight in, past onboarding, with their lessons still there.
  await expect(teacher).toHaveURL(/:\d+\/$/);
  await teacher.goto('/lessons');
  await expect(teacher.locator('main a[href^="/lessons/"]').first()).toBeVisible();
  await teacher.context().close();
});
