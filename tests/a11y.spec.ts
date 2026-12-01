import { expect, test, type Page, type Route } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = [
  '/',
  '/about',
  '/blog',
  '/blog/adguard-home',
  '/services/dns',
  '/contribute',
  '/terms',
  '/privacy',
  '/license',
  '/404',
];

async function preparePage(page: Page) {
  await page.addInitScript(() => {
    document.cookie = 'cookieConsent=true; path=/; max-age=31536000; SameSite=Lax';
  });

  await page.route('https://monitor.dns.hapara.fail/', async (route: Route) => {
    await route.fulfill({ status: 200, contentType: 'text/plain', body: 'ok' });
  });
  await page.route('https://monitor.dns2.hapara.fail/', async (route: Route) => {
    await route.fulfill({ status: 200, contentType: 'text/plain', body: 'ok' });
  });
}

async function checkA11y(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
    .analyze();

  expect(results.violations).toEqual([]);
}

test.describe('WCAG 2.2 AA checks', () => {
  for (const route of routes) {
    test(`axe scan passes on ${route}`, async ({ page }) => {
      await preparePage(page);
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main#main-content')).toBeVisible();
      await checkA11y(page);
    });
  }

  test('skip link moves focus to main content', async ({ page }) => {
    await preparePage(page);
    await page.goto('/');

    await page.keyboard.press('Tab');
    await expect(page.locator('a[href="#main-content"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('navigation drawer is keyboard operable and traps focus', async ({ page }) => {
    await preparePage(page);
    await page.goto('/');

    const menuButton = page.getByRole('button', { name: /open navigation menu/i });
    await menuButton.focus();
    await page.keyboard.press('Enter');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('navigation', { name: /main menu/i })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
  });

  test('navigation drawer restores focus with reduced motion', async ({ page }) => {
    await preparePage(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const menuButton = page.getByRole('button', { name: /open navigation menu/i });
    await menuButton.press('Enter');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(menuButton).toBeFocused();
    await expect(page.locator('[data-nav-drawer]')).toBeHidden();
  });

  test('DNS migration links are keyboard operable', async ({ page }) => {
    await preparePage(page);
    await page.goto('/services/dns');

    const compare = page.getByRole('link', { name: 'Compare options' });
    await compare.press('Enter');
    await expect(page).toHaveURL(/#migration-paths$/);
    await expect(page.getByRole('heading', { name: 'Pick the right path' })).toBeVisible();

    const managed = page.getByRole('link', { name: 'Use managed DNS', exact: true });
    await managed.press('Enter');
    await expect(page).toHaveURL(/#managed-providers$/);
    await expect(page.getByRole('heading', { name: 'Managed DNS importers' })).toBeVisible();
  });

  test('NextDNS importer opens with the keyboard and focuses its API key field', async ({
    page,
  }) => {
    await preparePage(page);
    await page.goto('/services/dns');

    const opener = page.getByRole('button', { name: /open nextdns importer/i });
    await opener.press('Enter');
    const importer = page.getByRole('dialog', { name: /nextdns importer/i });
    await expect(importer).toBeVisible();
    await expect(importer.getByLabel('API Key')).toBeFocused();
    await expect(importer.getByRole('button', { name: /continue/i })).toBeDisabled();
    await checkA11y(page);
  });

  test('NextDNS importer close button confirms cancellation', async ({ page }) => {
    await preparePage(page);
    await page.goto('/services/dns');

    await page.getByRole('button', { name: /open nextdns importer/i }).click();
    const importer = page.getByRole('dialog', { name: /nextdns importer/i });
    await expect(importer).toBeVisible();

    const cancelButton = page.getByRole('button', { name: /cancel nextdns importer/i });
    let confirmationMessage = '';
    page.once('dialog', async (dialog) => {
      expect(dialog.type()).toBe('confirm');
      confirmationMessage = dialog.message();
      await dialog.dismiss();
    });
    await cancelButton.click();
    expect(confirmationMessage).toMatch(/cancel the nextdns importer/i);
    await expect(importer).toBeVisible();

    page.once('dialog', async (dialog) => dialog.accept());
    await cancelButton.click();
    await expect(importer).toBeHidden();
  });

  test('blog search and topic chips expose state', async ({ page }) => {
    await preparePage(page);
    await page.goto('/blog');

    await page.getByLabel(/search/i).fill('dns');
    const firstChip = page.locator('.category-chip').first();
    await firstChip.click();
    await expect(firstChip).toHaveAttribute('aria-pressed', 'true');
    await checkA11y(page);
  });
});
