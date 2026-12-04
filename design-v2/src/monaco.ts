import 'monaco-editor/nls/lang/tr.js';
import * as monaco from 'monaco-editor/editor/editor.api.js';
import 'monaco-editor/editor/contrib/hover/browser/hoverContribution.js';
import 'monaco-editor/editor/contrib/find/browser/findController.js';
import 'monaco-editor/editor/contrib/folding/browser/folding.js';
import 'monaco-editor/editor/contrib/multicursor/browser/multicursor.js';
import 'monaco-editor/editor/contrib/comment/browser/comment.js';
import 'monaco-editor/editor/contrib/gotoSymbol/browser/goToCommands.js';
import 'monaco-editor/editor/contrib/gotoSymbol/browser/peek/referencesController.js';
import 'monaco-editor/editor/contrib/suggest/browser/suggestController.js';
import 'monaco-editor/editor/contrib/wordHighlighter/browser/wordHighlighter.js';
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js';
import 'monaco-editor/editor/contrib/linesOperations/browser/linesOperations.js';
import 'monaco-editor/editor/contrib/rename/browser/rename.js';
import 'monaco-editor/editor/contrib/clipboard/browser/clipboard.js';
import 'monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js';
import 'monaco-editor/editor/contrib/gotoError/browser/gotoError.js';
import 'monaco-editor/editor/contrib/parameterHints/browser/parameterHints.js';
import 'monaco-editor/editor/contrib/smartSelect/browser/smartSelect.js';
import 'monaco-editor/editor/contrib/indentation/browser/indentation.js';
import 'monaco-editor/editor/contrib/caretOperations/browser/caretOperations.js';
import 'monaco-editor/editor/contrib/cursorUndo/browser/cursorUndo.js';
import 'monaco-editor/editor/contrib/readOnlyMessage/browser/contribution.js';
import 'monaco-editor/languages/definitions/typescript/register.js';
import {
  typescriptDefaults,
  ScriptTarget,
  ModuleResolutionKind,
} from 'monaco-editor/languages/features/typescript/register.js';
import CoreWorker from 'monaco-editor/editor/editor.worker.js?worker';
import TypeScriptWorker from 'monaco-editor/languages/features/typescript/ts.worker.js?worker';

globalThis.MonacoEnvironment = {
  getWorker: (_moduleId, label) =>
    label === 'typescript' || label === 'javascript' ? new TypeScriptWorker() : new CoreWorker(),
};

// Göreli içe aktarmaların (./token gibi) çözülmesi için tüm modeller TS çalışanına baştan aktarılır.
typescriptDefaults.setEagerModelSync(true);
typescriptDefaults.setCompilerOptions({
  target: ScriptTarget.ESNext,
  moduleResolution: ModuleResolutionKind.NodeJs,
  strict: true,
  noEmit: true,
  noUnusedLocals: true,
});

const dark = {
  bg: '#0d131a',
  fg: '#dbe4ee',
  panel: '#10171f',
  n500: '#556270',
  n600: '#7a8794',
  n800: '#bcc7d2',
  n900: '#e3eaf1',
  accent: '#4fc5fc',
  a100: '#0b2230',
  a200: '#07344e',
  a800: '#ace8ff',
  err: '#fb817a',
  warn: '#f6b84d',
  comment: '#8d9aa8',
  string: '#89da9b',
  keyword: '#c699f8',
  type: '#6fdcdb',
  number: '#f2b966',
  line: '#dbe4ee0d',
  sel: '#4fc5fc4d',
  occ: '#4fc5fc24',
  divider: '#dbe4ee21',
  caret: '#ace8ff',
};
const light: typeof dark = {
  bg: '#f4f4f5',
  fg: '#1d1f20',
  panel: '#ebebed',
  n500: '#98989b',
  n600: '#66666a',
  n800: '#424244',
  n900: '#2b2b2d',
  accent: '#416180',
  a100: '#eef6ff',
  a200: '#d6ebff',
  a800: '#2c455d',
  err: '#b02b27',
  warn: '#845000',
  comment: '#59526b',
  string: '#80520f',
  keyword: '#5a37a3',
  type: '#235599',
  number: '#156141',
  line: '#1d1f200d',
  sel: '#41618038',
  occ: '#4161801f',
  divider: '#1d1f2029',
  caret: '#1d2d3d',
};

function theme(base: 'vs' | 'vs-dark', c: typeof dark): monaco.editor.IStandaloneThemeData {
  const hex = (value: string) => value.slice(1);
  return {
    base,
    inherit: true,
    rules: [
      { token: '', foreground: hex(c.fg) },
      { token: 'comment', foreground: hex(c.comment), fontStyle: 'italic' },
      { token: 'string', foreground: hex(c.string) },
      { token: 'keyword', foreground: hex(c.keyword) },
      { token: 'type', foreground: hex(c.type) },
      { token: 'type.identifier', foreground: hex(c.type) },
      { token: 'number', foreground: hex(c.number) },
      { token: 'delimiter', foreground: hex(c.n800) },
      { token: 'regexp', foreground: hex(c.string) },
    ],
    colors: {
      'editor.background': c.bg,
      'editor.foreground': c.fg,
      'editorGutter.background': c.bg,
      'editorLineNumber.foreground': c.n600,
      'editorLineNumber.activeForeground': c.n900,
      'editor.lineHighlightBackground': c.line,
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': c.sel,
      'editor.inactiveSelectionBackground': c.occ,
      'editor.wordHighlightBackground': c.occ,
      'editor.wordHighlightStrongBackground': c.occ,
      'editor.findMatchBackground': c.sel,
      'editor.findMatchHighlightBackground': c.occ,
      'editorCursor.foreground': c.caret,
      'editorIndentGuide.background1': c.divider,
      'editorIndentGuide.activeBackground1': c.n500,
      'editorWhitespace.foreground': c.divider,
      'editorBracketMatch.border': c.accent,
      'editorBracketMatch.background': c.occ,
      // Tasarımda parantezler düz renkte: çift renklendirme açık kalsa bile ayraç rengi kullanılır.
      ...Object.fromEntries(
        [1, 2, 3, 4, 5, 6].map((level) => [
          `editorBracketHighlight.foreground${String(level)}`,
          c.n800,
        ]),
      ),
      'editorBracketHighlight.unexpectedBracket.foreground': c.err,
      'editorError.foreground': c.err,
      'editorWarning.foreground': c.warn,
      'editorInfo.foreground': c.accent,
      'editorOverviewRuler.border': '#00000000',
      'editorOverviewRuler.errorForeground': c.err,
      'editorOverviewRuler.warningForeground': c.warn,
      'editorWidget.background': c.bg,
      'editorWidget.foreground': c.fg,
      'editorWidget.border': c.n500,
      'editorHoverWidget.background': c.bg,
      'editorHoverWidget.border': c.n500,
      'editorSuggestWidget.background': c.bg,
      'editorSuggestWidget.border': c.n500,
      'editorSuggestWidget.selectedBackground': c.a200,
      'editorSuggestWidget.highlightForeground': c.a800,
      'editorSuggestWidget.focusHighlightForeground': c.a800,
      'list.activeSelectionBackground': c.a200,
      'list.activeSelectionForeground': c.fg,
      'list.inactiveSelectionBackground': c.a100,
      'list.hoverBackground': c.a100,
      'list.highlightForeground': c.a800,
      'list.focusOutline': c.accent,
      'peekView.border': c.accent,
      'peekViewTitle.background': c.panel,
      'peekViewTitleLabel.foreground': c.fg,
      'peekViewTitleDescription.foreground': c.n600,
      'peekViewEditor.background': c.panel,
      'peekViewResult.background': c.panel,
      'peekViewEditorGutter.background': c.panel,
      'peekViewResult.selectionBackground': c.a200,
      'peekViewEditor.matchHighlightBackground': c.sel,
      'peekViewResult.matchHighlightBackground': c.sel,
      'input.background': c.bg,
      'input.border': c.n500,
      'input.foreground': c.fg,
      'inputOption.activeBorder': c.accent,
      focusBorder: c.accent,
      'minimap.background': c.bg,
      'minimapSlider.background': `${c.fg}17`,
      'minimap.errorHighlight': c.err,
      'minimap.warningHighlight': c.warn,
      'scrollbarSlider.background': `${c.n500}66`,
      'scrollbarSlider.hoverBackground': `${c.n500}99`,
      'scrollbarSlider.activeBackground': `${c.n500}cc`,
      'widget.shadow': '#00000066',
      'editorGutter.foldingControlForeground': c.n600,
    },
  };
}

monaco.editor.defineTheme('v3-dark', theme('vs-dark', dark));
monaco.editor.defineTheme('v3-light', theme('vs', light));

export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export interface Diagnostic {
  path: string;
  line: number;
  col: number;
  endCol: number;
  message: string;
  code: string;
  severity: 'error' | 'warning';
}
export interface CursorInfo {
  line: number;
  col: number;
  cursors: number;
  selected: number;
  startLine: number;
  endLine: number;
  hasSelection: boolean;
}
export interface Frame {
  from: number;
  to: number;
  label: string;
  proposed: boolean;
}
export interface Decorations {
  frames: Frame[];
  breakpoints: number[];
  exec: number;
  git: Record<number, 'add' | 'mod' | 'del'>;
  highlight: [number, number] | null;
}
export interface EditorOptions {
  fontSize: number;
  minimap: boolean;
  guides: boolean;
  tabSize: number;
  complete: boolean;
  ghost: boolean;
  sr: boolean;
}

interface Callbacks {
  onBuffer(path: string, text: string, local: boolean): void;
  onCursor(group: number): void;
  onFocus(group: number): void;
  onGlyph(group: number, path: string, line: number): void;
  onFrame(group: number, path: string): void;
  onContextMenu(group: number, x: number, y: number): void;
  onMarkers(): void;
  onKey(group: number, event: KeyboardEvent): boolean;
}

interface Group {
  editor: monaco.editor.IStandaloneCodeEditor;
  /** Önerilen/uygulanan çerçeveler: tasarımdaki gibi kod alanının üstünde mutlak konumlu kutular. */
  frameLayer: HTMLElement;
  frames: Frame[];
  path: string | null;
  snapshot: boolean;
  decorations: monaco.editor.IEditorDecorationsCollection;
  zone: { id: string; node: HTMLElement; after: number; height: number } | null;
  views: Map<string, monaco.editor.ICodeEditorViewState | null>;
}

/** Yerel klasör modelleri deneme projesinden ayrı bir ad alanında tutulur (aynı yol iki yerde olabilir). */
const LOCAL_SPACE = '__yerel/';
let space = '';
const liveUri = (path: string) => monaco.Uri.from({ scheme: 'file', path: `/${space}${path}` });
const snapUri = (path: string) => monaco.Uri.from({ scheme: 'file', path: `/__gecmis/${path}` });
/** Kayıtlı içeriğin kopyaları: doğrulama komutları taslakları değil kaydedilmiş hâli denetler. */
const SAVED_SPACE = '__kayitli/';
const savedUri = (path: string) =>
  monaco.Uri.from({ scheme: 'file', path: `/${SAVED_SPACE}${path}` });
const languageOf = (path: string) =>
  /\.[mc]?tsx?$/i.test(path)
    ? 'typescript'
    : /\.[mc]?jsx?$/i.test(path)
      ? 'javascript'
      : /\.md$/i.test(path)
        ? 'markdown'
        : 'plaintext';

const turkish: Record<string, (message: string) => string> = {
  '2741': (message) =>
    message.replace(
      /^Property '(.+?)' is missing in type '(.+)' but required in type '(.+?)'\.$/,
      '‘$1’ özelliği ‘$2’ türünde eksik ancak ‘$3’ türünde gerekli.',
    ),
  '2339': (message) =>
    message.replace(
      /^Property '(.+?)' does not exist on type '(.+?)'\.$/,
      '‘$1’ özelliği ‘$2’ türünde yok.',
    ),
  '2353': (message) =>
    message.replace(
      /^Object literal may only specify known properties, and '(.+?)' does not exist in type '(.+?)'\.$/,
      'Nesne sabit değeri yalnızca bilinen özellikleri belirtebilir; ‘$1’ ‘$2’ türünde yok.',
    ),
  '2304': (message) => message.replace(/^Cannot find name '(.+?)'\.$/, '‘$1’ adı bulunamadı.'),
  '6133': (message) =>
    message.replace(
      /^'(.+?)' is declared but its value is never read\.$/,
      '‘$1’ tanımlandı ama değeri hiç okunmuyor.',
    ),
  '6192': () => 'İçe aktarımların hiçbiri kullanılmıyor.',
  '2322': (message) =>
    message.replace(
      /^Type '(.+?)' is not assignable to type '(.+?)'\.$/,
      '‘$1’ türü ‘$2’ türüne atanamaz.',
    ),
  '2345': (message) =>
    message.replace(
      /^Argument of type '(.+?)' is not assignable to parameter of type '(.+?)'\.$/,
      '‘$1’ türündeki argüman ‘$2’ türündeki parametreye atanamaz.',
    ),
  '1005': (message) => message.replace(/^'(.+?)' expected\.$/, '‘$1’ bekleniyor.'),
  '1128': () => 'Bildirim ya da ifade bekleniyor.',
  '2307': (message) =>
    message.replace(
      /^Cannot find module '(.+?)' or its corresponding type declarations\.$/,
      '‘$1’ modülü bulunamıyor.',
    ),
  '2305': (message) =>
    message.replace(
      /^Module '"?(.+?)"?' has no exported member '(.+?)'\.$/,
      '‘$1’ modülünde dışa aktarılan ‘$2’ üyesi yok.',
    ),
  '2552': (message) =>
    message.replace(
      /^Cannot find name '(.+?)'\. Did you mean '(.+?)'\?$/,
      '‘$1’ adı bulunamadı. ‘$2’ mi demek istedin?',
    ),
  '18047': (message) => message.replace(/^'(.+?)' is possibly 'null'\.$/, '‘$1’ null olabilir.'),
};

export interface Editors {
  mount(index: number, host: HTMLElement): void;
  has(index: number): boolean;
  syncBuffers(buffers: Record<string, string>): void;
  /** Canlı modelleri yerel klasör ya da deneme projesi ad alanına geçirir. */
  setSpace(local: boolean): void;
  /** Önceki yerel klasörün modellerini atar (yeni klasör açılırken). */
  dropLocal(): void;
  /** Kayıtlı içeriği ayrı modellerde tutar; null bu modelleri atar. */
  syncSaved(files: Readonly<Record<string, string>> | null): void;
  show(
    index: number,
    path: string | null,
    mode: { readOnly: boolean; snapshot: Readonly<Record<string, string>> | null },
  ): void;
  decorate(index: number, decorations: Decorations): void;
  zone(index: number, after: number, height: number, node: HTMLElement | null): void;
  setTheme(isLight: boolean): void;
  setOptions(next: EditorOptions, minimapFor: (index: number) => boolean): void;
  diagnostics(): Diagnostic[];
  /** Kayıtlı içeriğin tanıları; taslaklardaki değişiklikler bunları etkilemez. */
  savedDiagnostics(): Diagnostic[];
  cursor(index: number): CursorInfo | null;
  select(index: number, line: number, col: number, endLine: number, endCol: number): void;
  reveal(index: number, line: number, col?: number, length?: number, focus?: boolean): void;
  focus(index: number): void;
  hasFocus(index: number): boolean;
  run(index: number, action: string): void;
  layout(): void;
}

const SCRIPT = /\.[mc]?[jt]sx?$/;

/** Bir model ad alanındaki hata ve uyarılar; yol, ad alanı öneki olmadan döner. */
function collectDiagnostics(prefix: string, keep: (path: string) => boolean): Diagnostic[] {
  return monaco.editor
    .getModelMarkers({})
    .filter(
      (marker) =>
        marker.resource.scheme === 'file' &&
        keep(marker.resource.path) &&
        (marker.severity === monaco.MarkerSeverity.Error ||
          marker.severity === monaco.MarkerSeverity.Warning),
    )
    .map((marker) => {
      const code = typeof marker.code === 'object' ? marker.code.value : (marker.code ?? '');
      return {
        path: marker.resource.path.slice(1 + prefix.length),
        line: marker.startLineNumber,
        col: marker.startColumn,
        endCol: marker.endColumn,
        message: turkish[code]?.(marker.message) ?? marker.message,
        code: code ? `TS${code}` : '',
        severity:
          marker.severity === monaco.MarkerSeverity.Error
            ? ('error' as const)
            : ('warning' as const),
      };
    })
    .sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line || a.col - b.col);
}

export function createEditors(callbacks: Callbacks): Editors {
  const savedText = new Map<string, string>();
  const groups: (Group | undefined)[] = [];
  let updating = false;
  let options: EditorOptions = {
    fontSize: 13,
    minimap: true,
    guides: true,
    tabSize: 2,
    complete: true,
    ghost: true,
    sr: false,
  };

  const editorOptions = (minimap = options.minimap): monaco.editor.IEditorOptions => ({
    fontFamily: MONO,
    fontSize: options.fontSize,
    lineHeight: Math.round(options.fontSize * 1.54),
    fontLigatures: false,
    minimap: {
      enabled: minimap,
      renderCharacters: false,
      maxColumn: 56,
      showSlider: 'always',
      scale: 1,
    },
    guides: { indentation: options.guides, bracketPairs: false },
    bracketPairColorization: { enabled: false },
    quickSuggestions: options.complete ? { other: true, comments: false, strings: false } : false,
    suggestOnTriggerCharacters: options.complete,
    inlineSuggest: { enabled: options.ghost },
    accessibilitySupport: options.sr ? 'on' : 'auto',
  });

  function model(path: string, text: string, snapshot = false): monaco.editor.ITextModel {
    const uri = snapshot ? snapUri(path) : liveUri(path);
    const existing = monaco.editor.getModel(uri);
    if (existing) {
      if (existing.getValue() !== text) {
        updating = true;
        try {
          existing.setValue(text);
        } finally {
          updating = false;
        }
      }
      return existing;
    }
    const created = monaco.editor.createModel(text, languageOf(path), uri);
    created.updateOptions({ tabSize: options.tabSize, insertSpaces: true });
    const local = space === LOCAL_SPACE;
    if (!snapshot)
      created.onDidChangeContent(() => {
        if (!updating) callbacks.onBuffer(path, created.getValue(), local);
      });
    return created;
  }

  function renderFrames(group: Group, frames: Frame[]): void {
    const same =
      frames.length === group.frames.length &&
      frames.every((frame, i) => {
        const old = group.frames[i];
        return (
          old?.from === frame.from &&
          old.to === frame.to &&
          old.label === frame.label &&
          old.proposed === frame.proposed
        );
      });
    group.frames = frames;
    if (!same) {
      group.frameLayer.replaceChildren(
        ...frames.map((frame) => {
          const box = document.createElement('div');
          box.className = `v3-frame-box blueprint ${frame.proposed ? 'proposed' : 'applied'}`;
          if (frame.proposed) {
            for (const corner of ['tl', 'tr', 'bl', 'br']) {
              const mark = document.createElement('i');
              mark.className = `corner ${corner}`;
              mark.setAttribute('aria-hidden', 'true');
              box.append(mark);
            }
          }
          const tag = document.createElement('span');
          tag.className = 'v3-frame-tag';
          const text = document.createElement('span');
          text.textContent = frame.label;
          tag.append(text);
          if (frame.proposed) {
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'btn btn-ghost';
            open.dataset.frameOpen = '';
            open.textContent = 'Farkı aç';
            tag.append(open);
          }
          box.append(tag);
          return box;
        }),
      );
    }
    placeFrames(group);
  }

  function placeFrames(group: Group): void {
    const { editor, frameLayer, frames } = group;
    const model = editor.getModel();
    const info = editor.getLayoutInfo();
    const left = info.contentLeft;
    frameLayer.style.left = `${String(left)}px`;
    frameLayer.style.width = `${String(info.contentWidth)}px`;
    frameLayer.style.height = `${String(info.height)}px`;
    if (!model) return;
    const count = model.getLineCount();
    const clamp = (line: number): number => Math.max(1, Math.min(count, line));
    const lineHeight = editor.getOption(monaco.editor.EditorOption.lineHeight);
    const scrollTop = editor.getScrollTop();
    frames.forEach((frame, i) => {
      const box = frameLayer.children[i];
      if (!(box instanceof HTMLElement)) return;
      const top = editor.getTopForLineNumber(clamp(frame.from)) - scrollTop;
      const bottom = editor.getTopForLineNumber(clamp(frame.to)) + lineHeight - scrollTop;
      box.style.top = `${String(top)}px`;
      box.style.height = `${String(Math.max(lineHeight, bottom - top))}px`;
    });
  }

  function mount(index: number, host: HTMLElement): void {
    if (groups[index]) return;
    const editor = monaco.editor.create(host, {
      model: null,
      theme: document.documentElement.dataset.theme === 'light' ? 'v3-light' : 'v3-dark',
      automaticLayout: true,
      ariaLabel: 'Kod düzenleyicisi',
      lineNumbersMinChars: 3,
      glyphMargin: true,
      folding: true,
      showFoldingControls: 'mouseover',
      lineDecorationsWidth: 10,
      scrollBeyondLastLine: false,
      renderLineHighlight: 'line',
      overviewRulerLanes: 2,
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      padding: { top: 6, bottom: 6 },
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
      stickyScroll: { enabled: false },
      contextmenu: false,
      fixedOverflowWidgets: true,
      cursorBlinking: 'solid',
      roundedSelection: false,
      occurrencesHighlight: 'singleFile',
      matchBrackets: 'always',
      detectIndentation: false,
      ...editorOptions(),
    });
    const frameLayer = document.createElement('div');
    frameLayer.className = 'v3-frames';
    const group: Group = {
      editor,
      frameLayer,
      frames: [],
      path: null,
      snapshot: false,
      decorations: editor.createDecorationsCollection(),
      zone: null,
      views: new Map(),
    };
    groups[index] = group;
    editor.addOverlayWidget({
      getId: () => `v3.frames.${String(index)}`,
      getDomNode: () => frameLayer,
      getPosition: () => null,
    });
    const place = (): void => {
      placeFrames(group);
    };
    editor.onDidScrollChange(place);
    editor.onDidLayoutChange(place);
    editor.onDidContentSizeChange(place);
    frameLayer.addEventListener('mousedown', (event) => {
      if (event.target instanceof Element && event.target.closest('[data-frame-open]'))
        event.stopPropagation();
    });
    frameLayer.addEventListener('click', (event) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest('[data-frame-open]') ||
        !group.path
      )
        return;
      event.preventDefault();
      callbacks.onFrame(index, group.path);
    });
    editor.onDidChangeCursorSelection(() => {
      if (!updating) callbacks.onCursor(index);
    });
    editor.onDidFocusEditorText(() => {
      callbacks.onFocus(index);
    });
    editor.onMouseDown((event) => {
      const target = event.target;
      if (
        target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN &&
        group.path &&
        !group.snapshot
      ) {
        callbacks.onGlyph(index, group.path, target.position.lineNumber);
      }
    });
    editor.onContextMenu((event) => {
      event.event.preventDefault();
      callbacks.onContextMenu(index, event.event.posx, event.event.posy);
    });
    editor.onKeyDown((event) => {
      if (callbacks.onKey(index, event.browserEvent)) {
        event.preventDefault();
        event.stopPropagation();
      }
    });
  }

  monaco.editor.onDidChangeMarkers(() => {
    callbacks.onMarkers();
  });

  return {
    mount,
    has: (index: number) => !!groups[index],
    syncBuffers(buffers: Record<string, string>): void {
      for (const [path, text] of Object.entries(buffers)) model(path, text);
    },
    setSpace(local: boolean): void {
      space = local ? LOCAL_SPACE : '';
    },
    dropLocal(): void {
      for (const live of monaco.editor.getModels())
        if (live.uri.path.startsWith(`/${LOCAL_SPACE}`)) live.dispose();
    },
    show(
      index: number,
      path: string | null,
      mode: { readOnly: boolean; snapshot: Readonly<Record<string, string>> | null },
    ): void {
      const group = groups[index];
      if (!group) return;
      const snapshot = !!mode.snapshot && !!path;
      const next = !path
        ? null
        : mode.snapshot
          ? model(path, mode.snapshot[path] ?? '', true)
          : monaco.editor.getModel(liveUri(path));
      const current = group.editor.getModel();
      if (current !== next) {
        if (current && group.path && !group.snapshot)
          group.views.set(group.path, group.editor.saveViewState());
        updating = true;
        try {
          group.editor.setModel(next);
          const view = path && !snapshot ? group.views.get(path) : null;
          if (view) group.editor.restoreViewState(view);
        } finally {
          updating = false;
        }
      }
      group.path = path;
      group.snapshot = snapshot;
      const label = !path
        ? 'Dosya seçilmedi'
        : `${path} · ${mode.readOnly ? 'salt okunur' : 'kod düzenleyicisi'}`;
      group.editor.updateOptions({
        readOnly: mode.readOnly,
        ariaLabel: label,
        readOnlyMessage: {
          value: snapshot
            ? 'Geçmiş görüntüsü salt okunur. Canlıya dön.'
            : 'Korumalı dosya · salt okunur.',
        },
      });
    },
    decorate(index: number, decorations: Decorations): void {
      const group = groups[index];
      const target = group?.editor.getModel();
      if (!group || !target) return;
      const count = target.getLineCount();
      const clamp = (line: number) => Math.max(1, Math.min(count, line));
      const list: monaco.editor.IModelDeltaDecoration[] = [];
      renderFrames(group, decorations.frames);
      for (const line of decorations.breakpoints) {
        if (line < 1 || line > count) continue;
        list.push({
          range: new monaco.Range(line, 1, line, 1),
          options: {
            glyphMarginClassName: 'v3-bp',
            glyphMarginHoverMessage: { value: 'Kesme noktası · F9' },
          },
        });
      }
      if (decorations.exec >= 1 && decorations.exec <= count) {
        list.push({
          range: new monaco.Range(decorations.exec, 1, decorations.exec, 1),
          options: {
            isWholeLine: true,
            className: 'v3-exec-line',
            glyphMarginClassName: 'v3-exec',
          },
        });
      }
      for (const [line, kind] of Object.entries(decorations.git)) {
        const number = Number(line) + 1;
        if (number < 1 || number > count) continue;
        list.push({
          range: new monaco.Range(number, 1, number, 1),
          options: { linesDecorationsClassName: `v3-git ${kind}` },
        });
      }
      if (decorations.highlight) {
        list.push({
          range: new monaco.Range(
            clamp(decorations.highlight[0]),
            1,
            clamp(decorations.highlight[1]),
            1,
          ),
          options: { isWholeLine: true, className: 'v3-source-line' },
        });
      }
      group.decorations.set(list);
    },
    zone(index: number, after: number, height: number, node: HTMLElement | null): void {
      const group = groups[index];
      if (!group) return;
      if (
        group.zone &&
        node &&
        group.zone.node === node &&
        group.zone.after === after &&
        group.zone.height === height
      )
        return;
      if (!group.zone && !node) return;
      group.editor.changeViewZones((accessor) => {
        if (group.zone) accessor.removeZone(group.zone.id);
        group.zone = null;
        if (node)
          group.zone = {
            id: accessor.addZone({ afterLineNumber: after, heightInPx: height, domNode: node }),
            node,
            after,
            height,
          };
      });
      // Monaco görünüm bölgelerini ekran okuyucudan gizler; satır içi istek formu burada yaşadığı için görünür kılınır.
      for (const part of group.editor.getDomNode()?.querySelectorAll('.view-zones') ?? []) {
        part.removeAttribute('aria-hidden');
        part.removeAttribute('role');
      }
    },
    setTheme(isLight: boolean): void {
      monaco.editor.setTheme(isLight ? 'v3-light' : 'v3-dark');
    },
    setOptions(next: EditorOptions, minimapFor: (index: number) => boolean): void {
      options = next;
      for (const [index, group] of groups.entries())
        group?.editor.updateOptions(editorOptions(options.minimap && minimapFor(index)));
      for (const live of monaco.editor.getModels())
        live.updateOptions({ tabSize: options.tabSize, insertSpaces: true });
    },
    syncSaved(files: Readonly<Record<string, string>> | null): void {
      const next = files ? Object.entries(files).filter(([path]) => SCRIPT.test(path)) : [];
      const keep = new Set(next.map(([path]) => path));
      for (const path of [...savedText.keys()]) {
        if (keep.has(path)) continue;
        monaco.editor.getModel(savedUri(path))?.dispose();
        savedText.delete(path);
      }
      for (const [path, text] of next) {
        if (savedText.get(path) === text) continue;
        const existing = monaco.editor.getModel(savedUri(path));
        if (existing) existing.setValue(text);
        else monaco.editor.createModel(text, languageOf(path), savedUri(path));
        savedText.set(path, text);
      }
    },
    diagnostics(): Diagnostic[] {
      return collectDiagnostics(
        space,
        (path) =>
          !path.startsWith('/__gecmis/') &&
          !path.startsWith(`/${SAVED_SPACE}`) &&
          path.startsWith(`/${LOCAL_SPACE}`) === (space === LOCAL_SPACE),
      );
    },
    savedDiagnostics(): Diagnostic[] {
      return collectDiagnostics(SAVED_SPACE, (path) => path.startsWith(`/${SAVED_SPACE}`));
    },
    cursor(index: number): CursorInfo | null {
      const editor = groups[index]?.editor;
      const selections = editor?.getSelections();
      const target = editor?.getModel();
      if (!editor || !selections?.length || !target) return null;
      const primary = selections.at(-1);
      if (!primary) return null;
      const selected = selections.reduce(
        (sum, selection) => sum + target.getValueInRange(selection).length,
        0,
      );
      const endLine =
        primary.endColumn === 1 && primary.endLineNumber > primary.startLineNumber
          ? primary.endLineNumber - 1
          : primary.endLineNumber;
      return {
        line: primary.positionLineNumber,
        col: primary.positionColumn,
        cursors: selections.length,
        selected,
        startLine: primary.startLineNumber,
        endLine,
        hasSelection: !primary.isEmpty(),
      };
    },
    select(index: number, line: number, col: number, endLine: number, endCol: number): void {
      const editor = groups[index]?.editor;
      if (!editor?.getModel()) return;
      updating = true;
      try {
        editor.setSelection(new monaco.Selection(line, col, endLine, endCol));
      } finally {
        updating = false;
      }
    },
    reveal(index: number, line: number, col = 1, length = 0, focus = true): void {
      const editor = groups[index]?.editor;
      if (!editor?.getModel()) return;
      updating = true;
      try {
        editor.setSelection(new monaco.Selection(line, col, line, col + length));
        editor.revealLineInCenterIfOutsideViewport(line);
      } finally {
        updating = false;
      }
      if (focus) editor.focus();
      callbacks.onCursor(index);
    },
    focus(index: number): void {
      groups[index]?.editor.focus();
    },
    hasFocus(index: number): boolean {
      return !!groups[index]?.editor.hasTextFocus();
    },
    run(index: number, action: string): void {
      const editor = groups[index]?.editor;
      if (!editor?.getModel()) return;
      editor.focus();
      const known = editor.getAction(action);
      if (known) void known.run();
      else editor.trigger('menu', action, null);
    },
    layout(): void {
      for (const group of groups) group?.editor.layout();
    },
  };
}
