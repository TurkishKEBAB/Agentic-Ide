import { expect, test, type Page } from '@playwright/test';

const agent = (page: Page) => page.getByRole('complementary', { name: 'Ajan' });
const editor = (page: Page) => page.getByRole('region', { name: 'Editör grubu 1' });
const lines = (page: Page) => editor(page).locator('.monaco-editor .view-lines');
const workset = (page: Page) => editor(page).getByRole('tablist', { name: 'Editör grubu 1' });
const announce = (page: Page) => page.locator('[data-live][aria-live="polite"]');
const approval = (page: Page) =>
  agent(page).getByRole('button', { name: /^Seçili (grubu|grupları) onayla$/ });
const apply = (page: Page) => agent(page).getByRole('button', { name: 'Onaylı yamayı uygula' });
const find = (page: Page) =>
  page.getByRole('combobox', { name: 'Dosya, sembol, komut ya da ajan isteği' });
const explorer = (page: Page) => page.getByRole('tree', { name: 'auth-lab dosyaları' });

async function appendToFocusedEditor(page: Page, note: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText(`${note}\n`);
  await expect(lines(page)).toContainText(note);
}

test('the full guide supports keyboard decisions, preserves notes and stays offline', async ({
  baseURL,
  context,
  page,
}) => {
  if (!baseURL) throw new Error('The demo preview URL was not configured.');
  const origin = new URL(baseURL).host;
  const outbound: string[] = [];
  const recordOutbound = (address: string): void => {
    const url = new URL(address);
    if (['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) && url.host !== origin)
      outbound.push(url.origin);
  };
  context.on('request', (request) => {
    recordOutbound(request.url());
  });
  page.on('websocket', (socket) => {
    recordOutbound(socket.url());
  });
  await page.goto('/');

  const guide = agent(page).getByRole('region', { name: 'İlk Görev rehberi' });
  const next = guide.getByRole('button', { name: 'Sonraki' });
  await agent(page).getByRole('button', { name: 'Başlat', exact: true }).press('Enter');
  await expect(guide).toBeFocused();
  await expect(next).toBeDisabled();

  await page.keyboard.press('ControlOrMeta+p');
  await expect(find(page)).toBeFocused();
  await find(page).fill('@session');
  await find(page).press('Enter');
  await expect(lines(page)).toContainText('export interface AuthSession');
  await expect(guide.getByRole('status')).toContainText('session.ts editörde açıldı');
  await next.press('Enter');
  await expect(guide).toContainText('2/8');

  await guide.getByRole('button', { name: 'Duraklat' }).press('Enter');
  const resume = agent(page).getByRole('button', { name: 'Sürdür' });
  await expect(resume).toBeFocused();
  await expect(agent(page)).toContainText('İlk Görev duraklatıldı · Adım 2/8');
  await expect(announce(page)).toContainText('İlk Görev duraklatıldı');
  await resume.press('Enter');
  await expect(guide).toBeFocused();
  await expect(next).toBeDisabled();

  await workset(page)
    .getByRole('tab', { name: /^session\.ts/ })
    .press('Enter');
  await appendToFocusedEditor(page, '// İlk görev notu');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(guide.getByRole('status')).toContainText('Kendi yorumun kaydedildi');
  await next.press('Enter');

  await agent(page).getByRole('button', { name: 'Örnek isteği kullan' }).press('Enter');
  await agent(page).getByRole('textbox', { name: 'Ajan isteği' }).press('Enter');
  await expect(guide.getByRole('status')).toContainText('plan v1 hazır');
  await next.press('Enter');
  await agent(page)
    .getByRole('button', { name: /^session\.ts:\d/ })
    .press('Enter');
  await expect(guide.getByRole('status')).toContainText('Planın dayanağını gördün');
  await next.press('Enter');
  await agent(page).getByRole('button', { name: 'Diff’i aç', exact: true }).press('Enter');
  await expect(guide.getByRole('status')).toContainText('Kod henüz değişmedi');
  await expect(approval(page)).toBeDisabled();
  await next.press('Enter');
  await agent(page).getByRole('button', { name: 'Engelli adımı plandan çıkar' }).press('Enter');
  await expect(guide.getByRole('status')).toContainText('yazma kontrolleri temiz');
  await next.press('Enter');
  await expect(apply(page)).toBeDisabled();

  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(apply(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+Shift+Enter');
  await expect(announce(page)).toContainText('Adım tamamlandı: Onayla, sonra uygula');
  await expect(guide.getByRole('status')).toContainText('Yama uygulandı');
  await next.press('Enter');

  await workset(page)
    .getByRole('tab', { name: /^session\.ts/ })
    .press('Enter');
  await expect(lines(page)).toContainText('expiresAt: Date;');
  await appendToFocusedEditor(page, '// Geri almada korunacak not');
  await page.keyboard.press('ControlOrMeta+s');
  await agent(page).getByRole('button', { name: 'Bu seti geri al' }).press('Enter');
  await expect(guide.getByRole('status')).toContainText('yorum korundu');
  await expect(lines(page)).not.toContainText('expiresAt');
  await expect(lines(page)).toContainText('// İlk görev notu');
  await expect(lines(page)).toContainText('// Geri almada korunacak not');
  await guide.getByRole('button', { name: 'Bitir' }).press('Enter');
  await expect(announce(page)).toHaveText('İlk Görev tamamlandı.');
  expect(outbound).toEqual([]);
});

test('an expired approval requires fresh diff review and approval before applying', async ({
  page,
}) => {
  await page.goto('/?durum=3');
  await agent(page).getByRole('button', { name: 'Engelli adımı plandan çıkar' }).click();
  await approval(page).click();
  await expect(apply(page)).toBeEnabled();
  await agent(page).getByRole('button', { name: 'Süre dolumunu göster' }).click();
  await expect(agent(page).getByRole('status')).toContainText('Onayın süresi doldu');
  const renew = agent(page).getByRole('button', { name: 'Yeniden onayla' });
  await expect(renew).toBeDisabled();
  await expect(apply(page)).toBeDisabled();

  await page.keyboard.press('ControlOrMeta+Shift+Enter');
  await workset(page)
    .getByRole('tab', { name: /^session\.ts/ })
    .click();
  await expect(lines(page)).not.toContainText('expiresAt');
  await agent(page).getByRole('button', { name: 'Diff’i aç', exact: true }).click();
  await expect(renew).toBeEnabled();
  await expect(apply(page)).toBeDisabled();
  await renew.click();
  await apply(page).click();
  await workset(page)
    .getByRole('tab', { name: /^session\.ts/ })
    .click();
  await expect(lines(page)).toContainText('expiresAt: Date;');
});

test('the workset protects dirty drafts at its limit and reload resets the workspace', async ({
  page,
}) => {
  await page.goto('/');
  for (const file of ['login.ts', 'token.ts', 'middleware.ts', 'README.md', 'session.ts']) {
    await explorer(page).getByRole('button', { name: file, exact: true }).click();
  }
  const note = '// V3 çalışma seti kabul notu';
  await lines(page).getByText('export interface AuthSession', { exact: false }).click();
  await appendToFocusedEditor(page, note);
  await expect(workset(page).getByRole('tab', { name: /session\.ts · Taslak/ })).toBeVisible();

  await explorer(page)
    .getByRole('button', { name: /^\.env(?: |$)/ })
    .click();
  const full = page.getByRole('group', { name: 'Çalışma seti dolu' });
  await expect(full).toContainText('Çalışma seti dolu (5/5)');
  await expect(workset(page).getByRole('tab')).toHaveCount(5);
  await full.getByRole('button', { name: 'session.ts · Taslak' }).click();
  const warning = page.getByRole('alertdialog', { name: 'Onay gerekiyor' });
  await expect(warning).toContainText('session.ts kaydedilmemiş taslak içeriyor');
  await warning.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(warning).toBeHidden();
  await expect(lines(page)).toContainText(note);
  await expect(workset(page).getByRole('tab')).toHaveCount(5);

  await full.getByRole('button', { name: 'session.ts · Taslak' }).click();
  await warning.getByRole('button', { name: 'Kaydet ve kapat' }).click();
  await expect(workset(page).getByRole('tab', { name: /^\.env(?: |$)/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(workset(page).getByRole('tab')).toHaveCount(5);
  await workset(page).getByRole('button', { name: '.env sekmesini kapat' }).click();
  await explorer(page)
    .getByRole('button', { name: /^session\.ts(?: |$)/ })
    .click();
  await expect(lines(page)).toContainText(note);

  await page.reload();
  await expect(editor(page)).toContainText('Çalışma seti 0/5');
  await explorer(page).getByRole('button', { name: 'session.ts', exact: true }).click();
  await expect(lines(page)).toContainText('export interface AuthSession');
  await expect(lines(page)).not.toContainText(note);
});

test('code Q&A navigates to a real reference without opening an edit task', async ({ page }) => {
  await page.goto('/');
  await agent(page).getByRole('tab', { name: 'Sor', exact: true }).click();
  const question = agent(page).getByRole('textbox', { name: 'Kod hakkında soru' });
  await question.fill('AuthSession nerede kullanılıyor?');
  await question.press('Enter');
  await expect(agent(page)).toContainText('Tanım: session.ts:3 · export interface AuthSession');
  await agent(page).getByRole('button', { name: 'session.ts:3', exact: true }).click();
  await expect(workset(page).getByRole('tab', { name: 'session.ts', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(lines(page)).toContainText('export interface AuthSession');
  await expect(lines(page)).not.toContainText('expiresAt');
  await agent(page).getByRole('tab', { name: 'Görevler', exact: true }).click();
  await expect(agent(page).getByRole('textbox', { name: 'Ajan isteği' })).toBeEmpty();
});

test('the history is read-only and a corrected rollback conflict can be retried', async ({
  page,
}) => {
  await page.goto('/?durum=5');
  const conflict = page.getByLabel('Geri alma çakışması');
  await conflict.getByRole('button', { name: 'Canlı dosyada aç' }).click();
  await expect(lines(page)).toContainText('expiresAt: Date; // dış düzenleme');

  const timeline = agent(page).getByRole('list', { name: 'Zaman çizelgesi' });
  await timeline
    .getByRole('listitem')
    .filter({ hasText: 'İlk sürüm' })
    .getByRole('button', { name: 'Görüntüle' })
    .click();
  const history = page.getByRole('region', { name: 'Geçmiş görüntüsü' });
  const back = history.getByRole('button', { name: 'Canlıya dön' });
  await expect(back).toBeFocused();
  await expect(lines(page)).not.toContainText('expiresAt');
  await lines(page).getByText('export interface AuthSession', { exact: false }).click();
  await page.keyboard.insertText('// Geçmişte yazılamaz');
  await expect(lines(page)).not.toContainText('Geçmişte yazılamaz');
  await back.click();
  await expect(lines(page)).toContainText('expiresAt: Date; // dış düzenleme');

  await lines(page).getByText('dış düzenleme', { exact: false }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Home');
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+End');
  await page.keyboard.insertText('  expiresAt: Date;');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(lines(page)).not.toContainText('dış düzenleme');
  await timeline.getByRole('button', { name: 'Bu seti geri al' }).click();
  await expect(timeline.getByText('Geri alındı', { exact: true })).toBeVisible();
  await expect(lines(page)).not.toContainText('expiresAt');
  await explorer(page).getByRole('button', { name: 'login.ts', exact: true }).click();
  await expect(lines(page)).toContainText('return { userId: user.id, token };');
});
