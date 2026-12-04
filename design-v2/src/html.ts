import { redactSecrets } from './engine';

export const h = (value: string | number | boolean | null | undefined): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Blueprint çerçevesinin dört köşe işareti. */
export const corners = (style = ''): string =>
  ['tl', 'tr', 'bl', 'br']
    .map(
      (corner) =>
        `<i class="corner ${corner}" aria-hidden="true"${style ? ` style="${style}"` : ''}></i>`,
    )
    .join('');

export const x = (size = 12, width = 1.5): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>`;
export const chevron = (rotate: string, size = 12, extra = ''): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" style="flex:none;transform:${rotate};${extra}"><path d="m6 9 6 6 6-6"></path></svg>`;

interface ButtonOptions {
  v?: string | number | undefined;
  w?: string | number | undefined;
  cls?: string | undefined;
  style?: string | undefined;
  disabled?: boolean | undefined;
  label?: string | undefined;
  title?: string | undefined;
  pressed?: boolean | undefined;
  expanded?: boolean | undefined;
  f?: string | undefined;
  keys?: string | undefined;
  role?: string | undefined;
  extra?: string | undefined;
}
export function btn(act: string, content: string, options: ButtonOptions = {}): string {
  const attrs = [
    `type="button"`,
    `data-act="${h(act)}"`,
    options.v !== undefined ? `data-v="${h(options.v)}"` : '',
    options.w !== undefined ? `data-w="${h(options.w)}"` : '',
    options.cls ? `class="${options.cls}"` : '',
    options.style ? `style="${options.style}"` : '',
    options.disabled ? 'disabled' : '',
    options.label ? `aria-label="${h(options.label)}"` : '',
    options.title ? `title="${h(options.title)}"` : '',
    options.pressed !== undefined ? `aria-pressed="${options.pressed}"` : '',
    options.expanded !== undefined ? `aria-expanded="${options.expanded}"` : '',
    options.f ? `data-f="${h(options.f)}"` : '',
    options.keys ? `aria-keyshortcuts="${h(options.keys)}"` : '',
    options.role ? `role="${options.role}"` : '',
    options.extra ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<button ${attrs}>${content}</button>`;
}

export const badge = (text: string, line: string, color: string, extra = ''): string =>
  `<span style="flex:none;font-family:var(--font-body);font-size:10.5px;line-height:15px;padding:0 4px;border:1px ${line} ${color};color:${color};white-space:nowrap${extra}">${h(text)}</span>`;

export const tag = (text: string, bg: string, color = 'var(--color-bg)', extra = ''): string =>
  `<span style="flex:none;font-size:10.5px;letter-spacing:.06em;padding:0 5px;background:${bg};color:${color}${extra}">${h(text)}</span>`;

const TC: Record<string, string> = {
  com: 'var(--syn-comment)',
  str: 'var(--syn-string)',
  kw: 'var(--syn-keyword)',
  type: 'var(--syn-type)',
  num: 'var(--syn-number)',
  fn: 'var(--syn-fn)',
  punc: 'var(--color-neutral-800)',
};
const KEYWORDS =
  /^(?:export|interface|type|import|from|const|let|var|function|return|if|else|new|null|undefined|false|true|is|as|async|await|class|extends|implements|for|of|in|while|throw|try|catch|readonly|typeof|keyof|void)$/;
const BUILTIN = /^(?:string|number|boolean|unknown|never|any|object|Date|Promise|Record)$/;

export function tokenize(text: string, language: string): { t: string; k: string }[] {
  if (language === 'env') {
    if (/^\s*#/.test(text)) return [{ t: text, k: 'com' }];
    const match = /^([A-Z0-9_]+)(=)(.*)$/.exec(text);
    return match
      ? [
          { t: match[1] ?? '', k: 'type' },
          { t: match[2] ?? '', k: 'punc' },
          { t: match[3] ?? '', k: 'str' },
        ]
      : [{ t: text, k: '' }];
  }
  if (language === 'md') return [{ t: text, k: text.startsWith('#') ? 'kw' : '' }];
  const tokens: { t: string; k: string }[] = [];
  const expression =
    /(\/\/.*$|\/\*.*?\*\/)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`)|(\b\d[\d_.]*\b)|([A-Za-z_$][\w$]*)|([{}()[\];,.:<>=|&!?+\-*/]+)|(\s+)/g;
  let last = 0;
  for (const match of text.matchAll(expression)) {
    if (match.index > last) tokens.push({ t: text.slice(last, match.index), k: '' });
    const [value, comment, string, number, word, punctuation] = match;
    if (comment) tokens.push({ t: value, k: 'com' });
    else if (string) tokens.push({ t: value, k: 'str' });
    else if (number) tokens.push({ t: value, k: 'num' });
    else if (word) {
      const next = text.slice(match.index + value.length).trimStart();
      const kind = KEYWORDS.test(value)
        ? 'kw'
        : /^[A-Z0-9_]+$/.test(value) && value.length > 2
          ? 'num'
          : BUILTIN.test(value) || /^[A-Z]/.test(value)
            ? 'type'
            : next.startsWith('(')
              ? 'fn'
              : '';
      tokens.push({ t: value, k: kind });
    } else if (punctuation) tokens.push({ t: value, k: 'punc' });
    else tokens.push({ t: value, k: '' });
    last = match.index + value.length;
  }
  if (last < text.length) tokens.push({ t: text.slice(last), k: '' });
  return tokens;
}

export function code(text: string, language: string): string {
  return tokenize(redactSecrets(text), language)
    .map((token) =>
      token.k
        ? `<span style="color:${TC[token.k]}${token.k === 'com' ? ';font-style:italic' : ''}">${h(token.t)}</span>`
        : h(token.t),
    )
    .join('');
}

export const RAIL = [
  {
    id: 'files',
    label: 'Gezgin',
    cmd: 'viewFiles',
    d1: 'M14 3v5h5',
    d2: 'M6 3h8l5 5v13H6z',
    d3: 'M9 13h6M9 17h4',
  },
  {
    id: 'search',
    label: 'Ara',
    cmd: 'find',
    d1: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14',
    d2: 'm20 20-4-4',
    d3: '',
  },
  {
    id: 'scm',
    label: 'Kaynak denetimi',
    cmd: 'viewScm',
    d1: 'M6 3v12',
    d2: 'M18 9a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6a3 3 0 0 0 0 6z',
    d3: 'M18 9a9 9 0 0 1-9 9',
  },
  {
    id: 'test',
    label: 'Test',
    cmd: 'viewTest',
    d1: 'M9 3h6',
    d2: 'M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3',
    d3: 'M7 15h10',
  },
  {
    id: 'debug',
    label: 'Hata ayıklama',
    cmd: 'viewDebug',
    d1: 'M8 9a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0z',
    d2: 'M12 14v6M4 13h4M16 13h4M5 7l3 2M19 7l-3 2M5 19l3-2M19 19l-3-2',
    d3: 'M9 4l1.5 1.5M15 4l-1.5 1.5',
  },
] as const;
export type RailView = (typeof RAIL)[number]['id'];
