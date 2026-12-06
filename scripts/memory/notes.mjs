import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { atomicWrite, privateDir, repoPath, sha256 } from './workspace.mjs';
import { declaredSymbols } from './retrieval.mjs';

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
const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/;
const field = (name) => new RegExp(`^${name}: *(.*?) *$`, 'm');
const list = (text, name) => {
  const match = text.match(new RegExp(`^${name}: *\r?$((?:\n +-[ \t]+[^\r\n]+\r?)+)`, 'm'));
  return match
    ? match[1]
        .trim()
        .split(/\r?\n/)
        .map((line) => line.trim().slice(2).trim())
    : [];
};
const normalizedHash = (buffer) => sha256(buffer.toString('utf8').replaceAll('\r\n', '\n'));

export function hasSecret(text) {
  return /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-(?:ant-)?[\w-]{16,}|gh[pousr]_[\w]{20,}|github_pat_[\w]{20,}|AKIA[A-Z0-9]{16}|xox[baprs]-[\w-]{12,}|AIza[\w-]{30,})\b|\bBearer\s+[A-Za-z0-9._~+\/-]{16,}|\b(?:api.?key|access.?token|password|client.?secret)\s*[:=]\s*["']?[\w+\/=-]{12,}/i.test(
    text,
  );
}

function moduleData(note) {
  const match = note.content.match(frontmatter);
  if (!match) return {};
  const yaml = match[1];
  const kind = yaml.match(field('kind'))?.[1];
  const commit = yaml.match(field('verified_commit'))?.[1]?.replace(/^['"]|['"]$/g, '');
  const sources = list(yaml, 'sources');
  const symbols = list(yaml, 'symbols');
  const tests = list(yaml, 'tests');
  return { match, kind, commit, sources, symbols, tests };
}

function stampPath(ctx, relative) {
  const moduleDir = `${ctx.config.vault}/modules/`;
  return `${ctx.config.vault}/.verification/${relative.slice(moduleDir.length, -3)}.json`;
}

function references(ctx, meta, read, emit) {
  const sourceBuffers = new Map();
  for (const name of [...new Set([...(meta.sources ?? []), ...(meta.tests ?? [])])]) {
    try {
      repoPath(name);
      if (!ctx.permitted(name) || !ctx.regularTracked(name))
        throw new Error('Excluded or untracked.');
      sourceBuffers.set(name, read(name));
    } catch {
      emit('error', `Missing, excluded, or non-regular source/test reference: ${name}`);
    }
  }
  const parsed = new Map();
  for (const ref of meta.symbols ?? []) {
    const [file, symbol, extra] = ref.split('#');
    if (extra || !symbol || !meta.sources.includes(file)) {
      emit('error', `Expected a declared source and symbol: ${ref}`);
      continue;
    }
    if (!sourceBuffers.has(file)) continue;
    if (!parsed.has(file)) {
      parsed.set(
        file,
        new Set(
          declaredSymbols(sourceBuffers.get(file).toString('utf8'), file).map(
            (entry) => entry.name,
          ),
        ),
      );
    }
    if (!parsed.get(file).has(symbol)) emit('error', `Stale or missing declared symbol: ${ref}`);
  }
  return sourceBuffers;
}

export function validate(ctx) {
  const notes = ctx.notes({ archive: true });
  const problems = [];
  if (ctx.hasTrackedPrivateState()) {
    problems.push({
      severity: 'error',
      path: ctx.config.vault,
      message: 'Private handoffs and Obsidian workspace state must stay out of Git.',
    });
  }
  const notePaths = new Set(notes.map((note) => note.path));
  const bodyHashes = new Map();
  const buffers = new Map();
  function read(relative) {
    if (!buffers.has(relative)) buffers.set(relative, ctx.read(relative));
    return buffers.get(relative);
  }
  const modulesPrefix = `${ctx.config.vault}/modules/`;
  for (const note of notes) {
    const emit = (severity, message) => problems.push({ severity, path: note.path, message });
    const meta = moduleData(note);
    if (hasSecret(note.content))
      emit('error', 'Possible credential in note. Remove it before sharing.');
    const body = note.content.replace(frontmatter, '').trim();
    const hash = sha256(body.replace(/\s+/g, ' '));
    if (body && bodyHashes.has(hash)) emit('error', `Duplicate note body: ${bodyHashes.get(hash)}`);
    if (body) bodyHashes.set(hash, note.path);

    // Examples, code spans and fenced code do not define navigational links.
    const prose = body
      .replace(/^`{3,}[^\n]*\n[\s\S]*?^`{3,}[^\n]*/gm, '')
      .replace(/`[^`\n]*`/g, '');
    for (const link of prose.matchAll(/\[\[([^\]|#]*)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
      const title = link[1].trim().replace(/\.md$/i, '');
      if (!title) continue;
      const exact = `${ctx.config.vault}/${title}.md`;
      const sameDirectory = `${path.posix.dirname(note.path)}/${title}.md`;
      const matches = [...notePaths].filter((name) => name.endsWith(`/${title}.md`));
      if (!notePaths.has(exact) && !notePaths.has(sameDirectory) && matches.length !== 1) {
        emit('error', `${matches.length ? 'Ambiguous' : 'Broken'} wikilink: ${title}`);
      }
    }
    for (const link of prose.matchAll(/\[[^\]\n]*\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g)) {
      const target = (link[1] ?? link[2]).split('#')[0];
      if (!target || /^(?:[\w+.-]+:|\/\/)/.test(target)) continue;
      try {
        const decoded = decodeURIComponent(target);
        if (decoded.startsWith('/')) throw new Error('Absolute link.');
        const relative = repoPath(
          path.posix.normalize(path.posix.join(path.posix.dirname(note.path), decoded)),
        );
        if (
          !notePaths.has(relative) &&
          (!ctx.permitted(relative) ||
            relative.toLowerCase().startsWith(`${ctx.config.vault}/${privateDir}/`.toLowerCase()))
        ) {
          throw new Error('Excluded link.');
        }
        read(relative);
      } catch {
        emit('error', `Broken repository link: ${target}`);
      }
    }

    if (meta.kind !== 'module' && !note.path.startsWith(modulesPrefix)) continue;
    if (meta.kind !== 'module') emit('error', 'Module requires kind: module frontmatter.');
    for (const title of headings) {
      if (!body.split(/\r?\n/).some((line) => line.trim() === `## ${title}`)) {
        emit('error', `Missing module section: ${title}`);
      }
    }
    if (!meta.sources?.length || !meta.symbols?.length || !meta.tests?.length) {
      emit('error', 'Module requires sources, symbols and tests frontmatter lists.');
    }
    if (!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(meta.commit ?? '')) {
      emit('error', 'Module requires a full verified_commit Git ID.');
    }
    if (!note.path.startsWith(modulesPrefix)) {
      emit('error', 'Module notes must be under modules/.');
      continue;
    }
    let hashes = null;
    try {
      const snapshot = JSON.parse(read(stampPath(ctx, note.path)).toString('utf8'));
      if (
        snapshot.commit !== meta.commit ||
        !snapshot.hashes ||
        Array.isArray(snapshot.hashes) ||
        typeof snapshot.hashes !== 'object' ||
        Object.values(snapshot.hashes).some((digest) => !/^[a-f0-9]{64}$/.test(digest))
      ) {
        throw new Error('Invalid verification snapshot.');
      }
      hashes = snapshot.hashes;
    } catch {
      emit(
        'stale',
        'Missing or mismatched verification snapshot. Review this module and use update --record.',
      );
    }
    const refs = references(ctx, meta, read, emit);
    for (const [name, content] of refs) {
      if (hashes && hashes[name] !== normalizedHash(content)) {
        emit('stale', `Review module against changed or unrecorded content: ${name}`);
      }
    }
    for (const name of Object.keys(hashes ?? {})) {
      if (!meta.sources?.includes(name) && !meta.tests?.includes(name)) {
        emit('stale', `Verification snapshot still lists a removed reference: ${name}`);
      }
    }
  }
  if (!notePaths.has(`${ctx.config.vault}/INDEX.md`)) {
    problems.push({ severity: 'error', path: ctx.config.vault, message: 'Missing INDEX.md.' });
  }
  return { notes: notes.length, problems };
}

export function record(ctx, relative) {
  if (!repoPath(relative).startsWith(`${ctx.config.vault}/modules/`) || !relative.endsWith('.md')) {
    throw new Error('Record expects a repository-relative module note.');
  }
  const content = ctx.read(relative).toString('utf8');
  const meta = moduleData({ content });
  if (
    meta.kind !== 'module' ||
    !meta.sources.length ||
    !meta.symbols.length ||
    !meta.tests.length ||
    hasSecret(content)
  ) {
    throw new Error(
      'Refusing to stamp an invalid module. Run validate and fix the reported issues.',
    );
  }
  const refs = references(
    ctx,
    meta,
    (name) => ctx.read(name),
    (_, message) => {
      throw new Error(message);
    },
  );
  const commit = ctx.git(['rev-parse', '--verify', 'HEAD']).trim();
  if (ctx.read(relative).toString('utf8') !== content) {
    throw new Error('Module changed during verification. Review the latest version and retry.');
  }
  const destination = ctx.safePath(stampPath(ctx, relative), { missing: true });
  mkdirSync(path.dirname(destination), { recursive: true });
  atomicWrite(
    destination,
    JSON.stringify(
      {
        commit,
        hashes: Object.fromEntries(
          [...refs].map(([name, buffer]) => [name, normalizedHash(buffer)]),
        ),
      },
      null,
      2,
    ) + '\n',
  );
  const pattern = /^verified_commit:[^\r\n]*/m;
  const next = pattern.test(meta.match[0])
    ? meta.match[0].replace(pattern, `verified_commit: ${commit}`) +
      content.slice(meta.match[0].length)
    : content.replace(/^---\r?\n/, (line) => `${line}verified_commit: ${commit}${line.slice(3)}`);
  if (next !== content) atomicWrite(ctx.safePath(relative), next);
  return relative;
}

export function impact(ctx, { staged = false } = {}) {
  const diffArgs = ['--name-only', '--no-renames', '-z', '--'];
  const indexed = ctx.git(['diff', '--cached', ...diffArgs]);
  const working = staged ? '' : ctx.git(['diff', ...diffArgs]);
  const changed = new Set((indexed + working).split('\0').filter(Boolean));
  if (!changed.size) return [];
  const modulesPrefix = `${ctx.config.vault}/modules/`;
  return ctx.notes({ filter: (name) => name.startsWith(modulesPrefix) }).flatMap((note) => {
    const meta = moduleData(note);
    const affected = [...(meta.sources ?? []), ...(meta.tests ?? [])].filter((name) =>
      changed.has(name),
    );
    return affected.length ? [{ path: note.path, changed: affected }] : [];
  });
}
