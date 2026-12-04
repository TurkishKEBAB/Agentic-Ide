import { reverseChange, type UndoConflict } from './core/history';
import { diffLines, patchCounts } from './core/patch';
import {
  documentationRequest,
  makePlan,
  type Change,
  type Plan,
  type PlanVariant,
} from './core/plan';
import { paths, projectFiles, WORKSET_LIMIT, type Files } from './core/project';
import { checkPlan, redactSecrets as redactAssigned, type Finding } from './core/safety';
import { APPROVAL_MS, exampleRequest, modelLabels, type ModelId } from './core/request';

export { documentationRequest, exampleRequest, modelLabels, paths, WORKSET_LIMIT, APPROVAL_MS };
export type { ModelId };

/** Tasarımdaki gibi: sağlayıcı anahtarlarında (sk_test_) öneki korur, diğer gizli atamaları tümden maskeler. */
export function redactSecrets(line: string): string {
  const masked = line.replace(/\b(sk_(?:test|live)_)[A-Za-z0-9_-]{8,}/g, '$1••••••••');
  return redactAssigned(masked);
}
export type { Change, Finding, Files, UndoConflict, PlanVariant };

export const ORDER = [
  paths.session,
  paths.login,
  paths.token,
  paths.middleware,
  paths.env,
  paths.readme,
];
export const TREE: { id: string; label: string; depth: number; folder: boolean; up: string[] }[] = [
  { id: 'src', label: 'src', depth: 0, folder: true, up: [] },
  { id: 'src/auth', label: 'auth', depth: 1, folder: true, up: ['src'] },
  { id: paths.session, label: 'session.ts', depth: 2, folder: false, up: ['src', 'src/auth'] },
  { id: paths.login, label: 'login.ts', depth: 2, folder: false, up: ['src', 'src/auth'] },
  { id: paths.token, label: 'token.ts', depth: 2, folder: false, up: ['src', 'src/auth'] },
  { id: 'src/http', label: 'http', depth: 1, folder: true, up: ['src'] },
  {
    id: paths.middleware,
    label: 'middleware.ts',
    depth: 2,
    folder: false,
    up: ['src', 'src/http'],
  },
  { id: paths.env, label: '.env', depth: 0, folder: false, up: [] },
  { id: paths.readme, label: 'README.md', depth: 0, folder: false, up: [] },
];

export const MILE = {
  cancelled: 'İptal edildi',
  request: 'İstek',
  plan: 'Plan',
  controls: 'Kontroller',
  decision: 'Onay',
  applied: 'Uygulandı',
  reverted: 'Geri alındı',
  conflict: 'Geri alma durdu',
  verify: 'Doğrulama',
} as const;
export type Stage = keyof typeof MILE;
export const RULE: Record<Finding['rule'], string> = {
  boundary: 'Çalışma alanı dışı yol',
  protected: 'Korumalı dosya',
  secret: 'Gizli anahtar',
  anchor: 'Çapa bulunamadı',
};

export const name = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
export const dir = (path: string): string =>
  path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
export const lang = (path: string): 'ts' | 'md' | 'env' =>
  path.endsWith('.ts') ? 'ts' : path.endsWith('.md') ? 'md' : 'env';
export const glyph = (path: string): string => ({ ts: 'TS', md: 'MD', env: 'ENV' })[lang(path)];
export const LANG_LABEL = { ts: 'TypeScript', md: 'Markdown', env: 'Ortam' } as const;
export const isProtected = (path: string): boolean => /(?:^|\/)\.env[^/]*$/.test(path);
export const counts = (change: { before: string; after: string }): { a: number; r: number } => {
  const c = patchCounts(change.before, change.after);
  return { a: c.added, r: c.removed };
};

export function hash7(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `0000000${(hash >>> 0).toString(16)}`.slice(-7);
}

export interface Diag {
  path: string;
  line: number;
  col: number;
  endCol: number;
  message: string;
  code: string;
  severity: 'error' | 'warning';
}
export interface Frame {
  stage: Stage;
  time: number;
  detail: string;
  rev?: number;
  files: Readonly<Files>;
}
export interface Group {
  id: string;
  title: string;
  detail: string;
  linked: boolean;
  changes: Change[];
}
export interface Source {
  path: string;
  from: number;
  to: number;
  reason: string;
}
export interface TaskPlan {
  rev: number;
  base: number;
  variant: PlanVariant | 'inline';
  groups: Group[];
  sources: Source[];
  problems: string[];
}
export interface Pin {
  label: string;
  path: string;
  line: number;
}
export interface VerifyCmd {
  cmd: string;
  why: string;
  state: 'proposed' | 'rejected' | 'done';
  ok?: boolean;
  out?: string;
}
export interface InlineEdit {
  start: number;
  del: number;
  ins: string[];
  title: string;
  reason: string;
}
export interface Task {
  id: string;
  text: string;
  origin: 'agent' | 'inline';
  /** İsteğin gönderildiği (simüle edilen) model. */
  model: ModelId;
  pins: Pin[];
  plan: TaskPlan | null;
  sel: Record<string, boolean>;
  approval: { key: string; expiresAt: number } | null;
  reviewedKey: string | null;
  largeKey: string | null;
  expired: boolean;
  needReview: boolean;
  notice: string;
  cancelled: boolean;
  verify: VerifyCmd[];
  inline: { path: string; sl: number; el: number; edit: InlineEdit } | null;
  diffPath: string | null;
  frames: Frame[];
  applied: { changes: Change[] } | null;
  reverted: boolean;
  conflict: UndoConflict[] | null;
}
export interface TermLine {
  t: string;
  k: 'cmd' | 'out' | 'err' | 'ok' | 'dim' | 'agent';
}
export interface TestResult {
  id: string;
  suite: string;
  name: string;
  ok: boolean;
  msg: string;
  path: string;
  line: number;
  ms: number;
  notRun?: boolean;
}
export interface DebugStep {
  path: string;
  line: number;
  fn: string;
  vars: [string, string, string][];
  stack: { fn: string; loc: string }[];
}
export interface Commit {
  hash: string;
  msg: string;
  files: string[];
}

export class Workspace {
  readonly initial: Readonly<Files> = Object.freeze(projectFiles());
  files: Files = projectFiles();
  drafts: Record<string, string> = {};
  cv = 0;
  tasks: Task[] = [];
  taskId: string | null = null;
  /** Bir sonraki isteğin modeli. */
  model: ModelId = 'local';
  private seq = 23;
  git = { head: { ...this.initial }, staged: {} as Files, commits: [] as Commit[], msg: '' };
  testRun: { results: TestResult[]; cv: number } | null = null;
  term = { lines: [] as TermLine[], input: '', hist: [] as string[], hi: -1 };
  dbg = {
    bps: {} as Record<string, number[]>,
    session: null as null | { steps: DebugStep[]; result: string; idx: number; done: boolean },
    console: [] as TermLine[],
    watch: [] as string[],
    input: '',
    winput: '',
  };

  constructor() {
    this.git.commits.push({
      hash: hash7(`İlk sürüm${JSON.stringify(this.initial)}`),
      msg: 'İlk sürüm',
      files: ORDER.slice(),
    });
  }

  get current(): Task | null {
    return this.tasks.find((task) => task.id === this.taskId) ?? null;
  }
  buffer(path: string): string {
    return this.drafts[path] ?? this.files[path] ?? '';
  }
  buffers(): Files {
    return Object.fromEntries(ORDER.map((path) => [path, this.buffer(path)]));
  }
  dirty(path: string): boolean {
    return this.drafts[path] !== undefined && this.drafts[path] !== this.files[path];
  }
  dirtyPaths(): string[] {
    return ORDER.filter((path) => this.dirty(path));
  }

  setBuffer(path: string, text: string): boolean {
    if (isProtected(path) || this.files[path] === undefined) return false;
    if (text === this.files[path]) Reflect.deleteProperty(this.drafts, path);
    else this.drafts[path] = text;
    return true;
  }

  save(path: string): boolean {
    if (!this.dirty(path)) return false;
    const draft = this.drafts[path];
    if (draft === undefined) return false;
    this.files[path] = draft;
    Reflect.deleteProperty(this.drafts, path);
    this.cv++;
    return true;
  }

  saveAll(): string[] {
    return this.dirtyPaths().filter((path) => this.save(path));
  }
  discardDraft(path: string): void {
    Reflect.deleteProperty(this.drafts, path);
  }

  // ---- görevler ----
  completed(task: Task | null): boolean {
    return !!task?.applied;
  }
  key(task: Task): string {
    return `${task.id}:${task.plan?.rev}:${this.cv}:${Object.keys(task.sel)
      .filter((id) => task.sel[id])
      .sort()
      .join(',')}`;
  }
  allChanges(task: Task): Change[] {
    return task.plan?.groups.flatMap((group) => group.changes) ?? [];
  }
  selChanges(task: Task): Change[] {
    return (
      task.plan?.groups.filter((group) => task.sel[group.id]).flatMap((group) => group.changes) ??
      []
    );
  }
  selGroups(task: Task): Group[] {
    return task.plan?.groups.filter((group) => task.sel[group.id]) ?? [];
  }
  stale(task: Task): boolean {
    return !!task.plan && !task.applied && !task.cancelled && task.plan.base !== this.cv;
  }
  open(task: Task): boolean {
    return !!task.plan && !task.applied && !task.cancelled;
  }

  private asPlan(task: Task): Plan {
    return {
      groups: task.plan?.groups ?? [],
      anchorProblems: task.plan?.problems ?? [],
    } as unknown as Plan;
  }

  findings(task: Task): Finding[] {
    if (!task.plan || task.applied || task.cancelled) return [];
    return checkPlan(this.asPlan(task), this.files, this.selChanges(task)).blocking;
  }

  report(task: Task): { files: number; lines: number; large: boolean } {
    if (!task.plan) return { files: 0, lines: 0, large: false };
    const report = checkPlan(this.asPlan(task), this.files, this.selChanges(task));
    return { files: report.files, lines: report.lines, large: report.large };
  }

  largeOk(task: Task): boolean {
    return task.largeKey === this.key(task);
  }
  reviewed(task: Task): boolean {
    return !!task.plan && task.reviewedKey === this.key(task);
  }
  draftsInSel(task: Task): string[] {
    return [...new Set(this.selChanges(task).map((change) => change.path))].filter((path) =>
      this.dirty(path),
    );
  }

  canReviewLarge(task: Task | null): boolean {
    return (
      !!task &&
      this.open(task) &&
      this.report(task).large &&
      !this.findings(task).length &&
      !this.stale(task) &&
      this.reviewed(task)
    );
  }

  canApprove(task: Task | null): boolean {
    if (!task || !this.open(task) || this.stale(task) || this.findings(task).length) return false;
    if (this.report(task).large && !this.largeOk(task)) return false;
    return this.selChanges(task).length > 0 && this.reviewed(task);
  }

  canApply(task: Task | null, now = Date.now()): boolean {
    return (
      !!task?.approval &&
      task.approval.key === this.key(task) &&
      task.approval.expiresAt > now &&
      this.canApprove(task) &&
      this.selChanges(task).every((change) => this.files[change.path] === change.before) &&
      !this.draftsInSel(task).length
    );
  }

  lease(task: Task, now = Date.now()): string {
    const seconds = Math.max(0, Math.ceil(((task.approval?.expiresAt ?? now) - now) / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }

  invalidate(task: Task, notice: string): void {
    task.approval = null;
    task.reviewedKey = null;
    task.largeKey = null;
    task.notice = notice;
  }

  rec(task: Task, stage: Stage, detail: string, time = Date.now()): void {
    task.frames.push({
      stage,
      time,
      detail,
      ...(task.plan ? { rev: task.plan.rev } : {}),
      files: Object.freeze({ ...this.files }),
    });
  }

  private newTask(text: string, origin: Task['origin'], pins: Pin[] = []): Task {
    const task: Task = {
      id: `N-${String(++this.seq).padStart(3, '0')}`,
      text,
      origin,
      model: this.model,
      pins,
      plan: null,
      sel: {},
      approval: null,
      reviewedKey: null,
      largeKey: null,
      expired: false,
      needReview: false,
      notice: '',
      cancelled: false,
      verify: [],
      inline: null,
      diffPath: null,
      frames: [],
      applied: null,
      reverted: false,
      conflict: null,
    };
    this.tasks.push(task);
    this.taskId = task.id;
    return task;
  }

  start(text: string, pins: Pin[] = [], time = Date.now()): Task | null {
    const value = text.trim();
    if (!value) return null;
    const task = this.newTask(value, 'agent', pins.slice());
    this.rec(
      task,
      'request',
      `İstek alındı.${pins.length ? ` Sabit bağlam: ${pins.map((pin) => pin.label).join(', ')}.` : ''}`,
      time,
    );
    this.revise(task, value === documentationRequest ? 'clean' : 'initial', time);
    return task;
  }

  revise(task: Task, variant: PlanVariant, time = Date.now()): void {
    if (task.applied || task.cancelled) return;
    const previous = task.plan;
    const raw = makePlan(
      { id: task.id, text: task.text, model: task.model, time },
      this.files,
      (previous?.rev ?? 0) + 1,
      this.cv,
      variant,
    );
    const pinSources = task.pins.map((pin) => ({
      path: pin.path,
      from: pin.line,
      to: pin.line,
      reason: `Sabitlendi · ${pin.label}`,
    }));
    task.plan = {
      rev: raw.revision,
      base: this.cv,
      variant,
      problems: raw.anchorProblems,
      groups: raw.groups.map((group) => ({
        id: group.id,
        title: group.title,
        detail: group.detail,
        linked: group.linked,
        changes: group.changes,
      })),
      sources: [
        ...pinSources,
        ...raw.sources.map((source) => ({
          path: source.path,
          from: source.from,
          to: source.to,
          reason: source.reason,
        })),
      ],
    };
    const keep = previous?.variant === variant;
    const old = task.sel;
    task.sel = Object.fromEntries(
      task.plan.groups.map((group) => [
        group.id,
        keep ? !!old[group.id] : group.id !== 'notes' || task.text === documentationRequest,
      ]),
    );
    if (!this.allChanges(task).some((change) => change.path === task.diffPath))
      task.diffPath = this.allChanges(task)[0]?.path ?? null;
    task.expired = false;
    task.needReview = false;
    this.invalidate(
      task,
      previous ? `Plan v${task.plan.rev} hazır. Yeni diff incelemesi ve onay gerekiyor.` : '',
    );
    this.rec(task, 'plan', `Plan v${task.plan.rev} hazırlandı.`, time);
  }

  refresh(task: Task): void {
    if (task.origin === 'inline' && task.inline) this.reviseInline(task);
    else if (task.plan && task.plan.variant !== 'inline') this.revise(task, task.plan.variant);
  }

  toggleGroup(task: Task, id: string): void {
    if (!this.open(task)) return;
    task.sel[id] = !task.sel[id];
    this.invalidate(task, 'Grup seçimi değişti. Yeni diff incelemesi ve onay gerekiyor.');
  }

  review(task: Task, path: string | null): boolean {
    if (
      !this.open(task) ||
      task.needReview ||
      this.stale(task) ||
      !path ||
      !this.selChanges(task).some((change) => change.path === path)
    )
      return false;
    const key = this.key(task);
    if (task.reviewedKey === key) return false;
    task.reviewedKey = key;
    task.notice = '';
    return true;
  }

  reviewLarge(task: Task): boolean {
    if (!this.canReviewLarge(task)) return false;
    task.largeKey = this.key(task);
    return true;
  }

  recordControls(task: Task, time = Date.now()): void {
    const finds = this.findings(task);
    const detail = finds.length
      ? `${finds.length} engelleyici bulgu.`
      : this.report(task).large && !this.largeOk(task)
        ? 'Büyük düzenleme incelemesi bekleniyor.'
        : 'Yazma kontrolleri temiz.';
    const last = task.frames.at(-1);
    if (last?.stage !== 'controls' || last.detail !== detail)
      this.rec(task, 'controls', detail, time);
  }

  approve(task: Task, now = Date.now()): boolean {
    this.tick(now);
    if (task.approval || !this.canApprove(task)) return false;
    this.recordControls(task, now);
    task.approval = { key: this.key(task), expiresAt: now + APPROVAL_MS };
    task.expired = false;
    task.notice = '';
    this.rec(
      task,
      'decision',
      `${this.selGroups(task).length} grup 10 dakika için onaylandı.`,
      now,
    );
    return true;
  }

  tick(now = Date.now()): Task[] {
    const expired: Task[] = [];
    for (const task of this.tasks) {
      if (!task.approval || task.approval.expiresAt > now) continue;
      this.expire(task);
      expired.push(task);
    }
    return expired;
  }

  expire(task: Task): void {
    if (!task.approval) return;
    this.invalidate(task, 'Onayın süresi doldu. Diff’i incele ve yeniden onayla.');
    task.expired = true;
    task.needReview = true;
  }

  apply(task: Task, now = Date.now()): boolean {
    this.tick(now);
    if (!this.canApply(task, now)) return false;
    const changes = this.selChanges(task);
    for (const change of changes) this.files[change.path] = change.after;
    this.cv++;
    task.applied = { changes };
    this.invalidate(task, '');
    this.rec(task, 'applied', `${changes.length} dosya geçerli onayla yazıldı.`, now);
    task.verify = [
      {
        cmd: 'npx tsc --noEmit',
        why: 'Tip denetimi: yamadan sonra derleme hatası kalmamalı.',
        state: 'proposed',
      },
      { cmd: 'npm test', why: 'Senaryo testleri: oturum davranışını doğrular.', state: 'proposed' },
    ];
    for (const other of this.tasks)
      if (other !== task && this.open(other)) this.invalidate(other, '');
    return true;
  }

  cancel(task: Task): boolean {
    if (!task.plan || task.applied || task.cancelled) return false;
    this.rec(task, 'cancelled', 'Kullanıcı görevi iptal etti.');
    task.cancelled = true;
    task.approval = null;
    if (this.taskId === task.id)
      this.taskId = this.tasks.filter((other) => this.open(other)).at(-1)?.id ?? null;
    return true;
  }

  canRollback(id: string): boolean {
    return this.tasks
      .filter((task) => task.applied)
      .slice(-10)
      .some((task) => task.id === id && !task.reverted);
  }

  rollback(
    id: string,
  ):
    | { status: 'unavailable' }
    | { status: 'dirty'; paths: string[] }
    | { status: 'conflict'; conflicts: UndoConflict[] }
    | { status: 'reverted' } {
    const task = this.tasks.find((entry) => entry.id === id);
    if (!task?.applied || !this.canRollback(id)) return { status: 'unavailable' };
    const dirty = task.applied.changes
      .map((change) => change.path)
      .filter((path) => this.dirty(path));
    if (dirty.length) {
      task.notice = `Geri almadan önce taslağı kaydet ya da bırak: ${dirty.map(name).join(', ')}.`;
      return { status: 'dirty', paths: dirty };
    }
    const next: Files = {};
    const conflicts: UndoConflict[] = [];
    for (const change of task.applied.changes) {
      const result = reverseChange(change, this.files[change.path]);
      if ('conflict' in result) conflicts.push(result.conflict);
      else next[change.path] = result.text;
    }
    if (conflicts.length) {
      task.conflict = conflicts;
      this.rec(task, 'conflict', `${conflicts.length} çakışma. Canlı içerik korundu.`);
      return { status: 'conflict', conflicts };
    }
    Object.assign(this.files, next);
    this.cv++;
    task.reverted = true;
    task.conflict = null;
    task.notice = '';
    for (const other of this.tasks) if (this.open(other)) this.invalidate(other, '');
    this.rec(task, 'reverted', 'Ters yama uygulandı. Sonraki bağımsız düzenlemeler korundu.');
    return { status: 'reverted' };
  }

  // ---- satır içi istek ----
  startInline(path: string, sl: number, el: number, text: string): Task | null {
    const lines = this.files[path]?.split('\n');
    const edit = lines ? inlineEdit(path, lines, sl - 1, el - 1, text) : null;
    if (!lines || !edit) return null;
    const task = this.newTask(text.trim(), 'inline');
    task.inline = { path, sl, el, edit };
    this.rec(task, 'request', `Satır içi istek: ${name(path)} ${sl}–${el}.`);
    this.buildInline(task, 1);
    this.rec(task, 'plan', 'Plan v1 hazırlandı.');
    task.reviewedKey = this.key(task);
    return task;
  }

  private buildInline(task: Task, rev: number): boolean {
    const inline = task.inline;
    if (!inline) return false;
    const source = this.files[inline.path];
    if (source === undefined) return false;
    const lines = source.split('\n');
    const edit = inlineEdit(inline.path, lines, inline.sl - 1, inline.el - 1, task.text);
    if (!edit) return false;
    inline.edit = edit;
    const after = lines.slice();
    after.splice(edit.start, edit.del, ...edit.ins);
    task.plan = {
      rev,
      base: this.cv,
      variant: 'inline',
      problems: [],
      sources: [{ path: inline.path, from: inline.sl, to: inline.el, reason: 'Seçili satırlar.' }],
      groups: [
        {
          id: 'inline',
          title: edit.title,
          detail: `Satır içi istek · ${name(inline.path)}`,
          linked: false,
          changes: [
            {
              path: inline.path,
              title: edit.title,
              reason: edit.reason,
              before: source,
              after: after.join('\n'),
            },
          ],
        },
      ],
    };
    task.sel = { inline: true };
    task.diffPath = inline.path;
    return true;
  }

  reviseInline(task: Task): void {
    if (!task.inline || !task.plan || !this.open(task)) return;
    if (!this.buildInline(task, task.plan.rev + 1)) {
      this.cancel(task);
      return;
    }
    this.invalidate(task, `Plan v${task.plan.rev} hazır.`);
    task.reviewedKey = this.key(task);
    this.rec(task, 'plan', `Plan v${task.plan.rev} hazırlandı.`);
  }

  // ---- git ----
  gitChanges(): {
    staged: { path: string; code: string }[];
    unstaged: { path: string; code: string }[];
  } {
    const staged: { path: string; code: string }[] = [];
    const unstaged: { path: string; code: string }[] = [];
    for (const path of ORDER) {
      const head = this.git.head[path];
      const index = path in this.git.staged ? this.git.staged[path] : head;
      const work = this.files[path];
      if (path in this.git.staged && this.git.staged[path] !== head)
        staged.push({ path, code: head === undefined ? 'A' : 'M' });
      if (work !== index)
        unstaged.push({ path, code: index === undefined ? 'U' : work === undefined ? 'D' : 'M' });
    }
    return { staged, unstaged };
  }

  stage(path: string): void {
    const text = this.files[path];
    if (text !== undefined) this.git.staged[path] = text;
  }
  unstage(path: string): void {
    Reflect.deleteProperty(this.git.staged, path);
  }
  stageAll(): void {
    for (const change of this.gitChanges().unstaged) this.stage(change.path);
  }

  discard(path: string): void {
    const base = path in this.git.staged ? this.git.staged[path] : this.git.head[path];
    if (base === undefined) return;
    this.files[path] = base;
    Reflect.deleteProperty(this.drafts, path);
    this.cv++;
    for (const task of this.tasks) if (this.open(task)) this.invalidate(task, '');
  }

  commit(): Commit | null {
    const changes = this.gitChanges();
    if (!changes.staged.length || !this.git.msg.trim()) return null;
    this.git.head = { ...this.git.head, ...this.git.staged };
    const commit = {
      hash: hash7(this.git.msg + JSON.stringify(this.git.head) + String(this.git.commits.length)),
      msg: this.git.msg.trim(),
      files: changes.staged.map((change) => change.path),
    };
    this.git.commits.push(commit);
    this.git.staged = {};
    this.git.msg = '';
    return commit;
  }

  lineMarks(path: string): Record<number, 'add' | 'mod' | 'del'> {
    const base = this.git.head[path];
    const current = this.buffer(path);
    const marks: Record<number, 'add' | 'mod' | 'del'> = {};
    if (base === undefined || base === current) return marks;
    let line = 0;
    const parts = diffLines(base, current);
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) break;
      if (!part.added && !part.removed) {
        line += part.value.length;
        continue;
      }
      if (part.removed) {
        const next = parts[i + 1];
        if (next?.added) {
          for (let k = 0; k < next.value.length; k++) marks[line + k] = 'mod';
          line += next.value.length;
          i++;
        } else marks[line] = marks[line] ?? 'del';
        continue;
      }
      for (let k = 0; k < part.value.length; k++) marks[line + k] = 'add';
      line += part.value.length;
    }
    return marks;
  }

  // ---- testler, terminal, hata ayıklama ----
  runTests(diags: Diag[]): TestResult[] {
    const results = runTests(this.files, diags);
    this.testRun = { results, cv: this.cv };
    return results;
  }

  termRun(command: string, diags: Diag[], byAgent = false): { tsc?: number; tests?: TestResult[] } {
    this.term.lines.push({
      t: `${byAgent ? 'ajan · onaylandı › ' : 'auth-lab $ '}${command}`,
      k: byAgent ? 'agent' : 'cmd',
    });
    const result = terminal(command, this, diags);
    if (result.clear) this.term.lines = [];
    else this.term.lines.push(...result.lines);
    if (result.tests) this.testRun = { results: result.tests, cv: this.cv };
    if (this.term.lines.length > 400) this.term.lines = this.term.lines.slice(-400);
    return result;
  }

  runVerify(task: Task, index: number, diags: Diag[]): VerifyCmd | null {
    const command = task.verify[index];
    if (command?.state !== 'proposed') return null;
    const result = this.termRun(command.cmd, diags, true);
    command.state = 'done';
    command.ok =
      result.tsc !== undefined
        ? result.tsc === 0
        : result.tests
          ? result.tests.every((test) => test.ok)
          : true;
    command.out =
      result.tsc !== undefined
        ? result.tsc
          ? `${result.tsc} tip hatası`
          : 'Tip hatası yok'
        : result.tests
          ? `${result.tests.filter((test) => test.ok).length}/${result.tests.length} test geçti`
          : 'Tamamlandı';
    this.rec(task, 'verify', `${command.cmd} · ${command.out}`);
    return command;
  }

  rejectVerify(task: Task, index: number): void {
    const command = task.verify[index];
    if (command?.state !== 'proposed') return;
    command.state = 'rejected';
    this.rec(task, 'verify', `${command.cmd} · reddedildi`);
  }

  pendingCommands(): number {
    return this.tasks.reduce(
      (sum, task) => sum + task.verify.filter((command) => command.state === 'proposed').length,
      0,
    );
  }

  toggleBreakpoint(path: string, line: number): void {
    const list = this.dbg.bps[path] ?? [];
    this.dbg.bps[path] = list.includes(line)
      ? list.filter((value) => value !== line)
      : [...list, line].sort((a, b) => a - b);
  }

  private nextBreak(index: number): number {
    const session = this.dbg.session;
    if (!session) return index;
    while (index < session.steps.length) {
      const step = session.steps[index];
      if (!step || (this.dbg.bps[step.path] ?? []).includes(step.line)) break;
      index++;
    }
    return index;
  }

  dbgFrame(): DebugStep | null {
    const session = this.dbg.session;
    return session && !session.done ? (session.steps[session.idx] ?? null) : null;
  }

  dbgStart(): DebugStep | null {
    const session = this.dbg.session;
    if (session && !session.done)
      return this.dbgGo(this.nextBreak(session.idx + 1), 'kesme noktası');
    const traced = trace(this.files);
    this.dbg.session = { steps: traced.steps, result: traced.result, idx: -1, done: false };
    this.dbg.console.push({ t: 'Senaryo başladı · giriş ve istek denetimi', k: 'dim' });
    return this.dbgGo(this.nextBreak(0), 'kesme noktası');
  }

  dbgStep(kind: 'over' | 'into' | 'out'): DebugStep | null {
    const session = this.dbg.session;
    if (!session || session.done) return this.dbgStart();
    const current = session.steps[session.idx];
    let index = session.idx + 1;
    if (kind === 'out' && current)
      while (index < session.steps.length && session.steps[index]?.fn === current.fn) index++;
    else if (kind === 'over' && current)
      while (
        index < session.steps.length &&
        (session.steps[index]?.stack.length ?? 0) > current.stack.length
      )
        index++;
    return this.dbgGo(index, 'adım');
  }

  private dbgGo(index: number, why: string): DebugStep | null {
    const session = this.dbg.session;
    if (!session) return null;
    if (index >= session.steps.length) {
      session.done = true;
      session.idx = session.steps.length;
      this.dbg.console.push(
        { t: `Sonuç · ${session.result}`, k: 'ok' },
        { t: 'Oturum sona erdi.', k: 'dim' },
      );
      return null;
    }
    session.idx = index;
    const step = session.steps[index];
    if (!step) return null;
    this.dbg.console.push({ t: `Durdu · ${name(step.path)}:${step.line} · ${why}`, k: 'out' });
    return step;
  }

  dbgStop(): void {
    if (!this.dbg.session) return;
    this.dbg.session = null;
    this.dbg.console.push({ t: 'Oturum durduruldu.', k: 'dim' });
  }

  dbgEval(expression: string): void {
    const value = expression.trim();
    if (!value) return;
    const frame = this.dbgFrame();
    this.dbg.console.push({ t: `› ${value}`, k: 'cmd' });
    const variable = frame?.vars.find((entry) => entry[0] === value);
    this.dbg.console.push(
      variable
        ? { t: `${variable[1]}  : ${variable[2]}`, k: 'out' }
        : {
            t: frame
              ? 'Bu demoda yalnızca görünen değişkenler değerlendirilir.'
              : 'Önce bir kesme noktasında dur.',
            k: 'err',
          },
    );
  }

  replaceAll(query: string, replacement: string, options: SearchOptions): number {
    let total = 0;
    for (const result of search(this.buffers(), query, options).results) {
      if (isProtected(result.path)) continue;
      total += result.matches.length;
      const next = replaceIn(this.buffer(result.path), query, replacement, options);
      if (this.drafts[result.path] !== undefined) this.drafts[result.path] = next;
      else this.files[result.path] = next;
    }
    if (total) {
      this.cv++;
      for (const task of this.tasks) if (this.open(task)) this.invalidate(task, '');
    }
    return total;
  }

  typePreview(task: Task): { errors: number; first: string[] } {
    const files = { ...this.files };
    for (const change of this.selChanges(task)) files[change.path] = change.after;
    return predictTypeErrors(files);
  }
}

// ---- yardımcılar ----
export interface SearchOptions {
  cs: boolean;
  word: boolean;
  regex: boolean;
}
function pattern(query: string, options: SearchOptions): RegExp {
  const source = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(options.word ? `\\b(?:${source})\\b` : source, options.cs ? 'g' : 'gi');
}
export interface SearchMatch {
  line: number;
  col: number;
  len: number;
  text: string;
}
export interface SearchResult {
  results: { path: string; matches: SearchMatch[] }[];
  total: number;
  files: number;
  error: string;
}
export function search(files: Files, query: string, options: SearchOptions): SearchResult {
  const found: SearchResult = { results: [], total: 0, files: 0, error: '' };
  if (!query) return found;
  let expression: RegExp;
  try {
    expression = pattern(query, options);
  } catch {
    return { ...found, error: 'Geçersiz düzenli ifade.' };
  }
  for (const path of ORDER) {
    if (files[path] === undefined) continue;
    const matches: SearchMatch[] = [];
    files[path].split('\n').forEach((text, index) => {
      expression.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = expression.exec(text)) && matches.length < 100) {
        if (!match[0]) {
          expression.lastIndex++;
          continue;
        }
        matches.push({ line: index + 1, col: match.index, len: match[0].length, text });
      }
    });
    if (matches.length) {
      found.results.push({ path, matches });
      found.total += matches.length;
    }
  }
  found.files = found.results.length;
  return found;
}
function replaceIn(
  text: string,
  query: string,
  replacement: string,
  options: SearchOptions,
): string {
  const expression = pattern(query, options);
  return options.regex
    ? text.replace(expression, replacement)
    : text.replace(expression, () => replacement);
}

const firstLine = (text: string | undefined, expression: RegExp) => {
  const index = (text ?? '').split('\n').findIndex((line) => expression.test(line));
  return index < 0 ? 1 : index + 1;
};

export function runTests(files: Files, diags: Diag[]): TestResult[] {
  const login = files[paths.login] ?? '';
  const middleware = files[paths.middleware] ?? '';
  const token = files[paths.token] ?? '';
  const errors = diags.filter((diag) => diag.severity === 'error');
  const results: TestResult[] = [];
  const add = (
    id: string,
    suite: string,
    title: string,
    ok: boolean,
    msg: string,
    path: string,
    line: number,
  ) =>
    results.push({
      id,
      suite,
      name: title,
      ok,
      msg: ok ? '' : msg,
      path,
      line,
      ms: 2 + (parseInt(hash7(id + String(ok)), 16) % 17),
    });
  const first = errors[0];
  add(
    'tsc',
    'Tip denetimi',
    'tsc --noEmit',
    !errors.length,
    first ? `${errors.length} tip hatası · ${name(first.path)}:${first.line} ${first.code}` : '',
    first?.path ?? paths.session,
    first?.line ?? 1,
  );
  const returnLine = firstLine(login, /return\s*\{/);
  add(
    'login-active',
    'login',
    'aktif kullanıcıya oturum döner',
    /return\s*\{[^}]*userId[^}]*token/.test(login),
    'Dönen nesnede userId ve token yok.',
    paths.login,
    returnLine,
  );
  add(
    'login-inactive',
    'login',
    'pasif kullanıcıyı reddeder',
    /if\s*\(\s*!user\.active\s*\)\s*return\s+null/.test(login),
    'Beklenen: null · Alınan: AuthSession',
    paths.login,
    firstLine(login, /user\.active/),
  );
  add(
    'login-expiry',
    'login',
    'oturuma bitiş zamanı ekler',
    /return\s*\{[^}]*\bexpiresAt\b/.test(login) && login.includes('SESSION_TTL_MS'),
    'Beklenen: expiresAt (Date) · Alınan: undefined',
    paths.login,
    returnLine,
  );
  add(
    'mw-empty',
    'middleware',
    'boş token reddedilir',
    /token\.length\s*>\s*0/.test(middleware),
    'Beklenen: false · Alınan: true',
    paths.middleware,
    firstLine(middleware, /token\.length/),
  );
  add(
    'mw-expired',
    'middleware',
    'süresi dolan oturum reddedilir',
    middleware.includes('expiresAt.getTime()'),
    'Beklenen: false · Alınan: true',
    paths.middleware,
    firstLine(middleware, /return .*token/),
  );
  add(
    'token-ttl',
    'token',
    'süre sabiti 30 dakika',
    /SESSION_TTL_MS\s*=\s*30\s*\*\s*60\s*\*\s*1000/.test(token),
    'Beklenen: 1800000',
    paths.token,
    1,
  );
  return results;
}

export function trace(files: Files): { steps: DebugStep[]; result: string } {
  const lines = (path: string) => (files[path] ?? '').split('\n');
  const find = (path: string, expression: RegExp) => {
    const index = lines(path).findIndex((line) => expression.test(line));
    return index < 0 ? -1 : index + 1;
  };
  const login = files[paths.login] ?? '';
  const hasExpiry = login.includes('const expiresAt');
  const returnsExpiry = /return\s*\{[^}]*expiresAt/.test(login);
  type Var = [string, string, string];
  const user: Var = ['user', '{ id: "u-1024", active: true }', 'User'];
  const token: Var = ['token', '"demo.u-1024.7f3c…"', 'string'];
  const expires: Var = ['expiresAt', '2026-12-01T10:30:00.000Z', 'Date'];
  const session: Var = [
    'session',
    `{ userId: "u-1024", token: "demo.u-1024.7f3c…"${returnsExpiry ? ', expiresAt: 2026-12-01T10:30Z' : ''} }`,
    'AuthSession | null',
  ];
  const inLogin = (line: number) => [
    { fn: 'login', loc: `login.ts:${line}` },
    { fn: 'senaryo › giriş', loc: 'demo' },
  ];
  const inMiddleware = (line: number) => [
    { fn: 'isAuthenticated', loc: `middleware.ts:${line}` },
    { fn: 'senaryo › istek denetimi', loc: 'demo' },
  ];
  const steps: DebugStep[] = [];
  const push = (
    path: string,
    line: number,
    fn: string,
    vars: Var[],
    stack: { fn: string; loc: string }[],
  ) => {
    if (line > 0) steps.push({ path, line, fn, vars, stack });
  };
  let line = find(paths.login, /if\s*\(\s*!user\.active/);
  push(paths.login, line, 'login', [user], inLogin(line));
  const create = find(paths.login, /const token = createToken/);
  push(paths.login, create, 'login', [user], inLogin(create));
  const made = find(paths.token, /return `demo\./);
  push(
    paths.token,
    made,
    'createToken',
    [['userId', '"u-1024"', 'string']],
    [{ fn: 'createToken', loc: `token.ts:${made}` }, ...inLogin(create)],
  );
  if (hasExpiry) {
    line = find(paths.login, /const expiresAt/);
    push(paths.login, line, 'login', [user, token], inLogin(line));
  }
  line = find(paths.login, /return\s*\{/);
  push(paths.login, line, 'login', [user, token, ...(hasExpiry ? [expires] : [])], inLogin(line));
  line = find(paths.middleware, /if\s*\(\s*!session\s*\)/);
  push(paths.middleware, line, 'isAuthenticated', [session], inMiddleware(line));
  const expiryCheck = find(paths.middleware, /expiresAt\.getTime/);
  if (expiryCheck > 0)
    push(paths.middleware, expiryCheck, 'isAuthenticated', [session], inMiddleware(expiryCheck));
  line = find(paths.middleware, /return .*token\.length/);
  const current: Var[] = (files[paths.middleware] ?? '').includes('const isCurrent')
    ? [['isCurrent', 'true', 'boolean']]
    : [];
  push(
    paths.middleware,
    line,
    'isAuthenticated',
    [session, ['session.token.length', '28', 'number'], ...current],
    inMiddleware(line),
  );
  return { steps, result: 'isAuthenticated → true' };
}

function terminal(
  raw: string,
  workspace: Workspace,
  diags: Diag[],
): { lines: TermLine[]; clear?: boolean; tsc?: number; tests?: TestResult[] } {
  const command = raw.trim();
  const lines: TermLine[] = [];
  const out = (t: string, k: TermLine['k'] = 'out') => lines.push({ t, k });
  if (!command) return { lines };
  const parts = command.split(/\s+/);
  const head = parts[0] ?? '';
  const rest = parts.slice(1);
  const argument = rest.join(' ');
  const files = workspace.files;
  if (command === 'clear' || command === 'cls') return { lines: [], clear: true };
  if (head === 'help') {
    [
      'Kullanılabilir komutlar (sentetik):',
      '  ls · cat <dosya> · pwd · echo <metin> · clear',
      '  git status · git diff [dosya] · git log · git branch',
      '  npx tsc --noEmit · npm test',
      'Ağ ve dosya sistemi komutları bu demoda kapalı.',
    ].forEach((text) => out(text, 'dim'));
    return { lines };
  }
  if (head === 'pwd') {
    out('/bellek/auth-lab');
    return { lines };
  }
  if (head === 'echo') {
    out(argument.replace(/^["']|["']$/g, ''));
    return { lines };
  }
  if (head === 'ls') {
    ORDER.forEach((path) => out(path));
    return { lines };
  }
  if (head === 'cat') {
    const path = ORDER.find(
      (entry) => entry === argument || entry.endsWith(`/${argument}`) || name(entry) === argument,
    );
    if (!path) {
      out(`cat: ${argument || '?'}: Böyle bir dosya yok`, 'err');
      return { lines };
    }
    (files[path] ?? '')
      .replace(/\n$/, '')
      .split('\n')
      .forEach((text) => out(redactSecrets(text)));
    return { lines };
  }
  if (
    /^(npm|pnpm|yarn)\s+(i|install|add|ci)\b|^(curl|wget|ssh|ping|scp|nc)\b|^git\s+(push|pull|fetch|clone|remote)\b/.test(
      command,
    )
  ) {
    out('Ağ erişimi kapalı: deneme projesi bellek içinde çalışır.', 'err');
    return { lines };
  }
  if (/^(rm|mv|cp|touch|mkdir|chmod|chown|sudo|dd|ln)$/.test(head)) {
    out(`${head}: dosya sistemi komutları bu demoda kapalı. Dosyaları editörden değiştir.`, 'err');
    return { lines };
  }
  if (/^(npx\s+)?tsc\b/.test(command)) {
    const errors = diags.filter((diag) => diag.severity === 'error');
    errors.forEach((diag) =>
      out(`${diag.path}:${diag.line}:${diag.col} - hata ${diag.code}: ${diag.message}`, 'err'),
    );
    out(
      errors.length ? `${errors.length} hata bulundu.` : 'Tip hatası yok.',
      errors.length ? 'err' : 'ok',
    );
    return { lines, tsc: errors.length };
  }
  if (/^(npm\s+(run\s+)?test|npx\s+vitest|vitest)\b/.test(command)) {
    const tests = runTests(files, diags);
    let suite = '';
    for (const test of tests) {
      if (test.suite !== suite) {
        suite = test.suite;
        out(suite, 'dim');
      }
      out(`  ${test.ok ? 'GEÇTİ' : 'KALDI'}  ${test.name} · ${test.ms} ms`, test.ok ? 'ok' : 'err');
      if (!test.ok) out(`         ${test.msg} · ${name(test.path)}:${test.line}`, 'err');
    }
    const passed = tests.filter((test) => test.ok).length;
    out(
      `Testler: ${passed} geçti, ${tests.length - passed} kaldı, ${tests.length} toplam`,
      passed === tests.length ? 'ok' : 'err',
    );
    return { lines, tests };
  }
  if (head === 'git') {
    const sub = rest[0];
    const git = workspace.git;
    if (sub === 'status') {
      const changes = workspace.gitChanges();
      out('Dal: main · uzak depo yok');
      if (!changes.staged.length && !changes.unstaged.length)
        out('Commit edilecek değişiklik yok, çalışma ağacı temiz.', 'dim');
      if (changes.staged.length) {
        out('Commit için hazırlanan değişiklikler:');
        changes.staged.forEach((change) => out(`    değiştirildi: ${change.path}`, 'ok'));
      }
      if (changes.unstaged.length) {
        out('Hazırlanmamış değişiklikler:');
        changes.unstaged.forEach((change) => out(`    değiştirildi: ${change.path}`, 'err'));
      }
      return { lines };
    }
    if (sub === 'log') {
      git.commits
        .slice()
        .reverse()
        .forEach((commit) => out(`${commit.hash} ${commit.msg}`));
      return { lines };
    }
    if (sub === 'branch') {
      out('* main');
      return { lines };
    }
    if (sub === 'diff') {
      const target = rest[1];
      let any = false;
      for (const path of ORDER.filter(
        (entry) =>
          !target || entry === target || entry.endsWith(`/${target}`) || name(entry) === target,
      )) {
        const base = path in git.staged ? git.staged[path] : git.head[path];
        if (base === files[path]) continue;
        any = true;
        out(`diff --git a/${path} b/${path}`, 'dim');
        for (const part of diffLines(base ?? '', files[path] ?? '')) {
          if (part.added) part.value.forEach((text) => out(`+${redactSecrets(text)}`, 'ok'));
          else if (part.removed)
            part.value.forEach((text) => out(`-${redactSecrets(text)}`, 'err'));
        }
      }
      if (!any) out('Fark yok.', 'dim');
      return { lines };
    }
    out(`git: ‘${sub ?? ''}’ bu demoda desteklenmiyor. Kaynak denetimi panelini kullan.`, 'err');
    return { lines };
  }
  if (/^(node|deno|bun)$/.test(head) || /^npm\s+(run\s+)?(dev|start)\b/.test(command)) {
    out(
      'Çalışma zamanı yok: bu demo yalnızca tip denetimi ve senaryo testlerini çalıştırır.',
      'err',
    );
    return { lines };
  }
  out(`${head}: komut bulunamadı · ‘help’ ile kullanılabilir komutları gör.`, 'err');
  return { lines };
}

export function inlineEdit(
  path: string,
  lines: string[],
  sl: number,
  el: number,
  request: string,
): InlineEdit | null {
  const text = request.toLocaleLowerCase('tr');
  if (path === paths.middleware) {
    let index = -1;
    for (let k = sl; k <= el; k++)
      if (/return\s+session\.token\.length\s*>\s*0;/.test(lines[k] ?? '')) index = k;
    if (index >= 0 && /(süre|dol|expire|bitiş|geçerli|reddet)/.test(text)) {
      return {
        start: index,
        del: 1,
        ins: [
          '  const isCurrent = session.expiresAt.getTime() > Date.now();',
          '  return isCurrent && session.token.length > 0;',
        ],
        title: 'Süresi dolan oturumu reddet',
        reason: 'Dönüş satırı token denetiminden önce bitiş zamanını da denetler.',
      };
    }
  }
  if (path === paths.session) {
    const start = lines.findIndex((line) => line.includes('interface AuthSession'));
    const end = start >= 0 ? lines.findIndex((line, k) => k > start && line.startsWith('}')) : -1;
    if (
      start >= 0 &&
      end > start &&
      sl <= end &&
      el >= start &&
      /(ekle|alan|expires|bitiş|süre)/.test(text) &&
      !lines.slice(start, end).some((line) => line.includes('expiresAt'))
    ) {
      return {
        start: end,
        del: 0,
        ins: ['  expiresAt: Date;'],
        title: 'Bitiş alanı ekle',
        reason: 'AuthSession, oturumun ne zaman sona ereceğini taşır.',
      };
    }
  }
  if (path === paths.token) {
    const index = lines.findIndex((line) => line.includes('export function createToken'));
    if (
      index >= 0 &&
      sl <= index + 2 &&
      el >= index &&
      /(belge|açıkla|yorum|doc)/.test(text) &&
      !(lines[index - 1] ?? '').includes('/**')
    ) {
      return {
        start: index,
        del: 0,
        ins: ['/** Creates an opaque demo token for the given user. */'],
        title: 'createToken işlevini belgele',
        reason: 'İşlevin amacı tek satırlık bir açıklamayla belgelenir.',
      };
    }
  }
  return null;
}

export const INLINE_EXAMPLES: Record<string, string> = {
  [paths.middleware]: 'Süresi dolan oturumu reddet',
  [paths.session]: 'Bitiş alanı ekle',
  [paths.token]: 'createToken işlevini belgele',
};

export function predictTypeErrors(files: Files): { errors: number; first: string[] } {
  const session = files[paths.session] ?? '';
  const login = files[paths.login] ?? '';
  const middleware = files[paths.middleware] ?? '';
  const declares = /interface AuthSession\s*\{[^}]*\bexpiresAt\s*:/.test(session);
  const first: string[] = [];
  if (declares && !/return\s*\{[^}]*\bexpiresAt\b/.test(login))
    first.push(`login.ts:${firstLine(login, /return\s*\{/)} TS2741`);
  if (!declares && middleware.includes('session.expiresAt'))
    first.push(`middleware.ts:${firstLine(middleware, /session\.expiresAt/)} TS2339`);
  return { errors: first.length, first };
}

export interface SymbolInfo {
  name: string;
  kind: 'interface' | 'type' | 'function' | 'const' | 'property';
  line: number;
  col: number;
  end: number;
  detail: string;
  children: SymbolInfo[];
}
export function outline(path: string, text: string): SymbolInfo[] {
  if (lang(path) !== 'ts') return [];
  const lines = text.split('\n');
  const symbols: SymbolInfo[] = [];
  lines.forEach((line, index) => {
    let match = /^(export\s+)?interface\s+(\w+)/.exec(line);
    if (match) {
      const end = lines.findIndex((entry, k) => k > index && entry.startsWith('}'));
      const children: SymbolInfo[] = [];
      for (let k = index + 1; k < (end < 0 ? lines.length : end); k++) {
        const property = /^\s+(\w+)\??:\s*([^;]+);/.exec(lines[k] ?? '');
        if (property)
          children.push({
            name: property[1] ?? '',
            kind: 'property',
            line: k + 1,
            col: (lines[k] ?? '').indexOf(property[1] ?? '') + 1,
            end: k + 1,
            detail: property[2] ?? '',
            children: [],
          });
      }
      symbols.push({
        name: match[2] ?? '',
        kind: 'interface',
        line: index + 1,
        col: line.indexOf(match[2] ?? '') + 1,
        end: (end < 0 ? index : end) + 1,
        detail: '',
        children,
      });
      return;
    }
    match = /^(export\s+)?type\s+(\w+)\s*=\s*([^;]+);?/.exec(line);
    if (match) {
      symbols.push({
        name: match[2] ?? '',
        kind: 'type',
        line: index + 1,
        col: line.indexOf(match[2] ?? '') + 1,
        end: index + 1,
        detail: `= ${(match[3] ?? '').trim()}`,
        children: [],
      });
      return;
    }
    match = /^(export\s+)?function\s+(\w+)/.exec(line);
    if (match) {
      let end = lines.findIndex((entry, k) => k > index && entry.startsWith('}'));
      if (end < 0) end = index;
      const signature = /function\s+\w+\s*(\([^{]*?\))\s*(?::\s*([^{]+))?\{/.exec(
        lines.slice(index, end + 1).join(' '),
      );
      const params = signature
        ? (signature[1] ?? '')
            .replace(/\s+/g, ' ')
            .replace(/\(\s+/, '(')
            .replace(/,\s*\)/, ')')
        : '';
      symbols.push({
        name: match[2] ?? '',
        kind: 'function',
        line: index + 1,
        col: line.indexOf(match[2] ?? '') + 1,
        end: end + 1,
        detail: signature ? `${params}${signature[2] ? `: ${signature[2].trim()}` : ''}` : '',
        children: [],
      });
      return;
    }
    match = /^(export\s+)?const\s+(\w+)\s*=\s*(.+?);?$/.exec(line);
    if (match)
      symbols.push({
        name: match[2] ?? '',
        kind: 'const',
        line: index + 1,
        col: line.indexOf(match[2] ?? '') + 1,
        end: index + 1,
        detail: `= ${(match[3] ?? '').slice(0, 40)}`,
        children: [],
      });
  });
  return symbols;
}

export function exportsIndex(
  files: Files,
): Record<string, { path: string; line: number; kind: SymbolInfo['kind'] }> {
  const index: Record<string, { path: string; line: number; kind: SymbolInfo['kind'] }> = {};
  for (const path of ORDER)
    for (const symbol of outline(path, files[path] ?? ''))
      index[symbol.name] ??= { path, line: symbol.line, kind: symbol.kind };
  return index;
}

const summaries = (path: string, text: string): string => {
  if (path === paths.session)
    return `AuthSession arayüzü istekler arasında taşınan oturumu tanımlar: userId ve token${text.includes('expiresAt') ? ', ayrıca bitiş zamanı expiresAt' : ''}. SessionResult oturumu ya da null değerini temsil eder.`;
  if (path === paths.login)
    return `login, pasif kullanıcı için null döner. Aktif kullanıcıda createToken ile token üretir ve AuthSession döndürür${text.includes('expiresAt') ? '; bitiş zamanı SESSION_TTL_MS ile hesaplanır.' : '. Dönen oturumda bitiş zamanı yok.'}`;
  if (path === paths.token)
    return 'SESSION_TTL_MS oturum ömrünü 30 dakika olarak tanımlar. createToken, kullanıcı kimliği ve rastgele bir UUID ile demo token üretir.';
  if (path === paths.middleware)
    return `isAuthenticated, oturum yoksa false döner; varsa token uzunluğunu denetler${text.includes('expiresAt') ? ' ve süresi dolan oturumu reddeder.' : '. Bitiş zamanı denetlenmez.'}`;
  if (path === paths.env)
    return '.env sentetik ortam ayarlarını içerir. Korumalı dosyadır; ajan bu dosyaya yazamaz.';
  return 'README, projenin amacını tek satırla anlatır.';
};

function explain(diag: Diag): string {
  if (diag.code === 'TS2741')
    return `${diag.message} Girişte SESSION_TTL_MS ile bir bitiş zamanı üretip döndürmek gerekir.`;
  if (diag.code === 'TS2339')
    return `${diag.message} Önce AuthSession arayüzüne bu alanı ekle ya da erişimi kaldır.`;
  if (diag.code === 'TS2304')
    return `${diag.message} Bu ad başka bir dosyadan dışa aktarılıyor; içe aktarım satırı eksik.`;
  if (diag.code === 'TS6133')
    return `${diag.message} Kullanılmayan içe aktarım güvenle silinebilir.`;
  return diag.message;
}

export interface Answer {
  q: string;
  paras: string[];
  refs: { label: string; path: string; line: number }[];
}
export function answer(
  question: string,
  files: Files,
  saved: Files,
  diags: Diag[],
  path: string | null,
  selection: { from: number; to: number } | null,
): Answer {
  const query = question.toLocaleLowerCase('tr');
  const paras: string[] = [];
  const refs: Answer['refs'] = [];
  const q = redactSecrets(question);
  const index = exportsIndex(files);
  const ident = (question.match(/[A-Za-z_][A-Za-z0-9_]{2,}/g) ?? []).find(
    (word) =>
      Object.prototype.hasOwnProperty.call(index, word) ||
      /^(expiresAt|token|userId|session|user)$/.test(word),
  );
  if (ident && /(nerede|kullan|geçiyor|başvuru|referans)/.test(query)) {
    const expression = new RegExp(`\\b${ident}\\b`);
    for (const file of ORDER) {
      if (lang(file) !== 'ts') continue;
      (files[file] ?? '').split('\n').forEach((line, k) => {
        if (expression.test(line.replace(/\/\/.*$/, '')))
          refs.push({ path: file, line: k + 1, label: `${name(file)}:${k + 1}` });
      });
    }
    const fileCount = new Set(refs.map((ref) => ref.path)).size;
    paras.push(
      refs.length
        ? `‘${ident}’ ${fileCount} dosyada, ${refs.length} satırda geçiyor.`
        : `‘${ident}’ projede geçmiyor.`,
    );
    const declaration = index[ident];
    if (declaration)
      paras.push(
        `Tanım: ${name(declaration.path)}:${declaration.line} · ${(files[declaration.path] ?? '').split('\n')[declaration.line - 1]?.trim().replace(/ \{$/, '')}`,
      );
    return { q, paras, refs };
  }
  if (/(hata|sorun|derlen|kırmızı|tip)/.test(query)) {
    if (!diags.length) paras.push('Şu an tip hatası ya da uyarı yok.');
    for (const diag of diags.slice(0, 4)) {
      refs.push({
        path: diag.path,
        line: diag.line,
        label: `${name(diag.path)}:${diag.line} · ${diag.code}`,
      });
      paras.push(explain(diag));
    }
    return { q, paras, refs };
  }
  if (query.includes('test')) {
    const failed = runTests(saved, diags).filter((test) => !test.ok);
    paras.push(
      failed.length ? `${failed.length} senaryo testi kalıyor.` : 'Tüm senaryo testleri geçiyor.',
    );
    for (const test of failed) {
      paras.push(`${test.suite} › ${test.name}: ${test.msg}.`);
      refs.push({ path: test.path, line: test.line, label: `${name(test.path)}:${test.line}` });
    }
    if (failed.some((test) => test.id === 'mw-expired' || test.id === 'login-expiry'))
      paras.push(
        'Bu testler oturum bitiş zamanını bekliyor. Görevler sekmesindeki örnek istek bu değişikliği planlar.',
      );
    return { q, paras, refs };
  }
  if (/(açıkla|ne yap|nedir|anlat|özetle)/.test(query) || selection) {
    const target = path && files[path] !== undefined ? path : paths.session;
    if (selection)
      paras.push(
        `Seçim: ${name(target)} satır ${selection.from}${selection.to > selection.from ? `–${selection.to}` : ''}.`,
      );
    paras.push(summaries(target, files[target] ?? ''));
    refs.push({ path: target, line: selection?.from ?? 1, label: name(target) });
    return { q, paras, refs };
  }
  paras.push(
    'Bu mod kodu okur ve açıklar; dosyalar değişmez. Bir sembolün nerede kullanıldığını, tip hatalarının nedenini, kalan testleri ya da etkin dosyanın ne yaptığını sorabilirsin.',
  );
  return { q, paras, refs };
}

export interface DiffBlock {
  same: boolean;
  old: { n: number; t: string }[];
  next: { n: number; t: string }[];
}
export function diffRows(before: string, after: string): DiffBlock[] {
  const blocks: DiffBlock[] = [];
  let oldLine = 1;
  let newLine = 1;
  for (const part of diffLines(before, after)) {
    const same = !part.added && !part.removed;
    let block = blocks.at(-1);
    if (block?.same !== same) {
      block = { same, old: [], next: [] };
      blocks.push(block);
    }
    for (const text of part.value) {
      if (!part.added) block.old.push({ n: oldLine++, t: text });
      if (!part.removed) block.next.push({ n: newLine++, t: text });
    }
  }
  return blocks;
}
