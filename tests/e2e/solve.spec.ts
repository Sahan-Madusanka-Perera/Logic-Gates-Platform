import type { Page } from '@playwright/test';
import { expect, noHorizontalScroll, test } from './fixtures';

const solve = (page: Page, q: string) => page.goto(`/solve?q=${encodeURIComponent(q)}`);

test('solver: from the home page to every line of the working', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Stuck on a question? Type it here.' }).fill("AB + A'C + BC");
  await page.getByRole('button', { name: 'Solve it' }).click();
  await expect(page).toHaveURL(/\/solve\?q=/);
  await expect(page.getByText('From 6 letters down to 4.')).toBeVisible();
  const working = page.getByRole('list', { name: 'Working' });
  await expect(working.getByText('Redundancy law')).toBeVisible();
  await expect(working).toContainText('the longer term never changes anything');

  // The other way, then exam style, then one line at a time.
  await page.getByRole('radio', { name: /Write every term in full/ }).check();
  await expect(working).toContainText('Idempotent law');
  await page.getByRole('button', { name: 'Hide reasons' }).click();
  await expect(working).not.toContainText('changes nothing');
  await page.getByRole('button', { name: 'One line at a time' }).click();
  const before = await working.getByRole('listitem').count();
  await page.getByRole('button', { name: 'Show the next line' }).click();
  await expect(working.getByRole('listitem')).toHaveCount(before + 1);
  await noHorizontalScroll(page);
});

test('solver: K-map, truth table and circuit tabs agree with the answer', async ({ page }) => {
  await solve(page, "A.B + A.B'");
  await page.getByRole('button', { name: 'K-map', exact: true }).click();
  await expect(page.getByText('A group of 2.')).toBeVisible();
  await page.getByRole('button', { name: 'Truth table', exact: true }).click();
  await expect(page.getByText('Σm(2, 3)')).toBeVisible();
  await page.getByRole('button', { name: 'Circuit', exact: true }).click();
  await page.getByRole('button', { name: 'As given' }).click();
  await expect(page.getByText('4 gates.')).toBeVisible();
  await noHorizontalScroll(page);
});

test('solver: proves, and shows a row when it cannot be proved', async ({ page }) => {
  await solve(page, "Prove that A + A'B = A + B");
  await expect(page.getByRole('heading', { name: 'Yes, they are equal' })).toBeVisible();
  await expect(page.getByText('This equation is the Redundancy law.')).toBeVisible();
  await page.getByRole('radio', { name: /Without the Redundancy law/ }).check();
  await expect(page.getByRole('list', { name: 'Working' })).toContainText('Complement law');

  await solve(page, 'A + B = AB');
  await expect(page.getByRole('heading', { name: 'No, they are not equal' })).toBeVisible();
  await expect(page.getByText('When A = 0, B = 1, the left side is 1 and the right side is 0.')).toBeVisible();
});

test('solver: says what it read, and explains a typing slip', async ({ page }) => {
  await page.goto('/solve');
  const box = page.getByRole('textbox', { name: 'Your question' });
  await box.fill('A NAND B');
  await expect(page.getByText('I read this as')).toBeVisible();
  await box.fill('(A + B');
  await expect(page.getByText('I read this as')).toHaveCount(0);
  await page.getByRole('button', { name: 'Solve it' }).click();
  await expect(page).toHaveURL(/\/solve$/);
  await box.fill('F(A, B, C) = Σm(1, 2, 5)');
  await page.getByRole('button', { name: 'Solve it' }).click();
  await expect(page.getByText('A group of 2.')).toBeVisible();
});

test('K-map: tap cells, fill from a list, and see every equal answer', async ({ page }) => {
  await page.goto('/kmap');
  await page.getByRole('radio', { name: '2 letters' }).click();
  await expect(page.getByText('0 with 1, 4 with 0.')).toBeVisible();
  const map = page.getByRole('grid', { name: 'Karnaugh map' }).first();
  await map.getByRole('gridcell').nth(2).click();
  await map.getByRole('gridcell').nth(3).click();
  await expect(page.getByText('2 with 1, 2 with 0.')).toBeVisible();
  await expect(page.getByText('Simplest SOP:')).toBeVisible();

  await page.getByRole('textbox', { name: 'Or fill it from an expression or a list' }).fill('F(A,B,C) = Σm(0,1,2,5,6,7)');
  await page.getByRole('button', { name: 'Fill the map' }).click();
  await expect(page.getByText('This map has 2 equally simple answers.')).toBeVisible();
  await page.getByRole('button', { name: 'Group 0s (POS)' }).click();
  await expect(page.getByText('Simplest POS:')).toBeVisible();

  await page.getByRole('button', { name: 'Let me try first' }).click();
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible();
  await noHorizontalScroll(page);
});

test('start from zero: the switches explain AND', async ({ page }) => {
  await page.goto('/start');
  await expect(page.getByText('No money.')).toBeVisible();
  await page.getByRole('switch', { name: /Card is in/ }).click();
  await page.getByRole('switch', { name: /PIN is right/ }).click();
  await expect(page.getByText('You get the money.')).toBeVisible();
});
