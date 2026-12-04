import { expect, test, type Locator, type Page } from '@playwright/test';

const bottom = (page: Page) => page.getByRole('region', { name: 'Alt panel', exact: true });
const editor = (page: Page) => page.getByRole('region', { name: 'Editör grubu 1' });
const code = (page: Page) => editor(page).locator('.monaco-editor .view-lines');
const rail = (page: Page) => page.getByRole('navigation', { name: 'Görünümler' });
const status = (page: Page) => page.getByRole('contentinfo', { name: 'Durum çubuğu' });
const tests = (page: Page) => page.getByRole('complementary', { name: 'Test', exact: true });

async function submit(input: Locator, text: string): Promise<void> {
  await input.fill(text);
  await input.press('Enter');
}

async function appendInEditor(page: Page, line: string): Promise<void> {
  await code(page).locator('.view-line').first().click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText(`\n${line}`);
  await expect(code(page)).toContainText(line);
}

test('V3-04 diagnoses a saved type error, links to its source and clears it after recovery', async ({
  page,
}) => {
  await page.goto('/?durum=4');
  const terminal = bottom(page);
  const input = terminal.getByRole('textbox', { name: 'Terminal komutu' });
  await expect(terminal).toContainText('Tip hatası yok.');

  await appendInEditor(page, 'export const verificationCount: number = "one";');
  await expect(status(page).getByRole('button', { name: 'Hata 1 · Uyarı 0' })).toBeVisible();
  await page.keyboard.press('Control+s');
  await submit(input, 'npx tsc --noEmit');
  await expect(terminal).toContainText(/src\/auth\/session\.ts:\d+:\d+ - hata TS2322/);
  await expect(terminal.getByText('1 hata bulundu.', { exact: true })).toBeVisible();

  const agent = page.getByRole('complementary', { name: 'Ajan' });
  await terminal.getByRole('button', { name: 'Görev panelinde gör' }).click();
  await agent.getByRole('button', { name: 'Çalıştır', exact: true }).click();
  await expect(agent).toContainText('6/7 test geçti');
  await expect(terminal).toContainText('ajan · onaylandı › npm test');
  await expect(terminal).toContainText('Testler: 6 geçti, 1 kaldı, 7 toplam');
  await rail(page).getByRole('button', { name: 'Test', exact: true }).click();
  const panel = tests(page);
  const typeResult = panel.getByRole('region', { name: 'Tip denetimi' });
  await expect(typeResult).toContainText('TS2322');
  await typeResult.getByRole('button', { name: 'Kaynağa git' }).click();
  await expect(status(page)).toContainText('src/auth/session.ts');
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Shift+Home');
  await page.keyboard.insertText('export const verificationCount: number = 1;');
  await expect(code(page)).toContainText('export const verificationCount: number = 1;');
  await page.keyboard.press('Control+s');
  await expect(status(page).getByRole('button', { name: 'Hata 0 · Uyarı 0' })).toBeVisible();
  await expect(panel.getByRole('status')).toHaveText(
    '6/7 geçti · 1 kaldı · kod değişti, yeniden çalıştır',
  );
  await panel.getByRole('button', { name: 'Tümünü çalıştır' }).click();
  await expect(panel.getByRole('status')).toHaveText('7/7 geçti');
  await expect(typeResult.getByRole('button', { name: 'Kaynağa git' })).toHaveCount(0);
});

test('V3-04 saved verification ignores draft interface changes even when they affect a different file', async ({
  page,
}) => {
  await page.goto('/?durum=4');
  const terminal = bottom(page);
  const input = terminal.getByRole('textbox', { name: 'Terminal komutu' });
  await expect(terminal).toContainText('Tip hatası yok.');

  await appendInEditor(page, 'export interface AuthSession { verificationCount: number }');
  await expect(status(page).getByRole('button', { name: 'Hata 1 · Uyarı 0' })).toBeVisible();
  await status(page).getByRole('button', { name: 'Hata 1 · Uyarı 0' }).click();
  await expect(bottom(page)).toContainText('login.ts');
  await expect(bottom(page)).toContainText('TS2741');
  await bottom(page)
    .getByRole('tab', { name: /^Terminal/ })
    .click();
  await terminal.getByRole('button', { name: 'Temizle', exact: true }).click();
  await submit(input, 'npx tsc --noEmit');
  await expect(terminal.getByText('Tip hatası yok.', { exact: true })).toBeVisible();
  await expect(terminal).not.toContainText('TS2741');
});

test('V3-04 terminal replays command history, clears output and keeps pending verification', async ({
  page,
}) => {
  await page.goto('/?durum=4');
  const terminal = bottom(page);
  const input = terminal.getByRole('textbox', { name: 'Terminal komutu' });
  const clear = terminal.getByRole('button', { name: 'Temizle', exact: true });
  await expect(terminal).toContainText('Ajan 1 komut önerdi.');
  await submit(input, 'pwd');
  await submit(input, 'git stash');
  await expect(terminal).toContainText('bu demoda desteklenmiyor');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('git stash');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('pwd');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('git stash');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('');

  await clear.click();
  await expect(terminal).not.toContainText(/stash|npx tsc --noEmit/);
  await expect(terminal).toContainText('Ajan 1 komut önerdi.');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('git stash');
  await submit(input, 'ls');
  await expect(terminal.getByText('src/auth/session.ts', { exact: true })).toBeVisible();
  await expect(terminal.getByText('src/http/middleware.ts', { exact: true })).toBeVisible();
  await expect(terminal).toContainText('Ajan 1 komut önerdi.');
});

test('V3-07 handles out-of-scope watches, completion without breakpoints and restart', async ({
  page,
}) => {
  await page.goto('/?durum=7');
  const debug = page.getByRole('complementary', { name: 'Hata ayıklama' });
  const state = debug.getByRole('status');
  const watch = debug.getByRole('region', { name: 'İzleme' });
  const watchInput = watch.getByRole('textbox', { name: 'İzleme ifadesi ekle' });
  const breakpoints = debug.getByRole('region', { name: 'Kesme noktaları' });
  const execution = editor(page).locator('.v3-exec-line');
  await expect(state).toHaveText('Duraklatıldı · login.ts:8 · login');
  await submit(watchInput, 'token');
  const watchedToken = watch.getByRole('button', { name: /^token / });
  await expect(watchedToken).toContainText('kapsamda değil');
  await debug.getByRole('button', { name: 'Adım', exact: true }).click();
  await expect(state).toHaveText('Duraklatıldı · login.ts:9 · login');
  await expect(watchedToken).toContainText('demo.u-1024.7f3c');
  await watchedToken.click();
  await expect(watchedToken).toBeHidden();
  await expect(watch).toContainText('İzlenecek ifade yok.');

  await debug.getByRole('button', { name: 'Durdur', exact: true }).click();
  await expect(state).toHaveText('Çalışmıyor.');
  const evaluate = bottom(page).getByRole('textbox', { name: 'İfade değerlendir' });
  await submit(evaluate, 'token');
  await expect(bottom(page)).toContainText('Önce bir kesme noktasında dur.');

  for (const position of ['login.ts:8', 'middleware.ts:6']) {
    const breakpoint = breakpoints.getByRole('button', { name: new RegExp(`^${position}`) });
    await breakpoint.click();
    await page.keyboard.press('F9');
    await expect(breakpoint).toBeHidden();
  }
  await expect(breakpoints).toContainText('Satır numarasının solundaki boşluğa tıkla ya da F9.');
  await debug.getByRole('button', { name: 'Başlat · F5' }).click();
  await expect(state).toHaveText('Bitti · isAuthenticated → true');
  await expect(execution).toHaveCount(0);

  await page.keyboard.press('Control+p');
  const finder = page.getByRole('combobox', { name: 'Dosya, sembol, komut ya da ajan isteği' });
  await submit(finder, ':6');
  await page.keyboard.press('F9');
  await expect(breakpoints.getByRole('button', { name: /^middleware\.ts:6/ })).toBeVisible();
  await debug.getByRole('button', { name: 'Başlat · F5' }).click();
  await expect(state).toHaveText('Duraklatıldı · middleware.ts:6 · isAuthenticated');
  await expect(execution).toHaveCount(1);
});

test('V3-08 commit requires both a message and staged files, then clears the change lists', async ({
  page,
}) => {
  await page.goto('/?durum=8');
  const scm = page.getByRole('complementary', { name: 'Kaynak denetimi' });
  const staged = scm.getByRole('region', { name: 'Hazırlanan' });
  const worktree = scm.getByRole('region', { name: 'Değişiklikler' });
  const history = scm.getByRole('region', { name: 'Commit geçmişi' });
  const message = scm.getByRole('textbox', { name: 'Commit mesajı' });
  const commit = scm.getByRole('button', { name: /^Commit(?: · \d+ dosya)?$/ });

  await message.fill('   ');
  await expect(commit).toBeDisabled();
  await message.press('Control+Enter');
  await expect(history.getByRole('button')).toHaveCount(1);
  await expect(staged).toContainText('session.ts');
  await staged.getByRole('button', { name: 'session.ts dosyasını hazırlıktan çıkar' }).click();
  await staged.getByRole('button', { name: 'login.ts dosyasını hazırlıktan çıkar' }).click();
  await message.fill('  Tüm oturum değişiklikleri  ');
  await expect(commit).toBeDisabled();
  await message.press('Control+Enter');
  await expect(history.getByRole('button')).toHaveCount(1);
  await expect(worktree.getByRole('button', { name: /dosyasını hazırla$/ })).toHaveCount(3);

  const stageAll = scm.getByRole('button', { name: 'Tümünü hazırla' });
  await stageAll.click();
  await expect(commit).toHaveText('Commit · 3 dosya');
  await expect(commit).toBeEnabled();
  await expect(stageAll).toBeDisabled();
  await message.press('Control+Enter');
  await expect(history.getByRole('button').first()).toContainText(
    'Tüm oturum değişiklikleri · 3 dosya',
  );
  await expect(staged).toContainText('Hazırlanan değişiklik yok.');
  await expect(worktree).toContainText('Çalışma ağacı temiz.');
  await expect(message).toHaveValue('');
  await expect(commit).toBeDisabled();
});

test('V3-08 cancelling discard preserves the diff and confirming it restores only the chosen file', async ({
  page,
}) => {
  await page.goto('/?durum=8');
  const scm = page.getByRole('complementary', { name: 'Kaynak denetimi' });
  const staged = scm.getByRole('region', { name: 'Hazırlanan' });
  const unstaged = scm.getByRole('region', { name: 'Değişiklikler' });
  const row = unstaged.getByRole('button', { name: /^M middleware\.ts/ });
  const discard = unstaged.getByRole('button', {
    name: 'middleware.ts değişikliklerini geri döndür',
  });
  const confirmation = page.getByRole('alertdialog', { name: 'Onay gerekiyor' });
  const diff = page.getByRole('region', { name: 'Diff içeriği · src/http/middleware.ts' });

  await row.click();
  await expect(diff).toContainText('session.expiresAt.getTime()');
  await discard.click();
  await expect(confirmation).toContainText('middleware.ts');
  await confirmation.getByRole('button', { name: 'Vazgeç', exact: true }).click();
  await expect(row).toBeVisible();
  await expect(diff).toContainText('session.expiresAt.getTime()');

  await discard.click();
  await confirmation.getByRole('button', { name: 'Geri döndür', exact: true }).click();
  await expect(row).toBeHidden();
  await expect(unstaged).toContainText('Çalışma ağacı temiz.');
  await expect(diff).not.toContainText('session.expiresAt.getTime()');
  await expect(diff).toContainText('return session.token.length > 0;');
  await expect(staged.getByRole('button', { name: /dosyasını hazırlıktan çıkar$/ })).toHaveCount(2);
  await expect(scm.getByRole('button', { name: 'Commit · 2 dosya' })).toBeEnabled();
});
