import { expect, test, type Page } from '@playwright/test';

const tree = (page: Page) => page.getByRole('tree', { name: 'auth-lab dosyaları' });
const editor = (page: Page) => page.getByRole('region', { name: 'Editör grubu 1' });
const code = (page: Page) => editor(page).locator('.monaco-editor .view-lines');

test('a correction in the split editor clears the seeded draft diagnostic', async ({ page }) => {
  await page.goto('/?durum=2');
  const login = page.getByRole('region', { name: 'Editör grubu 2' });
  const status = page.getByRole('contentinfo', { name: 'Durum çubuğu' });
  await expect(page.getByRole('region', { name: 'Alt panel' })).toContainText('TS2741');
  await expect(code(page)).toContainText('expiresAt: Date;');
  await login
    .locator('.view-line')
    .filter({ hasText: 'return { userId: user.id, token };' })
    .click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  await page.keyboard.insertText('return { userId: user.id, token, expiresAt: new Date() };');
  await page.keyboard.press('Control+s');
  await expect(page.locator('[aria-live="polite"][data-live]')).toContainText(
    'login.ts kaydedildi.',
  );
  await expect(status.getByRole('button', { name: 'Hata 0 · Uyarı 0' })).toBeVisible();
});

test('preview and cancel preserve search results, then confirmed replace skips protected files', async ({
  page,
}) => {
  await page.goto('/');
  await page.keyboard.press('Control+Shift+h');
  const search = page.getByRole('textbox', { name: 'Projede ara' });
  await expect(search).toBeFocused();

  await search.fill('TTL');
  await page.getByRole('textbox', { name: 'Değiştir', exact: true }).fill('DURATION');
  const replace = page.getByRole('button', { name: 'Tümünü değiştir' });
  const decision = page.getByRole('alertdialog', { name: 'Onay gerekiyor' });
  await expect(page.getByText('2 sonuç · 2 dosya', { exact: true })).toBeVisible();
  await replace.click();
  await expect(decision).toContainText(
    '1 eşleşme 1 dosyada değiştirilecek. Korumalı dosyalar atlanır.',
  );
  await decision.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(page.getByText('2 sonuç · 2 dosya', { exact: true })).toBeVisible();

  await replace.click();
  await decision.getByRole('button', { name: 'Değiştir', exact: true }).click();
  await expect(page.getByText('1 sonuç · 1 dosya', { exact: true })).toBeVisible();
  await page.keyboard.press('Control+Shift+e');
  await tree(page)
    .getByRole('button', { name: /^token\.ts/ })
    .click();
  await expect(code(page)).toContainText('SESSION_DURATION_MS');
  await tree(page)
    .getByRole('button', { name: /^\.env/ })
    .click();
  await expect(code(page)).toContainText('SESSION_TTL_MINUTES=30');
});

test('the same protected fixture value stays masked in both review layouts', async ({ page }) => {
  await page.goto('/?durum=3');
  const diff = page.getByRole('region', { name: 'Diff içeriği · .env' });
  const mode = page.getByRole('radiogroup', { name: 'Diff görünümü' });

  for (const layout of ['Yan yana', 'Birleşik']) {
    await mode.getByText(layout, { exact: true }).click();
    await expect(mode.getByRole('radio', { name: layout })).toBeChecked();
    await expect(diff).toContainText('AUTH_TEST_KEY=sk_test_••••••••');
    await expect(diff).toContainText('ENGEL');
  }
  await expect(page.getByRole('button', { name: 'Onaylı yamayı uygula' })).toBeDisabled();
});
