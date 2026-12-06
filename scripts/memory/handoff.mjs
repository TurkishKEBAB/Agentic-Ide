import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { readRegularFile } from './files.mjs';
import { atomicWrite, branch, budgetText, privateDir, repoPath, sha256 } from './workspace.mjs';
import { hasSecret } from './notes.mjs';

const writers = ['claude', 'codex', 'human'];
const sections = {
  completedWork: 'Completed work',
  modifiedFiles: 'Modified files',
  remainingWork: 'Remaining work',
  decisions: 'Relevant decisions',
  testResults: 'Test results',
  blockers: 'Known blockers',
  nextSteps: 'Recommended next steps',
};
const maxSize = 8 * 1024;
const maxBranches = 32;
const singleLine = (value) =>
  typeof value === 'string' && value.trim() && value.length <= 480 && !/[\x00-\x1f]/.test(value);

function target(ctx, requested) {
  const currentBranch = requested ?? branch(ctx);
  const slug = currentBranch.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 30);
  const relative = `${ctx.config.vault}/${privateDir}/${slug}-${sha256(currentBranch).slice(0, 16)}.md`;
  return { currentBranch, relative, file: ctx.safePath(relative, { missing: true }) };
}

function load(ctx, requested) {
  const entry = target(ctx, requested);
  const content = readRegularFile(entry.file, maxSize, { missing: true })?.toString('utf8');
  return { ...entry, digest: content === undefined ? 'missing' : handoffDigest(content), content };
}

function handoffDigest(content) {
  if (hasSecret(content))
    throw new Error('Possible credential in local handoff. Remove it before reading.');
  if (!content.startsWith('# Branch handoff\n')) throw new Error('Invalid local handoff format.');
  return sha256(content);
}

function snapshots(ctx) {
  const directory = ctx.safePath(`${ctx.config.vault}/${privateDir}`, { missing: true });
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^[a-z0-9-]+-[a-f0-9]{16}\.md$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function render(ctx, currentBranch, from, to, input) {
  if (!writers.includes(from) || ![...writers, 'all'].includes(to)) {
    throw new Error('Specify --from claude|codex|human and --to claude|codex|human|all.');
  }
  if (hasSecret(input))
    throw new Error('Possible credential in handoff input. Remove it before saving.');
  let data;
  try {
    data = JSON.parse(input);
  } catch {
    throw new Error('Handoff input must be valid JSON.');
  }
  const keys = Object.keys(sections);
  if (
    !data ||
    !singleLine(data.currentTask) ||
    Object.keys(data).some((key) => key !== 'currentTask' && !keys.includes(key))
  ) {
    throw new Error('Handoff requires currentTask and the documented section arrays.');
  }
  for (const key of keys) {
    if (!Array.isArray(data[key]) || data[key].length > 12 || !data[key].every(singleLine)) {
      throw new Error(`Handoff ${key} must contain up to 12 short, single-line strings.`);
    }
  }
  for (const name of data.modifiedFiles) {
    if (!ctx.permitted(repoPath(name))) throw new Error('Excluded path in modifiedFiles.');
    ctx.safePath(name, { missing: true });
  }
  const head = ctx.git(['rev-parse', '--verify', 'HEAD'], [0, 128]).trim() || 'unborn';
  const presentationOrder = ['nextSteps', ...keys.filter((key) => key !== 'nextSteps')];
  const content = [
    '# Branch handoff',
    '',
    `Branch record: ${currentBranch}`,
    `Git HEAD: ${head}`,
    `Writer: ${from}`,
    `Recipient: ${to}`,
    `Saved UTC: ${new Date().toISOString()}`,
    '',
    '## Current task',
    '',
    data.currentTask.trim(),
    '',
    ...presentationOrder.flatMap((key) => [
      `## ${sections[key]}`,
      '',
      ...(data[key].length ? data[key].map((value) => `- ${value.trim()}`) : ['None recorded.']),
      '',
    ]),
  ].join('\n');
  if (hasSecret(content))
    throw new Error('Possible credential in handoff input. Remove it before saving.');
  if (Buffer.byteLength(content) > maxSize)
    throw new Error('Handoff exceeds 8 KiB. Consolidate it first.');
  return content;
}

export function handoff(ctx, opts, input) {
  const actions = [opts.show, opts.status, opts.list, opts.clear, opts.file || opts.stdin].filter(
    Boolean,
  );
  if (actions.length !== 1 || (opts.file && opts.stdin)) {
    throw new Error(
      'Choose one handoff action: --show, --status, --list, --clear, --file, or --stdin.',
    );
  }
  if ((opts.show || opts.status || opts.list) && (opts.from || opts.to || opts.expect)) {
    throw new Error('--from, --to, and --expect apply to writes only.');
  }
  if (opts.show || opts.status) {
    const result = load(ctx, opts.branch);
    if (opts.show)
      return budgetText(result.content ?? 'No handoff for this branch.\n', opts.budget ?? 1200);
    return { branch: result.currentBranch, path: result.relative, digest: result.digest };
  }
  if (opts.list) {
    if (opts.branch) throw new Error('--list covers the current worktree.');
    return snapshots(ctx).flatMap((name) => {
      const relative = `${ctx.config.vault}/${privateDir}/${name}`;
      const file = ctx.safePath(relative, { missing: true });
      let content;
      try {
        content = readRegularFile(file, maxSize, { missing: true })?.toString('utf8');
      } catch (error) {
        if (error instanceof RangeError) return [];
        throw error;
      }
      const branchName = content?.match(/^Branch record: ([^\r\n]+)/m)?.[1];
      if (!branchName || target(ctx, branchName).relative !== relative) return [];
      return [{ branch: branchName, digest: handoffDigest(content) }];
    });
  }
  if (opts.branch && !opts.clear) throw new Error('New handoffs apply to the checked-out branch.');
  if (opts.clear && (opts.from || opts.to)) throw new Error('--clear only needs --expect.');
  return ctx.locked(() => {
    const result = load(ctx, opts.branch);
    const expected = opts.expect ?? (opts.clear ? null : 'missing');
    if (result.digest !== expected) {
      throw new Error(
        'Handoff changed. Read --status and --show, consolidate, then retry with --expect.',
      );
    }
    if (opts.clear) {
      if (result.content) unlinkSync(result.file);
      return { branch: result.currentBranch, digest: 'missing' };
    }
    // Both clients share the same Git ignore rules. Fail closed if a config override
    // points at a new vault, or a handoff path was force-added previously.
    if (!ctx.git(['check-ignore', '--', result.relative], [0, 1]).trim()) {
      throw new Error(
        'Handoff directory must be Git-ignored and its files must be untracked. Run init.',
      );
    }
    if (!result.content && snapshots(ctx).length >= maxBranches) {
      throw new Error(
        'Worktree handoff limit reached. Use --list and clear a reviewed branch snapshot.',
      );
    }
    const content = render(ctx, result.currentBranch, opts.from, opts.to, input);
    mkdirSync(path.dirname(result.file), { recursive: true });
    atomicWrite(result.file, content);
    return { branch: result.currentBranch, path: result.relative, digest: sha256(content) };
  });
}

export function hook(ctx) {
  if (!existsSync(target(ctx).file)) return null;
  return {
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext:
        'A local branch handoff is available. For continuing work run npm run memory:handoff -- --show --budget 1200 and verify its claims against Git.',
    },
  };
}
