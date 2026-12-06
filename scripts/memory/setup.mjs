import {
  closeSync,
  constants,
  existsSync,
  fchmodSync,
  mkdirSync,
  openSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { readBounded, readRegularFile, withRegularFile } from './files.mjs';
import { defaults, privateDir } from './workspace.mjs';

export function initialize(ctx, { installHooks = false } = {}) {
  const created = [];
  function create(relative, value, mode) {
    const file = ctx.safePath(relative, { missing: true });
    mkdirSync(path.dirname(file), { recursive: true });
    let fd;
    try {
      fd = openSync(file, 'wx', mode);
    } catch (error) {
      if (error.code === 'EEXIST') return false;
      throw error;
    }
    try {
      writeFileSync(fd, value);
      if (mode !== undefined) fchmodSync(fd, mode);
    } finally {
      closeSync(fd);
    }
    created.push(relative);
    return true;
  }
  const name = ctx.config.vault;
  create('memory.config.json', JSON.stringify(defaults, null, 2) + '\n');
  create(
    'AGENTS.md',
    `# Shared project instructions\n\nFor nontrivial discovery, open ${name}/INDEX.md or run \`node scripts/memory/cli.mjs search "<task>" --budget 600\`. Read the matching module and verify critical details against targeted source. Use Git and worktree-local handoffs for session continuity. Keep secrets out of memory.\n`,
  );
  create('CLAUDE.md', '@AGENTS.md\n');
  create(
    `${name}/.obsidian/app.json`,
    '{\n  "newLinkFormat": "absolute",\n  "useMarkdownLinks": false,\n  "alwaysUpdateLinks": true\n}\n',
  );
  create(
    `${name}/INDEX.md`,
    '# Project knowledge\n\n- [[PROJECT]]\n- [[ARCHITECTURE]]\n- [[CODE_MAP]]\n- [[CURRENT_STATE]]\n- [[CONVENTIONS]]\n- [[memory/README|Handoffs]]\n- [[decisions/README|Decisions]]\n- [[tasks/README|Tasks]]\n',
  );
  for (const [file, title, prompt] of [
    ['PROJECT', 'Project', 'Link to the authoritative product and setup documentation.'],
    ['ARCHITECTURE', 'Architecture', 'Summarize subsystem boundaries and link to module notes.'],
    ['CODE_MAP', 'Code map', 'List the entry points and task-specific code paths.'],
    ['CURRENT_STATE', 'Current state', 'Record the implemented state and reference active work.'],
    ['CONVENTIONS', 'Conventions', 'Link to contribution, testing, and review conventions.'],
    ['memory/README', 'Handoffs', 'See the CLI handoff command for branch-local continuity.'],
    ['decisions/README', 'Decisions', 'Link to architectural decisions and their current status.'],
    ['tasks/README', 'Tasks', 'Summarize active tasks and link to their owner or tracker.'],
  ])
    create(`${name}/${file}.md`, `# ${title}\n\n${prompt}\n`);
  mkdirSync(ctx.safePath(`${name}/modules`, { missing: true }), { recursive: true });
  const ignoreName = name.replace(/[\\[\]]/g, '\\$&');
  const rules = [
    `/${ignoreName}/${privateDir}/`,
    `/${ignoreName}/.obsidian/*`,
    `!/${ignoreName}/.obsidian/app.json`,
  ];
  const ignore = ctx.safePath('.gitignore', { missing: true });
  const maxIgnoreBytes = 8 * 1024 * 1024;
  function missingRules(prior) {
    const existingRules = new Set(prior.split(/\r?\n/));
    return rules.filter((rule) => !existingRules.has(rule));
  }
  const existing = readRegularFile(ignore, maxIgnoreBytes, { missing: true })?.toString('utf8');
  if (missingRules(existing ?? '').length) {
    withRegularFile(ignore, constants.O_CREAT | constants.O_RDWR | constants.O_APPEND, (fd, size) => {
      const prior = readBounded(fd, size, maxIgnoreBytes).toString('utf8');
      const missing = missingRules(prior);
      if (missing.length) {
        writeFileSync(
          fd,
          `${prior && !prior.endsWith('\n') ? '\n' : ''}\n# Project knowledge state\n${missing.join('\n')}\n`,
        );
      }
    });
  }
  if (installHooks) {
    const configured = ctx.git(['config', '--get', 'core.hooksPath'], [0, 1]).trim();
    const defaultHooks = ctx
      .git(['rev-parse', '--path-format=absolute', '--git-path', 'hooks'])
      .trim();
    if (configured && configured !== '.githooks')
      throw new Error(
        'Existing core.hooksPath preserved. Chain the memory validator from your hook.',
      );
    if (
      !configured &&
      existsSync(defaultHooks) &&
      readdirSync(defaultHooks).some((item) => !item.endsWith('.sample') && !item.startsWith('.'))
    ) {
      throw new Error('Existing Git hooks preserved. Chain the memory validator from your hook.');
    }
    const hookPath = '.githooks/pre-commit';
    const hookBody =
      '#!/bin/sh\nexec node scripts/memory/cli.mjs validate --staged --allow-stale\n';
    if (!create(hookPath, hookBody, 0o755)) {
      const current = readRegularFile(ctx.safePath(hookPath), 8192).toString('utf8');
      if (current.replaceAll('\r\n', '\n') !== hookBody)
        throw new Error(
          'Existing pre-commit hook preserved. Chain the memory validator from your hook.',
        );
    }
    ctx.git(['config', '--local', 'core.hooksPath', '.githooks']);
  }
  return { vault: ctx.vault, created, hooksInstalled: installHooks };
}

export function usageCounters(input) {
  const totals = { input: 0, output: 0, cachedInput: 0, cacheCreationInput: 0 };
  let events = 0;
  const count = (item) => (Number.isSafeInteger(item) && item >= 0 ? item : 0);
  const records = input.trim().startsWith('{') ? input.trim() : '';
  let lines;
  try {
    lines = [JSON.parse(records)];
  } catch {
    lines = input.split(/\r?\n/).flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
  }
  for (const entry of lines) {
    if (entry?.type !== 'turn.completed' && entry?.type !== 'result') continue;
    if (!entry.usage || typeof entry.usage !== 'object') continue;
    events += 1;
    const usage = entry.usage;
    const cached = count(usage.cached_input_tokens ?? usage.cache_read_input_tokens);
    const creation = count(usage.cache_creation_input_tokens);
    // Codex includes cached input in input_tokens. Claude reports those categories
    // separately. Count them once so both totals mean total observed input.
    totals.input += count(usage.input_tokens) + (entry.type === 'result' ? cached + creation : 0);
    totals.cachedInput += cached;
    totals.cacheCreationInput += creation;
    totals.output += count(usage.output_tokens);
  }
  return { events, totals: events ? totals : null };
}
