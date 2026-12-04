import { expect, test, type Page } from '@playwright/test';

const agent = (page: Page) => page.getByRole('complementary', { name: 'Ajan' });
const queue = (page: Page) => agent(page).getByRole('region', { name: 'Görev kuyruğu' });
const item = (page: Page, id: string) =>
  queue(page).getByRole('button', { name: new RegExp(`^${id} `) });
const approval = (page: Page) =>
  agent(page).getByRole('button', { name: /^Seçili (grubu|grupları) onayla$/ });
const apply = (page: Page) => agent(page).getByRole('button', { name: 'Onaylı yamayı uygula' });
const cancel = (page: Page) => agent(page).getByRole('button', { name: 'Görevi iptal et' });
const confirmation = (page: Page) =>
  agent(page).getByRole('alertdialog', { name: 'Onay gerekiyor' });
/** Görev iptali önce onay ister; yalnızca "İptal et" seçilince plan ve onay kapanır. */
const cancelTask = async (page: Page) => {
  await cancel(page).click();
  await confirmation(page).getByRole('button', { name: 'İptal et', exact: true }).click();
};
const tree = (page: Page) => page.getByRole('tree', { name: 'auth-lab dosyaları' });
const lines = (page: Page) =>
  page.getByRole('region', { name: 'Editör grubu 1' }).locator('.monaco-editor .view-lines');
const timeline = (page: Page) => agent(page).getByRole('list', { name: 'Zaman çizelgesi' });
const zone = (page: Page) => page.getByRole('region', { name: 'Satır içi istek' });
const originalReturn = 'return session.token.length > 0;';
const expiryReturn = 'return isCurrent && session.token.length > 0;';
const tokenNote = 'This lifetime is used when a login creates a session.';

test('V3-03 keeps the protected proposal blocked and revokes only the cancelled task approval', async ({
  page,
}) => {
  await page.goto('/?durum=3');
  const core = item(page, 'N-024');
  const docs = item(page, 'N-025');
  await expect(queue(page)).toContainText('Kuyruk · 2 açık');
  await expect(core).toHaveAttribute('aria-current', 'true');
  await expect(core).toContainText('ENGEL');
  await expect(docs).toContainText('İnceleme bekliyor');

  const protectedGroup = agent(page).getByRole('checkbox', { name: /^Ortam ayarı/ });
  await protectedGroup.uncheck();
  await expect(protectedGroup).not.toBeChecked();
  await expect(approval(page)).toBeDisabled();
  await expect(apply(page)).toBeDisabled();

  await docs.click();
  await agent(page).getByRole('button', { name: 'Diff’i aç', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Diff içeriği · src/auth/token.ts' }),
  ).toContainText(tokenNote);
  await approval(page).click();
  await expect(docs).toContainText('Onaylandı');
  await expect(apply(page)).toBeEnabled();

  await core.click();
  await expect(apply(page)).toBeDisabled();
  await page.keyboard.press('ControlOrMeta+Shift+Enter');
  await expect(core).toContainText('ENGEL');
  await expect(docs).toContainText('Onaylandı');

  await docs.click();
  await cancel(page).click();
  await expect(confirmation(page)).toContainText('İptal kararı geçmişe kaydedilir.');
  await confirmation(page).getByRole('button', { name: 'Vazgeç' }).click();
  await expect(confirmation(page)).toHaveCount(0);
  await expect(docs).toContainText('Onaylandı');
  await cancelTask(page);
  await expect(docs).toContainText('İptal');
  await expect(core).toHaveAttribute('aria-current', 'true');
  await expect(queue(page)).toContainText('Kuyruk · 1 açık');
  await docs.click();
  await expect(apply(page)).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+Shift+Enter');
  await tree(page)
    .getByRole('button', { name: /^token\.ts/ })
    .click();
  await expect(lines(page)).not.toContainText(tokenNote);
  await tree(page)
    .getByRole('button', { name: /^session\.ts/ })
    .click();
  await expect(lines(page)).not.toContainText('expiresAt');
});

test('V3-03 declines a fifth open task and permits retry after a cancellation', async ({
  page,
}) => {
  await page.goto('/?durum=3');
  const composer = agent(page).getByRole('textbox', { name: 'Ajan isteği' });
  for (const request of [
    'Kuyrukta üçüncü görev',
    'Kuyrukta dördüncü görev',
    'Kuyrukta beşinci görev',
  ]) {
    await queue(page).getByRole('button', { name: 'Yeni görev' }).click();
    await composer.fill(request);
    await composer.press('Enter');
  }
  await expect(queue(page)).toContainText('Kuyruk · 4 açık');
  await expect(agent(page).getByRole('status')).toContainText('Kuyrukta 4 açık görev var');
  await expect(queue(page).getByRole('button', { name: /Kuyrukta beşinci görev/ })).toHaveCount(0);
  await expect(composer).toHaveValue('Kuyrukta beşinci görev');

  await item(page, 'N-027').click();
  await cancelTask(page);
  await expect(item(page, 'N-027')).toContainText('İptal');
  await expect(queue(page)).toContainText('Kuyruk · 3 açık');
  await queue(page).getByRole('button', { name: 'Yeni görev' }).click();
  await expect(composer).toHaveValue('Kuyrukta beşinci görev');
  await composer.press('Enter');
  await expect(item(page, 'N-028')).toContainText('Kuyrukta beşinci görev');
  await expect(queue(page)).toContainText('Kuyruk · 4 açık');
});

test('V3-03 applies the open-task limit to both task entry points', async ({ page }) => {
  await page.goto('/?durum=3');
  const composer = agent(page).getByRole('textbox', { name: 'Ajan isteği' });
  for (const request of ['Kuyrukta üçüncü görev', 'Kuyrukta dördüncü görev']) {
    await queue(page).getByRole('button', { name: 'Yeni görev' }).click();
    await composer.fill(request);
    await composer.press('Enter');
  }
  await expect(queue(page)).toContainText('Kuyruk · 4 açık');

  await tree(page)
    .getByRole('button', { name: /^session\.ts/ })
    .click();
  await lines(page).getByText('export interface AuthSession', { exact: false }).click();
  await page.keyboard.press('ControlOrMeta+k');
  const request = zone(page).getByRole('textbox', { name: 'Seçili kod için istek' });
  await request.fill('Bitiş alanı ekle');
  await request.press('Enter');
  await expect(zone(page)).toContainText('Kuyrukta 4 açık görev var');
  await expect(queue(page)).toContainText('Kuyruk · 4 açık');
  await expect(item(page, 'N-028')).toHaveCount(0);

  await item(page, 'N-027').click();
  await cancelTask(page);
  await expect(queue(page)).toContainText('Kuyruk · 3 açık');
  await expect(request).toHaveValue('Bitiş alanı ekle');
  await request.press('Enter');
  await expect(zone(page)).toContainText('Önerildi · N-028 · plan v1');
  await expect(queue(page)).toContainText('Kuyruk · 4 açık');
});

test('V3-03 requires a separate large-change decision and revokes it when the group selection changes', async ({
  page,
}) => {
  await page.goto('/?durum=3');
  await agent(page).getByText('Diğer güvenlik örnekleri', { exact: true }).click();
  await agent(page).getByRole('button', { name: 'Büyük düzenleme', exact: true }).click();
  const large = agent(page).getByRole('button', { name: 'Büyük düzenlemeyi inceledim' });
  const linkedGroup = agent(page).getByRole('checkbox', { name: /^Oturum bütünlüğü/ });
  await expect(large).toBeEnabled();
  await expect(approval(page)).toBeDisabled();
  await expect(apply(page)).toBeDisabled();
  await large.click();
  await approval(page).click();
  await expect(apply(page)).toBeEnabled();

  await linkedGroup.uncheck();
  await expect(apply(page)).toBeDisabled();
  await expect(approval(page)).toBeDisabled();
  await expect(large).toBeDisabled();
  await page
    .getByRole('group', { name: 'Plandaki dosyalar' })
    .getByRole('button', { name: /^token\.ts/ })
    .click();
  await expect(large).toBeEnabled();
  await large.click();
  await expect(approval(page)).toBeEnabled();
  await expect(apply(page)).toBeDisabled();
});

test('V3-05 preserves the repaired draft and every applied file when undo is attempted before save', async ({
  page,
}) => {
  await page.goto('/?durum=5');
  const conflict = page.getByLabel('Geri alma çakışması');
  await expect(conflict).toContainText('expiresAt: Date; // dış düzenleme');
  await conflict.getByRole('button', { name: 'Canlı dosyada aç' }).click();
  await lines(page).getByText('dış düzenleme', { exact: false }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Home');
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+End');
  await page.keyboard.insertText('  expiresAt: Date;');
  await expect(lines(page)).not.toContainText('dış düzenleme');

  const undo = timeline(page).getByRole('button', { name: 'Bu seti geri al' });
  await undo.click();
  await expect(page.locator('[data-live][aria-live="polite"]')).toContainText(
    'Geri almadan önce taslağı kaydet ya da bırak: session.ts',
  );
  await expect(undo).toBeEnabled();
  await expect(lines(page)).toContainText('expiresAt: Date;');
  await expect(lines(page)).not.toContainText('dış düzenleme');
  await tree(page)
    .getByRole('button', { name: /^login\.ts/ })
    .click();
  await expect(lines(page)).toContainText('return { userId: user.id, token, expiresAt };');
  await tree(page)
    .getByRole('button', { name: /^middleware\.ts/ })
    .click();
  await expect(lines(page)).toContainText('session.expiresAt.getTime()');

  await tree(page)
    .getByRole('button', { name: /^session\.ts/ })
    .click();
  await page.keyboard.press('ControlOrMeta+s');
  await undo.click();
  await expect(timeline(page).getByText('Geri alındı', { exact: true })).toBeVisible();
  await expect(lines(page)).not.toContainText('expiresAt');
  await expect(undo).toHaveCount(0);
});

test('V3-06 rejects an approved inline proposal without changing the editor or leaving an applicable task', async ({
  page,
}) => {
  await page.goto('/?durum=6');
  const proposal = zone(page);
  await expect(proposal).toContainText('Önerildi · N-024 · plan v1');
  await expect(proposal.getByRole('button', { name: 'Uygula' })).toBeDisabled();
  await proposal.getByRole('button', { name: 'Onayla' }).click();
  await expect(proposal.getByRole('button', { name: 'Uygula' })).toBeEnabled();
  await proposal.getByRole('button', { name: 'Reddet' }).click();

  await expect(proposal).toHaveCount(0);
  await expect(item(page, 'N-024')).toContainText('İptal');
  await item(page, 'N-024').click();
  await expect(apply(page)).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+Shift+Enter');
  await expect(lines(page)).toContainText(originalReturn);
  await expect(lines(page)).not.toContainText('isCurrent');
});

test('V3-06 handles an unsupported selection request, blocks dirty drafts and applies a fresh request to the selected line', async ({
  page,
}) => {
  await page.goto('/?durum=6');
  await zone(page).getByRole('button', { name: 'Reddet' }).click();
  const input = zone(page).getByRole('textbox', { name: 'Seçili kod için istek' });

  const openFromReturn = async (): Promise<void> => {
    await lines(page).getByText(originalReturn, { exact: false }).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Home');
    await page.keyboard.press('ControlOrMeta+k');
    await expect(input).toBeFocused();
  };

  await openFromReturn();
  await input.fill('Rastgele düzenleme isteği');
  await input.press('Enter');
  await expect(zone(page)).toContainText('Bu seçim için hazır öneri yok.');
  await expect(item(page, 'N-025')).toHaveCount(0);
  await input.press('Escape');
  await expect(zone(page)).toHaveCount(0);
  await expect(lines(page)).toContainText(originalReturn);

  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText('// Yerel taslak\n');
  await expect(lines(page)).toContainText('// Yerel taslak');
  await openFromReturn();
  await input.fill('Süresi dolan oturumu reddet');
  await input.press('Enter');
  await expect(zone(page)).toContainText('Önce dosyayı kaydet');
  await expect(item(page, 'N-025')).toHaveCount(0);

  await input.press('ControlOrMeta+s');
  await input.press('Enter');
  await expect(zone(page)).toContainText('Önerildi · N-025 · plan v1');
  await expect(zone(page)).toContainText(expiryReturn);
  await expect(zone(page).getByRole('button', { name: 'Uygula' })).toBeDisabled();
  await zone(page).getByRole('button', { name: 'Onayla' }).click();
  await zone(page).getByRole('button', { name: 'Uygula' }).click();
  await expect(zone(page)).toHaveCount(0);
  await expect(lines(page)).toContainText(expiryReturn);
  await expect(lines(page)).toContainText('// Yerel taslak');
});
