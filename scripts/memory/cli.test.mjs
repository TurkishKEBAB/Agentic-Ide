import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readRegularFile } from './files.mjs';
import { usageCounters } from './setup.mjs';

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const headings = [
  'Purpose',
  'Responsibilities',
  'Source files',
  'Important symbols',
  'Public interfaces',
  'Dependencies',
  'Invariants',
  'Known limitations',
  'Relevant tests',
  'Last verified Git commit',
];

function fixture(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'shared memory test '));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  function run(exe, args, input) {
    const result = spawnSync(exe, args, {
      cwd,
      encoding: 'utf8',
      input,
      windowsHide: true,
      env: {
        ...process.env,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_CONFIG_GLOBAL: path.join(cwd, 'no-global-config'),
      },
    });
    if (result.error) throw result.error;
    return result;
  }
  function git(...args) {
    const result = run('git', args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  function write(relative, value) {
    const file = path.join(cwd, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, value);
  }
  const memory = (...args) => run(process.execPath, [cli, ...args]);
  function ok(...args) {
    const result = memory(...args);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result.stdout;
  }
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Memory test');
  git('config', 'user.email', 'memory-test@example.invalid');
  write('src/feature.ts', 'export function original() { return 1; }\n');
  write('tests/feature.test.ts', 'export const testValue = 1;\n');
  git('add', 'src', 'tests');
  git('commit', '-qm', 'Initial tracked source');
  return { cwd, run, git, write, ok, memory };
}

test('init preserves existing instructions and stages a portable pre-commit check', (t) => {
  const { cwd, git, write, ok, memory } = fixture(t);
  write('AGENTS.md', '# Existing instructions\n');
  ok('init', '--install-hooks');
  assert.equal(readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8'), '# Existing instructions\n');
  assert.equal(readFileSync(path.join(cwd, 'CLAUDE.md'), 'utf8'), '@AGENTS.md\n');
  assert.equal(JSON.parse(ok('init')).created.length, 0);
  assert.equal(git('config', '--local', 'core.hooksPath'), '.githooks');
  cpSync(path.dirname(cli), path.join(cwd, 'scripts/memory'), { recursive: true });
  git('add', 'knowledge', 'memory.config.json', '.gitignore');
  assert.deepEqual(JSON.parse(ok('validate', '--staged')).problems, []);
  git('commit', '-qm', 'Initialize project notes');
  write('knowledge/memory/local/example.md', 'Local fixture.\n');
  git('add', '-f', 'knowledge/memory/local/example.md');
  const rejected = memory('validate', '--staged');
  assert.equal(rejected.status, 1);
  assert.match(rejected.stdout, /Private handoffs/);
});

test('search finds the worktree from a subdirectory without spawning Git', (t) => {
  const { cwd, git, ok, write } = fixture(t);
  ok('init');
  write('knowledge/modules/feature.md', '# Feature\nUnique lookup marker.\n');
  const linked = path.join(cwd, 'linked');
  git('worktree', 'add', '-qb', 'search-fixture', linked);
  write('linked/memory.config.json', readFileSync(path.join(cwd, 'memory.config.json')));
  write('linked/knowledge/modules/feature.md', '# Linked feature\nUnique lookup marker.\n');
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'path'),
  );
  const result = spawnSync(process.execPath, [cli, 'search', 'linked feature', '--scope', 'modules'], {
    cwd: path.join(linked, 'src'),
    encoding: 'utf8',
    env,
    windowsHide: true,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^knowledge\/modules\/feature\.md/);
});

test('configured exclusions hide vault notes in working-tree and staged commands', (t) => {
  const { cwd, git, write, ok } = fixture(t);
  ok('init');
  const initialNotes = JSON.parse(ok('stats')).activeNotes;
  const config = JSON.parse(readFileSync(path.join(cwd, 'memory.config.json'), 'utf8'));
  config.exclude = ['knowledge/restricted', 'knowledge/individual.md'];
  write('memory.config.json', JSON.stringify(config));
  write('knowledge/restricted/nested/unlisted.md', '# Hidden\nPrivacy marker.\n');
  write('knowledge/individual.md', '# Hidden\nPrivacy marker.\n');
  write('knowledge/restricted-public.md', '# Public\nPrivacy marker.\n');
  const result = ok('search', 'privacy marker');
  assert.match(result, /knowledge\/restricted-public\.md/);
  assert.doesNotMatch(result, /restricted\/|individual\.md/);
  git('add', 'memory.config.json', 'knowledge');
  for (const args of [[], ['--staged']]) {
    const audit = JSON.parse(ok('validate', ...args));
    assert.deepEqual(audit.problems, []);
    assert.equal(audit.notes, initialNotes + 1);
  }
});

test('bounded reads use regular files and treat absence separately', (t) => {
  const { cwd, write } = fixture(t);
  const file = path.join(cwd, 'fixture.txt');
  assert.equal(readRegularFile(file, 3, { missing: true }), null);
  write('fixture.txt', 'abc');
  assert.equal(readRegularFile(file, 3).toString('utf8'), 'abc');
  assert.throws(() => readRegularFile(file, 2), /size limit/);
  assert.throws(() => readRegularFile(path.join(cwd, 'src'), 32), {
    message: /regular file|EISDIR|EPERM/,
  });
});

test('freshness tracks source hashes, Git diffs, symbols, links and duplicate prose', (t) => {
  const { cwd, run, git, write, ok, memory } = fixture(t);
  ok('init', '--install-hooks');
  cpSync(path.dirname(cli), path.join(cwd, 'scripts/memory'), { recursive: true });
  const module = 'knowledge/modules/feature.md';
  const body = headings
    .map((heading) => `## ${heading}\n\nVerified detail for ${heading}.\n`)
    .join('\n');
  const note = [
    '---',
    'kind: module',
    `verified_commit: ${git('rev-parse', 'HEAD')}`,
    'sources:',
    '  - src/feature.ts',
    'symbols:',
    '  - src/feature.ts#original',
    'tests:',
    '  - tests/feature.test.ts',
    '---',
    '',
    '# Feature',
    '',
    body,
  ].join('\n');
  write(module, note);
  assert.match(memory('validate').stdout, /Missing or mismatched verification snapshot/);
  ok('update', '--record', module);
  git('add', 'memory.config.json', 'knowledge');
  assert.deepEqual(JSON.parse(ok('validate', '--staged')).problems, []);
  write('src/feature.ts', 'export function original() { return 2; }\n');
  const changed = memory('update');
  assert.equal(changed.status, 1);
  assert.deepEqual(JSON.parse(changed.stdout).changedModules, [
    { path: module, changed: ['src/feature.ts'] },
  ]);
  assert.deepEqual(JSON.parse(ok('update', '--affected-only')), {
    changedModules: [{ path: module, changed: ['src/feature.ts'] }],
  });
  assert.deepEqual(JSON.parse(ok('update', '--staged', '--affected-only')), {
    changedModules: [],
  });
  assert.deepEqual(JSON.parse(ok('validate', '--staged')).problems, []);
  git('add', 'src/feature.ts');
  assert.deepEqual(JSON.parse(ok('update', '--staged', '--affected-only')), {
    changedModules: [{ path: module, changed: ['src/feature.ts'] }],
  });
  const preCommit = run('git', ['hook', 'run', 'pre-commit']);
  assert.equal(preCommit.status, 0, preCommit.stderr);
  assert.match(preCommit.stdout + preCommit.stderr, /Review module against changed/);
  ok('update', '--record', module);
  assert.deepEqual(JSON.parse(ok('validate')).problems, []);
  write('src/feature.ts', 'export function renamed() { return 2; }\n');
  write('knowledge/a.md', '# Note\n\n[[missing]]\n\n[wrong](../no-file.ts)\n');
  write('knowledge/b.md', '# Note\n\n[[missing]]\n\n[wrong](../no-file.ts)\n');
  const invalid = memory('validate', '--allow-stale');
  assert.equal(invalid.status, 1);
  assert.match(invalid.stdout, /Stale or missing declared symbol/);
  assert.match(invalid.stdout, /Duplicate note body/);
  assert.match(invalid.stdout, /Broken wikilink/);
  assert.match(invalid.stdout, /Broken repository link/);
});

test('independent handoff processes share a branch, reject competing writes and isolate branches', (t) => {
  const { cwd, git, ok, memory, run } = fixture(t);
  ok('init');
  const payload = {
    currentTask: 'Review the workspace file map',
    completedWork: ['Located the editor entry point'],
    modifiedFiles: ['src/feature.ts'],
    remainingWork: ['Review the tests'],
    decisions: [],
    testResults: ['Fixture passed'],
    blockers: [],
    nextSteps: ['Read the targeted module'],
  };
  const write = (from, to, options = [], input = payload) =>
    run(
      process.execPath,
      [cli, 'handoff', '--stdin', '--from', from, '--to', to, ...options],
      JSON.stringify(input),
    );
  assert.equal(ok('hook'), '');
  const saved = write('codex', 'claude');
  assert.equal(saved.status, 0, saved.stderr);
  const { digest, path: relative } = JSON.parse(saved.stdout);
  assert.equal(git('check-ignore', relative), relative);
  assert.match(ok('hook'), /A local branch handoff is available/);
  assert.match(ok('handoff', '--show'), /Review the workspace file map/);
  assert.equal(write('claude', 'codex').status, 1);
  const truncated = ok('handoff', '--show', '--budget', '50');
  assert.ok(Buffer.byteLength(truncated) <= 50);
  const lock = path.join(cwd, '.git', 'project-memory', 'write.lock');
  writeFileSync(lock, '999999\n');
  assert.match(write('claude', 'codex', ['--expect', digest]).stderr, /write is in progress/);
  rmSync(lock);
  const second = write('claude', 'codex', ['--expect', digest]);
  assert.equal(second.status, 0, second.stderr);
  assert.match(ok('handoff', '--show'), /Writer: claude/);
  assert.match(
    write('human', 'all', ['--expect', JSON.parse(second.stdout).digest], {
      ...payload,
      currentTask: 'password=' + 'x'.repeat(20),
    }).stderr,
    /Possible credential/,
  );
  git('switch', '-qc', 'separate');
  assert.match(ok('handoff', '--show'), /No handoff/);
  assert.match(ok('handoff', '--show', '--branch', 'main'), /Writer: claude/);
  assert.equal(JSON.parse(ok('handoff', '--list'))[0].branch, 'main');
  assert.doesNotMatch(ok('search', 'workspace file map'), /Writer: claude/);
  assert.equal(memory('handoff', '--clear', '--branch', 'main', '--expect', digest).status, 1);
  ok('handoff', '--clear', '--branch', 'main', '--expect', JSON.parse(second.stdout).digest);
  assert.equal(existsSync(path.join(cwd, relative)), false);
});

test('telemetry counts cached input once and reports absent usage', () => {
  const entries = [
    {
      type: 'turn.completed',
      usage: { input_tokens: 120, cached_input_tokens: 70, output_tokens: 12 },
    },
    {
      type: 'result',
      usage: {
        input_tokens: 30,
        cache_read_input_tokens: 15,
        cache_creation_input_tokens: 5,
        output_tokens: 8,
      },
    },
  ];
  assert.deepEqual(usageCounters(entries.map((entry) => JSON.stringify(entry)).join('\n')), {
    events: 2,
    totals: { input: 170, output: 20, cachedInput: 85, cacheCreationInput: 5 },
  });
  assert.deepEqual(usageCounters('no events'), { events: 0, totals: null });
  assert.equal(usageCounters(JSON.stringify(entries[1], null, 2)).totals.input, 50);
});
