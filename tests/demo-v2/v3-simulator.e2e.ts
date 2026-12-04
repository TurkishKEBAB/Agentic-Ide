import { expect, test, type Locator, type Page } from '@playwright/test';

const bottom = (page: Page) => page.getByRole('region', { name: 'Alt panel', exact: true });
const rail = (page: Page) => page.getByRole('navigation', { name: 'Görünümler' });
const tests = (page: Page) => page.getByRole('complementary', { name: 'Test', exact: true });

async function submit(input: Locator, text: string): Promise<void> {
  await input.fill(text);
  await input.press('Enter');
}

test('the original project reports the two missing expiration checks', async ({ page }) => {
  await page.goto('/');
  await rail(page).getByRole('button', { name: 'Test', exact: true }).click();
  const panel = tests(page);
  await expect(panel.getByRole('status')).toHaveText('Henüz çalıştırılmadı.');
  await panel.getByRole('button', { name: 'Tümünü çalıştır' }).click();

  await expect(panel.getByRole('status')).toHaveText('5/7 geçti · 2 kaldı');
  await expect(panel.getByRole('region', { name: 'login', exact: true })).toContainText(
    'Beklenen: expiresAt (Date) · Alınan: undefined',
  );
  await expect(panel.getByRole('region', { name: 'middleware', exact: true })).toContainText(
    'Beklenen: false · Alınan: true',
  );
});

test('the applied task gates each verification command and saved edits make results stale', async ({
  page,
}) => {
  await page.goto('/?durum=4');
  const terminal = bottom(page);
  const agent = page.getByRole('complementary', { name: 'Ajan' });
  const showVerification = terminal.getByRole('button', { name: 'Görev panelinde gör' });
  await expect(terminal).toContainText('ajan · onaylandı › npx tsc --noEmit');
  await expect(terminal).toContainText('Tip hatası yok.');
  await expect(terminal).toContainText('Ajan 1 komut önerdi.');

  await showVerification.click();
  await agent.getByRole('button', { name: 'Reddet', exact: true }).click();
  await expect(terminal).not.toContainText('ajan · onaylandı › npm test');
  await expect(terminal).not.toContainText('Ajan 1 komut önerdi.');
  await expect(agent).toContainText('Reddedildi');

  await page.reload();
  await expect(terminal).not.toContainText('ajan · onaylandı › npm test');
  await showVerification.click();
  await agent.getByRole('button', { name: 'Çalıştır', exact: true }).click();
  await expect(terminal).toContainText('ajan · onaylandı › npm test');
  await expect(terminal).toContainText('Testler: 7 geçti, 0 kaldı, 7 toplam');
  const input = terminal.getByRole('textbox', { name: 'Terminal komutu' });
  await submit(input, 'pwd');
  await expect(terminal.getByText('/bellek/auth-lab', { exact: true })).toBeVisible();

  await rail(page).getByRole('button', { name: 'Test', exact: true }).click();
  const panel = tests(page);
  await expect(panel.getByRole('status')).toHaveText('7/7 geçti');

  const group = page.getByRole('region', { name: 'Editör grubu 1' });
  const source = group.locator('.monaco-editor .view-lines');
  await expect(source).toContainText('expiresAt: Date;');
  await source.locator('.view-line').first().click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('\n// Test sonucunu yenile.');
  await expect(source).toContainText('// Test sonucunu yenile.');
  await expect(panel.getByRole('status')).toHaveText('7/7 geçti');
  await page.keyboard.press('Control+s');
  await expect(panel.getByRole('status')).toHaveText('7/7 geçti · kod değişti, yeniden çalıştır');

  await panel.getByRole('button', { name: 'Tümünü çalıştır' }).click();
  await expect(panel.getByRole('status')).toHaveText('7/7 geçti');
});

test('source control commits the staged files and reload restores the browser fixture', async ({
  page,
}) => {
  await page.goto('/?durum=8');
  const scm = page.getByRole('complementary', { name: 'Kaynak denetimi' });
  const staged = scm.getByRole('region', { name: 'Hazırlanan' });
  const unstaged = scm.getByRole('region', { name: 'Değişiklikler' });
  const history = scm.getByRole('region', { name: 'Commit geçmişi' });
  const message = scm.getByRole('textbox', { name: 'Commit mesajı' });
  await expect(staged).toContainText('session.ts');
  await expect(staged).toContainText('login.ts');
  await expect(unstaged).toContainText('middleware.ts');
  await expect(history.getByRole('button')).toHaveText(/İlk sürüm · 6 dosya/);
  await expect(message).toHaveValue('Oturuma bitiş zamanı ekle');

  await staged.getByRole('button', { name: 'login.ts dosyasını hazırlıktan çıkar' }).click();
  await expect(scm.getByRole('button', { name: 'Commit · 1 dosya' })).toBeEnabled();
  await unstaged.getByRole('button', { name: 'login.ts dosyasını hazırla' }).click();
  await scm.getByRole('button', { name: 'Commit · 2 dosya' }).click();
  await expect(history).toContainText('Oturuma bitiş zamanı ekle · 2 dosya');
  await expect(staged).toContainText('Hazırlanan değişiklik yok.');
  await expect(unstaged).toContainText('middleware.ts');
  await expect(unstaged).not.toContainText(/login\.ts|session\.ts/);
  await expect(message).toHaveValue('');

  await page.keyboard.press('Control+`');
  const terminal = bottom(page);
  await submit(terminal.getByRole('textbox', { name: 'Terminal komutu' }), 'git status');
  await expect(terminal).toContainText('değiştirildi: src/http/middleware.ts');
  await expect(terminal).not.toContainText('Commit için hazırlanan değişiklikler:');
  await submit(terminal.getByRole('textbox', { name: 'Terminal komutu' }), 'git log');
  await expect(terminal).toContainText('Oturuma bitiş zamanı ekle');

  await page.reload();
  await expect(message).toHaveValue('Oturuma bitiş zamanı ekle');
  await expect(staged).toContainText('session.ts');
  await expect(staged).toContainText('login.ts');
  await expect(history.getByRole('button')).toHaveText(/İlk sürüm · 6 dosya/);
  await expect(terminal).toBeHidden();
});

test('debugger exposes the active frame, enters the token function and clears execution on stop', async ({
  page,
}) => {
  await page.goto('/?durum=7');
  const debug = page.getByRole('complementary', { name: 'Hata ayıklama' });
  const execution = page.getByRole('region', { name: 'Editör grubu 1' }).locator('.v3-exec-line');
  await expect(debug.getByRole('status')).toHaveText('Duraklatıldı · login.ts:8 · login');
  await expect(debug.getByRole('region', { name: 'Değişkenler' })).toContainText('u-1024');

  const evaluation = bottom(page).getByRole('textbox', { name: 'İfade değerlendir' });
  await submit(evaluation, 'user');
  await expect(bottom(page)).toContainText('{ id: "u-1024", active: true }');
  await submit(evaluation, 'userId');
  await expect(bottom(page)).toContainText(
    'Bu demoda yalnızca görünen değişkenler değerlendirilir.',
  );

  await debug.getByRole('button', { name: 'İçine', exact: true }).click();
  await expect(debug.getByRole('status')).toHaveText('Duraklatıldı · token.ts:4 · createToken');
  const stack = debug.getByRole('region', { name: 'Çağrı yığını' });
  await expect(stack).toContainText('createToken');
  await expect(stack).toContainText('login.ts:8');
  await expect(execution).toHaveCount(1);

  await debug.getByRole('button', { name: 'Dışına', exact: true }).click();
  await expect(debug.getByRole('status')).toHaveText('Duraklatıldı · login.ts:9 · login');
  const continueRun = debug.getByRole('button', { name: 'Devam · F5' });
  await continueRun.click();
  await expect(debug.getByRole('status')).toHaveText(
    'Duraklatıldı · middleware.ts:6 · isAuthenticated',
  );
  await continueRun.click();
  await expect(debug.getByRole('status')).toHaveText('Bitti · isAuthenticated → true');
  await expect(execution).toHaveCount(0);

  await debug.getByRole('button', { name: 'Başlat · F5' }).click();
  await expect(execution).toHaveCount(1);
  await debug.getByRole('button', { name: 'Durdur', exact: true }).click();
  await expect(debug.getByRole('status')).toHaveText('Çalışmıyor.');
  await expect(execution).toHaveCount(0);
});
