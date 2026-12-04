import { expect, test, type Page } from '@playwright/test';

const editor = (page: Page, group = 1) =>
  page.getByRole('region', { name: `Editör grubu ${String(group)}` });
const code = (page: Page, group = 1) => editor(page, group).locator('.monaco-editor .view-lines');
const bottom = (page: Page) => page.getByRole('region', { name: 'Alt panel' });
const agent = (page: Page) => page.getByRole('complementary', { name: 'Ajan' });
const rail = (page: Page) => page.getByRole('navigation', { name: 'Görünümler' });

async function showAgent(page: Page, narrow: boolean): Promise<void> {
  if (narrow) await page.getByRole('button', { name: 'Ajan', exact: true }).click();
  await expect(agent(page)).toBeVisible();
}

const scenarios = [
  {
    id: 1,
    name: 'opening starts the first-task guide',
    async check(page: Page, narrow: boolean) {
      await expect(editor(page)).toContainText('Çalışma seti 0/5');
      await expect(bottom(page)).toBeHidden();
      await showAgent(page, narrow);
      await agent(page).getByRole('button', { name: 'Başlat', exact: true }).click();
      const guide = agent(page).getByRole('region', { name: 'İlk Görev rehberi' });
      await expect(guide).toBeFocused();
      await expect(guide.getByRole('button', { name: 'Sonraki' })).toBeDisabled();
    },
  },
  {
    id: 2,
    name: 'split editing exposes the draft and its diagnostic',
    async check(page: Page, narrow: boolean) {
      await expect(editor(page).getByRole('tab', { name: /session\.ts.*Taslak/ })).toBeVisible();
      await expect(code(page)).toContainText('expiresAt: Date;');
      await expect(bottom(page)).toContainText('TS2741');
      if (narrow) {
        await expect(editor(page, 2)).toBeHidden();
        await editor(page).getByRole('button', { name: 'Grup 1/2' }).click();
        await expect(editor(page)).toBeHidden();
      }
      await expect(editor(page, 2).getByRole('tab', { name: /^login\.ts/ })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(code(page, 2)).toContainText('return { userId: user.id, token };');
    },
  },
  {
    id: 3,
    name: 'blocked diff masks the value and prevents approval',
    async check(page: Page, narrow: boolean) {
      const diff = page.getByRole('region', { name: 'Diff içeriği · .env' });
      await expect(diff).toContainText('AUTH_TEST_KEY=sk_test_••••••••');
      const mode = page.getByRole('radiogroup', { name: 'Diff görünümü' });
      await mode.getByText('Yan yana', { exact: true }).click();
      await expect(mode.getByRole('radio', { name: 'Yan yana' })).toBeChecked();
      await expect(diff).toContainText('AUTH_TEST_KEY=sk_test_••••••••');
      await showAgent(page, narrow);
      await expect(agent(page).getByRole('button', { name: /^N-024 / })).toBeVisible();
      await expect(agent(page).getByRole('button', { name: /^N-025 / })).toBeVisible();
      await expect(agent(page)).toContainText('Onay kapalı · 2 bulgu');
      await expect(
        agent(page).getByRole('button', { name: 'Onaylı yamayı uygula' }),
      ).toBeDisabled();
    },
  },
  {
    id: 4,
    name: 'applied change has terminal provenance and executes a local demo command',
    async check(page: Page) {
      await expect(code(page)).toContainText('expiresAt: Date;');
      await expect(editor(page).locator('.v3-frame-box.applied')).toBeVisible();
      await expect(bottom(page)).toContainText('ajan · onaylandı › npx tsc --noEmit');
      await expect(bottom(page)).toContainText('Tip hatası yok');
      const command = bottom(page).getByRole('textbox', { name: 'Terminal komutu' });
      await command.fill('pwd');
      await command.press('Enter');
      await expect(bottom(page)).toContainText('/bellek/auth-lab');
    },
  },
  {
    id: 5,
    name: 'rollback conflict keeps the edited line reachable',
    async check(page: Page) {
      const conflict = page.getByLabel('Geri alma çakışması');
      await expect(conflict).toContainText('src/auth/session.ts:6');
      await expect(conflict).toContainText('Tüm dosyaların canlı içeriği korundu.');
      await conflict.getByRole('button', { name: 'Canlı dosyada aç' }).click();
      await expect(code(page)).toContainText('expiresAt: Date; // dış düzenleme');
    },
  },
  {
    id: 6,
    name: 'inline change needs approval and replaces the intended code',
    async check(page: Page) {
      const inline = page.getByRole('region', { name: 'Satır içi istek' });
      await expect(code(page)).toContainText('return session.token.length > 0;');
      await expect(inline.getByRole('button', { name: 'Uygula' })).toBeDisabled();
      await inline.getByRole('button', { name: 'Onayla' }).click();
      await inline.getByRole('button', { name: 'Uygula' }).click();
      await expect(inline).toHaveCount(0);
      await expect(code(page)).toContainText('return isCurrent && session.token.length > 0;');
    },
  },
  {
    id: 7,
    name: 'paused debugger continues to the next breakpoint',
    async check(page: Page, narrow: boolean) {
      if (narrow) await rail(page).getByRole('button', { name: 'Hata ayıklama' }).click();
      const debug = page.getByRole('complementary', { name: 'Hata ayıklama' });
      await expect(debug.getByRole('status')).toHaveText('Duraklatıldı · login.ts:8 · login');
      await debug.getByRole('button', { name: 'Devam · F5' }).click();
      await expect(bottom(page)).toContainText('Durdu · middleware.ts:6 · kesme noktası');
      await expect(editor(page).locator('.v3-exec-line')).toHaveCount(1);
    },
  },
  {
    id: 8,
    name: 'source control moves one file between staged and unstaged changes',
    async check(page: Page, narrow: boolean) {
      await expect(
        editor(page).getByRole('tab', { name: 'session.ts · çalışma ağacı' }),
      ).toHaveAttribute('aria-selected', 'true');
      if (narrow) await rail(page).getByRole('button', { name: 'Kaynak denetimi' }).click();
      const scm = page.getByRole('complementary', { name: 'Kaynak denetimi' });
      const staged = scm.getByRole('region', { name: 'Hazırlanan' });
      const unstaged = scm.getByRole('region', { name: 'Değişiklikler' });
      await staged.getByRole('button', { name: 'login.ts dosyasını hazırlıktan çıkar' }).click();
      await expect(staged).toContainText('session.ts');
      await expect(staged).not.toContainText('login.ts');
      await expect(unstaged).toContainText('middleware.ts');
      await expect(unstaged).toContainText('login.ts');
    },
  },
];

const layouts = [
  { name: 'desktop', viewport: { width: 1280, height: 800 }, narrow: false },
  { name: 'narrow', viewport: { width: 720, height: 480 }, narrow: true },
];

for (const layout of layouts) {
  for (const theme of ['dark', 'light']) {
    test.describe(`V3 states · ${layout.name} · ${theme}`, () => {
      test.use({ viewport: layout.viewport });
      for (const scenario of scenarios) {
        test(`state ${String(scenario.id)} · ${scenario.name}`, async ({
          page,
          context,
          baseURL,
        }) => {
          if (!baseURL) throw new Error('The demo preview URL was not configured.');
          const localOrigin = new URL(baseURL).origin;
          const external: string[] = [];
          const errors: string[] = [];

          await context.route('**/*', async (route) => {
            const url = new URL(route.request().url());
            if (
              (url.protocol === 'http:' || url.protocol === 'https:') &&
              url.origin !== localOrigin
            ) {
              external.push(url.origin);
              await route.abort();
            } else await route.continue();
          });
          page.on('websocket', (socket) => {
            const url = new URL(socket.url());
            if (url.host !== new URL(localOrigin).host) external.push(url.origin);
          });
          page.on('pageerror', (error) => errors.push(error.message));
          page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.text());
          });

          await page.goto(`/?durum=${String(scenario.id)}`);
          await expect(page.getByRole('banner')).toBeVisible();
          if (theme === 'light')
            await page.getByRole('button', { name: 'Açık temaya geç' }).click();
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          await scenario.check(page, layout.narrow);

          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
            layout.viewport.width,
          );
          expect(external).toEqual([]);
          expect(errors).toEqual([]);
        });
      }
    });
  }
}

test('the startup route matches the help-menu preset and invalid state values fall back', async ({
  page,
}) => {
  const open = page.getByRole('button', { name: 'Yardım', exact: true });
  const start = page.getByRole('menuitemcheckbox', { name: /Açılış/ });
  await page.goto('/?durum=1');
  await expect(bottom(page)).toBeHidden();
  await open.click();
  await expect(start).toHaveAttribute('aria-checked', 'true');

  for (const invalid of ['0', '2.5', '9', 'bilinmeyen']) {
    await page.goto(`/?durum=${invalid}`);
    await expect(editor(page)).toContainText('Çalışma seti 0/5');
    await expect(bottom(page)).toBeVisible();
    await expect(page.locator('[data-live]')).not.toContainText('Demo durumu');
  }
});

test('switching demo presets protects an unsaved draft until reset is confirmed', async ({
  page,
}) => {
  await page.goto('/?durum=2');
  const help = page.getByRole('button', { name: 'Yardım', exact: true });
  const opening = page.getByRole('menuitemcheckbox', { name: /Açılış/ });
  const reset = page.getByRole('alertdialog', { name: 'Onay gerekiyor' });

  await help.click();
  await opening.click();
  await reset.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(editor(page).getByRole('tab', { name: /session\.ts.*Taslak/ })).toBeVisible();
  await expect(code(page)).toContainText('expiresAt: Date;');
  await expect(bottom(page)).toContainText('TS2741');

  await help.click();
  await opening.click();
  await reset.getByRole('button', { name: 'Sıfırla ve başlat' }).click();
  await expect(editor(page)).toContainText('Çalışma seti 0/5');
  await expect(editor(page, 2)).toBeHidden();
  await expect(bottom(page)).toBeHidden();
});
