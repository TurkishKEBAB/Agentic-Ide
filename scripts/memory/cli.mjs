#!/usr/bin/env node
import { lstatSync, readFileSync, readSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { workspace } from './workspace.mjs';
import { handoff, hook } from './handoff.mjs';
import { impact, record, validate } from './notes.mjs';
import { index, lookupSymbols, mapDependencies, search } from './retrieval.mjs';
import { initialize, usageCounters } from './setup.mjs';

const string = { type: 'string' };
const bool = { type: 'boolean' };
const limits = { budget: string, limit: string };
const commands = {
  init: { 'install-hooks': bool },
  update: { record: string, staged: bool, 'affected-only': bool, 'allow-stale': bool },
  validate: { staged: bool, 'allow-stale': bool },
  search: { ...limits, scope: string },
  index: {},
  symbols: limits,
  deps: limits,
  stats: { telemetry: string },
  handoff: {
    show: bool,
    status: bool,
    list: bool,
    clear: bool,
    stdin: bool,
    file: string,
    expect: string,
    from: string,
    to: string,
    branch: string,
    budget: string,
  },
  hook: {},
};
const help = `Usage: node scripts/memory/cli.mjs <command> [options]
  init [--install-hooks]
  update [--staged] [--affected-only | --allow-stale]
  update --record knowledge/modules/<note>.md
  validate [--staged] [--allow-stale]
  search <query> [--scope modules] [--budget 600] [--limit 5]
  index
  symbols <query> [--budget 600] [--limit 5]
  deps <repo-relative-path> [--budget 600] [--limit 5]
  stats [--telemetry <agent-jsonl-file>]
  handoff --status | --show [--branch <branch>] [--budget 1200]
  handoff --from <agent> --to <agent> (--file <json-file> | --stdin) [--expect <digest>]
  handoff --list | --clear --expect <digest> [--branch <branch>]
`;

function number(value, name, minimum, maximum) {
  if (value === undefined) return undefined;
  if (!/^\d+$/.test(value) || Number(value) < minimum || Number(value) > maximum) {
    throw new Error(`--${name} must be an integer from ${minimum} to ${maximum}.`);
  }
  return Number(value);
}

function readInput(file, max) {
  if (file) {
    const info = lstatSync(file);
    if (!info.isFile() || info.size > max)
      throw new Error('Input must be a regular file within the command size limit.');
    return readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  }
  const buffer = Buffer.alloc(max + 1);
  let offset = 0;
  while (offset < buffer.length) {
    const size = readSync(0, buffer, offset, buffer.length - offset, null);
    if (!size) break;
    offset += size;
  }
  if (offset > max) throw new Error('Input exceeds the command size limit.');
  return buffer
    .subarray(0, offset)
    .toString('utf8')
    .replace(/^\uFEFF/, '');
}

function output(result) {
  if (typeof result === 'string') process.stdout.write(result);
  else if (result !== undefined && result !== null)
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

function audit(ctx, opts) {
  const result = validate(ctx);
  if (result.problems.some((entry) => entry.severity === 'error' || !opts['allow-stale'])) {
    process.exitCode = 1;
  }
  return result;
}

function run() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === '--help' || args[0] === '--help') return help;
  if (!Object.hasOwn(commands, command)) throw new Error(`Unknown command: ${command}`);
  const { values: opts, positionals } = parseArgs({
    args,
    options: commands[command],
    allowPositionals: ['search', 'symbols', 'deps'].includes(command),
  });
  opts.budget = number(opts.budget, 'budget', 32, command === 'handoff' ? 8192 : 4000);
  opts.limit = number(opts.limit, 'limit', 1, 30);
  const query = positionals.join(' ').trim();
  if (['search', 'symbols', 'deps'].includes(command) && (!query || query.length > 256)) {
    throw new Error('Pass a nonempty query or repository path of up to 256 characters.');
  }
  if (opts.record && (opts.staged || opts['affected-only'] || opts['allow-stale'])) {
    throw new Error('--record works on the reviewed working-tree note and takes no other options.');
  }
  const ctx = workspace({
    staged: opts.staged,
    bootstrap: command === 'init',
    searchOnly: command === 'search',
  });
  switch (command) {
    case 'init':
      return ctx.locked(() => initialize(ctx, { installHooks: opts['install-hooks'] }));
    case 'update':
      if (opts.record) return ctx.locked(() => ({ recorded: record(ctx, opts.record) }));
      if (opts['affected-only']) return { changedModules: impact(ctx, opts) };
      return { ...audit(ctx, opts), changedModules: impact(ctx, opts) };
    case 'validate':
      return audit(ctx, opts);
    case 'search':
      return search(ctx, { ...opts, query });
    case 'index':
      return ctx.locked(() => index(ctx));
    case 'symbols':
      return lookupSymbols(ctx, { ...opts, query });
    case 'deps':
      return mapDependencies(ctx, { ...opts, path: query });
    case 'stats': {
      const notes = ctx.notes();
      return {
        vault: ctx.vault,
        activeNotes: notes.length,
        moduleNotes: notes.filter((note) => note.path.startsWith(`${ctx.config.vault}/modules/`))
          .length,
        activeNoteBytes: notes.reduce((sum, note) => sum + Buffer.byteLength(note.content), 0),
        telemetry: opts.telemetry
          ? usageCounters(readInput(opts.telemetry, 32 * 1024 * 1024))
          : null,
      };
    }
    case 'handoff':
      return handoff(ctx, opts, opts.file || opts.stdin ? readInput(opts.file, 8192) : undefined);
    case 'hook':
      return hook(ctx);
    default:
      throw new Error('Unsupported command.');
  }
}

try {
  output(run());
} catch (error) {
  process.stderr.write(`memory: ${error.message}\n`);
  process.exitCode = 1;
}
