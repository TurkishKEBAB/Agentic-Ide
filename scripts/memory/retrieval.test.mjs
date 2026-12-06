import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { declaredSymbols, index, lookupSymbols, mapDependencies, search } from './retrieval.mjs';

function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'project-memory-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (args) =>
    execFileSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd: root, encoding: 'utf8' });
  git(['init', '-q']);
  function write(file, contents) {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, contents);
  }
  const ctx = {
    root,
    vault: path.join(root, 'knowledge'),
    cache: path.join(root, '.git', 'test-cache'),
    config: { sourceRoots: ['src'], exclude: ['src/fixture'] },
    git,
    permitted: (file) => !/^src\/(?:out\/|fixture\/|\.env\.)/u.test(file),
    safePath: (file) => path.join(root, file),
    notes: ({ filter = () => true } = {}) => [
      {
        path: 'knowledge/modules/desktop.md',
        content: '# Desktop\nUse broker IPC for file saves.',
      },
      {
        path: 'knowledge/modules/editor.md',
        content: '# Editor\nUses savestate for workspace drafts.',
      },
      { path: 'knowledge/tasks/PROJECT.md', content: '# Plan\nDesktop windows.' },
    ].filter(({ path }) => filter(path)),
  };
  return { ctx, write };
}

test('ranks and scopes notes and bounds complete UTF-8 lines', (t) => {
  const { ctx } = fixture(t);
  assert.match(
    search(ctx, { query: 'How does broker IPC work?', limit: 1 }),
    /^knowledge\/modules\/desktop\.md/u,
  );
  assert.equal(
    search(ctx, { query: 'desktop', scope: 'tasks', limit: 1 }),
    'knowledge/tasks/PROJECT.md — Desktop windows.\n',
  );
  assert.equal(search(ctx, { query: 'desktop', scope: 'knowledge/modules', budget: 2 }), '');
  const selected = search(ctx, { query: 'desktop', budget: 64 });
  assert.ok(Buffer.byteLength(selected) <= 64);
  assert.doesNotMatch(selected, /\uFFFD/u);
  assert.throws(() => search(ctx, { query: 'desktop', budget: 16001 }), /Budget/u);
  assert.throws(() => search(ctx, { query: 'desktop', scope: '../personal' }), /relative/u);
});

test('specific simulator terms outrank repeated workspace terms and paths fit before excerpts', (t) => {
  const { ctx } = fixture(t);
  ctx.notes = () => [
    {
      path: 'knowledge/modules/workspace.md',
      content: `# Workspace\n${'Workspace tests workspace fixtures. '.repeat(80)}`,
    },
    {
      path: 'knowledge/modules/simulated-agent.md',
      content:
        '---\nkind: module\ntags: [simulator, approval]\nsymbols:\n  - src/engine.ts#Workspace\n---\n# Simulated agent\nApproval expires before apply in the engine.',
    },
  ];
  const output = search(ctx, {
    query: 'simulator approval expiry canApply Workspace engine tests',
    budget: 85,
  });
  assert.deepEqual(output.trim().split('\n'), [
    'knowledge/modules/simulated-agent.md',
    'knowledge/modules/workspace.md',
  ]);
});

test('finds top-level declarations with file lines and ignores comment text and nested variables', () => {
  const source = `// export function notCode() {}\nexport async function run() {\n const nested = 1;\n}\nexport const { a: chosen } = obj, backup = 1;\nexport interface Shape { field: number; }\n`;
  assert.deepEqual(declaredSymbols(source, 'mod.ts'), [
    { name: 'run', line: 2 },
    { name: 'chosen', line: 5 },
    { name: 'backup', line: 5 },
    { name: 'Shape', line: 6 },
  ]);
});

test('cold lookups are read-only and warm indexing reuses unchanged files', (t) => {
  const { ctx, write } = fixture(t);
  write(
    'src/main.ts',
    "import 'node:fs';\nimport { setup } from './dep.js';\nexport function run() { setup(); }\n",
  );
  write('src/dep.ts', 'export function setup() {}\n');
  write('src/fixture/excluded.ts', 'export function excludedFixture() {}\n');
  write('src/out/generated.ts', 'export function generated() {}\n');
  write('src/.env.ts', 'export function excludedEnvironment() {}\n');
  ctx.git(['add', '.']);
  write('src/local.ts', 'export function untracked() {}\n');
  assert.equal(lookupSymbols(ctx, { query: 'setup' }), 'src/dep.ts:1 setup\n');
  assert.equal(mapDependencies(ctx, { path: 'src/main.ts', limit: 1 }), 'imports src/dep.ts\n');
  assert.throws(() => readFileSync(path.join(ctx.cache, 'symbols-v1.json')), { code: 'ENOENT' });
  const cold = index(ctx);
  assert.deepEqual(cold, {
    parser: cold.parser,
    files: 2,
    parsed: 2,
    reused: 0,
    removed: 0,
    symbols: 2,
  });
  assert.equal(index(ctx).reused, 2);
  assert.equal(mapDependencies(ctx, { path: 'src/dep.ts' }), 'imported by src/main.ts\n');
  const cache = JSON.parse(readFileSync(path.join(ctx.cache, 'symbols-v1.json'), 'utf8'));
  assert.match(cache.files['src/main.ts'].hash, /^[a-f\d]{64}$/u);
  assert.ok(!JSON.stringify(cache).includes('function run'));

  write('src/dep.ts', '// Shift the declaration and rename it\nexport function initialize() {}\n');
  assert.equal(lookupSymbols(ctx, { query: 'setup' }), '');
  assert.equal(lookupSymbols(ctx, { query: 'initialize' }), 'src/dep.ts:2 initialize\n');
  const updated = index(ctx);
  assert.equal(updated.parsed, 1);
  assert.equal(updated.reused, 1);
  ctx.git(['rm', '-f', '--', 'src/dep.ts']);
  assert.equal(index(ctx).removed, 1);
  assert.equal(mapDependencies(ctx, { path: 'src/main.ts' }), 'imports node:fs\nimports ./dep.js\n');
  assert.equal(lookupSymbols(ctx, { query: 'untracked' }), '');
});

test('a zero-install checkout retains basic symbol lookup', async (t) => {
  const { ctx } = fixture(t);
  const outsidePackage = path.join(ctx.root, 'retrieval.mjs');
  copyFileSync(new URL('./retrieval.mjs', import.meta.url), outsidePackage);
  copyFileSync(new URL('./files.mjs', import.meta.url), path.join(ctx.root, 'files.mjs'));
  const portable = await import(pathToFileURL(outsidePackage).href);
  assert.deepEqual(portable.declaredSymbols('// comment\nexport function sample() {}', 'demo.ts'), [
    { name: 'sample', line: 2 },
  ]);
});
