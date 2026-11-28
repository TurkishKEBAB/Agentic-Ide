import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/400.css';

import type { mountEditor as mountDemoEditor } from '../../design-prototype/src/editor';
import { milestoneLabels, type UndoConflict } from '../../design-prototype/src/history';
import { escapeHtml as h, fileName, icon, select } from '../../design-prototype/src/markup';
import { diffLines } from '../../design-prototype/src/patch';
import { documentationRequest, type Change } from '../../design-prototype/src/plan';
import { defaultWorkset, paths, WORKSET_LIMIT } from '../../design-prototype/src/project';
import { remaining, type DiffMode } from '../../design-prototype/src/review';
import { exampleRequest, WorkspaceState } from '../../design-prototype/src/state';
import {
  FirstTaskTutorial,
  laterPracticeComment,
  practiceComment,
} from '../../design-prototype/src/tutorial';
import mark from '../../design-prototype/public/mark.svg?url';

import {
  button,
  conflictPanel,
  fileTree,
  historyPanel,
  iconButton,
  renderDiff,
  tabs,
  taskPanel,
  tutorialCard,
  welcome,
} from './views';

import '../style.css';

const app = select('#app');
app.innerHTML = `<div class="v2-shell" data-start="true">
  <header class="v2-topbar">
    <div class="v2-brand"><img src="${h(mark)}" alt="" width="30" height="30" /><strong>Agentic IDE</strong><span class="v2-mode">v2 Demo</span></div>
    <div class="v2-top-actions" id="top-actions"></div>
  </header>
  <main class="v2-body" id="workspace" data-explorer-open="false" data-assistant-open="false">
    <div id="welcome">${welcome()}</div>
    <aside class="v2-sidebar" id="explorer" aria-label="Gezgin ve geçmiş" hidden>
      <div class="v2-panel-head" id="explorer-heading"></div>
      <div class="v2-panel-content" id="explorer-content"></div>
    </aside>
    <section class="v2-workbench" id="workbench" aria-label="Editör alanı" hidden>
      <div class="v2-tabs" id="tabs" data-testid="v2-tab-strip"></div>
      <div class="v2-banner" id="editor-banner" hidden></div>
      <div class="v2-editor-frame" id="editor-frame">
        <div class="v2-empty" id="editor-empty"></div>
        <div class="v2-editor-host" id="editor-host" hidden></div>
        <section class="v2-diff" id="diff" data-testid="v2-diff" aria-label="Diff" hidden></section>
      </div>
    </section>
    <aside class="v2-assistant" id="assistant" data-testid="v2-assistant" aria-label="Görev paneli" hidden>
      <div class="v2-panel-head"> <h2>${icon('spark', 18)} Görev paneli</h2>
        <button type="button" class="v2-icon-button v2-panel-close" data-act="toggle-assistant" aria-label="Görev panelini kapat">${icon('close', 15)}</button></div>
      <div class="v2-panel-content">
        <div id="tutorial"></div>
        <div id="exercise"></div>
        <div id="task"></div>
        <div id="conflicts"></div>
      </div>
    </aside>
  </main>
  <footer class="v2-status" id="status" data-testid="v2-status"></footer>
  <p class="v2-sr-only" id="live" role="status" aria-live="polite" aria-atomic="true"></p>
  <dialog class="v2-dialog" id="dialog" aria-labelledby="dialog-title" data-testid="v2-decision"></dialog>
</div>`;

const shell = select('.v2-shell');
const workspace = select('#workspace');
const explorer = select('#explorer');
const assistant = select('#assistant');
const editorHost = select('#editor-host');
const diffHost = select('#diff');
const task = select('#task');
const dialog = select<HTMLDialogElement>('#dialog');
const narrow = window.matchMedia('(max-width: 1099px)');
const state = new WorkspaceState();
const tutorial = new FirstTaskTutorial();
const collapsed = new Set<string>();

type DemoEditor = ReturnType<typeof mountDemoEditor>;
type EditorDecoration = Parameters<DemoEditor['decorate']>[0][number];

let editor: DemoEditor | undefined;
let editorLoading: Promise<void> | undefined;
let editorError = false;
let saved = { ...state.files };
let workset: string[] = [];
let activePath = '';
let diffPath = '';
let diffActive = false;
let diffMode: DiffMode | undefined;
let request = '';
let composing = false;
let light = false;
let view: 'files' | 'history' = 'files';
let snapshot: {
  id: string;
  frame: number;
  livePath: string;
  liveTabs: string[];
  liveDiff: boolean;
} | null = null;
let conflicts: UndoConflict[] = [];
let exercise: 'expiry' | 'conflict' | null = null;
let exerciseExpired = false;
let pendingAction: (() => void) | undefined;
let dialogFocus: { element: HTMLElement; action?: string; value?: string } | undefined;

function announce(message: string): void {
  select('#live').textContent = message;
}

function isDirty(path: string): boolean {
  return state.files[path] !== saved[path];
}

function hasDrafts(): boolean {
  return workset.some(isDirty);
}

function canApplyInTutorial(): boolean {
  return tutorial.phase !== 'active' || tutorial.current.event === 'patch-applied';
}

function canUndoInTutorial(): boolean {
  return (
    tutorial.phase !== 'active' ||
    (tutorial.current.event === 'patch-undone' &&
      Boolean(saved[paths.session]?.includes(laterPracticeComment)))
  );
}

function currentChange(): Change | undefined {
  return state.plan?.groups
    .flatMap((group) => group.changes)
    .find((change) => change.path === diffPath);
}

function snapshotSet() {
  return state.history.find((set) => set.id === snapshot?.id);
}

function openPanel(panel: 'explorer' | 'assistant'): void {
  if (!narrow.matches) return;
  workspace.dataset.explorerOpen = String(panel === 'explorer');
  workspace.dataset.assistantOpen = String(panel === 'assistant');
  renderToolbar();
}

function closePanels(): void {
  workspace.dataset.explorerOpen = 'false';
  workspace.dataset.assistantOpen = 'false';
  renderToolbar();
}

function renderToolbar(): void {
  select('#top-actions').innerHTML = `
    ${
      state.open
        ? button('toggle-explorer', 'Gezgin', {
            glyph: 'folder',
            className: 'v2-panel-toggle',
            pressed: workspace.dataset.explorerOpen === 'true',
          }) +
          button('toggle-assistant', 'Görev paneli', {
            glyph: 'spark',
            className: 'v2-panel-toggle',
            pressed: workspace.dataset.assistantOpen === 'true',
          }) +
          button('find', 'Dosya aç', { tone: 'quiet', glyph: 'file' })
        : ''
    }
    ${button('help', 'Yardım', { tone: 'quiet', glyph: 'note' })}
    ${iconButton('theme', light ? 'Koyu temaya geç' : 'Açık temaya geç', light ? 'moon' : 'sun')}`;
}

function renderExplorer(): void {
  select('#explorer-heading').innerHTML = `
    <div><p class="v2-kicker">${icon('folder', 15)} Çalışma alanı</p><h2>auth-lab</h2></div>
    <button type="button" class="v2-icon-button v2-panel-close" data-act="toggle-explorer" aria-label="Gezgini kapat">${icon('close', 15)}</button>`;
  select('#explorer-content').innerHTML =
    `<div class="v2-actions v2-sidebar-switch" role="group" aria-label="Sol panel görünümü">
    ${button('show-files', 'Dosyalar', { glyph: 'file', tone: 'quiet', pressed: view === 'files' })}
    ${button('show-history', 'Geçmiş', { glyph: 'history', tone: 'quiet', pressed: view === 'history' })}
    </div>
    ${
      view === 'files'
        ? `<nav aria-label="Dosya ağacı" data-testid="v2-file-tree">${fileTree(Object.keys(state.files), activePath, isDirty, collapsed)}</nav>`
        : historyPanel(state, hasDrafts() || Boolean(snapshot) || !canUndoInTutorial())
    }`;
}

function renderStatus(): void {
  const label = snapshot
    ? 'Geçmiş görüntüleniyor'
    : state.completed && !composing
      ? 'Görev tamamlandı'
      : state.planStale
        ? 'Plan güncelliğini yitirdi'
        : state.approval
          ? 'Uygulama bekliyor'
          : state.plan && !composing
            ? 'İnceleme bekliyor'
            : state.open
              ? 'İstek bekliyor'
              : 'Çalışma alanı kapalı';
  select('#status').innerHTML =
    `<span>${icon('file', 14)} <bdi>${h(activePath || 'Dosya seçilmedi')}</bdi></span>
    <span>${icon('flask', 14)} Deneme ajanı · ${label}</span>
    <span class="v2-status-mode">Deneme projesi · Bellek içi</span>`;
}

function lineDecorations(): EditorDecoration[] {
  if (snapshot || activePath === paths.env) return [];
  const result: EditorDecoration[] = [];
  const text = state.files[activePath];
  if (text === undefined) return result;
  const proposal = state.selectedChanges.find((change) => change.path === activePath);
  if (proposal && !state.completed && !state.planStale && state.plan) {
    result.push(
      ...changedRanges(
        text,
        proposal.after,
        'v2-proposed-line',
        `Önerildi · Plan v${state.plan.revision}`,
        false,
      ),
    );
  }
  const appliedSet = state.history.findLast(
    (set) =>
      set.applied &&
      !set.reverted &&
      set.applied.changes.some((change) => change.path === activePath && change.after === text),
  );
  const applied = appliedSet?.applied?.changes.find((change) => change.path === activePath);
  if (applied && appliedSet)
    result.push(
      ...changedRanges(
        applied.before,
        text,
        'v2-applied-line',
        `Uygulandı · ${appliedSet.id}`,
        true,
      ),
    );
  if (isDirty(activePath))
    result.push(
      ...changedRanges(
        saved[activePath] ?? '',
        text,
        'v2-manual-line',
        'Kaydedilmemiş düzenleme',
        true,
      ),
    );
  return result;
}

function changedRanges(
  before: string,
  after: string,
  className: string,
  label: string,
  showAfter: boolean,
): EditorDecoration[] {
  let line = 1;
  const ranges: EditorDecoration[] = [];
  for (const part of diffLines(before, after)) {
    const visible = showAfter ? !part.removed : !part.added;
    const change = part.added || part.removed;
    if (change && part.value.length) {
      ranges.push({
        from: line,
        to: line + (visible ? part.value.length - 1 : 0),
        className,
        label,
      });
    }
    if (visible) line += part.value.length;
  }
  return ranges;
}

function syncEditor(): void {
  const reviewing = diffActive && Boolean(currentChange());
  const visible = state.open && !reviewing && Boolean(activePath);
  editorHost.hidden = !visible || !editor;
  const empty = select('#editor-empty');
  empty.hidden = reviewing || (visible && Boolean(editor));
  empty.innerHTML = visible
    ? `<p>${editorError ? 'Kod düzenleyicisi yüklenemedi. Sayfayı yeniden aç.' : 'Kod düzenleyicisi yükleniyor…'}</p>`
    : `<div>${icon('code', 30)}<h2>Bir dosya seç</h2><p>Gezginden bir dosya seç veya Ctrl+P ile ara.</p>${button('find', 'Dosya aç', { glyph: 'file' })}</div>`;
  if (!visible) return;
  if (!editor && !editorLoading && !editorError) {
    editorLoading = import('../../design-prototype/src/editor')
      .then(({ mountEditor }) => {
        editor = mountEditor(editorHost, onEdit);
        editor.theme(light);
        syncEditor();
      })
      .catch(() => {
        editorError = true;
        syncEditor();
      });
  }
  if (!editor) return;
  const frame = snapshotSet()?.frames[snapshot?.frame ?? -1];
  const visibleFiles = snapshot ? (frame?.files ?? state.initialFiles) : state.files;
  editor.sync(
    visibleFiles,
    activePath,
    snapshot ? 'v2-history' : 'v2-practice',
    Boolean(snapshot) || activePath === paths.env,
  );
  editor.decorate(lineDecorations());
}

function renderWorkbench(): void {
  const openChange = snapshot ? undefined : currentChange();
  const change = diffActive ? openChange : undefined;
  select('#tabs').innerHTML = tabs(
    workset,
    activePath,
    { open: Boolean(openChange), active: Boolean(change) },
    (path) => !snapshot && isDirty(path),
    Boolean(snapshot),
  );
  const banner = select('#editor-banner');
  const set = snapshotSet();
  const frame = set?.frames[snapshot?.frame ?? -1];
  banner.hidden = !activePath && !snapshot;
  const editingStatus = isDirty(activePath)
    ? 'Kaydedilmedi'
    : activePath === paths.env
      ? 'Korumalı · Salt okunur'
      : 'Kaydedildi';
  banner.innerHTML = snapshot
    ? `<div><strong>Geçmiş görüntüsü</strong> · Salt okunur ${set ? `<code>${h(set.id)}</code>` : ''}${frame ? ` · ${milestoneLabels[frame.stage]}` : ''}</div>
      <div class="v2-actions">${set?.frames.map((item, index) => button('frame', milestoneLabels[item.stage], { value: String(index), tone: 'quiet', pressed: index === snapshot?.frame })).join('') ?? ''}
      ${button('live', 'Canlıya dön', { glyph: 'arrow', tone: 'primary' })}</div>`
    : `<code>${h(activePath)}</code><span id="file-status">${editingStatus}</span>`;
  diffHost.hidden = !change;
  if (change && state.plan) {
    const mode =
      diffMode ?? (narrow.matches || select('#workbench').clientWidth < 700 ? 'unified' : 'split');
    diffHost.innerHTML = renderDiff(change, mode, state.plan.revision, state.planStale);
  } else {
    diffHost.replaceChildren();
  }
  syncEditor();
}

function renderTask(): void {
  const scroll = task.closest('.v2-panel-content');
  const oldScroll = scroll?.scrollTop ?? 0;
  const contextOpen = task.querySelector('details')?.open ?? false;
  select('#tutorial').innerHTML = tutorialCard(tutorial);
  select('#exercise').innerHTML = exercise
    ? `<div class="v2-tutorial"><p class="v2-kicker">Alıştırma</p><h3>${exercise === 'expiry' ? 'Süresi dolan onay' : 'Çakışmalı geri alma'}</h3>
    <p>${exercise === 'expiry' ? (exerciseExpired ? (state.approval ? 'Yeni incelemeyle onay yeniden alındı.' : 'Diff’i yeniden aç ve yeni onay ver.') : 'Diff’i incele, onayla ve süre dolumunu göster.') : 'Seti geri almayı dene ve çakışan satırları incele.'}</p></div>`
    : '';
  task.innerHTML = snapshot
    ? `<section class="v2-section"><h3>Canlı çalışma alanına dön</h3><p>Görevler ve kararlar canlı içerikte açılır.</p>${button('live', 'Canlıya dön', { glyph: 'arrow' })}</section>`
    : taskPanel({
        state,
        dirty: hasDrafts(),
        request,
        diffPath,
        composing,
        tutorialAllowsApply: canApplyInTutorial(),
        tutorialAllowsUndo: canUndoInTutorial(),
      });
  const context = task.querySelector('details');
  if (context) context.open = contextOpen;
  select('#conflicts').innerHTML = conflicts.length ? conflictPanel(conflicts) : '';
  if (scroll) scroll.scrollTop = oldScroll;
}

function restoreControl(action: string, value: string): void {
  const match = [...app.querySelectorAll<HTMLElement>('[data-act]')].find(
    (element) =>
      element.dataset.act === action &&
      (element.dataset.value ?? '') === value &&
      element.getClientRects().length > 0 &&
      !element.matches(':disabled'),
  );
  match?.focus({ preventScroll: true });
}

function render(): void {
  const focused = document.activeElement;
  const action = focused instanceof HTMLElement ? focused.dataset.act : undefined;
  const value = focused instanceof HTMLElement ? (focused.dataset.value ?? '') : '';
  shell.dataset.start = String(!state.open);
  select('#welcome').hidden = state.open;
  explorer.hidden = !state.open;
  assistant.hidden = !state.open;
  select('#workbench').hidden = !state.open;
  renderToolbar();
  if (state.open) {
    renderExplorer();
    renderWorkbench();
    renderTask();
  }
  renderStatus();
  if (action && !focused?.isConnected && !dialog.open) restoreControl(action, value);
}

function onEdit(path: string, text: string): void {
  if (!state.edit(path, text)) return;
  renderExplorer();
  select('#tabs').innerHTML = tabs(
    workset,
    activePath,
    { open: Boolean(currentChange()), active: false },
    isDirty,
    false,
  );
  const label = select('#file-status');
  label.textContent = isDirty(path) ? 'Kaydedilmedi' : 'Kaydedildi';
  editor?.decorate(lineDecorations());
  renderTask();
  renderStatus();
}

function save(path: string): void {
  const text = state.files[path];
  if (!isDirty(path) || text === undefined || snapshot) return;
  saved[path] = text;
  if (path === paths.session && text.includes(practiceComment)) tutorial.observe('practice-saved');
  announce(`${fileName(path)} kaydedildi.`);
  render();
}

function showDialog(title: string, content: string): void {
  if (!dialog.open && document.activeElement instanceof HTMLElement) {
    const element = document.activeElement;
    dialogFocus = {
      element,
      ...(element.dataset.act ? { action: element.dataset.act } : {}),
      ...(element.dataset.value ? { value: element.dataset.value } : {}),
    };
  }
  dialog.innerHTML = `<div class="v2-panel-head"><h2 id="dialog-title">${h(title)}</h2>${iconButton('dismiss', 'Pencereyi kapat', 'close')}</div>
    <div class="v2-panel-content">${content}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector<HTMLElement>('[data-autofocus], input, [data-act="dismiss"]')?.focus();
}

function confirmAction(
  title: string,
  description: string,
  label: string,
  perform: () => void,
): void {
  pendingAction = perform;
  showDialog(
    title,
    `<p>${h(description)}</p><div class="v2-actions">
    ${button('dismiss', 'Vazgeç')}${button('confirm', label, { tone: 'primary' })}</div>`,
  );
  const cancel = [...dialog.querySelectorAll<HTMLButtonElement>('[data-act="dismiss"]')].at(-1);
  cancel?.focus();
}

function closeDialog(): void {
  if (dialog.open) dialog.close();
}

dialog.addEventListener('close', () => {
  if (dialog.open) return;
  pendingAction = undefined;
  const restore = dialogFocus;
  dialogFocus = undefined;
  if (document.activeElement !== document.body) return;
  if (restore?.element.isConnected && restore.element.getClientRects().length)
    restore.element.focus();
  else if (restore?.action) restoreControl(restore.action, restore.value ?? '');
});

function setFile(path: string, line?: number): void {
  activePath = path;
  diffActive = false;
  if (!snapshot && path === paths.session) tutorial.observe('file-opened');
  closePanels();
  render();
  if (editor) editor.focus(line);
  else
    void editorLoading?.then(() => {
      if (activePath === path && !diffActive) editor?.focus(line);
    });
}

function openFile(path: string, line?: number): void {
  if (!Object.hasOwn(state.files, path)) return;
  if (workset.includes(path)) {
    setFile(path, line);
    return;
  }
  if (workset.length < WORKSET_LIMIT) {
    workset = [...workset, path];
    setFile(path, line);
    return;
  }
  showDialog(
    'Çalışma seti dolu',
    `<p>${h(fileName(path))} dosyasını açmak için bir sekme seç.</p><ul class="v2-list">
    ${workset.map((open) => `<li>${button('evict', fileName(open), { value: open, glyph: 'file' })}${isDirty(open) ? '<small>Kaydedilmedi</small>' : ''}</li>`).join('')}</ul>
    ${button('dismiss', 'Vazgeç')}`,
  );
  pendingAction = () => {
    workset = [...workset, path];
    setFile(path, line);
  };
}

function closeFile(path: string, afterClose?: () => void): void {
  if (!workset.includes(path)) return;
  function complete(keep: boolean): void {
    const previous = saved[path];
    if (!snapshot && isDirty(path) && previous !== undefined) {
      if (keep) save(path);
      else state.edit(path, previous);
    }
    workset = workset.filter((file) => file !== path);
    if (activePath === path) activePath = workset.at(-1) ?? '';
    closeDialog();
    if (afterClose) afterClose();
    else {
      render();
      restoreControl('select-tab', activePath);
    }
  }
  if (!isDirty(path) || snapshot) complete(false);
  else {
    showDialog(
      'Kaydedilmemiş dosya',
      `<p>${h(fileName(path))} dosyasındaki değişikliklerle ne yapmak istersin?</p>
      <div class="v2-actions">${button('dismiss', 'Vazgeç')}
      ${button('discard-close', 'Değişiklikleri bırak', { tone: 'danger' })}
      ${button('save-close', 'Kaydet ve kapat', { tone: 'primary' })}</div>`,
    );
    const choices = dialog.querySelectorAll<HTMLButtonElement>('[data-act]');
    choices[1]?.focus();
    dialog.querySelector('[data-act="save-close"]')?.addEventListener(
      'click',
      () => {
        complete(true);
      },
      { once: true },
    );
    dialog.querySelector('[data-act="discard-close"]')?.addEventListener(
      'click',
      () => {
        complete(false);
      },
      { once: true },
    );
  }
}

function reset(step: number): void {
  state.reset(step > 1);
  editor?.reset('v2-practice');
  editor?.reset('v2-history');
  tutorial.reset();
  collapsed.clear();
  view = 'files';
  snapshot = null;
  diffPath = '';
  diffActive = false;
  diffMode = undefined;
  composing = false;
  conflicts = [];
  exercise = null;
  exerciseExpired = false;
  request = step === 3 ? exampleRequest : '';
  workset = step > 1 ? [...defaultWorkset] : [];
  activePath = step > 1 ? paths.session : '';
  if (step >= 4) state.start(exampleRequest);
  if (step === 5 || step === 7) {
    state.revise('clean');
    diffPath = paths.session;
    diffActive = true;
    if (step === 7) state.markReviewed(diffPath);
  }
  saved = { ...state.files };
  closePanels();
  render();
}

function startTutorial(hints: boolean): void {
  reset(2);
  workset = [];
  activePath = '';
  tutorial.start(hints);
  render();
  openPanel('assistant');
  restoreControl('pause-tutorial', '');
}

function startExercise(kind: 'expiry' | 'conflict'): void {
  reset(kind === 'expiry' ? 5 : 2);
  exercise = kind;
  if (kind === 'expiry') {
    state.markReviewed(diffPath);
  } else {
    state.loadAppliedExample(exampleRequest);
    const current = state.files[paths.session];
    if (current)
      state.edit(
        paths.session,
        current.replace('expiresAt: Date;', 'expiresAt: Date; // dış düzenleme'),
      );
    saved = { ...state.files };
  }
  openPanel('assistant');
  render();
}

function startRequest(form: HTMLFormElement): void {
  const field = form.querySelector<HTMLTextAreaElement>('textarea');
  if (!field?.value.trim()) return;
  request = field.value;
  if (hasDrafts()) {
    announce('Görevi başlatmadan önce dosya taslaklarını kaydet veya kapat.');
    select('#request-error').textContent =
      'Görevi başlatmadan önce dosya taslaklarını kaydet veya kapat.';
    return;
  }
  if (
    tutorial.phase === 'active' &&
    (tutorial.current.event !== 'request-sent' ||
      !request.includes('AuthSession') ||
      !request.includes('expiresAt'))
  ) {
    select('#request-error').textContent =
      'Bu adımda AuthSession ve expiresAt içeren örnek isteği kullan veya rehberi duraklat.';
    return;
  }
  if (!state.start(request)) return;
  tutorial.observe('request-sent');
  composing = false;
  diffPath = '';
  conflicts = [];
  announce('Plan v1 hazır.');
  render();
  restoreControl('review', '');
}

function review(path = ''): void {
  const change =
    state.plan?.groups.flatMap((group) => group.changes).find((change) => change.path === path) ??
    state.selectedChanges[0] ??
    state.plan?.groups[0]?.changes[0];
  if (!change) return;
  diffPath = change.path;
  diffActive = true;
  if (!hasDrafts()) state.markReviewed(change.path);
  tutorial.observe(state.security?.blocking.length ? 'diff-reviewed' : 'safe-diff-reviewed');
  announce(`${fileName(change.path)} diff’i açıldı.`);
  closePanels();
  render();
  diffHost.querySelector<HTMLElement>('[role="region"]')?.focus();
}

function rollback(setId: string): void {
  if (hasDrafts() || snapshot || !canUndoInTutorial()) return;
  const result = state.rollback(setId);
  if (result.status === 'unavailable') return;
  if (result.status === 'conflict') {
    conflicts = result.conflicts;
    openPanel('assistant');
    announce('Geri alma durdu. Çakışan satırlar var.');
  } else {
    saved = { ...state.files };
    conflicts = [];
    diffPath = '';
    tutorial.observe('patch-undone');
    announce('Set geri alındı. Diğer düzenlemeler korundu.');
  }
  render();
}

function showHistory(id: string): void {
  const set = state.history.find((item) => item.id === id);
  if (id !== 'initial' && !set) return;
  const live = snapshot ?? { livePath: activePath, liveTabs: [...workset], liveDiff: diffActive };
  snapshot = { ...live, id, frame: (set?.frames.length ?? 1) - 1 };
  diffActive = false;
  closePanels();
  render();
  restoreControl('live', '');
}

function showHelp(): void {
  showDialog(
    'Yardım',
    `<div class="v2-actions">
    ${button(tutorial.phase === 'paused' ? 'resume-tutorial' : 'start-tutorial', tutorial.phase === 'paused' ? 'Rehbere dön' : 'İlk Göreve başla', { glyph: 'arrow' })}
    ${button('exercise', 'Süresi dolan onay', { value: 'expiry', glyph: 'clock' })}
    ${button('exercise', 'Çakışmalı geri alma', { value: 'conflict', glyph: 'history' })}
    ${button('demo-steps', 'Demo başlangıç durumları', { glyph: 'list' })}</div>
    <dl class="v2-shortcuts"><dt><kbd>Ctrl+P</kbd></dt><dd>Dosya aç</dd><dt><kbd>Ctrl+S</kbd></dt><dd>Etkin dosyayı kaydet</dd><dt><kbd>Ctrl+K</kbd></dt><dd>Ajan isteğine odaklan</dd><dt><kbd>Esc</kbd></dt><dd>Pencereyi veya paneli kapat</dd></dl>`,
  );
}

function showDemoSteps(): void {
  const labels = [
    'Açılış',
    'Dosya düzenleme',
    'Hazır istek',
    'İlk plan',
    'Temiz diff',
    'Engellenen plan',
    'Onaya hazır',
  ];
  showDialog(
    'Demo başlangıç durumları',
    `<ol class="v2-list">${labels
      .map(
        (label, index) =>
          `<li>${button('load-step', label, { value: String(index + 1), glyph: 'arrow' })}</li>`,
      )
      .join('')}</ol>`,
  );
}

function renderFinder(query = ''): void {
  const needle = query.trim().toLocaleLowerCase('tr');
  const files = Object.keys(state.files).filter((path) =>
    path.toLocaleLowerCase('tr').includes(needle),
  );
  const results = select('#file-results');
  results.innerHTML = files.length
    ? files
        .map(
          (path) =>
            `<li>${button('find-file', path, { value: path, glyph: 'file', tone: 'quiet' })}</li>`,
        )
        .join('')
    : '<li>Dosya bulunamadı.</li>';
}

function openFinder(): void {
  if (!state.open) return;
  showDialog(
    'Dosya aç',
    '<label for="file-search">Dosya adı veya yolu</label><input id="file-search" type="search" data-autofocus autocomplete="off"><ul id="file-results" class="v2-list"></ul>',
  );
  renderFinder();
}

function choosePanel(panel: 'explorer' | 'assistant'): void {
  const open =
    panel === 'explorer' ? workspace.dataset.explorerOpen : workspace.dataset.assistantOpen;
  if (open === 'true') {
    closePanels();
    restoreControl(`toggle-${panel}`, '');
    return;
  }
  openPanel(panel);
  const target = panel === 'explorer' ? explorer : assistant;
  target.querySelector<HTMLElement>('.v2-panel-close')?.focus();
}

function prepareReset(title: string, label: string, perform: () => void): void {
  if (state.open && (workset.length > 0 || state.history.length > 0)) {
    confirmAction(title, 'Deneme projesi ve rehber ilerlemesi sıfırlanacak.', label, perform);
  } else {
    closeDialog();
    perform();
  }
}

function handleAction(action: string, value: string): void {
  switch (action) {
    case 'open-practice':
      reset(2);
      break;
    case 'start-tutorial':
      prepareReset('İlk Görev', 'Rehberi başlat', () => {
        startTutorial(value !== 'no-hints');
      });
      break;
    case 'toggle-explorer':
      choosePanel('explorer');
      break;
    case 'toggle-assistant':
      choosePanel('assistant');
      break;
    case 'show-files':
      view = 'files';
      render();
      break;
    case 'show-history':
      view = 'history';
      render();
      break;
    case 'folder':
      if (collapsed.has(value)) collapsed.delete(value);
      else collapsed.add(value);
      render();
      break;
    case 'open-file':
    case 'select-tab':
      openFile(value);
      break;
    case 'find-file':
      closeDialog();
      openFile(value);
      break;
    case 'close-file':
      closeFile(value);
      break;
    case 'evict':
      closeFile(value, pendingAction);
      break;
    case 'find':
      openFinder();
      break;
    case 'save':
      save(activePath);
      break;
    case 'help':
      showHelp();
      break;
    case 'demo-steps':
      showDemoSteps();
      break;
    case 'load-step':
      prepareReset('Demo başlangıç durumu', 'Durumu yükle', () => {
        reset(Number(value));
      });
      break;
    case 'dismiss':
      closeDialog();
      break;
    case 'confirm': {
      const run = pendingAction;
      closeDialog();
      run?.();
      break;
    }
    case 'theme':
      light = !light;
      document.body.dataset.theme = light ? 'light' : 'dark';
      editor?.theme(light);
      render();
      break;
    case 'fill-request':
    case 'fill-docs': {
      const field = select<HTMLTextAreaElement>('#request');
      request = action === 'fill-request' ? exampleRequest : documentationRequest;
      field.value = request;
      field.focus();
      break;
    }
    case 'source': {
      const source = state.plan?.sources[Number(value)];
      if (source) {
        tutorial.observe('source-reviewed');
        openFile(source.path, source.focus);
      }
      break;
    }
    case 'review':
    case 'review-file':
      review(value);
      break;
    case 'focus-diff':
      review(diffPath);
      break;
    case 'close-diff':
      diffPath = '';
      render();
      restoreControl('select-tab', activePath);
      break;
    case 'diff-mode':
      diffMode = value === 'split' ? 'split' : 'unified';
      render();
      break;
    case 'clean-plan':
    case 'refresh-plan':
      if (!hasDrafts() && state.revise(action === 'clean-plan' ? 'clean' : state.plan?.variant)) {
        diffPath = '';
        announce('Plan güncellendi. Yeni diff’i incele.');
        render();
        restoreControl('review', '');
      }
      break;
    case 'large-review':
      if (!hasDrafts() && state.reviewLarge()) render();
      break;
    case 'approve':
      if (!hasDrafts() && !snapshot && state.approve()) {
        announce('Onay verildi. Uygulama ayrı bir işlem.');
        render();
        restoreControl('apply', '');
      }
      break;
    case 'expire':
      if (state.approval && state.tick(state.approval.expiresAt)) {
        exerciseExpired = true;
        announce(state.approvalNotice);
        render();
        restoreControl('review', '');
      }
      break;
    case 'apply':
      if (!hasDrafts() && !snapshot && canApplyInTutorial() && state.apply()) {
        saved = { ...state.files };
        diffPath = '';
        tutorial.observe('patch-applied');
        announce('Yama uygulandı.');
        render();
        restoreControl('undo', state.currentSet?.id ?? '');
      }
      break;
    case 'cancel-task':
      confirmAction(
        'Görevi iptal et',
        'Plan ve varsa geçerli onay kapanacak.',
        'Görevi iptal et',
        () => {
          if (state.cancel()) {
            diffPath = '';
            announce('Görev iptal edildi.');
            render();
          }
        },
      );
      break;
    case 'new-task':
      composing = true;
      request = '';
      conflicts = [];
      render();
      select('#request').focus();
      break;
    case 'undo':
      rollback(value);
      break;
    case 'snapshot':
      showHistory(value);
      break;
    case 'frame':
      if (snapshot) {
        snapshot.frame = Number(value);
        render();
      }
      break;
    case 'live':
      if (snapshot) {
        activePath = snapshot.livePath;
        workset = snapshot.liveTabs;
        diffActive = snapshot.liveDiff;
      }
      snapshot = null;
      render();
      restoreControl('select-tab', activePath);
      break;
    case 'pause-tutorial':
      tutorial.pause();
      render();
      restoreControl('resume-tutorial', '');
      break;
    case 'resume-tutorial':
      closeDialog();
      tutorial.resume();
      openPanel('assistant');
      render();
      break;
    case 'tutorial-next':
      tutorial.next();
      render();
      break;
    case 'tutorial-why':
      tutorial.toggleWhy();
      render();
      break;
    case 'tutorial-hints':
      tutorial.hints = !tutorial.hints;
      render();
      break;
    case 'exercise':
      prepareReset('Alıştırma', 'Alıştırmayı başlat', () => {
        startExercise(value === 'conflict' ? 'conflict' : 'expiry');
      });
      break;
    case 'conflict-file': {
      const conflict = conflicts[Number(value)];
      if (conflict) openFile(conflict.path, conflict.line);
      break;
    }
  }
}

app.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const target = event.target.closest<HTMLButtonElement>('button[data-act]');
  if (target?.dataset.act) handleAction(target.dataset.act, target.dataset.value ?? '');
});

app.addEventListener('change', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || target.dataset.act !== 'group') return;
  const group = state.plan?.groups.find((group) => group.id === target.dataset.value);
  if (group) {
    state.selectGroup(group.id, target.checked);
    render();
  }
});

app.addEventListener('input', (event) => {
  const target = event.target;
  if (target instanceof HTMLTextAreaElement && target.id === 'request') request = target.value;
  if (target instanceof HTMLInputElement && target.id === 'file-search') renderFinder(target.value);
});

app.addEventListener('submit', (event) => {
  if (!(event.target instanceof HTMLFormElement) || event.target.id !== 'request-form') return;
  event.preventDefault();
  startRequest(event.target);
});

document.addEventListener('keydown', (event) => {
  if (dialog.open) {
    if (
      event.key === 'Enter' &&
      event.target instanceof HTMLInputElement &&
      event.target.id === 'file-search'
    ) {
      event.preventDefault();
      dialog.querySelector<HTMLButtonElement>('[data-act="find-file"]')?.click();
    }
    return;
  }
  if (event.key === 'Escape' && narrow.matches) {
    if (workspace.dataset.assistantOpen === 'true') choosePanel('assistant');
    else if (workspace.dataset.explorerOpen === 'true') choosePanel('explorer');
    return;
  }
  if (!state.open || !(event.ctrlKey || event.metaKey) || event.altKey) return;
  switch (event.key.toLowerCase()) {
    case 'enter':
      event.preventDefault();
      break;
    case 'p':
      event.preventDefault();
      openFinder();
      break;
    case 's':
      event.preventDefault();
      save(activePath);
      break;
    case 'k':
      event.preventDefault();
      openPanel('assistant');
      document.querySelector<HTMLElement>('#request, #task button')?.focus();
      break;
  }
});

window.setInterval(() => {
  if (state.tick()) {
    announce(state.approvalNotice);
    render();
  } else if (state.approval) {
    const clock = document.querySelector('[data-approval-clock]');
    if (clock) clock.textContent = remaining(state.approval.expiresAt);
  }
}, 1_000);

narrow.addEventListener('change', () => {
  closePanels();
  render();
});
const step = Number(new URLSearchParams(window.location.search).get('adim') ?? 1);
reset(Number.isInteger(step) && step >= 1 && step <= 7 ? step : 1);
