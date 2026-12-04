import { expect, test, type Page } from '@playwright/test';

const editorGroup = (page: Page) => page.getByRole('region', { name: 'Editör grubu 1' });
const agent = (page: Page) => page.getByRole('complementary', { name: 'Ajan' });
const codeLines = (page: Page) => editorGroup(page).locator('.monaco-editor .view-lines');
const approveButton = (page: Page) =>
  agent(page).getByRole('button', { name: /^Seçili (grubu|grupları) onayla$/ });
const applyButton = (page: Page) =>
  agent(page).getByRole('button', { name: 'Onaylı yamayı uygula' });
// Ağaç düğümlerinin adı rozetleri de içerir (ör. "session.ts Önerildi").
const openFromTree = (page: Page, file: string) =>
  page
    .getByRole('tree', { name: 'auth-lab dosyaları' })
    .getByRole('button', { name: new RegExp(`^${file.replaceAll('.', '\\.')}( |$)`) })
    .click();

async function sendExample(page: Page): Promise<void> {
  await agent(page).getByRole('button', { name: 'Örnek isteği kullan' }).click();
  await expect(agent(page).getByRole('textbox', { name: 'Ajan isteği' })).toHaveValue(
    /AuthSession/,
  );
  await agent(page).getByRole('button', { name: 'Gönder · Enter' }).click();
}

test('the example request is blocked, reviewed, approved, applied and undone', async ({ page }) => {
  await page.goto('/');
  await sendExample(page);
  await expect(agent(page)).toContainText('Onay kapalı · 2 bulgu');
  await expect(approveButton(page)).toBeDisabled();
  await expect(applyButton(page)).toBeDisabled();

  // Tasarımdaki gibi: engelli adımı çıkarmak planı yeniler ve yeni diff'i inceleme için açar.
  await agent(page).getByRole('button', { name: 'Engelli adımı plandan çıkar' }).click();
  await expect(editorGroup(page).getByRole('tab', { name: /^Diff · N-024 v2/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(applyButton(page)).toBeDisabled();
  await expect(
    page.getByRole('region', { name: 'Diff içeriği · src/auth/session.ts' }),
  ).toContainText('expiresAt: Date;');

  await approveButton(page).click();
  await expect(applyButton(page)).toBeEnabled();
  await applyButton(page).click();
  await expect(agent(page).getByRole('status')).toContainText('N-024 uygulandı · 3 dosya yazıldı.');

  await openFromTree(page, 'session.ts');
  await expect(codeLines(page)).toContainText('expiresAt: Date;');
  const applied = editorGroup(page).locator('.v3-frame-box.applied');
  await expect(applied).toBeVisible();
  await expect(applied).toHaveCSS('border-top-style', 'solid');
  await expect(applied).toContainText('UYGULANDI · N-024');

  await agent(page).getByRole('button', { name: 'Bu seti geri al' }).click();
  await expect(codeLines(page)).not.toContainText('expiresAt');
  await expect(applied).toHaveCount(0);
});

test('proposed lines get a dashed frame that opens the diff', async ({ page }) => {
  await page.goto('/');
  await sendExample(page);
  await agent(page).getByRole('button', { name: 'Engelli adımı plandan çıkar' }).click();
  await openFromTree(page, 'session.ts');

  const proposed = editorGroup(page).locator('.v3-frame-box.proposed');
  await expect(proposed).toBeVisible();
  await expect(proposed).toHaveCSS('border-top-style', 'dashed');
  await expect(proposed).toContainText('ÖNERİLDİ · N-024 · PLAN v2');
  await proposed.getByRole('button', { name: 'Farkı aç' }).click();
  await expect(editorGroup(page).getByRole('tab', { name: /^Diff · N-024 v2/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('an undo conflict stops the rollback and keeps the live edit', async ({ page }) => {
  await page.goto('/?durum=5');
  const conflict = page.getByLabel('Geri alma çakışması');
  await expect(conflict).toContainText('Geri alma durdu');
  await expect(conflict).toContainText('src/auth/session.ts:6');
  await expect(conflict).toContainText('expiresAt: Date; // dış düzenleme');
  const timeline = agent(page).getByRole('tab', { name: 'Zaman' });
  await expect(timeline).toHaveAttribute('aria-selected', 'true');
  await expect(agent(page)).toContainText('Geri alma durdu · 1 çakışma. Canlı içerik korundu.');
});

test('the inline request is approved and applied from the editor zone', async ({ page }) => {
  await page.goto('/?durum=6');
  const zone = page.getByRole('region', { name: 'Satır içi istek' });
  await expect(zone).toContainText('Önerildi · N-024 · plan v1');
  await expect(zone).toContainText('const isCurrent = session.expiresAt.getTime() > Date.now();');
  await zone.getByRole('button', { name: 'Onayla' }).click();
  await zone.getByRole('button', { name: 'Uygula' }).click();
  await expect(codeLines(page)).toContainText('return isCurrent && session.token.length > 0;');
});

test('the debugger pauses at breakpoints and continues to the next one', async ({ page }) => {
  await page.goto('/?durum=7');
  const status = page.getByRole('contentinfo', { name: 'Durum çubuğu' });
  await expect(status).toContainText('Hata ayıklama: duraklatıldı');
  const debugPanel = page.getByRole('complementary', { name: 'Hata ayıklama' });
  await expect(debugPanel).toContainText('Duraklatıldı · login.ts:8 · login');
  await expect(editorGroup(page).locator('.v3-exec-line')).toHaveCount(1);

  await debugPanel.getByRole('button', { name: 'Devam · F5' }).click();
  await expect(page.getByRole('region', { name: 'Alt panel' })).toContainText(
    'Durdu · middleware.ts:6 · kesme noktası',
  );
});
