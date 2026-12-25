import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, noHorizontalScroll, test } from './fixtures';

async function switchToSinhala(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'සිංහල' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'si');
}

/** Visible English sentences that are not marked as English. Gate names, expressions and English names in brackets are fine. */
const leftOver = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const walk = document.createTreeWalker(document.querySelector('main') as Element, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = (n.textContent ?? '').trim();
      const el = n.parentElement;
      if (!el || el.closest('[lang="en"], .sr-only, .expr')) continue;
      if (/[\u0D80-\u0DFF]/.test(text)) continue;
      if (/[a-z]{2,} [a-z]{2,} [a-z]{2,}/i.test(text)) out.push(text.slice(0, 80));
    }
    return out;
  });

test('the language switch works, and is remembered', async ({ page }) => {
  await switchToSinhala(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('තාර්කික ද්වාර');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('තාර්කික ද්වාර');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Logic gates');
});

test('solves and explains in Sinhala, and messages follow the language', async ({ page }) => {
  await switchToSinhala(page);
  await page.goto('/solve?q=AB%2BAB%27');
  const working = page.getByRole('list', { name: 'විසඳුම' });
  await expect(working).toContainText('ප්‍රතිලෝම න්‍යාය');
  await expect(working).toContainText('(Complement law)');
  await page.goto('/kmap');
  await page.getByLabel('නැත්නම් ප්‍රකාශනයකින් හෝ ලැයිස්තුවකින් පුරවන්න').fill('A + (B');
  await page.getByRole('button', { name: 'සිතියම පුරවන්න' }).click();
  await expect(page.getByText('වරහන වැසීමට')).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByText('is missing')).toBeVisible();
});

test('says so when a page is still in English', async ({ page }) => {
  await switchToSinhala(page);
  await page.goto('/exam');
  await expect(page.getByRole('note').filter({ hasText: 'ඉංග්‍රීසියෙන් පමණි' })).toBeVisible();
});

const PAGES = ['/', '/start', '/laws', '/learn', '/lab', '/practice', '/practice/session?mode=mixed', '/kmap', '/solve?q=AB%2BA%27C%2BBC', '/solve?q=A%2BA%27B%3DA%2BB', '/learn/foundations', '/learn/basic-gates', '/learn/switch-circuits', '/learn/boolean-laws', '/learn/karnaugh-maps', '/learn/adders', '/learn/storing-bits', '/learn/integrated-circuits', '/learn/common-mistakes'];
for (const path of PAGES) {
  test(`no English left over, no sideways scroll and no axe violations on ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await switchToSinhala(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByText('පියවර සකසමින්…')).toHaveCount(0);
    expect(await leftOver(page)).toEqual([]);
    await noHorizontalScroll(page);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  });
}
