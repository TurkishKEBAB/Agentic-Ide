import { expect, test, type Locator, type Page } from '@playwright/test';

const fileTree = (page: Page) => page.getByTestId('v2-file-tree');
const taskPanel = (page: Page) => page.getByTestId('v2-assistant');
const file = (page: Page, name: string) =>
  fileTree(page).getByRole('button', { name, exact: true });
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const editorLines = (page: Page) => page.locator('.monaco-editor .view-lines');
const fileStatus = (page: Page) => page.locator('#file-status');
const apply = (page: Page) => button(page, 'Onaylı yamayı uygula');
const applyEnabled = (page: Page) => apply(page).and(page.getByRole('button', { disabled: false }));
const decision = (page: Page) => page.getByTestId('v2-decision');

async function tabActivate(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  for (let step = 0; step < 55; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      await expect(target).toBeFocused();
      expect(await target.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
      await expect(target).toHaveCSS('outline-style', 'solid');
      await page.keyboard.press('Enter');
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error('The expected control could not be reached with Tab.');
}

async function openPractice(page: Page): Promise<void> {
  await page.goto('/');
  await button(page, 'Deneme projesini aç').click();
  await expect(fileTree(page)).toBeVisible();
}

async function openExercise(page: Page, label: string): Promise<void> {
  await page.goto('/');
  await button(page, 'Yardım').click();
  await button(page, label).click();
}

async function insertAtStart(page: Page, text: string): Promise<void> {
  await editorLines(page).click({ position: { x: 35, y: 10 } });
  await page.keyboard.press('Control+Home');
  await page.keyboard.insertText(text);
}

test('keyboard navigation completes the example request through explicit approval and undo', async ({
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
  const start = button(page, 'Deneme projesini aç');
  await expect(page.getByTestId('v2-status')).toContainText('Deneme projesi · Bellek içi');
  expect(await page.evaluate(() => 'agentIde' in window)).toBe(false);
  await tabActivate(page, start);
  await tabActivate(page, file(page, 'session.ts'));
  await expect(editorLines(page)).toContainText('interface AuthSession');

  await tabActivate(page, button(page, 'Örnek isteği kullan'));
  await expect(page.getByLabel('Ajan isteği', { exact: true })).toHaveValue(/AuthSession/);
  await tabActivate(page, button(page, 'İsteği gönder'));
  await expect(taskPanel(page)).toContainText('Plan');
  await tabActivate(page, button(page, 'Diff’i aç'));
  await expect(page.getByTestId('v2-diff')).toBeVisible();
  await expect(applyEnabled(page)).toHaveCount(0);
  await tabActivate(page, button(page, 'Engelli adımı plandan çıkar'));
  await tabActivate(page, button(page, 'Diff’i aç'));
  await expect(applyEnabled(page)).toHaveCount(0);

  await tabActivate(page, button(page, 'Seçimi onayla'));
  await expect(apply(page)).toBeEnabled();
  await page.getByTestId('v2-diff').locator('.diff-canvas').press('Control+Enter');
  await expect(apply(page)).toBeEnabled();
  await tabActivate(page, apply(page));
  await tabActivate(page, file(page, 'session.ts'));
  await expect(editorLines(page)).toContainText('expiresAt');

  await tabActivate(page, taskPanel(page).getByRole('button', { name: 'Bu seti geri al' }));
  await tabActivate(page, file(page, 'session.ts'));
  await expect(editorLines(page)).not.toContainText('expiresAt');
  expect(externalRequests).toEqual([]);
});

test('an expired approval prevents apply until the diff is reviewed again', async ({ page }) => {
  await openExercise(page, 'Süresi dolan onay');
  await expect(page.getByTestId('v2-diff')).toBeVisible();
  await button(page, 'Seçimi onayla').click();
  await expect(apply(page)).toBeEnabled();

  await button(page, 'Süre dolumunu göster').click();
  await expect(taskPanel(page)).toContainText(/süresi doldu/i);
  await expect(applyEnabled(page)).toHaveCount(0);
  await expect(button(page, 'Seçimi onayla')).toBeDisabled();

  await button(page, 'Diff’i aç').click();
  await button(page, 'Seçimi onayla').click();
  await expect(apply(page)).toBeEnabled();
});

test('undo conflict keeps the subsequent live edit and history opens read-only', async ({
  page,
}) => {
  await openExercise(page, 'Çakışmalı geri alma');
  await taskPanel(page).getByRole('button', { name: 'Bu seti geri al' }).click();
  await expect(taskPanel(page).getByText('Geri alma durdu', { exact: true })).toBeVisible();
  await button(page, 'Canlı dosyada aç').click();
  await expect(editorLines(page)).toContainText(/dış\s+düzenleme/i);

  await button(page, 'Geçmiş').click();
  await button(page, 'Başlangıç kodunu görüntüle').click();
  await expect(page.getByText(/Geçmiş görüntüsü/).first()).toBeVisible();
  await expect(editorLines(page)).not.toContainText('expiresAt');
  await insertAtStart(page, 'history must stay read-only');
  await expect(editorLines(page)).not.toContainText('history must stay read-only');
  await page.locator('#editor-banner').getByRole('button', { name: 'Canlıya dön' }).click();
  await expect(editorLines(page)).toContainText(/dış\s+düzenleme/i);
});

test('sixth file asks what to do and cancel preserves the draft', async ({ page }) => {
  await openPractice(page);
  await file(page, 'session.ts').click();
  await insertAtStart(page, '// v2 draft sentinel\n');

  for (const basename of ['login.ts', 'token.ts', 'middleware.ts', 'README.md']) {
    await file(page, basename).click();
  }
  await expect(page.getByTestId('v2-tab-count')).toHaveText(/5\s*\/\s*5/);
  await file(page, '.env').click();
  await expect(decision(page)).toContainText('Çalışma seti dolu');
  await decision(page)
    .getByRole('button', { name: /session\.ts/ })
    .click();
  await expect(decision(page).getByRole('button', { name: 'Kaydet ve kapat' })).toBeVisible();
  await decision(page).getByRole('button', { name: 'Vazgeç' }).click();

  await file(page, 'session.ts').click();
  await expect(editorLines(page)).toContainText('v2 draft sentinel');
  await page.keyboard.press('Control+s');
  await expect(fileStatus(page)).toHaveText('Kaydedildi');
  await file(page, 'login.ts').click();
  await file(page, 'session.ts').click();
  await expect(editorLines(page)).toContainText('v2 draft sentinel');
  await expect(page.getByTestId('v2-tab-count')).toHaveText(/5\s*\/\s*5/);
});

test('closing a history tab preserves the live tab and its unsaved edits', async ({ page }) => {
  await openPractice(page);
  await file(page, 'session.ts').click();
  await insertAtStart(page, '// preserved live draft\n');
  await expect(fileStatus(page)).toHaveText('Kaydedilmedi');

  await button(page, 'Geçmiş').click();
  await button(page, 'Başlangıç kodunu görüntüle').click();
  await expect(editorLines(page)).not.toContainText('preserved live draft');
  const close = button(page, 'session.ts sekmesini kapat');
  await close.click();
  await expect(close).toHaveCount(0);

  await page.locator('#editor-banner').getByRole('button', { name: 'Canlıya dön' }).click();
  await expect(close).toBeVisible();
  await expect(editorLines(page)).toContainText('preserved live draft');
  await expect(fileStatus(page)).toHaveText('Kaydedilmedi');
});

test('the guided first task pauses and resumes at the same step', async ({ page }) => {
  await page.goto('/');
  await button(page, 'İlk Göreve başla').click();
  await expect(page.getByText('İlk Görev · 1 / 8', { exact: true })).toBeVisible();
  await button(page, 'Duraklat').click();
  await expect(page.getByRole('heading', { name: 'Rehber duraklatıldı' })).toBeVisible();
  await button(page, 'Rehbere dön').click();
  await expect(page.getByText('İlk Görev · 1 / 8', { exact: true })).toBeVisible();
});

test('light and dark palettes keep essential text roles readable', async ({ page }) => {
  await page.goto('/');
  const pairs = [
    ['text', 'canvas'],
    ['text', 'rail'],
    ['muted', 'surface'],
    ['accent-ink', 'accent'],
    ['positive', 'positive-wash'],
    ['warning', 'warning-wash'],
    ['danger', 'danger-wash'],
  ] as const;
  const measure = () =>
    page.locator('body').evaluate((body, roles) => {
      const style = getComputedStyle(body);
      const luminance = (role: string): number => {
        const hex = style.getPropertyValue('--v2-' + role).trim();
        if (!/^#[a-f\d]{3}([a-f\d]{3})?$/i.test(hex)) throw new Error('Missing color: ' + role);
        const rgb = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1);
        const channels = [0, 2, 4].map(
          (offset) => parseInt(rgb.slice(offset, offset + 2), 16) / 255,
        );
        return channels.reduce((sum, channel, index) => {
          const coefficient = [0.2126, 0.7152, 0.0722][index] ?? 0;
          const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
          return sum + linear * coefficient;
        }, 0);
      };
      return roles.map(([foreground, background]) => {
        const values = [luminance(foreground), luminance(background)];
        return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
      });
    }, pairs);

  await expect(button(page, 'Açık temaya geç')).toBeVisible();
  for (const contrast of await measure()) expect(contrast).toBeGreaterThanOrEqual(4.5);
  await button(page, 'Açık temaya geç').click();
  await expect(button(page, 'Koyu temaya geç')).toBeVisible();
  for (const contrast of await measure()) expect(contrast).toBeGreaterThanOrEqual(4.5);
});

test.describe('720 × 480 viewport', () => {
  test.use({ viewport: { width: 720, height: 480 } });

  test('reveals explorer, restores keyboard focus on close and keeps unified diff visible', async ({
    page,
  }) => {
    await page.goto('/?adim=5');
    const diff = page.getByTestId('v2-diff');
    await expect(diff).toBeVisible();
    await expect(diff.getByRole('button', { name: 'Birleşik' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const explorer = button(page, 'Gezgin');
    await explorer.press('Enter');
    await expect(fileTree(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(fileTree(page)).toBeHidden();
    await expect(explorer).toBeFocused();

    await explorer.press('Enter');
    await file(page, 'token.ts').click();
    await expect(editorLines(page)).toContainText('SESSION_TTL_MS');
    await insertAtStart(page, '// narrow draft\n');
    await page.keyboard.press('Control+s');
    await expect(fileStatus(page)).toHaveText('Kaydedildi');
    await expect(editorLines(page)).toContainText('narrow draft');

    await expect(page.getByTestId('v2-status')).toBeVisible();
    const scrollWidth = await page.locator('body').evaluate((body) => body.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(720);
  });
});
