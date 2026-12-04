import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/600.css';
import '../v3.css';
import mark from '../public/mark.svg?url';

import {
  answer,
  documentationRequest,
  exampleRequest,
  exportsIndex,
  isProtected,
  MILE,
  modelLabels,
  name,
  ORDER,
  paths,
  runTests,
  search,
  WORKSET_LIMIT,
  Workspace,
  type Answer,
  type Diag,
  type DebugStep,
  type Pin,
  type Stage,
  type Task,
  type TestResult,
  type UndoConflict,
} from './engine';
import { createEditors, type CursorInfo, type EditorOptions, type Editors } from './monaco';
import { editorFrames } from './decorations';
import {
  CMDS,
  chord,
  MENUS,
  MONACO_ACTIONS,
  mentionItems,
  paletteItems,
  type PaletteItem,
} from './palette';
import {
  overlayView,
  panelView,
  railView,
  sideView,
  statusView,
  titleView,
} from './workspace-views';
import { barsView, groupHeadView, inlineZone, specialView } from './views';
import { agentView, EXT, STEPS, type StepEvent } from './agent-views';
import { Desktop, desktopApi, SETUP_COPY, workspaceError } from './desktop';
import type { Sheet } from './desktop-views';
import { freshVision, RISK_FILES, type VisionCard, type VisionState } from './vision';
import type { AgentIdeApi, IpcResult, SetupSummary } from '../../src/shared/ipc-contract';

// ---------------------------------------------------------------- arayüz durumu
type Rail = 'files' | 'search' | 'scm' | 'test' | 'debug';
type PanelTab = 'problems' | 'terminal' | 'debug';
type AgentTab = 'tasks' | 'ask' | 'time';
interface AskOption {
  label: string;
  primary?: boolean;
  run?: () => void;
}
interface MenuItem {
  label: string;
  key: string;
  checked: boolean | null;
  run: () => void;
}
interface CtxItem {
  label: string;
  key: string;
  rule?: boolean;
  run: () => void;
}

export interface UI {
  groups: { tabs: string[]; active: string | null }[];
  fg: number;
  side: boolean;
  agentOpen: boolean;
  drawer: 'side' | 'agent' | null;
  rail: Rail;
  panel: { open: boolean; tab: PanelTab };
  agentTab: AgentTab;
  collapsed: Record<string, boolean>;
  outlineOpen: boolean;
  search: { q: string; rep: string; cs: boolean; word: boolean; regex: boolean; showRep: boolean };
  menu: { id: string; left: number; top: number } | null;
  ctx: { gi: number; x: number; y: number } | null;
  palette: { q: string; i: number; fileOnly: boolean } | null;
  snap: { id: string; frame: number } | null;
  conflict: { id: string; list: UndoConflict[] } | null;
  full: { path: string; gi: number; hl: [number, number] | null } | null;
  ask: { slot: 'main' | 'agent'; text: string; opts: AskOption[] } | null;
  inline: {
    gi: number;
    path: string;
    sl: number;
    el: number;
    stage: 'ask' | 'prop';
    text: string;
    msg: string;
    task?: string;
  } | null;
  reqText: string;
  pins: Pin[];
  mention: { q: string; i: number } | null;
  gate: { text: string; btn?: string; kind?: 'live' | 'pause' } | null;
  qa: Answer[];
  qaText: string;
  diffMode: 'split' | 'unified' | null;
  settings: EditorOptions;
  keymap: Record<string, string>;
  keyFilter: string;
  rec: string | null;
  recMsg: string;
  tut: {
    phase: 'idle' | 'active' | 'paused' | 'finished';
    idx: number;
    done: boolean;
    why: boolean;
    hints: boolean;
  };
  ex: { kind: keyof typeof EXT; stage: number; done: boolean } | null;
  demo: number;
  live: string;
  highlight: { path: string; from: number; to: number } | null;
  vision: VisionState;
}

function fresh(): UI {
  return {
    groups: [{ tabs: [], active: null }],
    fg: 0,
    side: true,
    agentOpen: true,
    drawer: null,
    rail: 'files',
    panel: { open: true, tab: 'problems' },
    agentTab: 'tasks',
    collapsed: {},
    outlineOpen: true,
    search: { q: '', rep: '', cs: false, word: false, regex: false, showRep: false },
    menu: null,
    ctx: null,
    palette: null,
    snap: null,
    conflict: null,
    full: null,
    ask: null,
    inline: null,
    reqText: '',
    pins: [],
    mention: null,
    gate: null,
    qa: [],
    qaText: '',
    diffMode: null,
    settings: {
      fontSize: 13,
      minimap: true,
      guides: true,
      tabSize: 2,
      complete: true,
      ghost: true,
      sr: false,
    },
    keymap: {},
    keyFilter: '',
    rec: null,
    recMsg: '',
    tut: { phase: 'idle', idx: 0, done: false, why: false, hints: true },
    ex: null,
    demo: 1,
    live: '',
    highlight: null,
    vision: freshVision(),
  };
}

const STATES = [
  'Açılış',
  'Düzenleme ve kaydetme',
  'Engelli diff',
  'Onay sonrası uygulama',
  'Geri alma çakışması',
  'Satır içi istek',
  'Hata ayıklama',
  'Kaynak denetimi',
];
/** Yalnızca masaüstünde, yalnızca yerel klasörde ve yalnızca deneme projesinde çalışan komutlar. */
const DESKTOP_ONLY = new Set(['openFolder', 'setup']);
const LOCAL_ONLY = new Set(['reloadFile', 'practice']);
const PRACTICE_ONLY = new Set([
  'find',
  'replace',
  'symbolFile',
  'agentLine',
  'viewScm',
  'viewTest',
  'viewDebug',
  'inline',
  'ask',
  'approve',
  'apply',
  'stageAll',
  'showPlan',
  'showDiff',
  'showChecks',
  'showHistory',
  'vision',
  'dbgStart',
  'dbgOver',
  'dbgInto',
  'dbgOut',
  'dbgStop',
  'bp',
  'runTests',
  'tsc',
]);
const PRACTICE = '// İlk görev notu';
const TOGGLE_LABEL: Record<string, string> = {
  minimap: 'Minimap',
  guides: 'Girinti kılavuzları',
  complete: 'Otomatik tamamlama',
  ghost: 'Satır içi öneriler',
  sr: 'Ekran okuyucu modu',
};
/** Monaco'nun kendi bağının farklı bir eylem yaptığı editör komutları. */
const REMAP = new Set(['hover']);

const sessionWithExp = (text: string) =>
  text.replace('  token: string;\n}', '  token: string;\n  expiresAt: Date;\n}');
const loginWithExp = (text: string) =>
  text
    .replace(
      "import { createToken } from './token';",
      "import { createToken, SESSION_TTL_MS } from './token';",
    )
    .replace(
      '  return { userId: user.id, token };',
      '  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);\n  return { userId: user.id, token, expiresAt };',
    );

// ---------------------------------------------------------------- DOM eşitleme
/** Yeni HTML'i mevcut düğümlere indeks sırasıyla işler; odak, kaydırma ve giriş değerleri korunur. */
function morph(from: Element, to: Element, scroll: Map<string, number>): void {
  const oldKey = from.getAttribute('data-scroll');
  const newKey = to.getAttribute('data-scroll');
  if (oldKey !== null && oldKey !== newKey) scroll.set(oldKey, from.scrollTop);
  for (const attr of [...from.attributes])
    if (!to.hasAttribute(attr.name)) from.removeAttribute(attr.name);
  for (const attr of [...to.attributes])
    if (from.getAttribute(attr.name) !== attr.value) from.setAttribute(attr.name, attr.value);
  if (from instanceof HTMLInputElement) {
    if (from.type === 'checkbox' || from.type === 'radio')
      from.checked = to.hasAttribute('checked');
    else if (!to.hasAttribute('data-keep')) {
      const value = to.getAttribute('value') ?? '';
      if (from.value !== value) from.value = value;
    }
    return;
  }
  if (from instanceof HTMLTextAreaElement) {
    const value = to.textContent;
    if (from.value !== value) from.value = value;
    return;
  }
  const a = from.childNodes;
  const b = to.childNodes;
  for (let i = 0; i < b.length; i++) {
    const next = b[i];
    if (!next) break;
    const prev = a[i];
    if (!prev) from.appendChild(next.cloneNode(true));
    else if (
      prev.nodeType !== next.nodeType ||
      (prev instanceof Element && prev.tagName !== (next as Element).tagName)
    )
      from.replaceChild(next.cloneNode(true), prev);
    else if (prev instanceof Element) morph(prev, next as Element, scroll);
    else if (prev.nodeValue !== next.nodeValue) prev.nodeValue = next.nodeValue;
  }
  while (a.length > b.length && from.lastChild) from.removeChild(from.lastChild);
  if (newKey !== null && oldKey !== newKey) from.scrollTop = scroll.get(newKey) ?? 0;
}

function parse(html: string): Element {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild ?? document.createElement('div');
}

const SKELETON = `<div data-root data-screen-label="Agentic IDE v3" style="position:relative;width:100%;height:100vh;overflow:hidden;background:var(--color-bg);color:var(--color-text);font-family:var(--font-body);font-size:13px;line-height:1.45">
<div data-live aria-live="polite" class="sr-only"></div>
<div data-grid style="display:grid;height:100%">
<header data-region="title"></header>
<div data-body style="position:relative;min-height:0;display:grid">
<nav data-region="rail"></nav>
<aside data-region="side"></aside>
<div data-main style="display:flex;flex-direction:column;min-width:0;min-height:0">
<div data-region="bars"></div>
<div style="flex:1;min-height:0;display:flex">${[0, 1].map((gi) => `<section data-group="${gi}" aria-label="Editör grubu ${gi + 1}" style="flex:1 1 0;min-width:0;display:none;flex-direction:column;background:var(--color-bg)"><div data-region="gh${gi}"></div><div style="position:relative;flex:1;min-height:0"><div data-monaco="${gi}" style="position:absolute;inset:0"></div><div data-region="gs${gi}"></div></div></section>`).join('')}</div>
<section data-region="panel"></section>
</div>
<aside data-region="agent"></aside>
<div data-scrim role="presentation" data-act="close-drawer" style="display:none;position:absolute;inset:0;z-index:7;background:color-mix(in srgb,var(--color-bg) 55%,transparent)"></div>
</div>
<footer data-region="status"></footer>
</div>
<div data-region="overlay"></div>
</div>`;

interface Layout {
  W: number;
  H: number;
  narrow: boolean;
  short: boolean;
  railW: number;
  titleH: number;
  statusH: number;
  bodyH: number;
}

// ---------------------------------------------------------------- denetleyici
export class App {
  ws = new Workspace();
  ui: UI = fresh();
  L: Layout = this.layout();
  readonly markUrl = mark;
  readonly editors: Editors;
  /** Masaüstü köprüsü (Electron preload); tarayıcı demosunda null. */
  readonly desktop: Desktop | null;
  mode: 'practice' | 'local' = 'practice';
  sheet: Sheet | null = null;
  /** Etkin olmayan kipin arayüz durumu: deneme ↔ yerel klasör. */
  private parked: UI | null = null;
  private readonly root: HTMLElement;
  private readonly scroll = new Map<string, number>();
  private readonly regions = new Map<string, string>();
  private readonly zones: HTMLElement[] = [];
  private readonly reveals = new Map<
    number,
    { line: number; col: number; len: number; focus: boolean }
  >();
  private readonly selects = new Map<number, [number, number, number, number]>();
  private readonly decoSig = new Map<number, string>();
  private diags: Diag[] = [];
  private focusSel: string | null = null;
  private focusTries = 0;
  private focusEditor: number | null = null;
  private opener: Element | null = null;
  private askSel: { path: string; from: number; to: number } | null = null;
  private termScroll = false;
  private qaScroll = false;
  private queued = 0;
  private optionsSig = '';

  constructor(host: HTMLElement) {
    host.innerHTML = SKELETON;
    const root = host.querySelector<HTMLElement>('[data-root]');
    if (!root) throw new Error('Uygulama kökü bulunamadı.');
    this.root = root;
    const api = desktopApi();
    this.desktop = api ? new Desktop(api) : null;
    this.editors = createEditors({
      onBuffer: (path, text, local) => {
        if (local) {
          const desktop = this.desktop;
          if (this.local && desktop?.native.edit(path, text)) {
            desktop.status = '';
            this.schedule();
          }
          return;
        }
        if (!this.ws.setBuffer(path, text)) return;
        if (this.ui.highlight?.path === path) this.ui.highlight = null;
        this.schedule();
      },
      onCursor: () => {
        this.schedule();
      },
      onFocus: (gi) => {
        if (this.ui.fg !== gi) {
          this.ui.fg = gi;
          this.schedule();
        }
      },
      onGlyph: (_gi, path, line) => {
        this.toggleBp(path, line);
        this.render();
      },
      onFrame: (_gi, path) => {
        this.openDiffAt(path);
        this.render();
      },
      onContextMenu: (gi, x, y) => {
        this.openCtx(gi, x, y);
      },
      onMarkers: () => {
        this.schedule();
      },
      onKey: (gi, event) => this.editorKey(gi, event),
    });
    for (const gi of [0, 1]) {
      const zone = document.createElement('div');
      zone.dataset.zone = String(gi);
      zone.addEventListener('mousedown', (event) => {
        event.stopPropagation();
      });
      zone.addEventListener('keydown', (event) => {
        event.stopPropagation();
        this.zoneKey(gi, event);
      });
      this.zones.push(zone);
    }
    this.root.addEventListener('click', (event) => {
      this.onClick(event);
    });
    this.root.addEventListener('input', (event) => {
      this.onInput(event);
    });
    this.root.addEventListener('mousedown', (event) => {
      this.onMouseDown(event);
    });
    this.root.addEventListener('mouseover', (event) => {
      this.onMouseOver(event);
    });
    window.addEventListener('keydown', (event) => {
      this.onWindowKey(event);
    });
    window.addEventListener('resize', () => {
      this.schedule();
    });
    window.addEventListener('beforeunload', (event) => {
      const native = this.desktop?.native;
      if (native && (native.dirtyPaths().length || native.busy)) event.preventDefault();
    });
    window.setInterval(() => {
      const expired = this.ws.tick();
      expired.forEach(() => {
        this.exEvent('expired');
      });
      if (expired.length || this.ws.tasks.some((task) => task.approval)) this.render();
    }, 1000);
    const params = new URLSearchParams(location.search);
    const state = Number(params.get('durum') ?? 0);
    if (state > 1 && state <= STATES.length) this.loadState(state);
    this.render();
    if (this.desktop) void this.refreshSetup();
  }

  // ---- görünüm sorguları
  get theme(): 'dark' | 'light' {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }
  get guideOn(): boolean {
    const tut = this.ui.tut;
    return tut.phase === 'active' && tut.hints && !tut.done;
  }
  tgt(index: number): boolean {
    return this.guideOn && this.ui.tut.idx === index;
  }
  get counts(): { e: number; w: number } {
    return {
      e: this.diags.filter((diag) => diag.severity === 'error').length,
      w: this.diags.filter((diag) => diag.severity === 'warning').length,
    };
  }
  diagsFor(path: string): Diag[] {
    return this.diags.filter((diag) => diag.path === path);
  }
  /** Doğrulama kayıtlı içeriği denetler; taslak varken tanılar kayıtlı kopyalardan gelir. */
  private savedDiags(): Diag[] {
    return this.ws.dirtyPaths().length ? this.editors.savedDiagnostics() : this.diags;
  }
  mile(stage: Stage): string {
    return MILE[stage];
  }
  /** Yerel klasör kipi etkin mi (yalnızca masaüstünde). */
  get local(): boolean {
    return this.mode === 'local' && !!this.desktop;
  }
  get canReturnLocal(): boolean {
    return !this.local && !!this.desktop?.name && this.parked !== null;
  }
  isFile(key: string | null | undefined): boolean {
    if (!key) return false;
    if (this.local) return !!this.desktop?.isOpen(key);
    return Object.prototype.hasOwnProperty.call(this.ws.files, key);
  }
  /** Etkin kipteki dosya yolları. */
  filePaths(): string[] {
    return this.local ? (this.desktop?.filePaths() ?? []) : [...ORDER];
  }
  /** Editördeki güncel metin (taslak dahil). */
  text(path: string): string {
    return this.local ? (this.desktop?.text(path) ?? '') : this.ws.buffer(path);
  }
  dirty(path: string): boolean {
    return this.local ? !!this.desktop?.dirty(path) : this.ws.dirty(path);
  }
  draftPaths(): string[] {
    return this.local ? (this.desktop?.native.dirtyPaths() ?? []) : this.ws.dirtyPaths();
  }
  fileStateLabel(path: string): string {
    const desktop = this.desktop;
    if (!this.local || !desktop) return this.dirty(path) ? 'Taslak · kaydedilmedi' : 'Kaydedildi';
    const state = desktop.state(path);
    if (state === 'saving') return 'Kaydediliyor…';
    if (state === 'conflict') return 'Disk sürümü değişti';
    if (!desktop.canEdit(path))
      return desktop.mixedEndings(path) ? 'Karışık satır sonu · Salt okunur' : 'Salt okunur';
    return state === 'dirty' ? 'Taslak · kaydedilmedi' : 'Kaydedildi';
  }
  /** Komut bu kipte kullanılabilir mi. */
  cmdOn(id: string): boolean {
    if (DESKTOP_ONLY.has(id)) return !!this.desktop;
    if (LOCAL_ONLY.has(id)) return this.local;
    if (id === 'returnLocal') return this.canReturnLocal;
    return !this.local || !PRACTICE_ONLY.has(id);
  }
  activeFile(gi = this.ui.fg): string | null {
    const key = this.ui.groups[gi]?.active ?? null;
    return key !== null && this.isFile(key) ? key : null;
  }
  workingSet(): string[] {
    return [
      ...new Set(this.ui.groups.flatMap((group) => group.tabs.filter((key) => this.isFile(key)))),
    ];
  }
  focusKey(): string | null {
    return this.ui.groups[this.ui.fg]?.active ?? null;
  }
  cursorInfo(gi = this.ui.fg): CursorInfo | null {
    return this.activeFile(gi) ? this.editors.cursor(gi) : null;
  }
  groupW(): number {
    const { ui, L } = this;
    const main = L.narrow
      ? L.W - L.railW
      : L.W - 44 - (ui.side ? 256 : 0) - (ui.agentOpen ? 368 : 0);
    return Math.floor(main / (L.narrow ? 1 : ui.groups.length));
  }
  lastApplied(): string[] {
    const task = this.ws.tasks
      .slice()
      .reverse()
      .find((entry) => entry.applied && !entry.reverted);
    return task?.applied ? task.applied.changes.map((change) => change.path) : [];
  }
  testList(): TestResult[] {
    return (
      this.ws.testRun?.results ??
      runTests(this.ws.files, this.savedDiags()).map((test) => ({ ...test, notRun: true }))
    );
  }
  keyFor(id: string): string {
    return this.ui.keymap[id] ?? CMDS.find((entry) => entry[0] === id)?.[2] ?? '';
  }
  keyLabel(id: string): string {
    return this.keyFor(id)
      .replace(/\+/g, ' ')
      .replace('ArrowUp', '↑')
      .replace('ArrowDown', '↓')
      .replace('Space', 'Boşluk');
  }
  paletteList(): PaletteItem[] {
    return paletteItems(this);
  }
  mentions(): ReturnType<typeof mentionItems> {
    return this.ui.mention ? mentionItems(this, this.ui.mention.q) : [];
  }
  private get task(): Task | null {
    return this.ws.current;
  }
  private snapFiles(): Readonly<Record<string, string>> | null {
    const snap = this.ui.snap;
    if (!snap || this.local) return null;
    if (snap.id === 'initial') return this.ws.initial;
    const task = this.ws.tasks.find((entry) => entry.id === snap.id);
    return task?.frames[snap.frame]?.files ?? this.ws.files;
  }

  private layout(): Layout {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const narrow = W < 1000;
    const short = H < 600;
    const titleH = short ? 32 : 36;
    const statusH = short ? 22 : 24;
    return {
      W,
      H,
      narrow,
      short,
      railW: narrow ? 40 : 44,
      titleH,
      statusH,
      bodyH: H - titleH - statusH,
    };
  }

  // ---- menüler
  menuSections(): { label: string; items: MenuItem[] }[] {
    const ui = this.ui;
    const item = (
      label: string,
      key: string,
      run: () => void,
      checked: boolean | null = null,
    ): MenuItem => ({ label, key, run, checked });
    const help = () => {
      const tut = ui.tut;
      const guide =
        tut.phase === 'paused'
          ? item('İlk Göreve devam et', `Adım ${tut.idx + 1}/8`, () => {
              this.resumeGuide();
            })
          : tut.phase === 'active'
            ? item('İlk Görev kartına git', `Adım ${tut.idx + 1}/8`, () => {
                this.focusGuide();
              })
            : item('İlk Göreve başla', '8 adım', () => {
                this.askReset(() => {
                  this.beginTutorial(true);
                });
              });
      return [
        {
          label: 'İlk Görev',
          items: [
            guide,
            item('İlk Görevi baştan başlat', '', () => {
              this.askReset(() => {
                this.beginTutorial(true);
              });
            }),
          ],
        },
        {
          label: 'Alıştırmalar',
          items: [
            item(EXT.expiry.name, '', () => {
              this.askReset(() => {
                this.startExercise('expiry');
              });
            }),
            item(EXT.conflict.name, '', () => {
              this.askReset(() => {
                this.startExercise('conflict');
              });
            }),
          ],
        },
        {
          label: 'Demo durumları',
          items: STATES.map((label, index) =>
            item(
              label,
              String(index + 1).padStart(2, '0'),
              () => {
                this.loadState(index + 1);
              },
              ui.demo === index + 1,
            ),
          ),
        },
        {
          label: 'Vizyon',
          items: [
            item('Vizyon katmanı', 'MVP dışı', () => {
              this.switchMode('practice');
              this.openSpecial('vision');
            }),
          ],
        },
        {
          label: 'Klavye',
          items: [
            item('Klavye kısayolları', '', () => {
              this.openSpecial('keys');
            }),
          ],
        },
      ];
    };
    const menu = (id: string) => ({
      label: id,
      items: CMDS.filter((entry) => entry[3] === id && this.cmdOn(entry[0])).map((entry) =>
        item(
          entry[1],
          this.keyLabel(entry[0]),
          () => {
            this.run(entry[0]);
          },
          entry[0] === 'minimap' ? ui.settings.minimap : null,
        ),
      ),
    });
    const id = ui.menu?.id ?? '';
    if (id === 'Yardım') return help();
    if (id === 'all') return [...MENUS.filter((entry) => entry !== 'Yardım').map(menu), ...help()];
    return [menu(id)];
  }

  ctxItems(): CtxItem[] {
    const gi = this.ui.ctx?.gi ?? this.ui.fg;
    const path = this.activeFile(gi);
    const it = (label: string, id: string): CtxItem => ({
      label,
      key: this.keyLabel(id),
      run: () => {
        this.run(id, gi);
      },
    });
    if (this.local)
      return [
        it('Tanıma git', 'def'),
        it('Tanımı önizle', 'peek'),
        it('Başvuruları bul', 'refs'),
        { ...it('Satırı yorum yap', 'comment'), rule: true },
        it('Katla', 'fold'),
      ];
    const items = [
      it('Tanıma git', 'def'),
      it('Tanımı önizle', 'peek'),
      it('Başvuruları bul', 'refs'),
      it('Seçime istek', 'inline'),
      it('Ajana sor', 'ask'),
    ];
    if (path) {
      items.push({
        label: `Bağlama sabitle: @${name(path)}`,
        key: '',
        rule: true,
        run: () => {
          this.pin(path, 1, `@${name(path)}`);
        },
      });
      const cursor = this.editors.cursor(gi);
      const text = this.ws.buffer(path).split('\n')[(cursor?.line ?? 1) - 1] ?? '';
      const col = (cursor?.col ?? 1) - 1;
      const word = [...text.matchAll(/[A-Za-z_$][\w$]*/g)].find(
        (match) => match.index <= col && col <= match.index + match[0].length,
      )?.[0];
      const entry = word ? exportsIndex(this.ws.buffers())[word] : undefined;
      if (word && entry)
        items.push({
          label: `Bağlama sabitle: @${word}`,
          key: '',
          run: () => {
            this.pin(entry.path, entry.line, `@${word}`);
          },
        });
    }
    items.push(
      { ...it('Kesme noktası', 'bp'), rule: true },
      it('Satırı yorum yap', 'comment'),
      it('Katla', 'fold'),
    );
    return items;
  }

  private toggleMenu(id: string, el: Element): void {
    const ui = this.ui;
    if (ui.menu?.id === id) {
      ui.menu = null;
      this.restoreFocus();
      return;
    }
    const rect = el.getBoundingClientRect();
    const root = this.root.getBoundingClientRect();
    if (!ui.menu) this.opener = el;
    ui.menu = {
      id,
      left: Math.max(4, Math.min(rect.left - root.left, root.width - 300)),
      top: rect.bottom - root.top + 2,
    };
    ui.ctx = null;
    this.focusTo('#title-menu [role^="menuitem"]');
  }

  private openCtx(gi: number, x: number, y: number): void {
    const root = this.root.getBoundingClientRect();
    this.opener = document.activeElement;
    this.ui.fg = gi;
    this.ui.menu = null;
    this.ui.ctx = {
      gi,
      x: Math.max(4, Math.min(x - root.left, root.width - 260)),
      y: Math.max(4, Math.min(y - root.top, root.height - 330)),
    };
    this.focusTo('[data-act="ctx-item"]');
    this.render();
  }

  private openPalette(q: string, fileOnly = false): void {
    this.opener = document.activeElement;
    this.ui.palette = { q, i: 0, fileOnly };
    this.ui.menu = null;
    this.ui.ctx = null;
    this.focusTo('[data-f="palette"]');
  }

  private runPalette(item: PaletteItem): void {
    this.ui.palette = null;
    item.run();
    if (!this.focusSel && this.focusEditor === null && !this.ui.ask) this.restoreFocus();
  }

  sendFromPalette(text: string): void {
    const ui = this.ui;
    ui.reqText = text;
    ui.agentTab = 'tasks';
    this.start();
    if (this.L.narrow) ui.drawer = 'agent';
    else ui.agentOpen = true;
  }

  // ---- odak ve duyurular
  private say(text: string): void {
    this.ui.live = text;
  }
  private focusTo(selector: string): void {
    this.focusSel = selector;
    this.focusTries = 0;
  }
  private restoreFocus(): void {
    const opener = this.opener;
    this.opener = null;
    if (opener instanceof HTMLElement)
      setTimeout(() => {
        if (document.contains(opener)) opener.focus();
      }, 0);
  }
  private askFor(slot: 'main' | 'agent', text: string, opts: AskOption[]): void {
    const ui = this.ui;
    this.opener ??= document.activeElement;
    ui.ask = { slot, text, opts };
    if (slot === 'agent') {
      if (this.L.narrow) ui.drawer = 'agent';
      else ui.agentOpen = true;
    } else ui.drawer = null;
    this.focusTo('[data-f="ask-first"]');
  }
  private narrowClose(): void {
    if (this.L.narrow) this.ui.drawer = null;
  }

  // ---- sekmeler ve gruplar
  openFile(
    path: string,
    hl: [number, number] | null = null,
    focusEd = true,
    groupIndex?: number,
  ): void {
    const ui = this.ui;
    const gi = groupIndex !== undefined && ui.groups[groupIndex] ? groupIndex : ui.fg;
    if (!this.isFile(path)) {
      if (this.local && this.desktop?.isFile(path)) void this.openLocal(path, hl, focusEd, gi);
      return;
    }
    if (this.local && this.desktop) this.desktop.status = '';
    const group = ui.groups[gi];
    if (!group) return;
    if (!group.tabs.includes(path)) {
      const set = this.workingSet();
      if (!set.includes(path) && set.length >= WORKSET_LIMIT) {
        ui.full = { path, gi, hl };
        this.narrowClose();
        this.focusTo('[data-f="full"] button');
        return;
      }
      group.tabs.push(path);
    }
    ui.full = null;
    group.active = path;
    ui.fg = gi;
    if (hl) {
      ui.highlight = { path, from: hl[0], to: hl[1] };
      this.reveals.set(gi, { line: hl[0], col: 1, len: 0, focus: focusEd });
    }
    this.narrowClose();
    if (focusEd) this.focusEditor = gi;
    if (path === paths.session) this.observe('file-opened');
  }

  openAt(path: string, line: number, col = 1, len = 0, groupIndex?: number): void {
    this.openFile(path, null, true, groupIndex);
    const gi = this.ui.fg;
    if (this.ui.groups[gi]?.active !== path) return;
    this.reveals.set(gi, { line: Math.max(1, line), col: Math.max(1, col), len, focus: true });
  }

  private openSpecial(key: string): void {
    const ui = this.ui;
    let gi = ui.groups.findIndex((group) => group.tabs.includes(key));
    if (gi < 0) gi = ui.fg;
    const group = ui.groups[gi];
    if (!group) return;
    if (!group.tabs.includes(key)) group.tabs.push(key);
    group.active = key;
    ui.fg = gi;
    if (key === 'diff' || key === 'conflict') ui.snap = null;
    this.narrowClose();
  }

  private closeSpecial(key: string): void {
    this.ui.groups.slice().forEach((group, index) => {
      if (group.tabs.includes(key)) this.dropTab(index, key);
    });
  }

  private dropTab(gi: number, key: string): void {
    const ui = this.ui;
    const group = ui.groups[gi];
    if (!group) return;
    group.tabs = group.tabs.filter((entry) => entry !== key);
    if (this.isFile(key) && !ui.groups.some((entry) => entry.tabs.includes(key))) {
      if (this.local) this.desktop?.native.close(key);
      else this.ws.discardDraft(key);
    }
    if (group.active === key) group.active = group.tabs[group.tabs.length - 1] ?? null;
    if (key === 'conflict') ui.conflict = null;
    if (ui.inline?.path === key && ui.inline.gi === gi) ui.inline = null;
    if (ui.groups.length > 1 && !group.tabs.length) {
      ui.groups.splice(gi, 1);
      ui.fg = 0;
    }
  }

  private closeTab(gi: number, key: string): void {
    const ui = this.ui;
    if (this.local && this.desktop?.state(key) === 'saving') {
      this.showError('SAVE_IN_PROGRESS', 'Dosya kaydediliyor');
      return;
    }
    if (
      this.isFile(key) &&
      this.dirty(key) &&
      ui.groups.filter((group) => group.tabs.includes(key)).length === 1
    ) {
      this.askFor('main', `${name(key)} kaydedilmemiş taslak içeriyor.`, [
        {
          label: 'Kaydet ve kapat',
          primary: true,
          run: () => {
            this.saveThen(key, () => {
              const at = this.ui.groups.findIndex((group) => group.tabs.includes(key));
              if (at >= 0) this.dropTab(at, key);
            });
          },
        },
        {
          label: 'Değişiklikleri bırak',
          run: () => {
            this.dropTab(gi, key);
          },
        },
        { label: 'Vazgeç' },
      ]);
      return;
    }
    this.dropTab(gi, key);
  }

  private replaceTab(key: string): void {
    const ui = this.ui;
    const full = ui.full;
    if (!full) return;
    const go = () => {
      const gi = ui.groups.findIndex((group) => group.tabs.includes(key));
      if (gi >= 0) this.dropTab(gi, key);
      ui.full = null;
      this.openFile(full.path, full.hl, true, Math.min(full.gi, ui.groups.length - 1));
    };
    if (this.dirty(key)) {
      this.askFor('main', `${name(key)} kaydedilmemiş taslak içeriyor.`, [
        {
          label: 'Kaydet ve kapat',
          primary: true,
          run: () => {
            this.saveThen(key, go);
          },
        },
        { label: 'Değişiklikleri bırak', run: go },
        { label: 'Vazgeç' },
      ]);
    } else go();
  }

  private toggleSplit(): void {
    const ui = this.ui;
    const [first, second] = ui.groups;
    if (!first) return;
    if (second) {
      for (const key of second.tabs) if (!first.tabs.includes(key)) first.tabs.push(key);
      ui.groups.splice(1, 1);
      ui.fg = 0;
      if (ui.inline?.gi === 1) ui.inline = null;
      this.say('Bölme kapatıldı.');
      return;
    }
    const active = first.active;
    ui.groups.push({ tabs: active ? [active] : [], active: active ?? null });
    ui.fg = 1;
    this.say('Editör ikiye bölündü.');
  }

  private toggleDrawer(which: 'side' | 'agent'): void {
    if (this.ui.drawer === which) {
      this.closeDrawer();
      return;
    }
    this.ui.drawer = which;
    this.ui.menu = null;
    this.focusTo(
      which === 'side' ? '#side-panel button, #side-panel input' : '#agent-panel [role=tab]',
    );
  }

  private closeDrawer(): void {
    const which = this.ui.drawer;
    if (!which) return;
    this.ui.drawer = null;
    this.focusTo(
      which === 'agent'
        ? '[data-f="agent-toggle"]'
        : 'nav[aria-label="Görünümler"] button[aria-pressed="true"]',
    );
  }

  private showSide(rail: Rail, focusInput = false): void {
    const ui = this.ui;
    if (this.L.narrow) {
      ui.rail = rail;
      ui.drawer = 'side';
    } else if (ui.rail === rail && ui.side && !focusInput) ui.side = false;
    else {
      ui.rail = rail;
      ui.side = true;
    }
    if (focusInput && rail === 'search') this.focusTo('[data-f="search"]');
  }

  private showPanel(tab: PanelTab, focus = false): void {
    this.ui.panel.open = true;
    this.ui.panel.tab = tab;
    if (focus && tab === 'terminal') this.focusTo('[data-f="term"]');
  }

  private openAgent(): void {
    if (this.L.narrow) this.ui.drawer = 'agent';
    else this.ui.agentOpen = true;
  }

  private setTheme(theme: 'dark' | 'light'): void {
    document.documentElement.dataset.theme = theme;
    this.editors.setTheme(theme === 'light');
    this.say(theme === 'light' ? 'Açık tema.' : 'Koyu tema.');
  }

  // ---- kaydetme
  private saveFile(path: string): void {
    if (this.local) {
      void this.saveLocal(path);
      return;
    }
    const ws = this.ws;
    if (this.ui.snap || ws.drafts[path] === undefined) return;
    const draft = ws.drafts[path];
    if (!ws.save(path)) {
      ws.discardDraft(path);
      return;
    }
    this.say(`${name(path)} kaydedildi.`);
    for (const task of ws.tasks)
      if (task.plan && !task.applied && !task.cancelled)
        ws.invalidate(task, 'İçerik değişti. Planı yenile ve yeniden onayla.');
    if (path === paths.session && draft.includes(PRACTICE)) this.observe('practice-saved');
  }

  // ---- görevler
  private gateCheck(text: string): boolean {
    const ui = this.ui;
    const tut = ui.tut;
    if (ui.snap) {
      ui.gate = {
        text: 'Yeni istekler canlı çalışma alanında başlar.',
        btn: 'Canlıya dön',
        kind: 'live',
      };
      return false;
    }
    if (this.ws.tasks.filter((task) => !task.applied && !task.cancelled).length >= 4) {
      ui.gate = { text: 'Kuyrukta 4 açık görev var. Birini uygula ya da iptal et.' };
      return false;
    }
    if (tut.phase === 'active') {
      if (tut.idx < 2) {
        ui.gate = { text: 'Önce dosya açma ve kaydetme adımlarını tamamla.' };
        return false;
      }
      if (tut.idx === 2 && !(text.includes('AuthSession') && text.includes('expiresAt'))) {
        ui.gate = { text: 'Bu alıştırmada AuthSession ve expiresAt içeren örnek isteği gönder.' };
        return false;
      }
      if (tut.idx > 2) {
        ui.gate = {
          text: 'İlk Görev açık. Başka bir istek için rehberi duraklatabilirsin.',
          btn: 'Rehberi duraklat',
          kind: 'pause',
        };
        return false;
      }
    }
    ui.gate = null;
    return true;
  }

  private start(): void {
    const ui = this.ui;
    const text = ui.reqText.trim();
    if (!text || !this.gateCheck(text)) return;
    const task = this.ws.start(text, ui.pins);
    if (!task) return;
    ui.reqText = '';
    ui.mention = null;
    ui.agentTab = 'tasks';
    this.say(`${task.id} · Plan v1 hazır.`);
    this.focusTo('[data-f="diffbtn"]');
    this.observe('request-sent');
  }

  private approve(task: Task | null): void {
    if (!task || !this.ws.approve(task)) return;
    this.say('Onay verildi. 10 dakika geçerli. Uygulama ayrı bir adım.');
    this.focusTo('[data-f="apply"]');
    this.exEvent('approved');
  }

  private apply(task: Task | null): void {
    if (!task || !this.ws.apply(task)) return;
    const count = task.applied?.changes.length ?? 0;
    if (this.ui.inline?.task === task.id) this.ui.inline = null;
    this.say(`Yama uygulandı. ${count} dosya güncellendi. Ajan iki doğrulama komutu önerdi.`);
    this.focusTo('[data-f="undo"]');
    this.observe('patch-applied');
  }

  /** İptal geri alınamaz; plan ve varsa onay kapanır. */
  private askCancel(task: Task | null): void {
    if (!task?.plan || task.applied || task.cancelled) return;
    this.askFor('agent', 'Plan ve varsa onayı kapanacak. İptal kararı geçmişe kaydedilir.', [
      { label: 'Vazgeç' },
      {
        label: 'İptal et',
        primary: true,
        run: () => {
          this.cancel(task);
        },
      },
    ]);
  }

  private cancel(task: Task | null): void {
    if (!task || !this.ws.cancel(task)) return;
    if (this.ui.inline?.task === task.id) this.ui.inline = null;
    this.say(`${task.id} iptal edildi.`);
    this.focusTo('[data-f="composer"]');
  }

  private expire(task: Task | null): void {
    if (!task?.approval) return;
    this.ws.expire(task);
    this.exEvent('expired');
  }

  private rollback(id: string): void {
    const ui = this.ui;
    const result = this.ws.rollback(id);
    const task = this.ws.tasks.find((entry) => entry.id === id);
    if (result.status === 'unavailable') return;
    if (result.status === 'dirty') {
      this.say(task?.notice ?? 'Geri almadan önce taslağı kaydet ya da bırak.');
      return;
    }
    if (result.status === 'conflict') {
      ui.conflict = { id, list: result.conflicts };
      ui.snap = null;
      this.openSpecial('conflict');
      this.focusTo('[data-f="conflict"]');
      this.say(
        `Geri alma durdu. ${result.conflicts.length} çakışma var. Tüm dosyaların canlı içeriği korundu.`,
      );
      this.exEvent('conflict');
      return;
    }
    if (ui.conflict?.id === id) this.closeSpecial('conflict');
    this.say(`${id} geri alındı. Sonraki bağımsız düzenlemeler korundu.`);
    this.focusTo('[data-f="newtask"]');
    this.observe('patch-undone');
  }

  private showConflict(id: string): void {
    const task = this.ws.tasks.find((entry) => entry.id === id);
    if (!task?.conflict) return;
    this.ui.conflict = { id, list: task.conflict };
    this.openSpecial('conflict');
    this.focusTo('[data-f="conflict"]');
  }

  private openDiffAt(path?: string): void {
    const task = this.task;
    if (!task?.plan) return;
    task.needReview = false;
    if (path) task.diffPath = path;
    if (task.origin === 'inline' && task.inline && this.ui.inline?.task === task.id) {
      this.openFile(task.inline.path, null, true);
      return;
    }
    this.openSpecial('diff');
  }

  /** Odaklı grupta diff açıksa incelemeyi kaydeder (tasarımdaki sync). */
  private syncReview(): void {
    const { ui, ws } = this;
    const task = this.task;
    if (!task?.plan) return;
    const all = ws.allChanges(task);
    if (!all.some((change) => change.path === task.diffPath)) task.diffPath = all[0]?.path ?? null;
    const group = ui.groups[ui.fg];
    if (group?.active !== 'diff' || task.applied || task.cancelled || ui.snap) return;
    this.observe('diff-reviewed');
    if (
      !task.needReview &&
      !ws.stale(task) &&
      ws.selChanges(task).some((change) => change.path === task.diffPath)
    ) {
      ws.review(task, task.diffPath);
      if (task.plan.variant === 'clean' && !ws.findings(task).length)
        this.observe('safe-diff-reviewed');
    }
  }

  private observe(event: StepEvent): void {
    const tut = this.ui.tut;
    const step = STEPS[tut.idx];
    if (tut.phase === 'active' && !tut.done && step?.ev === event) {
      tut.done = true;
      this.say(`Adım tamamlandı: ${step.title}.`);
    }
  }

  private exEvent(event: 'approved' | 'expired' | 'conflict'): void {
    const ex = this.ui.ex;
    if (!ex || ex.done) return;
    if (ex.kind === 'expiry') {
      if (event === 'approved' && ex.stage === 0) ex.stage = 1;
      else if (event === 'expired' && ex.stage === 1) ex.stage = 2;
      else if (event === 'approved' && ex.stage === 2) {
        ex.stage = 3;
        ex.done = true;
      }
    } else if (event === 'conflict') {
      ex.stage = 1;
      ex.done = true;
    }
  }

  private runVerify(task: Task | null, index: number): void {
    if (!task) return;
    const command = this.ws.runVerify(task, index, this.savedDiags());
    if (!command) return;
    this.termScroll = true;
    this.showPanel('terminal');
    this.say(`${command.cmd}: ${command.out}.`);
  }

  // ---- satır içi istek ve soru
  private openInline(gi: number): void {
    const ui = this.ui;
    const path = this.activeFile(gi);
    if (!path || ui.snap) return;
    if (isProtected(path)) {
      this.say('Korumalı dosyada satır içi istek kullanılamaz.');
      return;
    }
    const cursor = this.editors.cursor(gi);
    const sl = cursor ? Math.min(cursor.startLine, cursor.endLine) : 1;
    const el = cursor ? Math.max(cursor.startLine, cursor.endLine) : 1;
    ui.inline = { gi, path, sl, el, stage: 'ask', text: '', msg: '' };
    this.focusTo('[data-f="inline"]');
  }

  private closeInline(): void {
    const zone = this.ui.inline;
    if (!zone) return;
    this.ui.inline = null;
    this.focusEditor = zone.gi;
  }

  private sendInline(): void {
    const zone = this.ui.inline;
    if (!zone?.text.trim()) return;
    if (this.ws.dirty(zone.path)) {
      zone.msg = 'Önce dosyayı kaydet (Ctrl S). Öneri kaydedilmiş içeriğe göre hazırlanır.';
      return;
    }
    const task = this.ws.startInline(zone.path, zone.sl, zone.el, zone.text);
    if (!task) {
      zone.msg = 'Bu seçim için hazır öneri yok. Örnekler:';
      return;
    }
    zone.stage = 'prop';
    zone.task = task.id;
    zone.msg = '';
    this.say('Satır içi öneri hazır. Önce onayla, sonra uygula.');
  }

  private inlineTask(): Task | null {
    const id = this.ui.inline?.task;
    return id ? (this.ws.tasks.find((task) => task.id === id) ?? null) : null;
  }

  private openAsk(gi: number): void {
    const ui = this.ui;
    const path = this.activeFile(gi);
    ui.agentTab = 'ask';
    this.openAgent();
    this.askSel = null;
    if (path) {
      const cursor = this.editors.cursor(gi);
      if (cursor?.hasSelection) {
        this.askSel = {
          path,
          from: Math.min(cursor.startLine, cursor.endLine),
          to: Math.max(cursor.startLine, cursor.endLine),
        };
        if (!ui.qaText) ui.qaText = 'Seçili kodu açıkla';
      }
    }
    this.focusTo('[data-f="ask"]');
  }

  private askSend(): void {
    const ui = this.ui;
    const question = ui.qaText.trim();
    if (!question) return;
    const path = this.askSel?.path ?? this.activeFile(ui.fg);
    const result = answer(
      question,
      this.ws.buffers(),
      this.ws.files,
      this.diags,
      path,
      this.askSel ? { from: this.askSel.from, to: this.askSel.to } : null,
    );
    ui.qa.push(result);
    ui.qaText = '';
    this.askSel = null;
    this.say(`Yanıt: ${result.paras[0] ?? ''}`);
    this.qaScroll = true;
  }

  private pickMention(item: { label: string; path: string; line: number }): void {
    const ui = this.ui;
    if (!ui.pins.some((pin) => pin.label === item.label))
      ui.pins.push({ label: item.label, path: item.path, line: item.line });
    ui.reqText = ui.reqText.replace(/@[\w./-]*$/, '');
    ui.mention = null;
    this.say(`${item.label} bağlama sabitlendi.`);
    this.focusTo('[data-f="composer"]');
  }

  private pin(path: string, line: number, label: string): void {
    const ui = this.ui;
    if (!ui.pins.some((pin) => pin.label === label)) ui.pins.push({ label, path, line });
    ui.agentTab = 'tasks';
    this.say(`${label} bağlama sabitlendi.`);
  }

  // ---- kaynak denetimi, arama, test, terminal, hata ayıklama
  private replaceAll(): void {
    const ui = this.ui;
    const query = ui.search;
    const found = search(this.ws.buffers(), query.q, query);
    const results = found.results.filter((result) => !isProtected(result.path));
    const total = results.reduce((sum, result) => sum + result.matches.length, 0);
    if (!total) return;
    this.askFor(
      'main',
      `${total} eşleşme ${results.length} dosyada değiştirilecek. Korumalı dosyalar atlanır.`,
      [
        { label: 'Vazgeç' },
        {
          label: 'Değiştir',
          primary: true,
          run: () => {
            const count = this.ws.replaceAll(query.q, query.rep, query);
            this.say(`${count} eşleşme değiştirildi.`);
          },
        },
      ],
    );
  }

  private discard(path: string): void {
    this.askFor('main', `${name(path)} çalışma ağacındaki değişiklikleri geri döndürülecek.`, [
      { label: 'Vazgeç' },
      {
        label: 'Geri döndür',
        primary: true,
        run: () => {
          this.ws.discard(path);
          this.say(`${name(path)} geri döndürüldü.`);
        },
      },
    ]);
  }

  private runAllTests(): void {
    const results = this.ws.runTests(this.savedDiags());
    const ok = results.filter((test) => test.ok).length;
    this.say(`Testler: ${ok} geçti, ${results.length - ok} kaldı.`);
  }

  private termRun(command: string): void {
    this.ws.termRun(command, this.savedDiags());
    this.termScroll = true;
  }

  private debugged(step: DebugStep | null): void {
    if (step) {
      this.openAt(step.path, step.line, 1, 0);
      this.say(`Duraklatıldı: ${name(step.path)} satır ${step.line}, ${step.fn}.`);
    } else if (this.ws.dbg.session?.done)
      this.say(`Hata ayıklama bitti. ${this.ws.dbg.session.result}`);
  }
  private dbgStart(): void {
    this.debugged(this.ws.dbgStart());
  }
  private dbgStep(kind: 'over' | 'into' | 'out'): void {
    this.debugged(this.ws.dbgStep(kind));
  }
  private dbgStop(): void {
    if (!this.ws.dbg.session) return;
    this.ws.dbgStop();
    this.say('Hata ayıklama durduruldu.');
  }

  private toggleBp(path: string, line: number): void {
    const had = (this.ws.dbg.bps[path] ?? []).includes(line);
    this.ws.toggleBreakpoint(path, line);
    this.say(
      `${had ? 'Kesme noktası kaldırıldı: ' : 'Kesme noktası eklendi: '}${name(path)} satır ${line}`,
    );
  }

  // ---- geçmiş görüntüsü
  private openSnap(id: string, frame?: number, fromBar = false): void {
    const ui = this.ui;
    const task = this.ws.tasks.find((entry) => entry.id === id);
    ui.snap = { id, frame: frame ?? (task ? task.frames.length - 1 : 0) };
    ui.full = null;
    const group = ui.groups[ui.fg];
    if (group && !this.isFile(group.active)) {
      const file = group.tabs.find((key) => this.isFile(key));
      if (file) group.active = file;
      else {
        if (!group.tabs.includes(paths.session) && this.workingSet().length < WORKSET_LIMIT)
          group.tabs.push(paths.session);
        group.active = paths.session;
      }
    }
    this.narrowClose();
    if (!fromBar) {
      this.focusTo('[data-f="golive"]');
      this.say('Geçmiş görüntüleniyor. Kod salt okunur.');
    }
  }

  private goLive(): void {
    this.ui.snap = null;
    this.ui.gate = null;
    this.say('Canlı çalışma alanına dönüldü.');
  }

  // ---- masaüstü: kipler, yerel klasör ve kurulum
  /** Deneme ve yerel kip arasında geçiş; her kipin sekmeleri ve panelleri ayrı saklanır. */
  private switchMode(target: 'practice' | 'local', next?: UI): void {
    if (this.mode === target && !next) return;
    const prev = this.ui;
    const incoming = next ?? this.parked ?? fresh();
    if (this.mode !== target) this.parked = prev;
    incoming.settings = prev.settings;
    incoming.keymap = prev.keymap;
    incoming.menu = null;
    incoming.ctx = null;
    incoming.palette = null;
    incoming.ask = null;
    incoming.drawer = null;
    this.ui = incoming;
    this.mode = target;
    this.askSel = null;
    this.reveals.clear();
    this.selects.clear();
    this.decoSig.clear();
  }

  private enterPractice(): void {
    if (!this.local) return;
    this.sheet = null;
    this.switchMode('practice');
    this.say('Deneme projesi açıldı. Yerel klasör ve taslakları açık kalır.');
  }

  private returnLocal(): void {
    if (!this.canReturnLocal) return;
    this.switchMode('local');
    this.say(`${this.desktop?.name ?? ''} yerel projesine dönüldü.`);
  }

  /** Klasör seçer ya da son projeyi açar; yerel taslaklar varsa önce onay ister. */
  private async chooseLocal(confirmed = false, recentId: string | null = null): Promise<void> {
    const desktop = this.desktop;
    if (!desktop) return;
    if (desktop.native.busy) {
      this.showError('BUSY', 'Çalışma alanı bekliyor');
      this.render();
      return;
    }
    if (!confirmed && desktop.native.dirtyPaths().length) {
      this.openSheet({ kind: 'switch', recentId });
      this.render();
      return;
    }
    this.sheet = null;
    const api = desktop.api;
    const picking = desktop.native.choose(
      recentId ? () => api.openRecentWorkspace(recentId) : undefined,
    );
    this.render();
    const result = await picking;
    if (!result.ok) {
      if (recentId) this.openSheet({ kind: 'recent' });
      else this.showError(result.error.code, 'Klasör açılamadı');
      this.render();
      return;
    }
    if (!result.value) {
      this.render();
      return;
    }
    if (!this.local && this.ui.tut.phase === 'active') this.ui.tut.phase = 'paused';
    const next = fresh();
    next.panel.open = false;
    this.switchMode('local', next);
    this.editors.dropLocal();
    desktop.status = '';
    desktop.loading = true;
    desktop.truncated = false;
    this.say(`${result.value.name} klasörü açıldı.`);
    this.render();
    void this.refreshSetup();
    const listing = await desktop.native.list();
    if (this.ui !== next) return;
    desktop.loading = false;
    if (!listing.ok) {
      if (listing.error.code !== 'STALE')
        this.showError(listing.error.code, 'Klasör listelenemedi');
    } else desktop.truncated = listing.value.truncated;
    this.render();
  }

  private async openLocal(
    path: string,
    hl: [number, number] | null,
    focusEd: boolean,
    gi: number,
  ): Promise<void> {
    const desktop = this.desktop;
    if (!desktop) return;
    const ui = this.ui;
    if (this.workingSet().length >= WORKSET_LIMIT) {
      ui.full = { path, gi, hl };
      this.narrowClose();
      this.focusTo('[data-f="full"] button');
      return;
    }
    const result = await desktop.native.open(path);
    if (this.ui !== ui) return;
    if (!result.ok) {
      if (result.error.code !== 'STALE') this.showError(result.error.code, 'Dosya açılamadı');
    } else this.openFile(path, hl, focusEd, gi);
    this.render();
  }

  /** Diske yazar; disk sürümü değiştiyse revizyon penceresini açar. */
  private async saveLocal(path: string): Promise<boolean> {
    const desktop = this.desktop;
    if (!desktop?.isOpen(path) || !desktop.canEdit(path)) return false;
    const ui = this.ui;
    const saving = desktop.native.save(path);
    this.render();
    const result = await saving;
    if (this.ui !== ui) return result.ok;
    if (!result.ok) {
      if (result.error.code === 'TARGET_CHANGED') this.openSheet({ kind: 'disk', path });
      else this.showError(result.error.code, 'Dosya kaydedilemedi');
      this.render();
      return false;
    }
    desktop.status = desktop.dirty(path)
      ? 'Önceki düzenleme kaydedildi · Yeni düzenleme açık'
      : 'Dosya kaydedildi.';
    this.say(desktop.status);
    this.render();
    return true;
  }

  /**
   * Kaydetme yerelde eşzamansızdır. Kapatma yalnızca kayıt başarılıysa, aynı çalışma alanında
   * kalındıysa ve kayıt sürerken yeni bir taslak yazılmadıysa yapılır; aksi hâlde yeni taslak kaybolurdu.
   */
  private saveThen(path: string, done: () => void): void {
    if (!this.local) {
      this.saveFile(path);
      done();
      return;
    }
    const ui = this.ui;
    void this.saveLocal(path).then((ok) => {
      if (!ok || this.ui !== ui || !this.local || this.desktop?.dirty(path)) return;
      done();
      this.render();
    });
  }

  private requestReload(path: string): void {
    const desktop = this.desktop;
    if (!this.local || !desktop?.isOpen(path)) return;
    if (desktop.dirty(path)) this.openSheet({ kind: 'reload', path });
    else void this.reloadLocal(path);
  }

  private async reloadLocal(path: string): Promise<void> {
    const desktop = this.desktop;
    if (!desktop || !this.local) return;
    const ui = this.ui;
    const result = await desktop.native.reload(path);
    if (this.ui !== ui) return;
    if (!result.ok) {
      if (result.error.code !== 'STALE') this.showError(result.error.code, 'Dosya yüklenemedi');
      this.render();
      return;
    }
    this.sheet = null;
    this.opener = null;
    desktop.status = 'Diskteki sürüm yüklendi.';
    this.say(desktop.status);
    const gi = ui.groups.findIndex((group) => group.active === path);
    if (gi >= 0) this.focusEditor = gi;
    this.render();
  }

  private openSheet(sheet: Sheet): void {
    this.opener ??= document.activeElement;
    this.sheet = sheet;
    this.focusTo(
      sheet.kind === 'setup'
        ? '[data-sheet] [data-act="sheet-close"]'
        : '[data-sheet] .btn-primary',
    );
  }

  private closeSheet(): void {
    this.sheet = null;
    this.restoreFocus();
  }

  private showError(code: string, title: string): void {
    this.openSheet({ kind: 'error', title, text: workspaceError(code) });
    this.say(`${title}. ${workspaceError(code)}`);
  }

  private openSetup(): void {
    if (!this.desktop) return;
    this.openSheet({ kind: 'setup', message: '', error: false, consent: false });
    void this.refreshSetup();
  }

  private async refreshSetup(): Promise<void> {
    const result = await this.desktop?.refreshSetup();
    if (!result) return;
    if (!result.ok && this.sheet?.kind === 'setup')
      this.sheet = { ...this.sheet, message: SETUP_COPY.unreadable, error: true };
    this.render();
  }

  private async changeSetup(
    operation: (api: AgentIdeApi) => Promise<IpcResult<SetupSummary>>,
    success: string,
  ): Promise<void> {
    const desktop = this.desktop;
    if (!desktop) return;
    const api = desktop.api;
    const pending = desktop.changeSetup(() => operation(api), success);
    this.render();
    const result = await pending;
    if (!result) return;
    // Açık pencere iletisini kendi status/alert bölgesinde duyurur; çift okuma olmasın.
    if (this.sheet?.kind === 'setup')
      this.sheet = { ...this.sheet, message: result.message, error: result.error, consent: false };
    else this.say(result.message);
    this.render();
  }

  /** Anahtar yalnızca parola girişinden okunur, gönderilince silinir ve HTML'e hiç yazılmaz. */
  private submitCloud(): void {
    const sheet = this.sheet;
    const input = this.root.querySelector<HTMLInputElement>('#setup-key');
    const key = input?.value.trim() ?? '';
    if (sheet?.kind !== 'setup') return;
    if (!key) {
      this.sheet = { ...sheet, message: 'Anthropic API anahtarını gir.', error: true };
      this.focusTo('#setup-key');
      return;
    }
    if (!sheet.consent) {
      this.sheet = {
        ...sheet,
        message: 'Bulut profili için açık izin gerekli. Anahtar kaydedilmedi.',
        error: true,
      };
      this.focusTo('#setup-consent');
      return;
    }
    if (input) input.value = '';
    void this.changeSetup((api) => api.configureCloud(key, true), SETUP_COPY.cloud);
  }

  /** Pencere açıkken klavye: Esc kapatır, Tab pencere içinde döner. */
  private sheetKey(event: KeyboardEvent, target: HTMLElement | null): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeSheet();
      this.render();
      return;
    }
    if (event.key === 'Enter' && target?.dataset.f === 'setup-key') {
      event.preventDefault();
      this.submitCloud();
      this.render();
      return;
    }
    if (event.key !== 'Tab') return;
    const box = this.root.querySelector<HTMLElement>('[data-sheet]');
    if (!box) return;
    const items = [
      ...box.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'),
    ];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const inside = !!target && box.contains(target);
    if (!inside || (event.shiftKey && target === first)) {
      event.preventDefault();
      (inside ? last : first).focus();
    } else if (!event.shiftKey && target === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // ---- rehber, alıştırma ve demo durumları
  private resetProject(): void {
    this.switchMode('practice');
    const old = this.ui;
    const model = this.ws.model;
    this.ws = new Workspace();
    this.ws.model = model;
    this.ui = fresh();
    this.ui.settings = old.settings;
    this.ui.keymap = old.keymap;
    this.askSel = null;
    this.reveals.clear();
    this.selects.clear();
  }

  private askReset(fn: () => void): void {
    const { ws, ui } = this;
    if (
      !ws.tasks.length &&
      !ws.cv &&
      !ws.dirtyPaths().length &&
      ui.tut.phase === 'idle' &&
      !ui.ex
    ) {
      fn();
      return;
    }
    this.askFor('main', 'Deneme projesi ve rehber ilerlemesi sıfırlanır.', [
      { label: 'Vazgeç' },
      { label: 'Sıfırla ve başlat', primary: true, run: fn },
    ]);
  }

  private beginTutorial(hints: boolean): void {
    this.resetProject();
    const ui = this.ui;
    ui.demo = 0;
    ui.panel.open = false;
    ui.tut = { phase: 'active', idx: 0, done: false, why: false, hints };
    ui.agentTab = 'tasks';
    this.openAgent();
    this.focusTo('[data-f="guide"]');
    this.say('İlk Görev başladı. Adım 1: Bir dosya aç.');
  }

  private resumeGuide(): void {
    this.ui.tut.phase = 'active';
    this.ui.agentTab = 'tasks';
    this.openAgent();
    this.focusTo('[data-f="guide"]');
    this.say('İlk Görev sürdürüldü.');
  }
  private pauseGuide(): void {
    this.ui.tut.phase = 'paused';
    this.ui.gate = null;
    this.focusTo('[data-f="resume"]');
    this.say(
      'İlk Görev duraklatıldı. Sürdürmek için Sürdür düğmesini ya da durum çubuğunu kullan.',
    );
  }
  private focusGuide(): void {
    this.ui.agentTab = 'tasks';
    this.openAgent();
    this.focusTo(this.ui.tut.phase === 'paused' ? '[data-f="resume"]' : '[data-f="guide"]');
  }

  private startExercise(kind: keyof typeof EXT): void {
    this.resetProject();
    const ui = this.ui;
    ui.demo = 0;
    ui.ex = { kind, stage: 0, done: false };
    ui.groups = [{ tabs: [paths.session], active: paths.session }];
    ui.reqText = exampleRequest;
    this.start();
    const task = this.task;
    if (!task) return;
    this.ws.revise(task, 'clean');
    this.openDiffAt(paths.session);
    if (kind === 'conflict') {
      this.syncReview();
      this.approve(task);
      this.apply(task);
      this.closeSpecial('diff');
      this.ws.files[paths.session] = (this.ws.files[paths.session] ?? '').replace(
        '  expiresAt: Date;',
        '  expiresAt: Date; // dış düzenleme',
      );
      this.ws.cv++;
      ui.groups = [{ tabs: [paths.session], active: paths.session }];
    }
    task.notice = '';
    ui.agentTab = 'tasks';
    if (this.L.narrow) ui.drawer = 'agent';
    this.focusEditor = null;
    this.focusTo('[data-f="exercise"]');
    this.say(`Alıştırma başladı: ${EXT[kind].name}.`);
  }

  private mainTaskApplied(runTsc: boolean): Task | null {
    const ui = this.ui;
    ui.groups = [{ tabs: [paths.session], active: paths.session }];
    ui.reqText = exampleRequest;
    this.start();
    const task = this.task;
    if (!task) return null;
    this.ws.revise(task, 'clean');
    this.openDiffAt(paths.session);
    this.syncReview();
    this.approve(task);
    this.apply(task);
    ui.groups[0] = { tabs: [paths.session, paths.login, paths.middleware], active: paths.session };
    if (runTsc) this.runVerify(task, 0);
    return task;
  }

  private loadState(n: number): void {
    this.resetProject();
    const { ui, ws } = this;
    ui.demo = n;
    if (n === 1) ui.panel.open = false;
    if (n === 2) {
      ui.groups = [
        { tabs: [paths.session], active: paths.session },
        { tabs: [paths.login], active: paths.login },
      ];
      ui.fg = 0;
      ws.drafts[paths.session] = sessionWithExp(ws.files[paths.session] ?? '');
      this.selects.set(0, [6, 19, 6, 19]);
      this.selects.set(1, [9, 10, 9, 10]);
      ui.panel = { open: true, tab: 'problems' };
    }
    if (n === 3) {
      ui.groups = [{ tabs: [paths.session], active: paths.session }];
      ui.reqText = exampleRequest;
      this.start();
      const first = this.task;
      ui.reqText = documentationRequest;
      this.start();
      if (first) ws.taskId = first.id;
      this.openDiffAt(paths.env);
      this.syncReview();
      ui.panel.open = false;
    }
    if (n === 4) {
      this.mainTaskApplied(true);
      ui.panel = { open: true, tab: 'terminal' };
    }
    if (n === 5 || n === 8) {
      const task = this.mainTaskApplied(false);
      if (n === 5) {
        ws.files[paths.session] = (ws.files[paths.session] ?? '').replace(
          '  expiresAt: Date;',
          '  expiresAt: Date; // dış düzenleme',
        );
        ws.cv++;
        if (task) this.rollback(task.id);
        ui.agentTab = 'time';
        ui.panel.open = false;
      } else {
        ws.stage(paths.session);
        ws.stage(paths.login);
        ws.git.msg = 'Oturuma bitiş zamanı ekle';
        ui.rail = 'scm';
        this.openSpecial(`scm:${paths.session}`);
        ui.panel.open = false;
      }
    }
    if (n === 6) {
      ws.files[paths.session] = sessionWithExp(ws.files[paths.session] ?? '');
      ws.files[paths.login] = loginWithExp(ws.files[paths.login] ?? '');
      ws.cv++;
      ui.groups = [{ tabs: [paths.middleware], active: paths.middleware }];
      const lines = (ws.files[paths.middleware] ?? '').split('\n');
      const index = lines.findIndex((line) => line.includes('return session.token'));
      const line = index + 1;
      this.selects.set(0, [line, 1, line, (lines[index] ?? '').length + 1]);
      ui.inline = {
        gi: 0,
        path: paths.middleware,
        sl: line,
        el: line,
        stage: 'ask',
        text: 'Süresi dolan oturumu reddet',
        msg: '',
      };
      this.sendInline();
      ui.panel.open = false;
    }
    if (n === 7) {
      const login = (ws.files[paths.login] ?? '').split('\n');
      const middleware = (ws.files[paths.middleware] ?? '').split('\n');
      ws.dbg.bps[paths.login] = [
        login.findIndex((line) => line.includes('const token = createToken')) + 1,
      ];
      ws.dbg.bps[paths.middleware] = [
        middleware.findIndex((line) => line.includes('if (!session)')) + 1,
      ];
      ui.groups = [{ tabs: [paths.login, paths.middleware], active: paths.login }];
      ui.rail = 'debug';
      ui.panel = { open: true, tab: 'debug' };
      this.dbgStart();
    }
    ui.drawer = null;
    this.focusSel = null;
    this.focusEditor = null;
    for (const reveal of this.reveals.values()) reveal.focus = false;
    this.say(`Demo durumu ${String(n).padStart(2, '0')}: ${STATES[n - 1]}.`);
  }

  // ---- komutlar
  run(id: string, groupIndex?: number): void {
    const { ui, ws } = this;
    const gi = groupIndex ?? ui.fg;
    const path = this.activeFile(gi);
    const task = this.task;
    const action = MONACO_ACTIONS[id];
    if (action) {
      if (path) this.editors.run(gi, action);
      return;
    }
    if (!this.cmdOn(id)) {
      if (this.local && PRACTICE_ONLY.has(id))
        this.say(
          'Bu komut deneme projesinde çalışır. Dosya menüsünden deneme projesine geçebilirsin.',
        );
      return;
    }
    switch (id) {
      case 'openFolder':
        void this.chooseLocal();
        break;
      case 'reloadFile':
        if (path) this.requestReload(path);
        break;
      case 'setup':
        this.openSetup();
        break;
      case 'practice':
        this.enterPractice();
        break;
      case 'returnLocal':
        this.returnLocal();
        break;
      case 'showPlan':
      case 'showChecks':
        ui.agentTab = 'tasks';
        this.openAgent();
        if (!task?.plan) this.say('Açık plan yok. Ajan panelinden bir istek gönder.');
        else if (id === 'showChecks') {
          const finds = ws.findings(task);
          this.say(finds.length ? `Kontroller: ${finds.length} engel.` : 'Kontroller temiz.');
          this.focusTo('[data-f="approve"]');
        } else this.focusTo('[data-f="diffbtn"]');
        break;
      case 'showDiff':
        if (task?.plan) this.openDiffAt();
        else this.say('Açık plan yok.');
        break;
      case 'showHistory':
        ui.agentTab = 'time';
        this.openAgent();
        break;
      case 'vision':
        this.openSpecial('vision');
        break;
      case 'save': {
        const file = this.activeFile(ui.fg);
        if (file) this.saveFile(file);
        break;
      }
      case 'saveAll':
        for (const file of this.draftPaths()) this.saveFile(file);
        break;
      case 'closeTab': {
        const group = ui.groups[ui.fg];
        if (group?.active) this.closeTab(ui.fg, group.active);
        break;
      }
      case 'settings':
        this.openSpecial('settings');
        break;
      case 'keys':
        this.openSpecial('keys');
        break;
      case 'find':
        ui.rail = 'search';
        if (this.L.narrow) ui.drawer = 'side';
        else ui.side = true;
        this.focusTo('[data-f="search"]');
        break;
      case 'replace':
        ui.search.showRep = true;
        ui.rail = 'search';
        if (this.L.narrow) ui.drawer = 'side';
        else ui.side = true;
        this.focusTo('[data-f="search"]');
        break;
      case 'quickOpen':
        this.openPalette('@');
        break;
      case 'palette':
        this.openPalette('/');
        break;
      case 'agentLine':
        this.openPalette('');
        break;
      case 'symbolFile':
        this.openPalette('#', true);
        break;
      case 'gotoLine':
        this.openPalette(':');
        break;
      case 'viewFiles':
        this.showSide('files');
        break;
      case 'viewScm':
        this.showSide('scm');
        break;
      case 'viewTest':
        this.showSide('test');
        break;
      case 'viewDebug':
        this.showSide('debug');
        break;
      case 'toggleSide':
        if (this.L.narrow) this.toggleDrawer('side');
        else ui.side = !ui.side;
        break;
      case 'togglePanel':
        ui.panel.open = !ui.panel.open;
        break;
      case 'toggleAgent':
        if (this.L.narrow) this.toggleDrawer('agent');
        else ui.agentOpen = !ui.agentOpen;
        break;
      case 'problems':
        this.showPanel('problems');
        break;
      case 'terminal':
        if (ui.panel.open && ui.panel.tab === 'terminal') ui.panel.open = false;
        else this.showPanel('terminal', true);
        break;
      case 'split':
        this.toggleSplit();
        break;
      case 'minimap':
        ui.settings.minimap = !ui.settings.minimap;
        break;
      case 'theme':
        this.setTheme(this.theme === 'light' ? 'dark' : 'light');
        break;
      case 'inline':
        this.openInline(gi);
        break;
      case 'ask':
        this.openAsk(gi);
        break;
      case 'approve':
        this.approve(task);
        break;
      case 'apply':
        this.apply(task);
        break;
      case 'stageAll':
        ws.stageAll();
        this.say('Tüm değişiklikler hazırlandı.');
        break;
      case 'dbgStart':
        this.dbgStart();
        break;
      case 'dbgOver':
        this.dbgStep('over');
        break;
      case 'dbgInto':
        this.dbgStep('into');
        break;
      case 'dbgOut':
        this.dbgStep('out');
        break;
      case 'dbgStop':
        this.dbgStop();
        break;
      case 'bp': {
        const cursor = this.editors.cursor(gi);
        if (path && cursor) this.toggleBp(path, cursor.line);
        break;
      }
      case 'runTests':
        this.runAllTests();
        ui.rail = 'test';
        if (this.L.narrow) ui.drawer = 'side';
        else ui.side = true;
        break;
      case 'tsc':
        this.showPanel('terminal');
        this.termRun('npx tsc --noEmit');
        break;
    }
  }

  private recordKey(event: KeyboardEvent): void {
    const ui = this.ui;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') {
      ui.rec = null;
      ui.recMsg = 'Kısayol değiştirme iptal edildi.';
      this.say(ui.recMsg);
      this.render();
      return;
    }
    const combo = chord(event);
    if (!combo || !/\+|^F\d/.test(combo) || !ui.rec) return;
    const id = ui.rec;
    const clash = CMDS.find((entry) => entry[0] !== id && this.keyFor(entry[0]) === combo);
    ui.keymap[id] = combo;
    ui.recMsg = `${combo.replace(/\+/g, ' ')} atandı: ${CMDS.find((entry) => entry[0] === id)?.[1] ?? id}.${clash ? ` ‘${clash[1]}’ ile çakışıyor.` : ''}`;
    this.say(ui.recMsg);
    ui.rec = null;
    this.render();
  }

  /** Escape zinciri; bir şey kapandıysa true. */
  private escape(): boolean {
    const ui = this.ui;
    if (this.sheet) this.closeSheet();
    else if (ui.palette) {
      ui.palette = null;
      this.restoreFocus();
    } else if (ui.menu) {
      ui.menu = null;
      this.restoreFocus();
    } else if (ui.ctx) {
      ui.ctx = null;
      this.restoreFocus();
    } else if (ui.ask) {
      ui.ask = null;
      this.restoreFocus();
    } else if (ui.mention) ui.mention = null;
    else if (ui.inline) this.closeInline();
    else if (ui.full) ui.full = null;
    else if (ui.drawer) this.closeDrawer();
    else return false;
    return true;
  }

  private editorKey(gi: number, event: KeyboardEvent): boolean {
    const ui = this.ui;
    if (ui.rec) {
      this.recordKey(event);
      return true;
    }
    if (event.key === 'Escape') {
      if (this.sheet || ui.ask || ui.full || ui.drawer || ui.inline?.gi === gi) {
        this.escape();
        this.render();
        return true;
      }
      return false;
    }
    const combo = chord(event);
    if (!combo) return false;
    for (const id of ['inline', 'bp'])
      if (this.keyFor(id) === combo) {
        this.run(id, gi);
        this.render();
        return true;
      }
    const global = CMDS.find((entry) => entry[4] !== 'editor' && this.keyFor(entry[0]) === combo);
    if (global) {
      this.run(global[0], gi);
      this.render();
      return true;
    }
    const local = CMDS.find(
      (entry) =>
        entry[4] === 'editor' &&
        this.keyFor(entry[0]) === combo &&
        (ui.keymap[entry[0]] !== undefined || REMAP.has(entry[0])),
    );
    const localAction = local ? MONACO_ACTIONS[local[0]] : undefined;
    if (localAction) {
      this.editors.run(gi, localAction);
      return true;
    }
    return false;
  }

  private zoneKey(gi: number, event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.dataset.f === 'inline' && event.key === 'Enter') {
      event.preventDefault();
      this.sendInline();
      this.render();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (this.ui.inline?.gi === gi) this.closeInline();
      this.render();
      return;
    }
    this.onWindowKey(event);
  }

  private onWindowKey(event: KeyboardEvent): void {
    const ui = this.ui;
    if (event.defaultPrevented) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.closest('.monaco-editor') && !target.closest('[data-zone]')) return;
    if (ui.rec) {
      this.recordKey(event);
      return;
    }
    if (this.sheet) {
      this.sheetKey(event, target);
      return;
    }
    if (event.key === 'Escape') {
      if (this.escape()) {
        event.preventDefault();
        this.render();
      }
      return;
    }
    if (target && this.fieldKey(target, event)) {
      event.preventDefault();
      this.render();
      return;
    }
    const combo = chord(event);
    if (!combo) return;
    const inField = !!target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
    if (inField && !/^(Ctrl|Alt)\+|^F\d|^Shift\+F\d/.test(combo)) return;
    if (inField && /^Ctrl\+(Z|A|C|V|X|Y|Shift\+Z)$/.test(combo)) return;
    const command = CMDS.find((entry) => entry[4] !== 'editor' && this.keyFor(entry[0]) === combo);
    if (!command) return;
    event.preventDefault();
    this.run(command[0]);
    this.render();
  }

  /** Alan özel tuşları; işlendiyse true. */
  private fieldKey(target: HTMLElement, event: KeyboardEvent): boolean {
    const { ui, ws } = this;
    const field = target.dataset.f;
    const plain = !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;
    const menu = target.closest('[data-menu-list]');
    if (menu && /^(ArrowDown|ArrowUp|Home|End)$/.test(event.key)) {
      const items = [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
      const index = items.indexOf(target);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
      items[next]?.focus();
      return true;
    }
    if (
      menu &&
      ui.menu &&
      ui.menu.id !== 'all' &&
      (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
    ) {
      const index = MENUS.indexOf(ui.menu.id);
      const id =
        MENUS[(index + (event.key === 'ArrowRight' ? 1 : MENUS.length - 1)) % MENUS.length] ??
        'Dosya';
      const button = this.root.querySelector(`[data-menu="${id}"]`);
      if (button) {
        ui.menu = null;
        this.toggleMenu(id, button);
      }
      return true;
    }
    if (field === 'palette' && ui.palette) {
      const items = this.paletteList();
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (items.length)
          ui.palette.i =
            (Math.min(ui.palette.i, items.length - 1) +
              (event.key === 'ArrowDown' ? 1 : items.length - 1)) %
            items.length;
        return true;
      }
      if (event.key === 'Enter') {
        const item = items[Math.min(ui.palette.i, items.length - 1)];
        if (item) this.runPalette(item);
        return true;
      }
      return false;
    }
    if (field === 'composer') {
      const items = this.mentions();
      if (ui.mention && items.length) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          ui.mention.i =
            (ui.mention.i + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
          return true;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          const item = items[Math.min(ui.mention.i, items.length - 1)];
          if (item) this.pickMention(item);
          return true;
        }
      }
      if (event.key === 'Enter' && plain) {
        this.start();
        return true;
      }
      return false;
    }
    if (field === 'ask' && event.key === 'Enter' && !event.shiftKey) {
      this.askSend();
      return true;
    }
    if (field === 'commitmsg' && (event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      const commit = ws.commit();
      if (commit) this.say(`Commit ${commit.hash} oluşturuldu.`);
      return true;
    }
    if (field === 'term') {
      const term = ws.term;
      if (event.key === 'Enter') {
        const command = term.input;
        if (command.trim()) {
          term.hist.push(command);
          term.hi = -1;
          this.termRun(command);
        } else term.lines.push({ t: 'auth-lab $', k: 'cmd' });
        term.input = '';
        this.termScroll = true;
        return true;
      }
      if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && term.hist.length) {
        term.hi =
          event.key === 'ArrowUp'
            ? term.hi < 0
              ? term.hist.length - 1
              : Math.max(0, term.hi - 1)
            : term.hi < 0 || term.hi + 1 >= term.hist.length
              ? -1
              : term.hi + 1;
        term.input = term.hi < 0 ? '' : (term.hist[term.hi] ?? '');
        return true;
      }
      return false;
    }
    if (field === 'watch' && event.key === 'Enter') {
      const value = ws.dbg.winput.trim();
      if (!value) return false;
      ws.dbg.watch.push(value);
      ws.dbg.winput = '';
      return true;
    }
    if (field === 'dbg-eval' && event.key === 'Enter') {
      ws.dbgEval(ws.dbg.input);
      ws.dbg.input = '';
      return true;
    }
    return false;
  }

  // ---- olaylar
  private onMouseDown(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('[data-act="mention"]')) event.preventDefault();
    const act = target.getAttribute('data-act');
    if (act === 'menu-bg') {
      this.ui.menu = null;
      this.opener = null;
      event.preventDefault();
      this.render();
      return;
    }
    if (act === 'ctx-bg') {
      this.ui.ctx = null;
      event.preventDefault();
      this.render();
      return;
    }
    const group = target.closest<HTMLElement>('[data-group]');
    if (group) {
      const gi = Number(group.dataset.group);
      if (this.ui.fg !== gi && this.ui.groups[gi]) {
        this.ui.fg = gi;
        this.schedule();
      }
    }
  }

  private onMouseOver(event: MouseEvent): void {
    const ui = this.ui;
    if (!ui.menu || ui.menu.id === 'all') return;
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-menu]');
    const id = button?.dataset.menu;
    if (!button || !id || id === 'all' || id === ui.menu.id) return;
    this.toggleMenu(id, button);
    this.render();
  }

  private onInput(event: Event): void {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    const key = target.dataset.in;
    if (!key) return;
    const { ui, ws } = this;
    const value = target.value;
    switch (key) {
      case 's-q':
        ui.search.q = value;
        break;
      case 's-rep':
        ui.search.rep = value;
        break;
      case 'git-msg':
        ws.git.msg = value;
        break;
      case 'watch':
        ws.dbg.winput = value;
        break;
      case 'term':
        ws.term.input = value;
        break;
      case 'dbg-input':
        ws.dbg.input = value;
        break;
      case 'palette':
        if (ui.palette) {
          ui.palette.q = value;
          ui.palette.i = 0;
        }
        break;
      case 'key-filter':
        ui.keyFilter = value;
        break;
      case 'inline':
        if (ui.inline) {
          ui.inline.text = value;
          ui.inline.msg = '';
        }
        break;
      case 'qa':
        ui.qaText = value;
        break;
      case 'req': {
        ui.reqText = value;
        const match = /@([\w./-]*)$/.exec(value.slice(0, target.selectionStart ?? value.length));
        ui.mention = match ? { q: match[1] ?? '', i: 0 } : null;
        break;
      }
      default:
        return;
    }
    this.render();
  }

  private onClick(event: MouseEvent): void {
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || !this.root.contains(el) || (el as HTMLButtonElement).disabled) return;
    const act = el.dataset.act ?? '';
    if (act === 'menu-bg' || act === 'ctx-bg' || act === 'noop') return;
    const v = el.dataset.v ?? '';
    const w = el.dataset.w ?? '';
    if (this.action(act, v, w, el)) this.render();
  }

  /** data-act eylemleri. false dönerse yeniden çizim yapılmaz. */
  private action(act: string, v: string, w: string, el: HTMLElement): boolean {
    const { ui, ws } = this;
    const task = this.task;
    const num = Number(v);
    switch (act) {
      // başlık, menü, palet
      case 'menu':
        this.toggleMenu(v, el);
        return true;
      case 'menu-item': {
        const item = this.menuSections().flatMap((section) => section.items)[num];
        ui.menu = null;
        if (item) item.run();
        if (!this.focusSel && this.focusEditor === null && !ui.ask) this.restoreFocus();
        else this.opener = null;
        return true;
      }
      case 'ctx-item': {
        const item = this.ctxItems()[num];
        ui.ctx = null;
        this.opener = null;
        item?.run();
        return true;
      }
      case 'pal-bg':
        ui.palette = null;
        this.restoreFocus();
        return true;
      case 'pal-item': {
        const item = this.paletteList()[num];
        if (item) this.runPalette(item);
        return true;
      }
      case 'finder':
        this.openPalette('@');
        return true;
      case 'cmd':
        this.run(v);
        return true;
      case 'theme':
        this.setTheme(this.theme === 'light' ? 'dark' : 'light');
        return true;
      case 'side':
        this.showSide(v as Rail);
        return true;
      case 'close-drawer':
        this.closeDrawer();
        return true;
      case 'show-panel':
        this.showPanel(v as PanelTab);
        return true;
      case 'sb-tests':
        ui.rail = 'test';
        if (this.L.narrow) ui.drawer = 'side';
        else ui.side = true;
        return true;
      case 'focus-guide':
        this.focusGuide();
        return true;
      // gezgin ve yan panel
      case 'tree':
        this.openFile(v, null, this.L.narrow);
        return true;
      case 'fold':
        ui.collapsed[v] = !ui.collapsed[v];
        return true;
      case 'open-at': {
        const [line = 1, col = 1, len = 0] = w.split(',').map(Number);
        ui.snap = null;
        this.openAt(v, line, col, len);
        return true;
      }
      case 'outline-toggle':
        ui.outlineOpen = !ui.outlineOpen;
        return true;
      case 's-toggle': {
        const key = v as 'cs' | 'word' | 'regex';
        ui.search[key] = !ui.search[key];
        return true;
      }
      case 's-rep-toggle':
        ui.search.showRep = !ui.search.showRep;
        return true;
      case 's-replace-all':
        this.replaceAll();
        return true;
      case 'open-special':
        this.openSpecial(v);
        return true;
      case 'stage':
        ws.stage(v);
        return true;
      case 'unstage':
        ws.unstage(v);
        return true;
      case 'discard':
        this.discard(v);
        return true;
      case 'commit': {
        const commit = ws.commit();
        if (commit) this.say(`Commit ${commit.hash} oluşturuldu.`);
        return true;
      }
      case 'stage-all':
        ws.stageAll();
        this.say('Tüm değişiklikler hazırlandı.');
        return true;
      case 'commit-row':
        ui.agentTab = 'time';
        this.openAgent();
        return true;
      case 'run-tests':
        this.runAllTests();
        return true;
      case 'test-debug':
        ui.rail = 'debug';
        this.showPanel('debug');
        this.ws.dbgStop();
        this.dbgStart();
        return true;
      case 'dbg':
        if (v === 'start') this.dbgStart();
        else if (v === 'stop') this.dbgStop();
        else this.dbgStep(v as 'over' | 'into' | 'out');
        return true;
      case 'watch-remove':
        ws.dbg.watch.splice(num, 1);
        return true;
      // alt panel
      case 'ptab':
        ui.panel.tab = v as PanelTab;
        if (v === 'terminal') this.focusTo('[data-f="term"]');
        return true;
      case 'term-clear':
        ws.term.lines = [];
        return true;
      case 'term-focus':
        this.root.querySelector<HTMLElement>('[data-f="term"]')?.focus();
        return false;
      case 'show-verify': {
        const pending = ws.tasks.find((entry) =>
          entry.verify.some((command) => command.state === 'proposed'),
        );
        if (pending) ws.taskId = pending.id;
        ui.agentTab = 'tasks';
        this.openAgent();
        return true;
      }
      // editör grupları
      case 'tab': {
        const gi = Number(w);
        const group = ui.groups[gi];
        if (!group) return true;
        group.active = v;
        ui.fg = gi;
        if (v === 'diff') {
          if (task) task.needReview = false;
          ui.snap = null;
        }
        if (this.isFile(v)) this.focusEditor = gi;
        return true;
      }
      case 'tab-close':
        this.closeTab(Number(w), v);
        return true;
      case 'group-switch':
        ui.fg = (ui.fg + 1) % ui.groups.length;
        return true;
      case 'crumb-dir':
        ui.rail = 'files';
        if (this.L.narrow) ui.drawer = 'side';
        else ui.side = true;
        return true;
      case 'crumb-file':
        this.openPalette('@');
        return true;
      case 'crumb-symbol':
        this.openPalette('#', true);
        return true;
      case 'welcome':
        if (num === 0) this.openFile(paths.session, null, true);
        else if (num === 1)
          this.askReset(() => {
            this.beginTutorial(true);
          });
        else if (num === 2) this.run('runTests');
        else this.openAsk(ui.fg);
        return true;
      case 'diff-file':
        if (task) task.diffPath = v;
        return true;
      case 'diff-mode':
        ui.diffMode = v === 'split' ? 'split' : 'unified';
        return true;
      case 'conflict-open':
        ui.snap = null;
        this.openAt(v, Number(w) || 1, 1, 0);
        return true;
      case 'set':
        if (v === 'theme') this.setTheme(w === 'light' ? 'light' : 'dark');
        else if (v === 'model') {
          ws.model = w === 'cloud' ? 'cloud' : 'local';
          this.say(`Model: ${modelLabels[ws.model]}. Bir sonraki isteğe uygulanır.`);
        } else if (v === 'fontSize') {
          ui.settings.fontSize = Number(w);
          this.say(`Yazı boyutu: ${w} px.`);
        } else if (v === 'tabSize') {
          ui.settings.tabSize = Number(w);
          this.say(`Sekme boyutu: ${w}.`);
        }
        return true;
      case 'set-toggle': {
        const key = v as 'minimap' | 'guides' | 'complete' | 'ghost' | 'sr';
        ui.settings[key] = !ui.settings[key];
        this.say(`${TOGGLE_LABEL[key] ?? key}: ${ui.settings[key] ? 'açık' : 'kapalı'}.`);
        return true;
      }
      case 'key-edit': {
        ui.rec = v;
        ui.recMsg = '';
        this.say(
          `${CMDS.find((entry) => entry[0] === v)?.[1] ?? v} için yeni tuş birleşimine bas. Esc iptal eder.`,
        );
        return true;
      }
      case 'key-reset':
        ui.keymap = Object.fromEntries(Object.entries(ui.keymap).filter(([key]) => key !== v));
        ui.recMsg = `${CMDS.find((entry) => entry[0] === v)?.[1] ?? v} varsayılana döndü.`;
        return true;
      // çubuklar
      case 'snap':
        this.openSnap(v, Number(w) || 0, !!ui.snap);
        return true;
      case 'snap-view':
        this.openSnap(v);
        return true;
      case 'snap-undo':
        ui.snap = null;
        this.rollback(v);
        return true;
      case 'golive':
        this.goLive();
        return true;
      case 'ask-opt': {
        const option = ui.ask?.opts[num];
        ui.ask = null;
        if (option?.run) {
          option.run();
          if (!this.focusSel) this.restoreFocus();
          else this.opener = null;
        } else this.restoreFocus();
        return true;
      }
      case 'full-pick':
        this.replaceTab(v);
        return true;
      case 'full-cancel':
        ui.full = null;
        return true;
      // satır içi
      case 'inline-send':
        this.sendInline();
        return true;
      case 'inline-close':
        this.closeInline();
        return true;
      case 'inline-example':
        if (ui.inline) {
          ui.inline.text = v;
          ui.inline.msg = '';
          this.focusTo('[data-f="inline"]');
        }
        return true;
      case 'inline-approve': {
        const entry = this.inlineTask();
        if (entry) {
          ws.taskId = entry.id;
          this.approve(entry);
          this.focusSel = null;
        }
        return true;
      }
      case 'inline-apply': {
        const entry = this.inlineTask();
        const gi = ui.inline?.gi ?? ui.fg;
        if (entry) {
          this.apply(entry);
          this.focusSel = null;
          this.focusEditor = gi;
        }
        return true;
      }
      case 'inline-reject': {
        const entry = this.inlineTask();
        const gi = ui.inline?.gi ?? ui.fg;
        if (entry) this.cancel(entry);
        ui.inline = null;
        this.focusSel = null;
        this.focusEditor = gi;
        return true;
      }
      // ajan paneli
      case 'atab':
        ui.agentTab = v as AgentTab;
        return true;
      case 'ex-close':
        ui.ex = null;
        return true;
      case 'tut':
        this.tutorialAction(v);
        return true;
      case 'task':
        ws.taskId = v;
        return true;
      case 'new-task':
        ws.taskId = null;
        ui.agentTab = 'tasks';
        this.focusTo('[data-f="composer"]');
        return true;
      case 'gate':
        if (ui.gate?.kind === 'live') this.goLive();
        else if (ui.gate?.kind === 'pause') this.pauseGuide();
        return true;
      case 'pin-remove':
        ui.pins.splice(num, 1);
        return true;
      case 'mention': {
        const item = this.mentions()[num];
        if (item) this.pickMention(item);
        return true;
      }
      case 'use-example':
        ui.reqText = exampleRequest;
        this.focusTo('[data-f="composer"]');
        return true;
      case 'use-doc':
        ui.reqText = documentationRequest;
        this.focusTo('[data-f="composer"]');
        return true;
      case 'send':
        this.start();
        return true;
      case 'source': {
        const source = task?.plan?.sources[num];
        if (source) {
          this.openFile(source.path, [source.from, source.to], true);
          this.observe('source-reviewed');
        }
        return true;
      }
      case 'diff-at':
        this.openDiffAt(v);
        return true;
      case 'open-diff':
        this.openDiffAt();
        return true;
      case 'group-toggle':
        if (task && !task.applied) ws.toggleGroup(task, v);
        return true;
      case 'ex-variant':
        if (!task) return true;
        ws.revise(task, v === 'outside' ? 'outside' : v === 'large' ? 'large' : 'initial');
        this.openDiffAt(v === 'initial' ? paths.env : undefined);
        return true;
      case 'expire-now':
        this.expire(task);
        return true;
      case 'show-conflict':
        this.showConflict(v);
        return true;
      case 'verify-run':
        this.runVerify(task, num);
        return true;
      case 'verify-reject':
        if (task) {
          ws.rejectVerify(task, num);
          this.say(`Komut reddedildi: ${task.verify[num]?.cmd ?? ''}`);
        }
        return true;
      case 'undo':
        this.rollback(v);
        return true;
      case 'remove-blocked':
        if (task) {
          ws.revise(task, 'clean');
          this.openDiffAt();
          this.focusTo('[data-f="approve"]');
        }
        return true;
      case 'review-large':
        if (task && ws.reviewLarge(task)) this.say('Büyük düzenleme incelendi.');
        return true;
      case 'refresh-plan':
        if (task) ws.refresh(task);
        return true;
      case 'approve':
        this.approve(task);
        return true;
      case 'apply':
        this.apply(task);
        return true;
      case 'cancel-task':
        this.askCancel(task);
        return true;
      case 'revise-plan':
        if (task?.plan && !task.applied && !task.cancelled) {
          ws.refresh(task);
          this.say(`Plan v${task.plan.rev} hazırlandı. Yeni diff ve onay gerekiyor.`);
        }
        return true;
      case 'model':
        ws.model = v === 'cloud' ? 'cloud' : 'local';
        this.say(`Model: ${modelLabels[ws.model]}. Bir sonraki isteğe uygulanır.`);
        return true;
      // masaüstü
      case 'open-folder':
        void this.chooseLocal();
        return true;
      case 'open-recent':
        if (v) void this.chooseLocal(false, v);
        return true;
      case 'switch-confirm':
        void this.chooseLocal(true, v || null);
        return true;
      case 'open-setup':
        this.openSetup();
        return true;
      case 'mode-practice':
        this.enterPractice();
        return true;
      case 'return-local':
        this.returnLocal();
        return true;
      case 'sheet-close':
      case 'sheet-bg':
        this.closeSheet();
        return true;
      case 'reload-file':
      case 'reload-confirm':
        if (v) void this.reloadLocal(v);
        return true;
      case 'setup-consent':
        if (this.sheet?.kind === 'setup')
          this.sheet = { ...this.sheet, consent: (el as HTMLInputElement).checked };
        return true;
      case 'setup-submit':
        this.submitCloud();
        return true;
      case 'setup-local':
        void this.changeSetup((api) => api.selectLocalProfile(), SETUP_COPY.local);
        return true;
      case 'setup-remove-key':
        void this.changeSetup((api) => api.removeCloudKey(), SETUP_COPY.removed);
        return true;
      // vizyon katmanı
      case 'vision-card': {
        const card = v as VisionCard;
        ui.vision.card = ui.vision.card === card ? null : card;
        if (ui.vision.card) this.focusTo('#vision-detail [data-act="vision-back"]');
        return true;
      }
      case 'vision-back': {
        const card = ui.vision.card;
        ui.vision.card = null;
        if (card) this.focusTo(`[data-act="vision-card"][data-v="${card}"]`);
        return true;
      }
      case 'vision-note':
        ws.taskId = null;
        ui.reqText = documentationRequest;
        ui.agentTab = 'tasks';
        this.openAgent();
        this.focusTo('[data-f="composer"]');
        this.say('Belgeleme isteği ajan kutusuna yazıldı. Göndermek senin kararın.');
        return true;
      case 'vision-risk':
        ui.vision = { ...ui.vision, high: v === 'high', checked: [], confirmed: false };
        return true;
      case 'vision-risk-file': {
        const checked = ui.vision.checked.includes(v)
          ? ui.vision.checked.filter((entry) => entry !== v)
          : [...ui.vision.checked, v];
        ui.vision = { ...ui.vision, checked, confirmed: false };
        return true;
      }
      case 'vision-approve':
        if (!ui.vision.high || ui.vision.checked.length === RISK_FILES.length) {
          ui.vision.confirmed = true;
          this.say('Örnek onay kaydedildi. Çalışma alanına yazılmadı.');
        }
        return true;
      case 'qa-suggest':
        ui.qaText = el.textContent;
        this.askSend();
        return true;
      case 'qa-send':
        this.askSend();
        return true;
      default:
        return false;
    }
  }

  private tutorialAction(kind: string): void {
    const ui = this.ui;
    const tut = ui.tut;
    switch (kind) {
      case 'start':
      case 'restart':
        this.askReset(() => {
          this.beginTutorial(true);
        });
        break;
      case 'unguided':
        this.askReset(() => {
          this.beginTutorial(false);
        });
        break;
      case 'pause':
        this.pauseGuide();
        break;
      case 'resume':
        this.resumeGuide();
        break;
      case 'close':
        ui.tut = { phase: 'idle', idx: 0, done: false, why: false, hints: true };
        ui.gate = null;
        break;
      case 'why':
        tut.why = !tut.why;
        break;
      case 'hints':
        tut.hints = !tut.hints;
        break;
      case 'prev':
        if (tut.idx > 0) {
          tut.idx--;
          tut.done = true;
          tut.why = false;
        }
        break;
      case 'next':
        if (!tut.done) break;
        if (tut.idx === STEPS.length - 1) {
          tut.phase = 'finished';
          this.say('İlk Görev tamamlandı.');
        } else {
          tut.idx++;
          tut.done = false;
          tut.why = false;
          this.focusTo('[data-f="guide"]');
          this.say(`Adım ${tut.idx + 1}: ${STEPS[tut.idx]?.title ?? ''}.`);
        }
        break;
    }
  }

  // ---- çizim
  private schedule(): void {
    if (this.queued) return;
    this.queued = requestAnimationFrame(() => {
      this.queued = 0;
      this.render();
    });
  }

  private $(selector: string): HTMLElement {
    const el = this.root.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`Eksik öğe: ${selector}`);
    return el;
  }

  private patch(region: string, html: string): void {
    if (this.regions.get(region) === html) return;
    const target = this.root.querySelector(`[data-region="${region}"]`);
    if (!target) return;
    this.regions.set(region, html);
    morph(target, parse(html), this.scroll);
  }

  render(): void {
    if (this.queued) {
      cancelAnimationFrame(this.queued);
      this.queued = 0;
    }
    const { ui } = this;
    const diags = this.editors.diagnostics();
    this.diags = this.local ? diags.filter((diag) => this.isFile(diag.path)) : diags;
    this.L = this.layout();
    this.syncReview();
    if (ui.fg >= ui.groups.length) ui.fg = 0;
    const L = this.L;
    const grid = this.$('[data-grid]');
    grid.style.gridTemplateRows = `${L.titleH}px minmax(0,1fr) ${L.statusH}px`;
    const body = this.$('[data-body]');
    body.style.gridTemplateColumns = L.narrow
      ? `${L.railW}px minmax(0,1fr)`
      : `44px ${ui.side ? '256px ' : ''}minmax(0,1fr)${ui.agentOpen ? ' 368px' : ''}`;
    this.$('[data-scrim]').style.display = L.narrow && ui.drawer ? 'block' : 'none';
    this.patch('title', titleView(this));
    this.patch('rail', railView(this));
    this.patch('side', sideView(this));
    this.patch('bars', barsView(this));
    for (const gi of [0, 1]) {
      const section = this.$(`[data-group="${gi}"]`);
      const shown = !!ui.groups[gi] && !(L.narrow && ui.groups.length > 1 && gi !== ui.fg);
      section.style.display = shown ? 'flex' : 'none';
      section.style.borderLeft = gi && !L.narrow ? '1px solid var(--color-divider)' : '0';
      this.patch(`gh${gi}`, groupHeadView(this, gi));
      this.patch(`gs${gi}`, specialView(this, gi));
    }
    this.patch('panel', panelView(this));
    this.patch('agent', agentView(this));
    this.patch('status', statusView(this));
    this.patch('overlay', overlayView(this));
    const live = this.$('[data-live]');
    if (live.textContent !== ui.live) live.textContent = ui.live;
    this.syncEditors();
    // İmleç bilgisi modeller bağlandıktan sonra kesinleşir; imlece bağlı bölgeler yeniden eşitlenir (değişmeyen HTML atlanır).
    this.patch('side', sideView(this));
    for (const gi of [0, 1]) this.patch(`gh${String(gi)}`, groupHeadView(this, gi));
    this.patch('status', statusView(this));
    if (this.termScroll) {
      const panel = this.root.querySelector('[data-scroll^="panel-"]');
      if (panel) panel.scrollTop = panel.scrollHeight;
      this.termScroll = false;
    }
    if (this.qaScroll) {
      const pane = this.root.querySelector('[data-scroll="agent-ask"]');
      if (pane) pane.scrollTop = pane.scrollHeight;
      this.qaScroll = false;
    }
    this.applyFocus();
  }

  private syncEditors(): void {
    const { ui, ws, editors } = this;
    const local = this.local;
    editors.setSpace(local);
    editors.syncBuffers(local ? (this.desktop?.native.files ?? {}) : ws.buffers());
    editors.syncSaved(local ? null : ws.files);
    const snapshot = this.snapFiles();
    const frame = local ? null : ws.dbgFrame();
    for (const gi of [0, 1]) {
      const group = ui.groups[gi];
      const zone = this.zones[gi];
      if (!zone) continue;
      if (!group) {
        if (editors.has(gi)) {
          editors.zone(gi, 0, 0, null);
          editors.show(gi, null, { readOnly: true, snapshot: null });
        }
        continue;
      }
      if (!editors.has(gi)) editors.mount(gi, this.$(`[data-monaco="${gi}"]`));
      const path = this.activeFile(gi);
      const readOnly = local
        ? !!path && !this.desktop?.canEdit(path)
        : !!snapshot || (!!path && isProtected(path));
      editors.show(gi, path, { readOnly, snapshot });
      if (path) {
        const text = snapshot ? (snapshot[path] ?? '') : this.text(path);
        const plain = !!snapshot || local;
        const decorations = {
          frames: plain ? [] : editorFrames(ws, path, text),
          breakpoints: plain ? [] : (ws.dbg.bps[path] ?? []),
          exec: !snapshot && frame?.path === path ? frame.line : 0,
          git: plain ? {} : ws.lineMarks(path),
          highlight:
            ui.highlight?.path === path
              ? ([ui.highlight.from, ui.highlight.to] as [number, number])
              : null,
        };
        const sig = `${local ? 'L:' : ''}${path}|${snapshot ? 's' : ''}|${String(readOnly)}|${text.length}|${JSON.stringify(decorations)}`;
        if (this.decoSig.get(gi) !== sig) {
          this.decoSig.set(gi, sig);
          editors.decorate(gi, decorations);
        }
      } else this.decoSig.delete(gi);
      const inline = path && !snapshot && !local ? inlineZone(this, gi, path) : null;
      if (inline) {
        const current = zone.firstElementChild;
        if (current) morph(current, parse(inline.html), this.scroll);
        else zone.innerHTML = inline.html;
        editors.zone(gi, inline.after, inline.height, zone);
      } else editors.zone(gi, 0, 0, null);
      const select = this.selects.get(gi);
      if (select && path) {
        editors.select(gi, ...select);
        this.selects.delete(gi);
      }
      const reveal = this.reveals.get(gi);
      if (reveal && path) {
        editors.reveal(gi, reveal.line, reveal.col, reveal.len, reveal.focus);
        this.reveals.delete(gi);
        if (reveal.focus && this.focusEditor === gi) this.focusEditor = null;
      }
      if (this.focusEditor === gi && path) {
        editors.focus(gi);
        this.focusEditor = null;
      }
    }
    const minimapFor = (gi: number) =>
      !this.L.narrow && this.groupW() > 560 && gi < ui.groups.length;
    const sig = `${JSON.stringify(ui.settings)}|${this.L.narrow}|${this.groupW()}|${ui.groups.length}`;
    if (sig !== this.optionsSig) {
      this.optionsSig = sig;
      editors.setOptions(ui.settings, minimapFor);
    }
  }

  private applyFocus(): void {
    const selector = this.focusSel;
    if (!selector) return;
    const el = this.root.querySelector<HTMLElement>(selector);
    if (el && !(el as HTMLButtonElement).disabled) {
      this.focusSel = null;
      el.focus({ preventScroll: false });
      if (el instanceof HTMLInputElement && el.dataset.f === 'palette')
        el.setSelectionRange(el.value.length, el.value.length);
    } else if (++this.focusTries > 2) this.focusSel = null;
    else
      requestAnimationFrame(() => {
        this.applyFocus();
      });
  }
}

const host = document.getElementById('app');
if (host) {
  const app = new App(host);
  (window as unknown as { __ide?: App }).__ide = app;
}
