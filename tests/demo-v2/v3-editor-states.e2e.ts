import { expect, test, type Page } from '@playwright/test';

const group = (page: Page, number: 1 | 2) =>
  page.getByRole('region', { name: `Editör grubu ${number}` });
const lines = (page: Page, number: 1 | 2 = 1) =>
  group(page, number).locator('.monaco-editor .view-lines');
const palette = (page: Page) =>
  page.getByRole('combobox', { name: 'Dosya, sembol, komut ya da ajan isteği' });
const status = (page: Page) => page.getByRole('contentinfo', { name: 'Durum çubuğu' });
const tree = (page: Page) => page.getByRole('tree', { name: 'auth-lab dosyaları' });
const help = (page: Page) => page.getByRole('menu', { name: 'Yardım' });
const agent = (page: Page) => page.getByRole('complementary', { name: 'Ajan' });

test('V3-01 keyboard palette preserves focus and opens the requested symbol and line', async ({
  page,
}) => {
  await page.goto('/?durum=1');
  await expect(group(page, 1)).toContainText('Çalışma seti 0/5');
  const finder = page.getByRole('button', { name: 'Dosya, sembol ya da komut bul (Ctrl P)' });
  await finder.press('Enter');
  await expect(palette(page)).toBeFocused();
  await palette(page).fill(':6');
  await expect(page.getByRole('listbox', { name: 'Sonuçlar' })).toContainText('Önce bir dosya aç');
  await page.keyboard.press('Escape');
  await expect(palette(page)).toHaveCount(0);
  await expect(finder).toBeFocused();

  await page.keyboard.press('Control+p');
  await palette(page).fill('#AuthSession');
  await expect(page.getByRole('option', { name: /AuthSession.*session\.ts:3/ })).toBeVisible();
  await palette(page).press('Enter');
  await expect(lines(page)).toContainText('export interface AuthSession');
  await expect(status(page)).toContainText('Sat 3');

  await page.keyboard.press('Control+g');
  await expect(palette(page)).toHaveValue(':');
  await palette(page).fill(':6');
  await palette(page).press('Enter');
  await expect(status(page)).toContainText('Sat 6, Süt 1');

  await page.keyboard.press('Control+Shift+p');
  await palette(page).fill('/Ayarlar');
  await palette(page).press('Enter');
  await expect(group(page, 1).getByRole('heading', { name: 'Ayarlar', exact: true })).toBeVisible();
});

test('V3-02 saving the right split preserves the left draft until its discard is confirmed', async ({
  page,
}) => {
  await page.goto('/?durum=2');
  await expect(group(page, 1).getByRole('tab', { name: /session\.ts · Taslak/ })).toBeVisible();
  const login = group(page, 2).getByRole('tab', { name: 'login.ts', exact: true });
  await expect(login).toHaveAttribute('aria-selected', 'true');
  await login.press('Enter');
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('// Sağ grup notu\n');
  await page.keyboard.press('Control+s');
  await expect(lines(page, 2)).toContainText('// Sağ grup notu');
  await expect(lines(page)).not.toContainText('// Sağ grup notu');
  await expect(group(page, 1).getByRole('tab', { name: /session\.ts · Taslak/ })).toBeVisible();

  await group(page, 1)
    .getByRole('tab', { name: /session\.ts · Taslak/ })
    .press('Enter');
  await page.keyboard.press('Alt+w');
  const decision = page.getByRole('alertdialog', { name: 'Onay gerekiyor' });
  await expect(decision).toContainText('session.ts kaydedilmemiş taslak içeriyor.');
  await decision.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(lines(page)).toContainText('expiresAt: Date;');
  await expect(lines(page, 2)).toContainText('// Sağ grup notu');

  await group(page, 1)
    .getByRole('tab', { name: /session\.ts · Taslak/ })
    .press('Enter');
  await page.keyboard.press('Alt+w');
  await decision.getByRole('button', { name: 'Değişiklikleri bırak' }).click();
  await expect(group(page, 2)).toBeHidden();
  await expect(lines(page)).toContainText('// Sağ grup notu');
  await tree(page).getByRole('button', { name: 'session.ts', exact: true }).click();
  await expect(lines(page)).toContainText('export interface AuthSession');
  await expect(lines(page)).not.toContainText('expiresAt');
  await expect(status(page).getByRole('button', { name: 'Hata 0 · Uyarı 0' })).toBeVisible();
});

test('V3-02 guide reset protects draft until confirmed and preserves session editor options', async ({
  page,
}) => {
  await page.goto('/?durum=2');
  await page.getByRole('button', { name: 'Ayarlar (Ctrl ,)' }).click();
  await page.getByRole('radiogroup', { name: 'Yazı boyutu' }).getByText('16 px').click();
  await page
    .getByRole('radiogroup', { name: 'Sekme boyutu' })
    .getByText('4', { exact: true })
    .click();
  await page.getByRole('checkbox', { name: 'Ekran okuyucu modu' }).check();
  await expect(page.getByRole('checkbox', { name: 'Ekran okuyucu modu' })).toBeChecked();
  await group(page, 1)
    .getByRole('tab', { name: /session\.ts · Taslak/ })
    .click();
  await expect(lines(page)).toHaveCSS('font-size', '16px');
  await expect(status(page)).toContainText('UTF-8 · LF · 4 boşluk');

  const helpButton = page.getByRole('button', { name: 'Yardım', exact: true });
  const restart = help(page).getByRole('menuitem', { name: 'İlk Görevi baştan başlat' });
  const decision = page.getByRole('alertdialog', { name: 'Onay gerekiyor' });
  await helpButton.click();
  await restart.click();
  await expect(decision).toContainText('Deneme projesi ve rehber ilerlemesi sıfırlanır.');
  await decision.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(lines(page)).toContainText('expiresAt: Date;');
  await expect(group(page, 2)).toBeVisible();

  await helpButton.click();
  await restart.click();
  await decision.getByRole('button', { name: 'Sıfırla ve başlat' }).click();
  await expect(group(page, 2)).toBeHidden();
  await expect(group(page, 1)).toContainText('Çalışma seti 0/5');
  await expect(page.getByRole('region', { name: 'İlk Görev rehberi' })).toContainText('1/8');
  await tree(page).getByRole('button', { name: 'session.ts', exact: true }).click();
  await expect(lines(page)).not.toContainText('expiresAt');
  await expect(lines(page)).toHaveCSS('font-size', '16px');
  await expect(status(page)).toContainText('UTF-8 · LF · 4 boşluk');
});

test('V3-01 a keyboard shortcut can be canceled, reassigned, used and restored', async ({
  page,
}) => {
  await page.goto('/?durum=1');
  await page.getByRole('button', { name: 'Yardım', exact: true }).click();
  await help(page).getByRole('menuitem', { name: 'Klavye kısayolları' }).click();
  const filter = page.getByRole('textbox', { name: 'Kısayol ara' });
  await filter.fill('Dosya bul');
  const commands = page.getByRole('table', { name: 'Kısayollar' });
  const row = commands.getByRole('row', { name: /Dosya bul/ });
  const recording = group(page, 1).getByRole('status');
  const change = row.getByRole('button', { name: 'Değiştir' });
  await expect(commands.getByRole('row')).toHaveCount(2);
  await expect(row).toContainText('Ctrl P');
  await change.click();
  await page.keyboard.press('Escape');
  await expect(recording).toHaveText('Kısayol değiştirme iptal edildi.');
  await expect(row).toContainText('Varsayılan');

  await change.click();
  await page.keyboard.press('Alt+Shift+p');
  await expect(row).toContainText('Shift Alt P');
  await expect(row).toContainText('Kullanıcı');
  await page.keyboard.press('Alt+Shift+p');
  await expect(palette(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await row.getByRole('button', { name: 'Sıfırla' }).click();
  await expect(row).toContainText('Ctrl P');
  await expect(row).toContainText('Varsayılan');
  await page.keyboard.press('Control+p');
  await expect(palette(page)).toBeFocused();
});

test('V3-01 replace recovers from invalid regex and disables protected-only changes', async ({
  page,
}) => {
  await page.goto('/?durum=1');
  await page.keyboard.press('Control+Shift+h');
  const search = page.getByRole('textbox', { name: 'Projede ara' });
  const replace = page.getByRole('button', { name: 'Tümünü değiştir' });
  await page.getByRole('button', { name: '.*', exact: true }).click();
  await search.fill('[');
  await expect(page.getByText('Geçersiz düzenli ifade.', { exact: true })).toBeVisible();
  await expect(replace).toBeDisabled();
  await search.fill('NODE_ENV');
  await expect(page.getByText('1 sonuç · 1 dosya', { exact: true })).toBeVisible();
  await expect(replace).toBeDisabled({ timeout: 2000 });
  await page.getByRole('button', { name: /NODE_ENV=development/ }).click();
  await expect(lines(page)).toContainText('NODE_ENV=development');
  await page.keyboard.insertText('changed');
  await expect(lines(page)).toContainText('NODE_ENV=development');
  await expect(lines(page)).not.toContainText('changed');
});

test('V3-01 the actual Help expiry exercise completes only after fresh review and approval', async ({
  page,
}) => {
  await page.goto('/?durum=1');
  await page.getByRole('button', { name: 'Yardım', exact: true }).click();
  await help(page).getByRole('menuitem', { name: 'Süresi dolan onay' }).click();
  const exercise = agent(page).getByRole('region', { name: 'Alıştırma' });
  const approve = agent(page).getByRole('button', { name: /^Seçili (grubu|grupları) onayla$/ });
  const apply = agent(page).getByRole('button', { name: 'Onaylı yamayı uygula' });
  const finish = exercise.getByRole('button', { name: 'Bitir' });
  await expect(exercise).toBeFocused();
  await expect(exercise).toContainText('Diff’i incele ve seçili grubu onayla.');
  await expect(apply).toBeDisabled();
  await expect(finish).toHaveCount(0);

  await approve.click();
  await expect(exercise).toContainText('Süre dolumunu göster düğmesini seç.');
  await agent(page).getByRole('button', { name: 'Süre dolumunu göster' }).click();
  await expect(exercise).toContainText('Yamayı yeniden incele ve grubu yeniden onayla.');
  const renew = agent(page).getByRole('button', { name: 'Yeniden onayla' });
  await expect(renew).toBeDisabled();
  await expect(apply).toBeDisabled();
  await expect(finish).toHaveCount(0);

  await agent(page).getByRole('button', { name: 'Diff’i aç', exact: true }).click();
  await renew.click();
  await expect(exercise).toContainText('Yeni diff incelemesiyle geçerli onayı yeniden aldın.');
  await expect(apply).toBeEnabled();
  await finish.click();
  await expect(exercise).toHaveCount(0);
});

test('V3-01 the actual Help conflict exercise preserves the live line and completes', async ({
  page,
}) => {
  await page.goto('/?durum=1');
  await page.getByRole('button', { name: 'Yardım', exact: true }).click();
  await help(page).getByRole('menuitem', { name: 'Çakışmalı geri alma' }).click();
  const exercise = agent(page).getByRole('region', { name: 'Alıştırma' });
  const finish = exercise.getByRole('button', { name: 'Bitir' });
  await expect(exercise).toBeFocused();
  await expect(exercise).toContainText('Bu seti geri al düğmesine bas.');
  await expect(finish).toHaveCount(0);

  await agent(page).getByRole('button', { name: 'Bu seti geri al' }).click();
  await expect(exercise).toContainText('Çakışma ayrıntısı editörde açık; canlı içerik korundu.');
  const conflict = page.getByLabel('Geri alma çakışması');
  await expect(conflict).toBeFocused();
  await expect(conflict).toContainText('src/auth/session.ts:6');
  await conflict.getByRole('button', { name: 'Canlı dosyada aç' }).click();
  await expect(lines(page)).toContainText('expiresAt: Date; // dış düzenleme');
  await finish.click();
  await expect(exercise).toHaveCount(0);
  await expect(lines(page)).toContainText('expiresAt: Date; // dış düzenleme');
});
