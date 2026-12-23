import { MODULE_IDS } from '../../src/content/curriculum';
import { expect, noHorizontalScroll, test } from './fixtures';

const ROUTES = ['/', '/start', '/laws', '/solve', '/solve?q=AB%2BAC', '/kmap', '/learn', '/lab', '/lab/builder', '/practice', '/practice/session?mode=rapid', '/practice/session?mode=detective', '/exam', '/diagnostic', '/progress', '/about'];

test.describe('every page loads', () => {
  for (const path of ROUTES) {
    test(`page ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await noHorizontalScroll(page);
    });
  }

  test('all 14 lessons', async ({ page }) => {
    for (const id of MODULE_IDS) {
      await page.goto(`/learn/${id}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText('Mark lesson complete')).toBeVisible();
      await noHorizontalScroll(page);
    }
  });

  test('the footer credits the maker', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer).toContainText('Sahan Perera');
    await expect(footer.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/Sahan-Madusanka-Perera');
    await expect(footer.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/sahan._perera/');
  });

  test('old addresses still work', async ({ page }) => {
    await page.goto('/lab/expression');
    await expect(page).toHaveURL(/\/solve$/);
    await page.goto('/lab/kmap');
    await expect(page).toHaveURL(/\/kmap$/);
  });

  test('unknown pages show a helpful 404', async ({ page }) => {
    await page.goto('/no-such-page');
    await expect(page.getByRole('heading', { name: 'This page outputs 0' })).toBeVisible();
    await page.getByRole('link', { name: 'Go home' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
