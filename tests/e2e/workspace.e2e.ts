import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { MAIN_ENTRY, closeApp, launchApp, type LaunchedApp } from './electron-app';

const HELLO_PATH = 'src/hello.ts';
const HELLO_TS = "// Merhaba çalışma alanı — ğüşiöç\nexport const greeting = 'selam';\n";
const SESSION_PATH = 'src/auth/session.ts';
const NATIVE_SESSION = 'export interface AuthSession { realWorkspace: true; }\n';
const OUTSIDE_TEXT = 'OUTSIDE-SECRET\n';

interface Fixture {
  readonly base: string;
  readonly workspace: string;
  readonly outside: string;
  readonly hasEscapeLink: boolean;
  readonly hasHardLink: boolean;
}

/** Workspace with UTF-8 text, ignored directories and (when supported) escaping links. */
function createFixture(): Fixture {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-ide-e2e-')));
  const workspace = path.join(base, 'demo-workspace');
  const outside = path.join(base, 'outside');
  fs.mkdirSync(path.join(workspace, 'src', 'auth'), { recursive: true });
  fs.mkdirSync(path.join(workspace, '.git'), { recursive: true });
  fs.mkdirSync(path.join(workspace, 'node_modules', 'pkg'), { recursive: true });
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(workspace, HELLO_PATH), HELLO_TS);
  fs.writeFileSync(path.join(workspace, SESSION_PATH), NATIVE_SESSION);
  fs.writeFileSync(path.join(workspace, 'README.md'), '# Demo\n');
  fs.writeFileSync(path.join(workspace, '.git', 'config'), '[core]\n');
  fs.writeFileSync(
    path.join(workspace, 'node_modules', 'pkg', 'index.js'),
    'module.exports = 1;\n',
  );
  fs.writeFileSync(path.join(outside, 'secret.txt'), OUTSIDE_TEXT);

  let hasEscapeLink = true;
  try {
    fs.symlinkSync(
      outside,
      path.join(workspace, 'escape-link'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
  } catch {
    hasEscapeLink = false;
  }
  let hasHardLink = true;
  try {
    fs.linkSync(path.join(outside, 'secret.txt'), path.join(workspace, 'hard.txt'));
  } catch {
    hasHardLink = false;
  }
  return { base, workspace, outside, hasEscapeLink, hasHardLink };
}

let fixture: Fixture;
let launched: LaunchedApp;

async function stubFolderPicker(workspace: string): Promise<void> {
  // Replace only the OS dialog, in the main process. The app still reads/writes real files.
  await launched.app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] });
  }, workspace);
}

test.beforeEach(async () => {
  fixture = createFixture();
  launched = await launchApp();
  await stubFolderPicker(fixture.workspace);
});

test.afterEach(async () => {
  try {
    if (typeof launched !== 'undefined') await closeApp(launched.app);
  } finally {
    fs.rmSync(fixture.base, { recursive: true, force: true });
  }
});

const workspaceName = (page: Page) => page.getByTestId('workspace-name');
const tree = (page: Page) => page.locator('#file-tree');
const treeFile = (page: Page, relativePath: string) =>
  tree(page).locator(`button[data-path="${relativePath}"]`);
const editor = (page: Page) => page.getByRole('region', { name: 'Editör grubu 1' });
const lines = (page: Page) => editor(page).locator('.monaco-editor .view-lines');
const tabs = (page: Page) => editor(page).getByRole('tab');
const activeTab = (page: Page) => editor(page).getByRole('tab', { selected: true });
const tab = (page: Page, file: string) => editor(page).getByRole('tab', { name: file });
const statusBar = (page: Page) => page.getByRole('contentinfo', { name: 'Durum çubuğu' });
const confirmation = (page: Page) => page.getByRole('alertdialog', { name: 'Onay gerekiyor' });
const backToLocal = (page: Page) =>
  page.getByRole('button', { name: 'Yerel projeye dön: demo-workspace', exact: true });

async function chooseWorkspace(page: Page): Promise<void> {
  await page.getByTestId('open-folder').click();
  await expect(workspaceName(page)).toHaveText('demo-workspace');
  await expect(page.getByTestId('status')).toHaveText('Yerel çalışma alanı');
}

/** Ctrl+P bulucusu `@` ile dosya arar; seçilen dosya etkin sekme olur. */
async function openWithKeyboard(page: Page, relativePath: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+p');
  await page
    .getByRole('combobox', { name: 'Dosya, sembol, komut ya da ajan isteği' })
    .fill(`@${relativePath}`);
  await page.getByRole('option').filter({ hasText: relativePath }).first().click();
  await expect(activeTab(page)).toHaveAttribute('title', relativePath);
}

async function replaceEditorText(page: Page, text: string): Promise<void> {
  await lines(page).click({ position: { x: 15, y: 12 } });
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(text);
}

async function startGuide(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Yardım', exact: true }).click();
  await page.getByRole('menuitem', { name: /^İlk Göreve başla/ }).click();
  await expect(workspaceName(page)).toHaveText('auth-lab');
}

test('the workspace tree opens UTF-8 files in the shared Monaco editor', async () => {
  const { window: page, consoleErrors } = launched;
  await chooseWorkspace(page);

  await expect(tree(page).locator('button[data-act="fold"][data-v="src"]')).toBeVisible();
  await expect(treeFile(page, HELLO_PATH)).toBeVisible();
  await expect(treeFile(page, 'README.md')).toBeVisible();
  // VCS/dependency folders and links are not offered.
  await expect(
    tree(page).locator('[data-v^=".git"], [data-v^="node_modules"], [data-v^="escape-link"]'),
  ).toHaveCount(0);

  await treeFile(page, HELLO_PATH).click();
  await expect(activeTab(page)).toHaveAttribute('title', HELLO_PATH);
  await expect(lines(page)).toContainText('Merhaba çalışma alanı — ğüşiöç');
  await expect(lines(page)).toContainText("export const greeting = 'selam';");
  await expect(lines(page).locator('span[class*="mtk"]:not(.mtk1)').first()).toBeVisible();
  expect(
    consoleErrors.filter((message) => /Content Security Policy|Worker|Refused/i.test(message)),
  ).toEqual([]);
});

test('#32 status bar follows file selection, edits, saving and closing at the minimum window size', async () => {
  const { app, window: page } = launched;
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setSize(720, 480);
  });
  const status = statusBar(page);
  await chooseWorkspace(page);
  await expect(status).toBeInViewport({ ratio: 1 });
  await expect(status).toContainText('Etkin: dosya yok');

  await openWithKeyboard(page, HELLO_PATH);
  await expect(status).toContainText('Etkin: hello.ts');
  await expect(status).toContainText('Kaydedildi');
  await replaceEditorText(page, '// Durum çubuğu testi\n');
  await expect(status).toContainText('Taslak · kaydedilmedi');
  await page.keyboard.press('ControlOrMeta+s');
  await expect
    .poll(() => fs.readFileSync(path.join(fixture.workspace, HELLO_PATH), 'utf8'))
    .toBe('// Durum çubuğu testi\n');
  await expect(page.getByTestId('status')).toHaveText('Dosya kaydedildi.');

  await openWithKeyboard(page, 'README.md');
  await expect(status).toContainText('Etkin: README.md');
  await page.getByRole('button', { name: 'README.md sekmesini kapat', exact: true }).click();
  await expect(status).toContainText('Etkin: hello.ts');
  await page.getByRole('button', { name: 'hello.ts sekmesini kapat', exact: true }).click();
  await expect(status).toContainText('Etkin: dosya yok');
  await expect(status).toBeInViewport({ ratio: 1 });
});

test('#32 the guided task runs in the practice project and returning restores the local file', async () => {
  const { window: page } = launched;
  await chooseWorkspace(page);
  await openWithKeyboard(page, HELLO_PATH);

  await startGuide(page);
  await expect(page.getByTestId('status')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'İlk Görev rehberi' })).toBeVisible();
  await openWithKeyboard(page, SESSION_PATH);
  await expect(lines(page)).toContainText('The authenticated state carried across requests.');

  await backToLocal(page).click();
  await expect(workspaceName(page)).toHaveText('demo-workspace');
  await expect(activeTab(page)).toHaveAttribute('title', HELLO_PATH);
  await expect(lines(page)).toContainText('Merhaba çalışma alanı');
  await expect(page.getByTestId('status')).toHaveText('Yerel çalışma alanı');
  // Local folders never run the simulated agent.
  await expect(page.getByRole('complementary', { name: 'Ajan' })).toContainText(
    'Ajan bu sürümde deneme projesinde çalışır.',
  );
});

test('#44 drafts stay in the workset until explicitly saved with Ctrl+S', async () => {
  const { window: page } = launched;
  await chooseWorkspace(page);
  await openWithKeyboard(page, HELLO_PATH);
  const file = path.join(fixture.workspace, HELLO_PATH);
  const draft = "// Elle düzenlendi — Türkçe\nexport const greeting = 'merhaba';\n";

  await replaceEditorText(page, draft);
  await expect(lines(page)).toContainText('Elle düzenlendi — Türkçe');
  await expect(activeTab(page)).toContainText('Taslak');
  expect(fs.readFileSync(file, 'utf8')).toBe(HELLO_TS);

  await openWithKeyboard(page, 'README.md');
  await tab(page, 'hello.ts').click();
  await expect(lines(page)).toContainText('Elle düzenlendi — Türkçe');
  expect(fs.readFileSync(file, 'utf8')).toBe(HELLO_TS);

  await page.keyboard.press('ControlOrMeta+s');
  await expect.poll(() => fs.readFileSync(file, 'utf8')).toBe(draft);
  await expect(activeTab(page)).not.toContainText('Taslak');
});

test('#44 an external edit preserves the draft and disk until reload is chosen', async () => {
  const { window: page } = launched;
  await chooseWorkspace(page);
  await openWithKeyboard(page, HELLO_PATH);
  const file = path.join(fixture.workspace, HELLO_PATH);
  const disk = '// Diskteki yeni sürüm\nexport const external = true;\n';
  const draft = '// Kaydedilmemiş yerel taslak\nexport const local = true;\n';
  const changed = page.getByRole('dialog', { name: 'Dosya değişti' });

  await replaceEditorText(page, draft);
  fs.writeFileSync(file, disk);
  await page.keyboard.press('ControlOrMeta+s');
  await expect(changed).toBeVisible();
  await changed.getByRole('button', { name: 'Taslağa dön', exact: true }).click();
  await expect(changed).toHaveCount(0);
  await expect(lines(page)).toContainText('Kaydedilmemiş yerel taslak');
  await expect(statusBar(page)).toContainText('Disk sürümü değişti');
  expect(fs.readFileSync(file, 'utf8')).toBe(disk);

  await page.keyboard.press('ControlOrMeta+s');
  await changed.getByRole('button', { name: 'Diskteki sürümü yükle', exact: true }).click();
  await expect(lines(page)).toContainText('Diskteki yeni sürüm');
  await expect(page.getByTestId('status')).toHaveText('Diskteki sürüm yüklendi.');

  // Reloading over a fresh draft asks first; cancelling keeps the draft.
  await replaceEditorText(page, draft);
  const reload = page.getByRole('dialog', { name: 'Dosyayı yeniden yükle' });
  await page.getByRole('button', { name: 'Dosyayı yeniden yükle', exact: true }).click();
  await expect(reload).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(reload).toHaveCount(0);
  await expect(lines(page)).toContainText('Kaydedilmemiş yerel taslak');
  await page.getByRole('button', { name: 'Dosyayı yeniden yükle', exact: true }).click();
  await reload.getByRole('button', { name: 'Taslağı bırak ve yükle', exact: true }).click();
  await expect(lines(page)).toContainText('Diskteki yeni sürüm');

  const afterReload = `${disk}// Yeni sürümden düzenlendi\n`;
  await replaceEditorText(page, afterReload);
  await page.keyboard.press('ControlOrMeta+s');
  await expect.poll(() => fs.readFileSync(file, 'utf8')).toBe(afterReload);
});

test('the frozen renderer API rejects path escapes and malformed capabilities', async () => {
  const { window: page } = launched;
  await chooseWorkspace(page);

  const surface = await page.evaluate(() => ({
    keys: Object.keys(window.agentIde).sort(),
    frozen: Object.isFrozen(window.agentIde),
  }));
  expect(surface).toEqual({
    keys: [
      'chooseWorkspace',
      'configureCloud',
      'getSetup',
      'listFiles',
      'openRecentWorkspace',
      'readFile',
      'removeCloudKey',
      'saveFile',
      'selectLocalProfile',
    ],
    frozen: true,
  });

  const codes = await page.evaluate(
    async ({ absolute, hasEscapeLink, hasHardLink }) => {
      const api = window.agentIde;
      const code = async (request: Promise<{ ok: boolean; error?: { code: string } }>) => {
        const result = await request;
        return result.ok ? 'OK' : (result.error?.code ?? 'NO_CODE');
      };
      const valid = await api.readFile('README.md');
      if (!valid.ok) throw new Error('Could not read a fixture file through preload');
      const { revision } = valid.value;
      const save = (target: string) => api.saveFile(target, 'untrusted edit', revision);
      return {
        traversal: await code(api.readFile('../outside/secret.txt')),
        backslash: await code(api.readFile('src\\..\\..\\outside\\secret.txt')),
        encoded: await code(api.readFile('%2e%2e/outside/secret.txt')),
        absolute: await code(api.readFile(absolute)),
        ads: await code(api.readFile('README.md:stream')),
        directory: await code(api.readFile('src')),
        missing: await code(api.readFile('src/missing.ts')),
        // Cloneable values can cross preload even if the TypeScript interface forbids them.
        invalidRead: await code(
          (api.readFile as (value: unknown) => ReturnType<typeof api.readFile>)(['README.md']),
        ),
        invalidSave: await code(
          (api.saveFile as (...args: unknown[]) => ReturnType<typeof api.saveFile>)(
            'README.md',
            { text: 'bad' },
            revision,
          ),
        ),
        traversalSave: await code(save('../outside/secret.txt')),
        absoluteSave: await code(save(absolute)),
        escapeRead: hasEscapeLink ? await code(api.readFile('escape-link/secret.txt')) : null,
        escapeSave: hasEscapeLink ? await code(save('escape-link/secret.txt')) : null,
        hardRead: hasHardLink ? await code(api.readFile('hard.txt')) : null,
        hardSave: hasHardLink ? await code(save('hard.txt')) : null,
      };
    },
    {
      absolute: path.join(fixture.workspace, 'README.md'),
      hasEscapeLink: fixture.hasEscapeLink,
      hasHardLink: fixture.hasHardLink,
    },
  );
  expect(codes).toEqual({
    traversal: 'TRAVERSAL',
    backslash: 'TRAVERSAL',
    encoded: 'ENCODED_TRAVERSAL',
    absolute: 'ABSOLUTE_PATH',
    ads: 'INVALID_SEGMENT',
    directory: 'UNSUPPORTED_FILE_TYPE',
    missing: 'NOT_FOUND',
    invalidRead: 'INVALID_REQUEST',
    invalidSave: 'INVALID_REQUEST',
    traversalSave: 'TRAVERSAL',
    absoluteSave: 'ABSOLUTE_PATH',
    escapeRead: fixture.hasEscapeLink ? 'LINK_ESCAPE' : null,
    escapeSave: fixture.hasEscapeLink ? 'LINK_NOT_ALLOWED' : null,
    hardRead: fixture.hasHardLink ? 'HARDLINK_UNSUPPORTED' : null,
    hardSave: fixture.hasHardLink ? 'HARDLINK_UNSUPPORTED' : null,
  });
  expect(fs.readFileSync(path.join(fixture.outside, 'secret.txt'), 'utf8')).toBe(OUTSIDE_TEXT);
});

test('the broker rejects a real IPC call from another window on the same origin', async () => {
  const { app, window: page } = launched;
  await chooseWorkspace(page);
  const preload = path.resolve(path.dirname(MAIN_ENTRY), '../preload/index.js');
  const result = await app.evaluate(async ({ BrowserWindow }, preloadPath) => {
    const probe = new BrowserWindow({
      show: false,
      webPreferences: {
        preload: preloadPath,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    try {
      await probe.loadURL('app://renderer/index.html');
      const replies: unknown = await probe.webContents.executeJavaScript(`Promise.all([
        window.agentIde.listFiles(),
        window.agentIde.saveFile('README.md', 'unauthorized', '0'.repeat(64))
      ])`);
      return replies;
    } finally {
      probe.destroy();
    }
  }, preload);
  const denied = expect.objectContaining({
    ok: false,
    error: expect.objectContaining({ code: 'UNAUTHORIZED_SENDER' }),
  });
  expect(result).toEqual([denied, denied]);
  expect(fs.readFileSync(path.join(fixture.workspace, 'README.md'), 'utf8')).toBe('# Demo\n');
});

test('#44 switching workspaces requires explicit discard of local drafts', async () => {
  const { window: page } = launched;
  await chooseWorkspace(page);
  await openWithKeyboard(page, HELLO_PATH);
  await replaceEditorText(page, '// Bu taslak kaydedilmedi\n');

  const second = path.join(fixture.base, 'second-workspace');
  fs.mkdirSync(second);
  fs.writeFileSync(path.join(second, 'only.txt'), 'ikinci\n');
  await stubFolderPicker(second);

  await page.getByRole('button', { name: 'Klasör aç', exact: true }).click();
  const drafts = page.getByRole('dialog', { name: 'Kaydedilmemiş dosyalar' });
  await expect(drafts).toContainText(HELLO_PATH);
  await drafts.getByRole('button', { name: 'Taslakları bırak ve klasör seç', exact: true }).click();
  await expect(workspaceName(page)).toHaveText('second-workspace');
  await expect(page.getByTestId('status')).toHaveText('Yerel çalışma alanı');
  await expect(treeFile(page, 'only.txt')).toBeVisible();
  await expect(treeFile(page, HELLO_PATH)).toHaveCount(0);
  await expect(tabs(page)).toHaveCount(0);
  expect(fs.readFileSync(path.join(fixture.workspace, HELLO_PATH), 'utf8')).toBe(HELLO_TS);
  // The old workspace is no longer reachable through IPC either.
  const stale = await page.evaluate(() => window.agentIde.readFile('src/hello.ts'));
  expect(stale).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
});

test('#44 practice and local drafts remain separate even for the same path', async () => {
  const { window: page } = launched;
  await chooseWorkspace(page);
  await openWithKeyboard(page, SESSION_PATH);
  const localDraft = NATIVE_SESSION + '// Yerel taslak\n';
  await replaceEditorText(page, localDraft);
  await expect(lines(page)).toContainText('Yerel taslak');

  await startGuide(page);
  await openWithKeyboard(page, SESSION_PATH);
  await expect(lines(page)).toContainText('The authenticated state carried across requests.');
  await expect(lines(page)).not.toContainText('realWorkspace');
  await replaceEditorText(
    page,
    '// İlk görev notu\nexport interface AuthSession { userId: string; token: string; }\n',
  );
  await page.keyboard.press('ControlOrMeta+s');
  await expect(activeTab(page)).not.toContainText('Taslak');

  const file = path.join(fixture.workspace, SESSION_PATH);
  expect(fs.readFileSync(file, 'utf8')).toBe(NATIVE_SESSION);
  await backToLocal(page).click();
  await expect(workspaceName(page)).toHaveText('demo-workspace');
  await expect(lines(page)).toContainText('Yerel taslak');
  await expect(lines(page)).not.toContainText('İlk görev notu');
  await expect(activeTab(page)).toContainText('Taslak');
  await page.keyboard.press('ControlOrMeta+s');
  await expect.poll(() => fs.readFileSync(file, 'utf8')).toBe(localDraft);
});

test('#44 a sixth file asks which open file to close and never drops a draft silently', async () => {
  const { window: page } = launched;
  const notes = ['notes/a.md', 'notes/b.md', 'notes/c.md', 'notes/d.md'];
  fs.mkdirSync(path.join(fixture.workspace, 'notes'));
  for (const note of notes) fs.writeFileSync(path.join(fixture.workspace, note), `# ${note}\n`);
  await chooseWorkspace(page);

  const hello = path.join(fixture.workspace, HELLO_PATH);
  const draft = '// Altıncı dosyadan önce kaydedilmemiş taslak\n';
  await openWithKeyboard(page, HELLO_PATH);
  await replaceEditorText(page, draft);
  for (const open of ['README.md', SESSION_PATH, 'notes/a.md', 'notes/b.md']) {
    await openWithKeyboard(page, open);
  }
  await expect(tabs(page)).toHaveCount(5);

  const full = page.getByRole('group', { name: 'Çalışma seti dolu' });
  const askToOpen = async (relativePath: string): Promise<void> => {
    await page.keyboard.press('ControlOrMeta+p');
    await page
      .getByRole('combobox', { name: 'Dosya, sembol, komut ya da ajan isteği' })
      .fill(`@${relativePath}`);
    await page.getByRole('option').filter({ hasText: relativePath }).first().click();
    await expect(full).toBeVisible();
  };
  const draftChoice = full.getByRole('button', { name: 'hello.ts · Taslak', exact: true });

  // The sixth file never evicts a file on its own; the user picks one, and drafts are marked.
  await askToOpen('notes/c.md');
  await expect(full.getByRole('button')).toHaveCount(6);
  await expect(draftChoice).toBeVisible();
  await expect(activeTab(page)).toHaveAttribute('title', 'notes/b.md');

  // Choosing the draft asks again; cancelling keeps the draft, the workset and the disk.
  await draftChoice.click();
  await expect(confirmation(page)).toContainText('hello.ts kaydedilmemiş taslak içeriyor.');
  await confirmation(page).getByRole('button', { name: 'Vazgeç', exact: true }).click();
  await expect(tabs(page)).toHaveCount(5);
  await expect(tab(page, 'hello.ts')).toHaveCount(1);
  expect(fs.readFileSync(hello, 'utf8')).toBe(HELLO_TS);

  // A clean file closes directly and the requested file opens in its place.
  await full.getByRole('button', { name: 'README.md', exact: true }).click();
  await expect(activeTab(page)).toHaveAttribute('title', 'notes/c.md');
  await expect(tab(page, 'README.md')).toHaveCount(0);
  await expect(tabs(page)).toHaveCount(5);

  // "Save and close" writes the draft first and only then frees its slot.
  await askToOpen('notes/d.md');
  await draftChoice.click();
  await confirmation(page).getByRole('button', { name: 'Kaydet ve kapat', exact: true }).click();
  await expect(activeTab(page)).toHaveAttribute('title', 'notes/d.md');
  expect(fs.readFileSync(hello, 'utf8')).toBe(draft);
  await expect(tab(page, 'hello.ts')).toHaveCount(0);
});
