import { expect, test, type Page } from '@playwright/test';

const editorGroup = (page: Page) => page.getByRole('region', { name: 'Editör grubu 1' });
const agent = (page: Page) => page.getByRole('complementary', { name: 'Ajan' });
const status = (page: Page) => page.getByRole('contentinfo', { name: 'Durum çubuğu' });
const codeLines = (page: Page) => editorGroup(page).locator('.monaco-editor .view-lines');

test('opens the empty workspace offline and starts a working set from the explorer', async ({
  baseURL,
  page,
}) => {
  if (!baseURL) throw new Error('The demo preview URL was not configured.');
  const localOrigin = new URL(baseURL).origin;
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== localOrigin) {
      externalRequests.push(url.origin);
    }
  });

  await page.goto('/');
  await expect(
    editorGroup(page).getByRole('heading', { name: 'auth-lab', level: 1 }),
  ).toBeVisible();
  await expect(editorGroup(page)).toContainText('Çalışma seti 0/5');
  await expect(page.getByRole('region', { name: 'Alt panel' })).toBeVisible();
  expect(await page.evaluate(() => 'agentIde' in window)).toBe(false);

  await page
    .getByRole('tree', { name: 'auth-lab dosyaları' })
    .getByRole('button', { name: 'session.ts' })
    .click();
  await expect(codeLines(page)).toContainText('export interface AuthSession');
  await expect(editorGroup(page).getByRole('tab', { name: /session\.ts/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(editorGroup(page)).toContainText('Çalışma seti 1/5');
  // Göreli içe aktarmalar çözülür: temiz projede tanılama yoktur.
  await expect(status(page).getByRole('button', { name: 'Hata 0 · Uyarı 0' })).toBeVisible();
  expect(externalRequests).toEqual([]);
});

test('keyboard shortcuts toggle panels and the theme switch swaps the palette', async ({
  page,
}) => {
  await page.goto('/');
  const bottom = page.getByRole('region', { name: 'Alt panel' });
  await expect(bottom).toBeVisible();
  await page.keyboard.press('Control+j');
  await expect(bottom).toBeHidden();
  await page.keyboard.press('Control+j');
  await expect(bottom).toBeVisible();

  await page.keyboard.press('Control+b');
  await expect(page.getByRole('complementary', { name: 'Gezgin' })).toBeHidden();
  await page.keyboard.press('Control+b');
  await expect(page.getByRole('complementary', { name: 'Gezgin' })).toBeVisible();

  const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.getByRole('button', { name: 'Açık temaya geç' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(lightBg).not.toBe(darkBg);
  await page.getByRole('button', { name: 'Koyu temaya geç' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('the finder opens a file by name and the problems panel reports draft diagnostics', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dosya, sembol ya da komut bul (Ctrl P)' }).click();
  const finder = page.getByRole('combobox', { name: 'Dosya, sembol, komut ya da ajan isteği' });
  await expect(finder).toBeFocused();
  // Bul düğmesi paleti dosya kipinde (@) açar.
  await expect(finder).toHaveValue('@');
  await finder.fill('@login');
  await finder.press('Enter');
  await expect(editorGroup(page).getByRole('tab', { name: /login\.ts/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(codeLines(page)).toContainText('export function login');

  await page.goto('/?durum=2');
  const problems = page.getByRole('region', { name: 'Alt panel' });
  await expect(problems.getByRole('tab', { name: /Sorunlar/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(problems).toContainText('‘expiresAt’ özelliği');
  await expect(problems).toContainText('türünde eksik ancak ‘AuthSession’ türünde gerekli.');
  await expect(problems).toContainText('TS2741');
  await expect(status(page).getByRole('button', { name: 'Hata 1 · Uyarı 0' })).toBeVisible();
});

test('every demo state renders without runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (let state = 1; state <= 8; state += 1) {
    await page.goto(`/?durum=${String(state)}`);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(status(page)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test.describe('narrow viewport', () => {
  test.use({ viewport: { width: 720, height: 480 } });

  test('keeps the diff visible and opens the agent as a drawer', async ({ page }) => {
    await page.goto('/?durum=3');
    await expect(editorGroup(page).getByRole('tab', { name: /Diff · N-024/ })).toBeVisible();
    await expect(page.getByRole('region', { name: /Diff içeriği/ })).toContainText(
      'AUTH_TEST_KEY=sk_test_••••••••',
    );
    await expect(agent(page)).toBeHidden();

    await page.getByRole('button', { name: 'Ajan', exact: true }).click();
    await expect(
      agent(page).getByRole('button', { name: 'Engelli adımı plandan çıkar' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(agent(page)).toBeHidden();
  });
});
