import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  lstatSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { readRegularFile } from './files.mjs';

const cacheFile = 'symbols-v1.json';
const codeExtensions = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
const stopWords = new Set([
  'a',
  'an',
  'and',
  'are',
  'does',
  'for',
  'how',
  'in',
  'is',
  'of',
  'the',
  'to',
  'what',
  'where',
  'which',
  'with',
]);
const maxSourceBytes = 1024 * 1024;
const maxIndexBytes = 64 * 1024 * 1024;
const require = createRequire(import.meta.url);
let typescript;
let parser;

function parserTag() {
  if (!parser) {
    try {
      parser = `typescript-${require('typescript/package.json').version}`;
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
      parser = 'patterns';
    }
  }
  return parser;
}

function lower(value) {
  return value.toLowerCase();
}

function inPrefix(value, prefix) {
  return prefix === '.' || value === prefix || value.startsWith(`${prefix}/`);
}

function words(value) {
  return (
    lower(value.normalize('NFKC').replace(/(\p{Ll}|\d)(\p{Lu})/gu, '$1 $2')).match(
      /[\p{L}\p{N}]+/gu,
    ) ?? []
  );
}

function termsFor(query) {
  const input = String(query ?? '').trim();
  if (!input || input.length > 256) throw new Error('Supply a query of 1 to 256 characters.');
  const tokens = [...new Set(words(input))];
  const meaningful = tokens.filter((word) => !stopWords.has(word));
  const terms = (meaningful.length ? meaningful : tokens).slice(0, 16);
  if (!terms.length) throw new Error('Include a word or identifier in the query.');
  return { terms, phrase: lower(input) };
}

function bounds({ budget = 600, limit = 5 } = {}) {
  const bytes = Number(budget);
  const count = Number(limit);
  if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > 16000) {
    throw new Error('Budget must be an integer from 1 to 16000.');
  }
  if (!Number.isSafeInteger(count) || count < 1 || count > 50) {
    throw new Error('Limit must be an integer from 1 to 50.');
  }
  return { bytes, count };
}

function bounded(lines, options) {
  const { bytes, count } = bounds(options);
  // One UTF-8 byte per token is a conservative bound for the agents' byte-based tokenizers.
  let output = '';
  let remaining = bytes;
  for (const row of lines.slice(0, count)) {
    const size = Buffer.byteLength(row) + 1;
    if (size > remaining) continue;
    output += `${row}\n`;
    remaining -= size;
  }
  return output;
}

function rank(terms, phrase, text) {
  const tokens = words(text);
  const matches = terms.reduce((total, term) => {
    if (tokens.includes(term)) return total + 3;
    if (term.length >= 3 && tokens.some((word) => word.includes(term))) return total + 1;
    return total;
  }, 0);
  return matches + (lower(text).includes(phrase) ? 4 : 0);
}

function noteFields(note) {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(note.content);
  const metadata = frontmatter?.[1] ?? '';
  const body = note.content.slice(frontmatter?.[0].length ?? 0);
  const title = body.match(/^# +([^\r\n]+)/mu)?.[1] ?? '';
  const tags = metadata.match(/^tags: *([^\r\n]+)/mu)?.[1] ?? '';
  const names = [...metadata.matchAll(/#([\p{L}\p{N}_$]+)(?:\r?$)/gmu)].map((match) => match[1]);
  const coverage = [
    [4, `${note.path} ${title}`],
    [5, `${tags} ${names.join(' ')}`],
    [2, body],
  ].map(([weight, text]) => ({ weight, tokens: new Set(words(text)) }));
  return { ...note, body, coverage, module: /^kind: module\r?$/mu.test(metadata) };
}

function termStrength(term, fields) {
  return Math.max(
    ...fields.map(({ weight, tokens }) => {
      if (tokens.has(term)) return weight;
      if (term.length > 3 && [...tokens].some((word) => word.includes(term))) return weight / 4;
      return 0;
    }),
  );
}

function clip(text, bytes) {
  let result = '';
  for (const char of text) {
    bytes -= Buffer.byteLength(char);
    if (bytes < 0) break;
    result += char;
  }
  return result;
}

export function search(ctx, options = {}) {
  const { terms, phrase } = termsFor(options.query);
  const { bytes, count } = bounds(options);
  const vault = path.relative(ctx.root, ctx.vault).split(path.sep).join('/');
  const scope = options.scope?.replaceAll('\\', '/').replace(/\/$/u, '');
  if (scope?.split('/').includes('..') || scope?.startsWith('/')) {
    throw new Error('Scope must be a repository- or vault-relative path.');
  }
  const candidates = ctx
    .notes({
      filter: (name) => !scope || inPrefix(name, scope) || inPrefix(name, `${vault}/${scope}`),
    })
    .map(noteFields);
  const hits = candidates.map((note) => terms.map((term) => termStrength(term, note.coverage)));
  const rarity = terms.map(
    (_, i) =>
      1 + Math.log((candidates.length + 1) / (hits.filter((scores) => scores[i] >= 1).length + 1)),
  );
  const notes = [];
  for (const [index, note] of candidates.entries()) {
    let score = hits[index].reduce((total, hit, i) => total + hit * rarity[i], 0);
    if (!score) continue;
    if (lower(note.path).includes(phrase)) score += 4;
    if (note.module) score *= 1.1;
    const excerpts = note.body.split(/\r?\n/u).flatMap((line, order) => {
      const text = line.trim();
      if (!text || text.startsWith('#')) return [];
      const tokens = new Set(words(text));
      const score =
        terms.reduce((total, term, i) => total + (tokens.has(term) ? rarity[i] : 0), 0) +
        (lower(text).includes(phrase) ? 3 : 0);
      return score ? [{ text, order, score }] : [];
    });
    excerpts.sort((a, b) => b.score - a.score || a.order - b.order);
    const context = excerpts
      .slice(0, 2)
      .map(({ text }) => clip(text, 180))
      .join(' | ');
    notes.push({ path: note.path, score, context });
  }
  notes.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
  const selected = notes.slice(0, count);
  const pathBytes = selected.reduce((total, hit) => total + Buffer.byteLength(hit.path) + 1, 0);
  const excerptBytes = Math.floor((bytes - pathBytes) / selected.length) - Buffer.byteLength(' — ');
  return bounded(
    selected.map(({ path: file, context }) => {
      if (excerptBytes < 24 || !context) return file;
      return `${file} — ${clip(context, excerptBytes)}`;
    }),
    options,
  );
}

function scriptKind(ts, filename) {
  const extension = path.extname(filename).toLowerCase();
  if (extension === '.tsx') return ts.ScriptKind.TSX;
  if (extension === '.jsx') return ts.ScriptKind.JSX;
  if (['.js', '.mjs', '.cjs'].includes(extension)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function allowedImport(value) {
  return (
    /^[\p{L}\p{N}_@./#-]{1,200}(?:\?(?:raw|url|worker|inline))?$/u.test(value) ||
    /^(?:node|bun):[\w/-]{1,100}$/u.test(value)
  );
}

function parsePatterns(source) {
  const symbols = [];
  const imports = new Set();
  const declaration =
    /^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function\s*\*?\s+|class\s+|interface\s+|type\s+|enum\s+|namespace\s+|(?:const|let|var)\s+)([\w$]+)/u;
  for (const [line, text] of source.split(/\r?\n/u).entries()) {
    const name = declaration.exec(text)?.[1];
    if (name) symbols.push({ name, line: line + 1 });
    const specifier = /^\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/u.exec(
      text,
    )?.[1];
    if (specifier && allowedImport(specifier)) imports.add(specifier);
  }
  return { symbols, imports: [...imports] };
}

function parseSource(source, filename) {
  if (parserTag() === 'patterns') return parsePatterns(source);
  const ts = (typescript ??= require('typescript'));
  const file = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    false,
    scriptKind(ts, filename),
  );
  const symbols = [];
  const imports = new Set();
  function addName(name) {
    if (ts.isIdentifier(name)) {
      const { line } = file.getLineAndCharacterOfPosition(name.getStart(file));
      symbols.push({ name: name.text, line: line + 1 });
    } else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      for (const element of name.elements) {
        if (ts.isBindingElement(element)) addName(element.name);
      }
    }
  }
  function addImport(node) {
    if (node && ts.isStringLiteralLike(node) && allowedImport(node.text)) imports.add(node.text);
  }
  for (const statement of file.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const item of statement.declarationList.declarations) addName(item.name);
    } else if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isEnumDeclaration(statement) ||
        ts.isModuleDeclaration(statement)) &&
      statement.name
    ) {
      addName(statement.name);
    }
    if (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) {
      addImport(statement.moduleSpecifier);
    }
    if (
      ts.isImportEqualsDeclaration(statement) &&
      ts.isExternalModuleReference(statement.moduleReference)
    ) {
      addImport(statement.moduleReference.expression);
    }
  }
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      addImport(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return { symbols, imports: [...imports] };
}

export function declaredSymbols(source, filename) {
  return parseSource(source, filename).symbols;
}

function trackedSources(ctx) {
  const roots = ctx.config.sourceRoots;
  if (!roots.length) return [];
  const result = [];
  const entries = ctx.git(['--literal-pathspecs', 'ls-files', '--stage', '-z', '--', ...roots]);
  for (const entry of entries.split('\0')) {
    const match = /^100(?:644|755) ([\da-f]{40,64}) 0\t([^\0]+)$/u.exec(entry);
    if (!match) continue;
    const [, blob, file] = match;
    if (!ctx.permitted(file)) continue;
    if (!codeExtensions.includes(lower(path.extname(file)))) continue;
    const absolute = ctx.safePath(file, { missing: true });
    const stat = statSync(absolute, { throwIfNoEntry: false });
    if (stat?.isFile() && stat.size <= maxSourceBytes) {
      result.push({
        file,
        absolute,
        fingerprint: `${blob}:${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`,
      });
    }
  }
  return result;
}

function loadIndex(ctx) {
  const directory = lstatSync(ctx.cache, { throwIfNoEntry: false });
  if (!directory) return {};
  if (!directory.isDirectory())
    throw new Error('Expected a regular project-memory cache directory.');
  const location = path.join(ctx.cache, cacheFile);
  try {
    const data = readRegularFile(location, maxIndexBytes, { missing: true });
    if (!data) return {};
    const cache = JSON.parse(data.toString('utf8'));
    return cache?.version === 1 && cache.parser === parserTag() && cache.files ? cache.files : {};
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return {};
    throw error;
  }
}

function parseFile(item) {
  const bytes = readRegularFile(item.absolute, maxSourceBytes);
  return {
    ...parseSource(bytes.toString('utf8'), item.file),
    hash: createHash('sha256').update(bytes).digest('hex'),
    fingerprint: item.fingerprint,
  };
}

export function index(ctx) {
  const parser = parserTag();
  const previous = loadIndex(ctx);
  const files = Object.create(null);
  let parsed = 0;
  let reused = 0;
  for (const item of trackedSources(ctx)) {
    const saved = previous[item.file];
    if (saved?.fingerprint === item.fingerprint) {
      files[item.file] = saved;
      reused += 1;
    } else {
      files[item.file] = parseFile(item);
      parsed += 1;
    }
  }
  const removed = Object.keys(previous).filter((file) => !Object.hasOwn(files, file)).length;
  if (parsed || removed || !Object.keys(previous).length) {
    mkdirSync(ctx.cache, { recursive: true });
    const temporary = path.join(ctx.cache, `${cacheFile}.${randomUUID()}.tmp`);
    try {
      writeFileSync(temporary, `${JSON.stringify({ version: 1, parser, files })}\n`, {
        flag: 'wx',
      });
      renameSync(temporary, path.join(ctx.cache, cacheFile));
    } finally {
      rmSync(temporary, { force: true });
    }
  }
  const entries = Object.values(files);
  return {
    parser,
    files: entries.length,
    parsed,
    reused,
    removed,
    symbols: entries.reduce((count, file) => count + file.symbols.length, 0),
  };
}

function ripgrepCandidates(ctx, files, terms) {
  // Pass explicit tracked files and use modest batches to stay within Windows command-line limits.
  const found = new Set();
  let batch = [];
  let length = 0;
  function runBatch() {
    const result = spawnSync(
      'rg',
      [
        '--no-config',
        '--color',
        'never',
        '--files-with-matches',
        '--fixed-strings',
        '--ignore-case',
        '--null',
        ...terms.flatMap((term) => ['-e', term]),
        '--',
        ...batch,
      ],
      { cwd: ctx.root, encoding: 'utf8', windowsHide: true },
    );
    if (result.status !== 0 && result.status !== 1) return false;
    for (const name of result.stdout.split('\0').filter(Boolean))
      found.add(name.replaceAll('\\', '/'));
    return true;
  }
  for (const item of files) {
    if (length + item.file.length > 11000 && batch.length) {
      if (!runBatch()) return undefined;
      batch = [];
      length = 0;
    }
    batch.push(item.file);
    length += item.file.length + 3;
  }
  if (batch.length && !runBatch()) return undefined;
  return found;
}

export function lookupSymbols(ctx, options = {}) {
  const { terms, phrase } = termsFor(options.query);
  const previous = loadIndex(ctx);
  const files = trackedSources(ctx);
  const uncached = files.filter((item) => previous[item.file]?.fingerprint !== item.fingerprint);
  // The index covers escaped identifiers. The cold literal prefilter keeps uncached lookup cheap.
  const needsParsing = ripgrepCandidates(ctx, uncached, terms);
  const results = [];
  for (const item of files) {
    const saved = previous[item.file];
    const cached = saved && saved.fingerprint === item.fingerprint;
    if (!cached && needsParsing && !needsParsing.has(item.file)) continue;
    const data = cached ? saved : parseFile(item);
    for (const { name, line } of data.symbols) {
      const exact = lower(name) === phrase;
      const score = rank(terms, phrase, name);
      if (score || exact) results.push({ score, exact, file: item.file, line, name });
    }
  }
  results.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file) || a.line - b.line);
  const exactMatches = results.filter(({ exact }) => exact);
  return bounded(
    (exactMatches.length ? exactMatches : results).map(
      ({ file, line, name }) => `${file}:${line} ${name}`,
    ),
    options,
  );
}

function resolveRelative(specifier, from, names) {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) return undefined;
  const base = path.posix.normalize(
    path.posix.join(path.posix.dirname(from), specifier.split(/[?#]/u)[0]),
  );
  const candidates = [base, ...codeExtensions.map((ext) => `${base}${ext}`)];
  if (/\.[cm]?jsx?$/u.test(base)) {
    for (const ext of ['.ts', '.tsx', '.mts', '.cts'])
      candidates.push(base.replace(/\.[cm]?jsx?$/u, ext));
  }
  for (const ext of codeExtensions) candidates.push(`${base}/index${ext}`);
  return candidates.find((candidate) => names.has(candidate));
}

export function mapDependencies(ctx, options = {}) {
  const target = String(options.path ?? '')
    .replaceAll('\\', '/')
    .replace(/^\.\//u, '');
  if (!target) throw new Error('Supply a tracked source path.');
  const previous = loadIndex(ctx);
  const files = trackedSources(ctx);
  const names = new Set(files.map(({ file }) => file));
  const item = files.find(({ file }) => file === target);
  if (!item)
    throw new Error(
      'Dependency mapping requires an indexed-language source path in a configured root.',
    );
  function imports(entry) {
    const saved = previous[entry.file];
    return (saved?.fingerprint === entry.fingerprint ? saved : parseFile(entry)).imports;
  }
  const output = [];
  const external = [];
  for (const specifier of imports(item)) {
    const resolved = resolveRelative(specifier, target, names);
    if (resolved) output.push(`imports ${resolved}`);
    else external.push(`imports ${specifier}`);
  }
  // Incoming edges use fresh cache entries. Cold dependency lookup reads only the requested file.
  for (const entry of files) {
    if (previous[entry.file]?.fingerprint !== entry.fingerprint) continue;
    if (
      previous[entry.file].imports.some(
        (source) => resolveRelative(source, entry.file, names) === target,
      )
    ) {
      output.push(`imported by ${entry.file}`);
    }
  }
  return bounded([...output, ...external], options);
}
