import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  realpathSync,
  readdirSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { readRegularFile } from './files.mjs';

const maxWorkspaceFileBytes = 8 * 1024 * 1024;

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');
export const defaults = {
  $schema: './scripts/memory/config.schema.json',
  version: 1,
  vault: 'knowledge',
  sourceRoots: ['src'],
  exclude: [],
};
export const privateDir = 'memory/local';
const excluded =
  /(?:^|\/)(?:\.git|\.obsidian|\.idea|\.cache|node_modules|build|dist|out|coverage|release|video|recordings|playwright-report|test-results)(?:\/|$)|(?:^|\/)(?:\.env(?:\.|$)|[^/]+\.(?:pem|key|pfx|p12|mp4|mov|webm|zip|log)$|(?:secrets|credentials)\.json$)/i;

export function repoPath(value) {
  if (
    typeof value !== 'string' ||
    !value ||
    value
      .split('/')
      .some(
        (part) =>
          !part ||
          part === '.' ||
          part === '..' ||
          /[<>:"\\|?*\x00-\x1f]|[. ]$/.test(part) ||
          /^(?:con|prn|aux|nul|(?:com|lpt)[1-9¹²³])(?:\.|$)/i.test(part),
      )
  )
    throw new Error('Expected a portable, repository-relative path.');
  return value;
}

export function atomicWrite(file, value) {
  const temp = path.join(path.dirname(file), `.memory-${randomUUID()}.tmp`);
  try {
    writeFileSync(temp, value, { flag: 'wx', mode: 0o600 });
    renameSync(temp, file);
  } finally {
    if (existsSync(temp)) unlinkSync(temp);
  }
}

function findWorktreeRoot(cwd) {
  for (let dir = realpathSync(cwd); ; dir = path.dirname(dir)) {
    const marker = lstatSync(path.join(dir, '.git'), { throwIfNoEntry: false });
    if (marker?.isDirectory() || marker?.isFile()) return dir;
    if (marker) throw new Error('Expected a regular Git worktree marker.');
    if (path.dirname(dir) === dir) throw new Error('Run search from inside the project Git worktree.');
  }
}

export function workspace({ staged = false, bootstrap = false, searchOnly = false } = {}) {
  let cwd = process.cwd();
  function git(args, allowed = [0], binary = false) {
    const result = spawnSync('git', args, {
      cwd,
      encoding: binary ? null : 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    if (result.error) throw result.error;
    if (!allowed.includes(result.status)) {
      throw new Error(result.stderr?.toString().trim() || `Git failed (${args[0]}).`);
    }
    return result.stdout;
  }
  // Vault search needs only worktree files. A read-only Windows sandbox may forbid Node from
  // spawning Git even when the shell can run it directly.
  const root = searchOnly
    ? findWorktreeRoot(cwd)
    : realpathSync(git(['rev-parse', '--show-toplevel']).trim());
  cwd = root;
  let cache;
  function cachePath() {
    cache ??= path.join(
      realpathSync(git(['rev-parse', '--absolute-git-dir']).trim()),
      'project-memory',
    );
    return cache;
  }

  function safePath(relative, { missing = false } = {}) {
    let current = root;
    for (const part of repoPath(relative).split('/')) {
      current = path.join(current, part);
      try {
        if (lstatSync(current).isSymbolicLink())
          throw new Error(`Symbolic link refused: ${relative}`);
      } catch (error) {
        if (error.code !== 'ENOENT' || !missing) throw error;
      }
    }
    return current;
  }

  let config = defaults;
  const configFile = 'memory.config.json';
  const raw = staged
    ? git(['show', `:${configFile}`])
    : readRegularFile(safePath(configFile, { missing: true }), maxWorkspaceFileBytes, {
        missing: true,
      })?.toString('utf8');
  if (raw !== undefined) {
    config = JSON.parse(raw);
  } else if (!bootstrap) {
    throw new Error('Missing memory.config.json. Run the init command first.');
  }
  if (
    !config ||
    config.version !== 1 ||
    !Array.isArray(config.sourceRoots) ||
    !config.sourceRoots.length ||
    !Array.isArray(config.exclude) ||
    Object.keys(config).some((key) => !Object.hasOwn(defaults, key))
  ) {
    throw new Error('Invalid memory.config.json. See scripts/memory/config.schema.json.');
  }
  for (const entry of [config.vault, ...config.sourceRoots, ...config.exclude]) repoPath(entry);
  if (excluded.test(config.vault))
    throw new Error('The vault must be outside excluded directories.');
  const vault = safePath(config.vault, { missing: true });
  const permitted = (relative) =>
    !excluded.test(relative) &&
    !config.exclude.some((prefix) => relative === prefix || relative.startsWith(`${prefix}/`));
  let indexEntries;
  function tracked() {
    indexEntries ??= new Map(
      git(['ls-files', '--stage', '-z'])
        .split('\0')
        .filter(Boolean)
        .map((entry) => /^(\d+) [a-f0-9]+ (\d)\t([\s\S]+)$/.exec(entry))
        .filter((entry) => entry?.[2] === '0')
        .map((entry) => [entry[3], entry[1]]),
    );
    return indexEntries;
  }
  const regularTracked = (relative) => /^100(?:644|755)$/.test(tracked().get(relative));
  function hasTrackedPrivateState() {
    const local = `${config.vault}/${privateDir}/`.toLowerCase();
    const obsidian = `${config.vault}/.obsidian/`.toLowerCase();
    return [...tracked().keys()].some((name) => {
      const key = name.toLowerCase();
      return key.startsWith(local) || (key.startsWith(obsidian) && key !== `${obsidian}app.json`);
    });
  }
  function read(relative) {
    repoPath(relative);
    if (staged) {
      if (!regularTracked(relative)) throw new Error(`Not a staged regular file: ${relative}`);
      return git(['show', `:${relative}`], [0], true);
    }
    return readRegularFile(safePath(relative), maxWorkspaceFileBytes);
  }

  function notes({ archive = false, filter = () => true } = {}) {
    const ignored = new Set([privateDir, ...(archive ? [] : ['memory/archive'])]);
    const isNote = (relative) => {
      const name = relative.slice(config.vault.length + 1).toLowerCase();
      return (
        permitted(relative) &&
        name.endsWith('.md') &&
        !name.split('/').some((part) => part.startsWith('.')) &&
        ![...ignored].some((prefix) => name.startsWith(`${prefix}/`))
      );
    };
    function walk(dir) {
      if (!permitted(dir)) return [];
      const absolute = safePath(dir, { missing: true });
      if (!existsSync(absolute)) return [];
      return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
        const next = `${dir}/${entry.name}`;
        if (
          entry.isDirectory() &&
          !entry.name.startsWith('.') &&
          !ignored.has(next.slice(config.vault.length + 1).toLowerCase())
        )
          return walk(next);
        return entry.isFile() && isNote(next) ? [next] : [];
      });
    }
    const files = staged
      ? [...tracked().keys()].filter((name) => name.startsWith(`${config.vault}/`) && isNote(name))
      : walk(config.vault);
    return files
      .filter(filter)
      .sort()
      .map((name) => ({ path: name, content: read(name).toString('utf8') }));
  }

  function locked(operation) {
    const cache = cachePath();
    if (!existsSync(cache)) mkdirSync(cache, { recursive: true });
    if (lstatSync(cache).isSymbolicLink() || !lstatSync(cache).isDirectory()) {
      throw new Error('Expected a regular project-memory cache directory.');
    }
    const lock = path.join(cache, 'write.lock');
    let fd;
    try {
      fd = openSync(lock, 'wx', 0o600);
    } catch (error) {
      if (error.code === 'EEXIST') {
        throw new Error(
          `Another memory write is in progress. A crash may leave ${lock}; remove it only after confirming the writer has exited.`,
        );
      }
      throw error;
    }
    try {
      writeFileSync(fd, `${process.pid}\n`);
      return operation();
    } finally {
      closeSync(fd);
      unlinkSync(lock);
    }
  }
  return {
    root,
    vault,
    get cache() {
      return cachePath();
    },
    config,
    git,
    safePath,
    read,
    notes,
    permitted,
    regularTracked,
    hasTrackedPrivateState,
    locked,
  };
}

export function branch(ctx) {
  const name = ctx.git(['symbolic-ref', '--quiet', '--short', 'HEAD'], [0, 1]).trim();
  if (name) return name;
  const commit = ctx.git(['rev-parse', '--verify', 'HEAD'], [0, 128]).trim();
  return commit ? `detached@${commit}` : 'unborn';
}

export function budgetText(value, budget) {
  // Byte length is a conservative output bound for byte-level model tokenizers.
  const suffix = '\n…\n';
  if (Buffer.byteLength(value) <= budget) return value;
  let result = '';
  let remaining = budget - Buffer.byteLength(suffix);
  for (const char of value) {
    remaining -= Buffer.byteLength(char);
    if (remaining < 0) break;
    result += char;
  }
  return result + suffix;
}
