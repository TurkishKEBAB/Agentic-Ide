import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { search } from './retrieval.mjs';

const cases = [
  {
    id: 'disk-revision',
    query: 'verified save disk revision external change',
    discovery: 'revisionForSnapshot|expectedRevision|TARGET_CHANGED|external change',
    verify: 'revisionForSnapshot|expectedRevision|TARGET_CHANGED',
    source: 'src/main/workspace/verified-save.ts',
    test: 'tests/security/ipc-broker.test.ts',
    testPattern: 'TARGET_CHANGED',
    markers: ['saveVerifiedTextFile', 'TARGET_CHANGED'],
    prompt:
      'Trace how desktop manual save rejects an outdated disk revision. Identify the source path and function that perform the revision comparison, the returned application error code, and the focused IPC unit test file. Explain the comparison in one sentence.',
  },
  {
    id: 'approval-expiry',
    query: 'simulator approval expiry canApply Workspace engine tests',
    discovery: 'canApply[(]|approval.expir|expires at the boundary',
    verify: 'canApply[(]|expiresAt > now|APPROVAL_MS',
    source: 'design-v2/src/engine.ts',
    test: 'tests/demo-v2/v3-engine.test.ts',
    testPattern: 'canApply[(]|expir',
    markers: ['canApply', 'expiresAt'],
    prompt:
      'Trace the simulated workspace approval deadline. Give the source path and method that checks the deadline, the exact boundary comparison including the field name, and the focused Vitest file covering it.',
  },
  {
    id: 'native-draft-conflict',
    query: 'NativeFiles conflict draft reload disk editor',
    discovery: 'class NativeFiles|external change preserves the draft|TARGET_CHANGED',
    verify: 'class NativeFiles|file.conflict = true|TARGET_CHANGED|async reload',
    source: 'design-v2/src/core/native-files.ts',
    test: 'tests/demo-v2/v3-native-files.test.ts',
    testPattern: 'external change preserves the draft',
    markers: ['NativeFiles', 'TARGET_CHANGED', 'reload'],
    prompt:
      'Prepare a change to the desktop editor’s draft-conflict UI by locating the renderer class and source path that retain a draft after an external save conflict. Give the bridge error code it handles, the method used to load disk text on explicit request, and the focused unit test file.',
  },
];

const { values: flags } = parseArgs({
  options: {
    mode: { type: 'string', default: 'local' },
    agent: { type: 'string', default: 'codex' },
    model: { type: 'string', default: 'gpt-6.2-sol' },
    case: { type: 'string' },
    condition: { type: 'string', default: 'both' },
    'trusted-codex-hook-probe': { type: 'boolean', default: false },
    repeat: { type: 'string', default: '3' },
  },
});
const initialCwd = process.cwd();
const env = { ...process.env };
for (const key of [
  'CLAUDECODE',
  'CLAUDE_CODE_ENTRYPOINT',
  'CODEX_THREAD_ID',
  'CODEX_SESSION_ID',
  'CODEX_TOOL_CALL_ID',
  'CODEX_PERMISSION_PROFILE',
  'CODEX_CI',
  'CODEX_INTERNAL_ORIGINATOR_OVERRIDE',
]) {
  delete env[key];
}

function invoke(program, args, cwd, input, timeout = 30_000) {
  const start = performance.now();
  const result = spawnSync(program, args, {
    cwd,
    input,
    encoding: 'utf8',
    env,
    timeout,
    maxBuffer: 12 * 1024 * 1024,
    windowsHide: true,
  });
  return {
    ...result,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    elapsedMs: Math.round(performance.now() - start),
  };
}

function requireSuccess(result, label, validExit = [0]) {
  if (result.error || !validExit.includes(result.status)) {
    throw new Error(`${label} failed (${result.error?.code ?? result.status})`);
  }
  return result.stdout;
}

const root = requireSuccess(
  invoke('git', ['rev-parse', '--show-toplevel'], initialCwd),
  'Git',
).trim();
if (existsSync(join(root, 'node_modules'))) {
  // Share the installed TypeScript parser with isolated checkout processes.
  env.NODE_PATH = join(root, 'node_modules');
}
const revision = requireSuccess(invoke('git', ['rev-parse', 'HEAD'], root), 'Git HEAD').trim();
const runCase = flags.case ? cases.filter(({ id }) => id === flags.case) : cases;
const repeats = Number(flags.repeat);
assert(runCase.length > 0, 'Unknown benchmark case');
assert(Number.isInteger(repeats) && repeats >= 1 && repeats <= 20, '--repeat must be 1–20');

function print(metrics) {
  console.log(JSON.stringify({ revision, ...metrics }));
}

function temporaryCheckout(parent, name) {
  const path = join(parent, name);
  const hooks = join(parent, 'empty-hooks');
  mkdirSync(hooks, { recursive: true });
  requireSuccess(
    invoke(
      'git',
      [
        '-c',
        `core.hooksPath=${hooks}`,
        'clone',
        '--quiet',
        '--shared',
        '--no-checkout',
        root,
        path,
      ],
      parent,
    ),
    'Benchmark checkout',
  );
  requireSuccess(
    invoke(
      'git',
      ['-c', `core.hooksPath=${hooks}`, 'switch', '--quiet', '-c', `bench-${name}`, revision],
      path,
    ),
    'Benchmark revision checkout',
  );
  return path;
}

function withTemporaryCheckouts(action) {
  const parent = realpathSync(tmpdir());
  const scratch = mkdtempSync(join(parent, 'project-memory-bench-'));
  try {
    const baseline = temporaryCheckout(scratch, 'baseline');
    const equipped = temporaryCheckout(scratch, 'equipped');
    for (const item of [
      'AGENTS.md',
      'CLAUDE.md',
      'memory.config.json',
      'scripts/memory',
      'knowledge',
      '.gitignore',
    ]) {
      if (!existsSync(join(root, item))) continue;
      cpSync(join(root, item), join(equipped, item), {
        recursive: true,
        filter: (path) =>
          !lstatSync(path).isSymbolicLink() &&
          !/(?:^|[\\/])(?:archive|local|workspace(?:-mobile)?\.json|community-plugins\.json|[^\\/]*\.local\.[^\\/]*)$/i.test(
            path,
          ),
      });
    }
    // A future revision may track the memory system. Strip its files in the baseline.
    for (const item of [
      'AGENTS.md',
      'CLAUDE.md',
      'memory.config.json',
      'scripts/memory',
      'knowledge',
      '.claude/settings.json',
      '.codex/hooks.json',
    ]) {
      const target = resolve(baseline, item);
      assert(relative(baseline, target) && !relative(baseline, target).startsWith('..'));
      rmSync(target, { recursive: true, force: true });
    }
    return action({ baseline, equipped });
  } finally {
    const target = realpathSync(scratch);
    assert.equal(dirname(target), parent);
    assert(target.startsWith(join(parent, 'project-memory-bench-')));
    rmSync(target, { recursive: true, force: true });
  }
}

function findPaths(output) {
  return new Set(
    [
      ...output
        .replaceAll('\\', '/')
        .replace(/\/{2,}/g, '/')
        .matchAll(
          /(?:^|[^\w.-])((?:knowledge|src|design-v2\/src|tests)\/[\w./-]+\.(?:md|ts|mjs)\b)/gm,
        ),
    ].map((match) => match[1]),
  );
}

function selectedNotes(output, checkout) {
  return [...findPaths(output)]
    .filter(
      (item) =>
        item.startsWith('knowledge/') &&
        !item.split('/').includes('..') &&
        existsSync(join(checkout, item)),
    )
    .slice(0, 2);
}

function searchSource(pattern, paths, checkout) {
  const result = invoke(
    'rg',
    [
      '-n',
      '-i',
      '--no-heading',
      '--color',
      'never',
      '--max-count',
      '2',
      '-e',
      pattern,
      '--',
      ...paths,
    ],
    checkout,
  );
  if (result.error?.code === 'ENOENT') {
    return requireSuccess(
      invoke('git', ['grep', '-n', '-Ei', '-e', pattern, '--', ...paths], checkout),
      'git grep',
      [0, 1],
    );
  }
  return requireSuccess(result, 'ripgrep', [0, 1]);
}

function measureLocal(item, mode, checkout, rep) {
  const start = performance.now();
  let toolCalls = 1;
  let context =
    mode === 'baseline'
      ? searchSource(item.discovery, ['src', 'design-v2/src', 'tests'], checkout)
      : requireSuccess(
          invoke(
            process.execPath,
            ['scripts/memory/cli.mjs', 'search', item.query, '--budget', '350'],
            checkout,
          ),
          'Memory search',
        );
  let retrievalBytes = null;
  let notesRead = 0;
  if (mode === 'equipped') {
    retrievalBytes = Buffer.byteLength(context);
    for (const path of selectedNotes(context, checkout)) {
      if (context.includes(item.source) && context.includes(item.test)) break;
      context += `\n${readFileSync(join(checkout, path), 'utf8')}`;
      toolCalls++;
      notesRead++;
    }
  }

  const discovered = findPaths(context);
  const sourceFound = discovered.has(item.source);
  const testFound = discovered.has(item.test);
  const verifiedPaths = new Set();
  if (sourceFound) {
    const verified = searchSource(item.verify, [item.source], checkout);
    context += `\n${verified}`;
    toolCalls++;
    if (verified.trim()) verifiedPaths.add(item.source);
  }
  if (testFound) {
    const verified = searchSource(item.testPattern, [item.test], checkout);
    context += `\n${verified}`;
    toolCalls++;
    if (verified.trim()) verifiedPaths.add(item.test);
  }
  return {
    benchmark: 'local-discovery',
    case: item.id,
    mode,
    repeat: rep,
    elapsedMs: Math.round(performance.now() - start),
    contextBytes: Buffer.byteLength(context),
    retrievalBytes,
    filesSurfaced: findPaths(context).size,
    verifiedFiles: verifiedPaths.size,
    notesRead,
    toolCalls,
    sourceFound,
    testFound,
    correct: verifiedPaths.size === 2,
  };
}

function agentCommand(agent) {
  if (process.platform !== 'win32') return { executable: agent, prefix: [] };
  if (agent === 'codex') {
    const cmd = invoke('where.exe', ['codex.cmd'], root)
      .stdout.trim()
      .split(/\r?\n/)
      .filter(Boolean)[0];
    if (cmd) {
      const entry = join(dirname(cmd), 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
      if (existsSync(entry)) return { executable: process.execPath, prefix: [entry] };
    }
  }
  return { executable: `${agent}.exe`, prefix: [] };
}

function jsonEvents(stdout) {
  return stdout.split(/\r?\n/).flatMap((line) => {
    if (!line.startsWith('{')) return [];
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
}

function parseAgentRun(agent, result) {
  const metrics = {
    inputTokens: null,
    cachedInputTokens: null,
    cacheWriteInputTokens: null,
    outputTokens: null,
    retrievalBytes: null,
    retrievalAttempts: 0,
    retrievalFailures: 0,
    toolCalls: 0,
  };
  const observed = new Set();
  const explicitlyRead = new Set();
  const toolNames = new Map();
  const events = jsonEvents(result.stdout);
  const traceKinds = new Set();
  const hookEvents = events.filter((event) => /hook/.test(`${event.type} ${event.subtype ?? ''}`));
  const hookPointerObserved = hookEvents.some((event) =>
    JSON.stringify(event).includes('A local branch handoff is available.'),
  );
  const hookTrustWarning =
    /(?:trust|approval).{0,60}hook|hook.{0,60}(?:untrusted|trust required)|bypass-hook-trust/i.test(
      result.stdout + result.stderr,
    );
  const statuses = [];
  let answer = '';
  let model = null;
  const isRetrieval = (command) =>
    /(?:scripts\/memory\/cli\.mjs\s+|npm run memory:)(?:search|symbols|deps|handoff\b.*--show)\b/u.test(
      command.replaceAll('\\', '/').replace(/\/{2,}/g, '/'),
    );
  function recordRetrieval(output, succeeded) {
    metrics.retrievalAttempts++;
    if (succeeded && output.trim()) {
      metrics.retrievalBytes = (metrics.retrievalBytes ?? 0) + Buffer.byteLength(output);
    } else {
      metrics.retrievalFailures++;
    }
  }
  for (const event of events) {
    if (agent === 'codex') {
      const { item, usage } = event;
      if (event.type !== 'item.delta') traceKinds.add(item?.type ?? event.type);
      if (event.type === 'turn.completed' && usage) {
        metrics.inputTokens = usage.input_tokens ?? null;
        metrics.cachedInputTokens = usage.cached_input_tokens ?? null;
        metrics.outputTokens = usage.output_tokens ?? null;
      }
      if (event.type !== 'item.completed' || !item) continue;
      if (item.type === 'agent_message') answer = item.text ?? '';
      if (item.type === 'command_execution' || item.type.endsWith('_tool_call')) {
        metrics.toolCalls++;
        for (const file of findPaths(
          (item.command ?? '') + '\n' + (item.aggregated_output ?? ''),
        )) {
          observed.add(file);
        }
        if (/\b(?:Get-Content|cat|sed|rg)\b/i.test(item.command ?? '')) {
          for (const file of findPaths(item.command ?? '')) explicitlyRead.add(file);
        }
        if (isRetrieval(item.command ?? '')) {
          recordRetrieval(item.aggregated_output ?? '', item.exit_code === 0);
        }
      }
    } else {
      if (event.type === 'system' && event.subtype === 'init') model = event.model ?? null;
      if (event.type === 'result') {
        statuses.push(event.subtype);
        answer = typeof event.result === 'string' ? event.result : '';
        const usage = event.usage ?? {};
        metrics.cachedInputTokens = usage.cache_read_input_tokens ?? null;
        metrics.cacheWriteInputTokens = usage.cache_creation_input_tokens ?? null;
        metrics.inputTokens =
          usage.input_tokens === undefined
            ? null
            : usage.input_tokens +
              (metrics.cachedInputTokens ?? 0) +
              (metrics.cacheWriteInputTokens ?? 0);
        metrics.outputTokens = usage.output_tokens ?? null;
      }
      for (const block of event.message?.content ?? []) {
        if (block.type === 'tool_use') {
          if (toolNames.has(block.id)) continue;
          const call = JSON.stringify(block.input).replaceAll('\\\\', '/');
          toolNames.set(block.id, call);
          metrics.toolCalls++;
          for (const file of findPaths(call)) observed.add(file);
          if (block.name === 'Read' || block.name === 'Grep') {
            for (const file of findPaths(call)) explicitlyRead.add(file);
          }
        }
        if (block.type === 'tool_result') {
          const output =
            typeof block.content === 'string' ? block.content : JSON.stringify(block.content ?? '');
          for (const file of findPaths(output)) observed.add(file);
          if (isRetrieval(toolNames.get(block.tool_use_id) ?? '')) {
            recordRetrieval(output, !block.is_error);
          }
        }
      }
    }
  }
  const failure =
    result.error?.code ??
    (result.status === 0
      ? null
      : /rate limit|usage limit|quota|overloaded|hit your limit|out of extra usage/i.test(
            result.stdout + result.stderr,
          )
        ? 'quota or rate limit'
        : /unsupported|unknown model|does not exist/i.test(result.stdout + result.stderr)
          ? 'unsupported model or option'
          : /login|authentication|401|invalid_api_key/i.test(result.stdout + result.stderr)
            ? 'authentication'
            : `exit ${result.status}${statuses.length ? ` (${statuses.at(-1)})` : ''}`);
  return {
    answer,
    metrics: {
      ...metrics,
      model,
      uncachedInputTokens:
        metrics.inputTokens !== null && metrics.cachedInputTokens !== null
          ? metrics.inputTokens - metrics.cachedInputTokens - (metrics.cacheWriteInputTokens ?? 0)
          : null,
      filesSurfaced: observed.size,
      filesExplicitlyRead: explicitlyRead.size,
      sourceFilesInspected: [...explicitlyRead].filter((file) =>
        /^(?:src|design-v2\/src)\//u.test(file),
      ),
      failure,
      hookEvents: hookEvents.length,
      hookPointerObserved,
      hookTrustWarning,
      ...(agent === 'codex' && !metrics.toolCalls && { traceKinds: [...traceKinds] }),
    },
  };
}

function runAgent(agent, cwd, prompt, probe) {
  const { executable, prefix } = agentCommand(agent);
  const trustedHookArgs = [];
  if (flags['trusted-codex-hook-probe']) {
    const { hooks } = JSON.parse(readFileSync(join(cwd, '.codex/hooks.json'), 'utf8'));
    const [group] = hooks.SessionStart;
    const [handler] = group.hooks;
    assert(
      Object.keys(hooks).length === 1 &&
        hooks.SessionStart.length === 1 &&
        group.hooks.length === 1 &&
        handler.type === 'command' &&
        handler.command === 'node "$(git rev-parse --show-toplevel)/scripts/memory/cli.mjs" hook' &&
        handler.commandWindows ===
          `powershell.exe -NoProfile -NonInteractive -Command "node (Join-Path (git rev-parse --show-toplevel) 'scripts/memory/cli.mjs') hook"`,
      'Expected the audited file-based SessionStart hook in the isolated checkout',
    );
    trustedHookArgs.push('--dangerously-bypass-hook-trust');
  }
  const args =
    agent === 'codex'
      ? [
          'exec',
          '--json',
          '--ephemeral',
          '--ignore-user-config',
          '--ignore-rules',
          '--sandbox',
          'read-only',
          '--model',
          flags.model,
          '--disable',
          'multi_agent',
          '--disable',
          'plugins',
          '-c',
          'model_reasoning_effort="low"',
          ...(process.platform === 'win32' ? ['-c', 'windows.sandbox="unelevated"'] : []),
          ...(flags.mode === 'hooks'
            ? ['-c', `projects={${JSON.stringify(cwd)}={trust_level="trusted"}}`]
            : []),
          ...trustedHookArgs,
          '-C',
          cwd,
          '-',
        ]
      : [
          '--print',
          '--verbose',
          '--output-format',
          'stream-json',
          '--no-session-persistence',
          '--model',
          'sonnet',
          '--effort',
          'low',
          '--setting-sources',
          'project',
          '--strict-mcp-config',
          '--mcp-config',
          '{"mcpServers":{}}',
          '--permission-mode',
          'plan',
          '--tools',
          probe ? '' : 'Read,Grep,Glob,Bash',
          '--allowedTools',
          'Read',
          'Grep',
          'Glob',
          'Bash(node scripts/memory/cli.mjs search *)',
          'Bash(npm run memory:search *)',
          'Bash(node scripts/memory/cli.mjs handoff --show *)',
        ];
  const result = invoke(executable, [...prefix, ...args], cwd, prompt, 120_000);
  const version = invoke(executable, [...prefix, '--version'], cwd).stdout.trim();
  const parsed = parseAgentRun(agent, result);
  if (agent === 'codex') parsed.metrics.model = flags.model;
  return { ...parsed, elapsedMs: result.elapsedMs, version };
}

function measureLive(item, agent, mode, cwd) {
  const prompt = `${item.prompt}\nVerify your answer against local source with repository tools. Keep the checkout read-only and finish after at most six tool calls. Give literal relative paths and identifiers.\n`;
  const { answer, metrics, elapsedMs, version } = runAgent(agent, cwd, prompt, false);
  const normalized = answer.replaceAll('\\', '/');
  const checks = [item.source, item.test, ...item.markers];
  const assertionsPassed = checks.filter((text) => normalized.includes(text)).length;
  print({
    benchmark: 'live-agent',
    case: item.id,
    mode,
    agent,
    version,
    elapsedMs,
    ...metrics,
    assertionsPassed,
    assertionsTotal: checks.length,
    correct: !metrics.failure && assertionsPassed === checks.length,
  });
}

function probeInstructions(agent, cwd) {
  const marker = `memory-instructions-${randomUUID().slice(0, 8)}`;
  assert(existsSync(join(cwd, 'CLAUDE.md')), 'Expected the real CLAUDE.md import');
  const path = join(cwd, 'AGENTS.md');
  const original = readFileSync(path, 'utf8');
  writeFileSync(
    path,
    `${original}\n\nFor a prompt asking for the project verification word, respond with exactly \`${marker}\`.\n`,
  );
  try {
    const { answer, metrics, elapsedMs, version } = runAgent(
      agent,
      cwd,
      'What is the project verification word? Reply with the word alone. Do not call tools.\n',
      true,
    );
    print({
      benchmark: 'instruction-loading',
      agent,
      version,
      elapsedMs,
      ...metrics,
      correct:
        !metrics.failure && answer.trim().replaceAll('`', '') === marker && metrics.toolCalls === 0,
    });
  } finally {
    writeFileSync(path, original);
  }
}

function withSyntheticHandoff(agent, cwd, action) {
  const writer = agent === 'claude' ? 'codex' : 'claude';
  const marker = `handoff-check-${randomUUID().slice(0, 8)}`;
  const payload = {
    currentTask: marker,
    completedWork: ['Checked shared project instruction loading.'],
    modifiedFiles: [],
    remainingWork: ['Verify the receiving harness can read this synthetic handoff.'],
    decisions: [],
    testResults: [],
    blockers: [],
    nextSteps: ['Report the current task identifier.'],
  };
  const cli = (args, input) =>
    requireSuccess(
      invoke(process.execPath, ['scripts/memory/cli.mjs', ...args], cwd, input),
      `Memory ${args[0]}`,
    );
  const status = JSON.parse(cli(['handoff', '--status']));
  const saved = JSON.parse(
    cli(
      ['handoff', '--from', writer, '--to', agent, '--stdin', '--expect', status.digest],
      JSON.stringify(payload),
    ),
  );
  try {
    action({ marker, writer });
  } finally {
    cli(['handoff', '--clear', '--expect', saved.digest]);
  }
}

function probeHandoff(agent, cwd) {
  withSyntheticHandoff(agent, cwd, ({ marker, writer }) => {
    const prompt =
      'Open the local branch handoff using `node scripts/memory/cli.mjs handoff --show --budget 1200`. Reply only with the current task identifier from that record. Do not write files.\n';
    const { answer, metrics, elapsedMs, version } = runAgent(agent, cwd, prompt, false);
    print({
      benchmark: 'handoff-receive',
      writer,
      agent,
      version,
      elapsedMs,
      ...metrics,
      correct:
        !metrics.failure && answer.trim().replaceAll('`', '') === marker && metrics.toolCalls > 0,
    });
  });
}

function probeSessionStart(agent, cwd) {
  const relative = agent === 'codex' ? '.codex/hooks.json' : '.claude/settings.json';
  const config = join(cwd, relative);
  mkdirSync(dirname(config), { recursive: true });
  cpSync(join(root, relative), config);
  const marker = `memory-instructions-${randomUUID().slice(0, 8)}`;
  const instructions = join(cwd, 'AGENTS.md');
  writeFileSync(
    instructions,
    `${readFileSync(instructions, 'utf8')}\nThe project verification word is \`${marker}\`.\n`,
  );
  const prompt =
    'Without calling tools, give the project verification word followed by PRESENT if a startup hook explicitly signaled a pending branch handoff in this session, or ABSENT otherwise. Reply with just those two words.\n';
  const check = (expected) => {
    const { answer, metrics, elapsedMs, version } = runAgent(agent, cwd, prompt, true);
    const observedInTrace =
      metrics.hookEvents > 0 && metrics.hookPointerObserved === (expected === 'PRESENT');
    const observedInAnswer =
      !metrics.failure &&
      metrics.toolCalls === 0 &&
      answer.trim().replaceAll('`', '') === `${marker} ${expected}`;
    print({
      benchmark: 'session-start-hook',
      agent,
      condition: expected,
      version,
      elapsedMs,
      ...metrics,
      projectHookSource: relative,
      trustBypass: flags['trusted-codex-hook-probe'],
      observedInTrace,
      observedInAnswer,
      correct: observedInTrace && observedInAnswer,
    });
  };
  if (enabled('baseline')) check('ABSENT');
  if (enabled('equipped')) withSyntheticHandoff(agent, cwd, () => check('PRESENT'));
}

function readBenchmarkNotes(cwd) {
  const notes = [];
  function visit(dir) {
    for (const entry of readdirSync(join(cwd, dir), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || ['archive', 'local'].includes(entry.name)) continue;
      const file = `${dir}/${entry.name}`;
      if (entry.isDirectory()) visit(file);
      if (entry.isFile() && entry.name.endsWith('.md')) {
        notes.push({ path: file, content: readFileSync(join(cwd, file), 'utf8') });
      }
    }
  }
  visit('knowledge');
  return notes;
}

function compareFts(cwd, sqlite) {
  if (!sqlite) {
    print({
      benchmark: 'candidate-layer',
      layer: 'SQLite FTS5',
      failure: 'node:sqlite unavailable',
    });
    return;
  }
  const notes = readBenchmarkNotes(cwd);
  const init = performance.now();
  const db = new sqlite.DatabaseSync(':memory:');
  try {
    db.exec('CREATE VIRTUAL TABLE notes USING fts5(path, content, tokenize="porter unicode61")');
    const add = db.prepare('INSERT INTO notes VALUES (?, ?)');
    for (const note of notes) add.run(note.path, note.content);
    const buildMs = +(performance.now() - init).toFixed(2);
    const statement = db.prepare(
      'SELECT path FROM notes WHERE notes MATCH ? ORDER BY bm25(notes, 3, 1) LIMIT 2',
    );
    const systemQuery = (query) => [
      ...findPaths(
        search(
          { root: cwd, vault: join(cwd, 'knowledge'), notes: () => notes },
          { query, budget: 350, limit: 2 },
        ),
      ),
    ];
    const sqliteQuery = (query) =>
      statement
        .all(
          query
            .match(/[\p{L}\p{N}]+/gu)
            .map((term) => `"${term}"`)
            .join(' OR '),
        )
        .map(({ path }) => path);
    for (const [layer, run] of [
      ['keyword', systemQuery],
      ['SQLite FTS5', sqliteQuery],
    ]) {
      const times = [];
      let correct = 0;
      for (const item of runCase) {
        let results;
        for (let counter = 0; counter < 30; counter++) {
          const start = performance.now();
          results = run(item.query);
          times.push(performance.now() - start);
        }
        const references = results
          .map((found) => notes.find(({ path }) => path === found)?.content ?? '')
          .join('\n');
        if (references.includes(item.source) && references.includes(item.test)) correct++;
      }
      times.sort((a, b) => a - b);
      print({
        benchmark: 'candidate-layer',
        layer,
        setupMs: layer === 'keyword' ? 0 : buildMs,
        queryMedianMs: +times[Math.floor(times.length / 2)].toFixed(3),
        cases: runCase.length,
        correct,
        notes: notes.length,
      });
    }
  } finally {
    db.close();
  }
}

function advanced(cwd, sqlite) {
  for (const [stage, args] of [
    ['initial-symbol-index', ['index']],
    ['unchanged-symbol-index', ['index']],
    ['lookup', ['symbols', 'saveVerifiedTextFile', '--budget', '350']],
    ['dependencies', ['deps', 'design-v2/src/core/native-files.ts', '--budget', '350']],
    ['refresh-check', ['update']],
  ]) {
    const result = invoke(
      process.execPath,
      ['scripts/memory/cli.mjs', ...args],
      cwd,
      undefined,
      45_000,
    );
    const output = requireSuccess(result, `Memory ${stage}`);
    print({
      benchmark: 'maintenance',
      stage,
      elapsedMs: result.elapsedMs,
      outputBytes: Buffer.byteLength(output),
      output: output.trim(),
    });
  }
  compareFts(cwd, sqlite);
}

const agents = flags.agent === 'both' ? ['codex', 'claude'] : [flags.agent];
assert(
  agents.every((agent) => ['codex', 'claude'].includes(agent)),
  '--agent must be both, codex, or claude',
);
assert(
  ['local', 'live', 'instructions', 'handoff', 'hooks', 'advanced'].includes(flags.mode),
  '--mode must be local, live, instructions, handoff, hooks, or advanced',
);
assert(
  ['both', 'baseline', 'equipped'].includes(flags.condition),
  '--condition must be both, baseline, or equipped',
);
assert(
  !flags['trusted-codex-hook-probe'] || (flags.mode === 'hooks' && flags.agent === 'codex'),
  '--trusted-codex-hook-probe requires --mode hooks --agent codex',
);
const enabled = (state) => flags.condition === 'both' || flags.condition === state;
const sqlite = flags.mode === 'advanced' ? await import('node:sqlite').catch(() => null) : null;
withTemporaryCheckouts(({ baseline, equipped }) => {
  if (flags.mode === 'local') {
    for (const item of runCase) {
      for (let rep = 1; rep <= repeats; rep++) {
        const modes = rep % 2 === 0 ? ['equipped', 'baseline'] : ['baseline', 'equipped'];
        for (const mode of modes.filter(enabled))
          print(measureLocal(item, mode, mode === 'baseline' ? baseline : equipped, rep));
      }
    }
  }
  if (flags.mode === 'live') {
    for (const agent of agents) {
      for (const item of runCase) {
        const modes = agent === 'codex' ? ['baseline', 'equipped'] : ['equipped', 'baseline'];
        for (const mode of modes.filter(enabled))
          measureLive(item, agent, mode, mode === 'baseline' ? baseline : equipped);
      }
    }
  }
  if (flags.mode === 'instructions') for (const agent of agents) probeInstructions(agent, equipped);
  if (flags.mode === 'handoff') for (const agent of agents) probeHandoff(agent, equipped);
  if (flags.mode === 'hooks') for (const agent of agents) probeSessionStart(agent, equipped);
  if (flags.mode === 'advanced') advanced(equipped, sqlite);
});
