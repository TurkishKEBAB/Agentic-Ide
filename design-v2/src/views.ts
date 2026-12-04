import {
  counts,
  diffRows,
  glyph,
  isProtected,
  lang,
  name,
  outline,
  redactSecrets,
  RULE,
  type Change,
} from './engine';
import { btn, code, corners, h, tokenize, x } from './html';
import type { App } from './main';
import { CMDS } from './palette';
import { desktopWelcome, extGlyph } from './desktop-views';
import { visionView } from './vision';

const TC: Record<string, string> = {
  com: 'var(--syn-comment)',
  str: 'var(--syn-string)',
  kw: 'var(--syn-keyword)',
  type: 'var(--syn-type)',
  num: 'var(--syn-number)',
  fn: 'var(--syn-fn)',
  punc: 'var(--color-neutral-800)',
};
const tokens = (text: string, language: string) =>
  tokenize(text, language)
    .map(
      (token) => `<span style="color:${TC[token.k] ?? 'var(--color-text)'}">${h(token.t)}</span>`,
    )
    .join('');

// ---------------------------------------------------------------- ana sütun çubukları
export function barsView(app: App): string {
  const { ui, ws } = app;
  const parts: string[] = [];
  if (ui.snap) {
    const snap = ui.snap;
    const task =
      snap.id === 'initial' ? null : (ws.tasks.find((entry) => entry.id === snap.id) ?? null);
    const frame = task?.frames[ui.snap.frame];
    const steps = task
      ? task.frames
          .map((entry, index) =>
            btn(
              'snap',
              `${String(index + 1).padStart(2, '0')} ${app.mile(entry.stage)}${entry.stage === 'plan' && entry.rev ? ` v${entry.rev}` : ''}`,
              {
                v: task.id,
                w: index,
                cls: 'btn btn-secondary',
                extra: `aria-current="${index === snap.frame ? 'step' : 'false'}"`,
                style: `padding:1px 8px;font-size:12px;background:${index === snap.frame ? 'var(--color-accent-200)' : 'transparent'}`,
              },
            ),
          )
          .join('')
      : '';
    parts.push(
      `<div role="region" aria-label="Geçmiş görüntüsü" style="flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:6px 12px;border-bottom:1px solid var(--color-divider);background:var(--color-surface);font-size:12px"><b style="flex:1 1 100%;font-size:12px">Geçmiş görüntüsü · ${task ? task.id : 'Başlangıç'} · Salt okunur</b>${steps}<span style="flex:1 1 140px;color:var(--color-neutral-800)">${h(frame ? frame.detail : 'Projenin ilk dosya içerikleri.')}</span>${task && ws.canRollback(task.id) ? btn('snap-undo', 'Bu seti geri al', { v: task.id, cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' }) : ''}${btn('golive', 'Canlıya dön', { f: 'golive', cls: 'btn btn-primary', style: 'padding:1px 10px;font-size:12px' })}</div>`,
    );
  }
  if (ui.ask?.slot === 'main') parts.push(askBar(app));
  if (ui.full) {
    parts.push(
      `<div data-f="full" role="group" aria-label="Çalışma seti dolu" style="flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:8px 12px;border-bottom:1px solid var(--color-divider);background:var(--color-surface);font-size:12px"><b>Çalışma seti dolu (5/5).</b><span><code style="font-family:var(--font-mono)">${h(ui.full.path)}</code> için kapatılacak dosyayı seç:</span>${app
        .workingSet()
        .map((path) =>
          btn('full-pick', `${h(name(path))}${app.dirty(path) ? ' · Taslak' : ''}`, {
            v: path,
            cls: 'btn btn-secondary',
            style: 'padding:1px 8px;font-size:12px',
          }),
        )
        .join(
          '',
        )}${btn('full-cancel', 'Vazgeç', { cls: 'btn btn-ghost', style: 'padding:1px 4px;font-size:12px' })}</div>`,
    );
  }
  return `<div data-region="bars" style="flex:none;display:flex;flex-direction:column">${parts.join('')}</div>`;
}

export function askBar(app: App): string {
  const ask = app.ui.ask;
  if (!ask) return '';
  const main = ask.slot === 'main';
  return `<div role="alertdialog" aria-label="Onay gerekiyor" data-f="ask-${ask.slot}" style="${main ? 'flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--color-neutral-500);background:var(--color-surface)' : 'flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid var(--color-neutral-500);background:var(--color-surface)'}"><span style="flex:1 1 220px">${h(ask.text)}</span>${ask.opts.map((option, index) => btn('ask-opt', h(option.label), { v: index, f: index === 0 ? 'ask-first' : undefined, cls: option.primary ? 'btn btn-primary' : 'btn btn-secondary', style: 'padding:3px 10px;font-size:13px' })).join('')}</div>`;
}

// ---------------------------------------------------------------- sekmeler ve konum çubuğu
function tabView(app: App, gi: number, key: string): string {
  const { ui, ws } = app;
  const group = ui.groups[gi];
  if (!group) return '';
  const on = group.active === key;
  const focused = gi === ui.fg;
  const file = app.isFile(key);
  let label = key;
  let mark = '';
  let note = '';
  let warn = false;
  let err = false;
  if (file) {
    label = name(key);
    mark = app.local ? extGlyph(key) : glyph(key);
    if (app.dirty(key)) note = 'Taslak';
    const errors = app.diagsFor(key).filter((diag) => diag.severity === 'error').length;
    if (errors) {
      note = `${note ? `${note} · ` : ''}${errors} hata`;
      err = true;
    }
  } else if (key === 'diff') {
    const task = ws.current;
    label = task?.plan ? `Diff · ${task.id} v${task.plan.rev}` : 'Diff';
    mark = 'Δ';
    if (task?.plan && !task.applied && ws.findings(task).length) {
      note = 'ENGEL';
      warn = true;
    } else if (task?.applied) note = 'Uygulandı';
  } else if (key === 'conflict') {
    label = `Çakışma${ui.conflict ? ` · ${ui.conflict.id}` : ''}`;
    mark = '!';
    warn = true;
  } else if (key === 'settings') label = 'Ayarlar';
  else if (key === 'keys') label = 'Klavye kısayolları';
  else if (key === 'vision') {
    label = 'Vizyon katmanı';
    mark = '◇';
  } else if (key.startsWith('scm:')) {
    label = `${name(key.slice(4))} · çalışma ağacı`;
    mark = 'Δ';
  }
  const rule = on
    ? `inset 0 ${focused ? 2 : 1}px 0 ${warn ? 'var(--ide-warn)' : focused ? 'var(--color-accent)' : 'var(--color-neutral-500)'}`
    : 'none';
  const noteColor = warn ? 'var(--ide-warn)' : err ? 'var(--ide-err)' : 'var(--color-neutral-800)';
  return `<div style="flex:none;display:flex;align-items:center;border-right:1px solid var(--color-divider);background:${on ? 'var(--color-bg)' : 'transparent'};box-shadow:${rule}"><button type="button" role="tab" aria-selected="${on}" data-act="tab" data-v="${h(key)}" data-w="${gi}" title="${h(file ? key : label)}" style="align-self:stretch;display:flex;align-items:center;gap:6px;border:0;background:transparent;color:${on ? 'var(--color-text)' : 'var(--color-neutral-800)'};font-family:var(--font-mono);font-size:12px;cursor:pointer;padding:0 4px 0 10px;white-space:nowrap"><span aria-hidden="true" style="font-size:9.5px;letter-spacing:.03em;color:var(--color-neutral-700)">${mark}</span><span>${h(label)}</span>${note ? `<span style="font-family:var(--font-body);font-size:11px;color:${noteColor}">· ${h(note)}</span>` : ''}</button><button type="button" data-act="tab-close" data-v="${h(key)}" data-w="${gi}" aria-label="${h(label)} sekmesini kapat" title="Kapat · Alt W" class="hv-close" style="width:22px;height:22px;margin-right:5px;display:grid;place-items:center;border:0;background:transparent;color:var(--color-neutral-700);cursor:pointer;padding:0">${x(12)}</button></div>`;
}

export function groupHeadView(app: App, gi: number): string {
  const { ui, ws, L } = app;
  const group = ui.groups[gi];
  if (!group) return `<div data-region="gh${gi}"></div>`;
  const split = ui.groups.length > 1 ? 'Bölmeyi kapat (Ctrl \\)' : 'Editörü böl (Ctrl \\)';
  const head = `<div style="height:32px;flex:none;display:flex;align-items:stretch;background:var(--ide-chrome);border-bottom:1px solid var(--color-divider)"><div role="tablist" aria-label="Editör grubu ${gi + 1}" data-scroll="tabs${gi}" style="flex:1;min-width:0;display:flex;overflow-x:auto;overflow-y:hidden">${group.tabs.map((key) => tabView(app, gi, key)).join('')}</div><div style="flex:none;display:flex;align-items:center;gap:2px;padding:0 6px">${gi === 0 ? `<span title="Çalışma seti: en fazla 5 açık dosya" style="font-size:11.5px;color:var(--color-neutral-700);white-space:nowrap;padding:0 4px">Çalışma seti ${app.workingSet().length}/5</span>` : ''}${L.narrow && ui.groups.length > 1 ? btn('group-switch', `Grup ${gi + 1}/${ui.groups.length}`, { cls: 'btn btn-ghost', style: 'padding:0 6px;height:24px;font-size:12px' }) : ''}${btn('cmd', '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16"></rect><path d="M12 4v16"></path></svg>', { v: 'split', cls: 'btn btn-ghost', label: split, title: split, style: 'width:26px;height:24px;padding:0;color:var(--color-neutral-800)' })}</div></div>`;
  let crumbs = '';
  let why = '';
  const path = group.active && app.isFile(group.active) ? group.active : null;
  if (path) {
    const parts = path.split('/');
    const cursor = app.cursorInfo(gi);
    const symbol = cursor
      ? outline(path, app.text(path))
          .filter((entry) => cursor.line >= entry.line && cursor.line <= entry.end)
          .pop()
      : undefined;
    const items = parts.map((part, index) => ({
      label: part,
      mono: index === parts.length - 1,
      act: index === parts.length - 1 ? 'crumb-file' : 'crumb-dir',
    }));
    // Tasarımdaki dizin gibi: imleç satırındaki yerel const/let en içteki sembol sayılır.
    const local = cursor
      ? /^\s+(?:const|let)\s+(\w+)/.exec(app.text(path).split('\n')[cursor.line - 1] ?? '')
      : null;
    const symbolName = local?.[1] ?? symbol?.name;
    if (symbolName) items.push({ label: symbolName, mono: true, act: 'crumb-symbol' });
    const snap = !!ui.snap;
    const dirty = app.dirty(path);
    const state = app.local
      ? app.fileStateLabel(path)
      : snap
        ? 'Geçmiş · salt okunur'
        : isProtected(path)
          ? 'Korumalı · salt okunur'
          : dirty
            ? 'Taslak · kaydedilmedi'
            : 'Kaydedildi';
    const reload = app.local
      ? btn('cmd', 'Diskten yükle', {
          v: 'reloadFile',
          cls: 'btn btn-ghost',
          title: 'Dosyayı yeniden yükle',
          label: 'Dosyayı yeniden yükle',
          disabled: app.desktop?.state(path) === 'saving',
          style: 'flex:none;margin-left:6px;height:18px;padding:0 6px;font-size:11.5px',
        })
      : '';
    const task = app.local || snap ? null : ws.current;
    const source =
      task?.plan && !task.applied && !task.cancelled
        ? task.plan.sources.find((entry) => entry.path === path)
        : undefined;
    why = source
      ? `<div role="note" style="flex:none;display:flex;align-items:baseline;gap:10px;min-width:0;padding:4px 10px;border-bottom:1px solid var(--color-divider);background:var(--color-accent-100);font-size:12px"><span style="flex:none;font-size:10.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--color-accent-800)">Neden burada</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${h(source.reason)}">${h(source.reason)}</span><span style="margin-left:auto;flex:none;font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${task?.id ?? ''} · satır ${source.from}–${source.to}</span></div>`
      : '';
    const color = dirty ? 'var(--color-text)' : 'var(--color-neutral-700)';
    crumbs = `<nav aria-label="Konum" style="height:24px;flex:none;display:flex;align-items:center;gap:2px;padding:0 8px;border-bottom:1px solid var(--color-divider);font-size:12px;color:var(--color-neutral-800);overflow:hidden;white-space:nowrap">${items.map((item, index) => `${index ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" style="flex:none;color:var(--color-neutral-600)"><path d="m9 6 6 6-6 6"></path></svg>' : ''}<button type="button" data-act="${item.act}" class="hv-crumb" style="flex:none;border:0;background:transparent;color:inherit;font-family:${item.mono ? 'var(--font-mono)' : 'var(--font-body)'};font-size:12px;padding:1px 4px;cursor:pointer">${h(item.label)}</button>`).join('')}<span style="margin-left:auto;flex:none;font-size:11.5px;line-height:16px;padding:0 6px;border:1px ${dirty ? 'dotted' : 'solid'} ${color};color:${color}">${state}</span>${reload}</nav>`;
  }
  return `<div data-region="gh${gi}" style="flex:none;display:flex;flex-direction:column">${head}${crumbs}${why}</div>`;
}

// ---------------------------------------------------------------- özel sekmeler
const WELCOME_CARDS = [
  [
    'Dosya',
    'session.ts dosyasını aç',
    'Oturum sözleşmesi; görevlerin başlangıç noktası.',
    'Ctrl P',
  ],
  [
    'Rehber',
    'İlk Görev',
    'Düzenle, iste, incele, onayla, uygula ve geri al: sekiz adım.',
    'Yardım menüsü',
  ],
  [
    'Test',
    'Senaryo testlerini çalıştır',
    'Kaydedilmiş içerik üzerinde yedi senaryo.',
    'Çalıştır menüsü',
  ],
  ['Ajan', 'Kod hakkında sor', 'Dosyaları değiştirmeden açıklama ve başvuru.', 'Ctrl Shift A'],
];
const WELCOME_KEYS = [
  ['Ctrl P', 'Dosya bul'],
  ['Ctrl Shift P', 'Komut paleti'],
  ['Ctrl K', 'Seçime istek; editör dışında ajana istek'],
  ['Ctrl S', 'Kaydet'],
  ['Ctrl Enter', 'Seçili grubu onayla'],
  ['Ctrl Shift Enter', 'Onaylı yamayı uygula'],
  ['Ctrl `', 'Terminal'],
];

function welcomeView(app: App): string {
  if (app.desktop) return desktopWelcome(app);
  return `<div data-scroll="welcome" style="flex:1;min-height:0;overflow:auto"><div style="max-width:760px;padding:30px 32px 28px;display:flex;flex-direction:column;gap:22px">
<div style="display:flex;align-items:center;gap:14px"><img src="${app.markUrl}" alt="" width="40" height="40" style="flex:none"><div><h1 style="margin:0;font-size:30px;line-height:1.05">auth-lab</h1><p style="margin:3px 0 0;color:var(--color-neutral-800);text-wrap:pretty">Deneme projesi · Bellek içi. Dosyalar bu sekmede tutulur; sayfa yenilenince ilk hâline döner.</p></div></div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">${WELCOME_CARDS.map(([kicker, title, desc, key], index) => `<button type="button" data-act="welcome" data-v="${index}" class="blueprint hv-card" style="position:relative;display:flex;flex-direction:column;gap:4px;align-items:flex-start;padding:14px 14px 12px;border:1px solid var(--color-divider);background:transparent;color:var(--color-text);font:inherit;text-align:left;cursor:pointer;min-height:104px">${corners()}<span style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent-800)">${kicker}</span><span style="font-family:var(--font-heading);font-size:18px;font-weight:600;line-height:1.15">${title}</span><span style="font-size:12.5px;color:var(--color-neutral-800);text-wrap:pretty">${desc}</span><span style="margin-top:auto;font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${key}</span></button>`).join('')}</div>
<div style="display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 18px;font-size:13px;max-width:520px">${WELCOME_KEYS.map(([key, desc]) => `<kbd style="font-family:var(--font-mono);font-size:12px;color:var(--color-neutral-800)">${key}</kbd><span>${desc}</span>`).join('')}</div>
</div></div>`;
}

function diffView(app: App, gi: number, key: string): string {
  const { ui, ws } = app;
  const mode = ui.diffMode ?? (app.L.narrow || app.groupW() < 720 ? 'unified' : 'split');
  let change: Pick<Change, 'path' | 'before' | 'after'> | null = null;
  let state = '';
  let stLine = 'dashed';
  let stColor = 'var(--color-accent-800)';
  let files = '';
  let reason = '';
  let flagText = '';
  let flagged = false;
  let secret: number[] = [];
  let frameLine = 'none';
  let scm = '';
  let emptyText = '';
  let isScm = false;
  if (key === 'diff') {
    const task = ws.current;
    if (!task?.plan) emptyText = 'Açık bir plan yok. Görev panelinden istek gönder.';
    else {
      const done = !!task.applied;
      const finds = done ? [] : ws.findings(task);
      const flags = finds.map((finding) => finding.path);
      const all = ws.allChanges(task);
      const current = all.find((entry) => entry.path === task.diffPath) ?? all[0] ?? null;
      change = current;
      files = task.plan.groups
        .flatMap((group) =>
          group.changes.map((entry) => {
            const c = counts(entry);
            const on = current?.path === entry.path;
            return `<button type="button" data-act="diff-file" data-v="${h(entry.path)}" aria-pressed="${on}" class="hv-bd" style="display:flex;align-items:center;gap:6px;white-space:nowrap;padding:1px 8px;border:1px solid ${on ? 'var(--color-accent)' : 'var(--color-divider)'};background:${on ? 'var(--color-accent-200)' : 'transparent'};color:var(--color-text);font-family:var(--font-mono);font-size:11.5px;cursor:pointer"><span>${h(entry.path.startsWith('..') ? entry.path : name(entry.path))}</span><span style="color:var(--color-neutral-700)">+${c.a} −${c.r}</span>${flags.includes(entry.path) ? '<span style="font-family:var(--font-body);font-size:10.5px;letter-spacing:.06em;padding:0 4px;background:var(--ide-warn);color:var(--color-bg)">ENGEL</span>' : ''}${!done && !task.sel[group.id] ? '<span style="font-family:var(--font-body);font-size:11px;color:var(--color-neutral-700)">seçili değil</span>' : ''}</button>`;
          }),
        )
        .join('');
      if (current) {
        const group = task.plan.groups.find((entry) => entry.changes.includes(current));
        const applied = !!task.applied?.changes.some((entry) => entry.path === current.path);
        const hits = finds.filter((finding) => finding.path === current.path);
        flagged = hits.length > 0;
        flagText = `${hits.map((finding) => `${RULE[finding.rule]}${finding.line ? ` · satır ${finding.line}` : ''}`).join(' · ')}. Bu dosya yazılamaz.`;
        secret = hits
          .filter((finding) => finding.rule === 'secret')
          .map((finding) => finding.line ?? 0);
        reason = current.reason;
        state = done
          ? applied
            ? task.reverted
              ? `Geri alındı · ${task.id}`
              : `Uygulandı · ${task.id}`
            : 'Uygulanmadı'
          : task.cancelled
            ? 'İptal edildi'
            : flagged
              ? 'ENGEL · yazılamaz'
              : group && !task.sel[group.id]
                ? 'Önerildi · seçili değil'
                : task.approval
                  ? `Onaylandı · plan v${task.plan.rev}`
                  : `Önerildi · plan v${task.plan.rev}`;
        stLine = (done && applied) || flagged ? 'solid' : 'dashed';
        stColor = flagged ? 'var(--ide-warn)' : 'var(--color-accent-800)';
        frameLine = done
          ? applied && !task.reverted
            ? '1px solid var(--color-accent)'
            : 'none'
          : '1px dashed var(--color-accent)';
      }
    }
  } else {
    isScm = true;
    const path = key.slice(4);
    const staged = path in ws.git.staged;
    const base = staged ? ws.git.staged[path] : ws.git.head[path];
    const head = ws.git.commits.at(-1);
    change = { path, before: base ?? '', after: ws.files[path] ?? '' };
    state = staged ? 'Hazırlanan ↔ çalışma ağacı' : `HEAD ${head?.hash ?? ''} ↔ çalışma ağacı`;
    stLine = 'solid';
    stColor = 'var(--color-neutral-800)';
    scm = `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px"><span style="color:var(--color-neutral-800)">${change.before === change.after ? 'Fark yok.' : staged ? 'Bu dosya commit için hazırlandı.' : 'Hazırlanmamış değişiklik.'}</span>${btn(staged ? 'unstage' : 'stage', staged ? 'Hazırlıktan çıkar' : 'Hazırla', { v: path, cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' })}</div>`;
  }
  const cols =
    mode === 'split'
      ? 'minmax(max-content,1fr) minmax(max-content,1fr)'
      : 'minmax(max-content,1fr)';
  let hunks = '';
  if (change) {
    const language = lang(change.path);
    const cell = (line: { n: number; t: string } | undefined, kind: 's' | 'a' | 'd') => {
      if (!line)
        return '<div style="display:flex;min-height:20px;background:var(--color-neutral-200)"><span style="flex:none;width:40px;padding-right:8px"></span></div>';
      const flag = kind === 'a' && secret.includes(line.n);
      return `<div style="display:flex;min-height:20px;background:${kind === 'a' ? 'var(--diff-add)' : kind === 'd' ? 'var(--diff-del)' : 'transparent'};box-shadow:${flag ? 'inset 3px 0 0 var(--ide-warn)' : 'none'}"><span style="flex:none;width:40px;padding-right:8px;text-align:right;color:var(--color-neutral-600);user-select:none">${line.n}</span><span style="flex:none;width:14px;color:var(--color-neutral-800)">${kind === 'a' ? '+' : kind === 'd' ? '−' : ''}</span><span style="flex:1 0 auto;white-space:pre;padding-right:16px">${code(line.t, language)}</span>${flag ? '<span style="flex:none;align-self:center;margin-right:8px;background:var(--ide-warn);color:var(--color-bg);padding:0 6px;font-family:var(--font-body);font-size:10.5px;line-height:16px;letter-spacing:.06em">ENGEL · Gizli anahtar</span>' : ''}</div>`;
    };
    const blocks = diffRows(change.before, change.after);
    hunks = blocks
      .map((block) => {
        const rows: string[] = [];
        if (mode === 'unified') {
          if (block.same) block.next.forEach((line) => rows.push(cell(line, 's')));
          else {
            block.old.forEach((line) => rows.push(cell(line, 'd')));
            block.next.forEach((line) => rows.push(cell(line, 'a')));
          }
        } else
          for (let i = 0; i < Math.max(block.old.length, block.next.length); i++)
            rows.push(
              cell(block.old[i], block.same ? 's' : 'd') +
                cell(block.next[i], block.same ? 's' : 'a'),
            );
        return `<div style="outline:${block.same ? 'none' : frameLine};outline-offset:-1px">${rows.map((row) => `<div style="display:grid;grid-template-columns:${cols}">${row}</div>`).join('')}</div>`;
      })
      .join('');
    if (!blocks.some((block) => !block.same)) emptyText = blocks.length ? '' : 'Fark yok.';
  }
  const c = change ? counts(change) : { a: 0, r: 0 };
  const labels = mode === 'split' ? ['ÖNCE', isScm ? 'ÇALIŞMA AĞACI' : 'ÖNERİ'] : ['BİRLEŞİK'];
  return `<div style="flex:none;display:flex;flex-direction:column;gap:6px;padding:8px 12px;border-bottom:1px solid var(--color-divider)">
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px"><code style="font-family:var(--font-mono);font-size:12px">${h(change?.path ?? '')}</code><span style="font-family:var(--font-mono);font-size:12px;color:var(--color-neutral-700)">${change ? `+${c.a} −${c.r}` : ''}</span>${state ? `<span style="font-size:12px;line-height:17px;padding:0 7px;border:1px ${stLine} ${stColor};color:${stColor};white-space:nowrap">${h(state)}</span>` : ''}<div class="seg" role="radiogroup" aria-label="Diff görünümü" style="margin-left:auto"><label class="seg-opt" style="padding:2px 9px;font-size:12px"><input type="radio" name="dm${gi}" data-act="diff-mode" data-v="split"${mode === 'split' ? ' checked' : ''}><span>Yan yana</span></label><label class="seg-opt" style="padding:2px 9px;font-size:12px"><input type="radio" name="dm${gi}" data-act="diff-mode" data-v="unified"${mode === 'unified' ? ' checked' : ''}><span>Birleşik</span></label></div></div>
${files ? `<div role="group" aria-label="Plandaki dosyalar" style="display:flex;flex-wrap:wrap;gap:4px">${files}</div>` : ''}
${reason ? `<div style="font-size:12px"><b>Gerekçe</b> · ${h(reason)}</div>` : ''}
${flagged ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:12px;border:1px solid var(--ide-warn);padding:5px 8px"><span style="background:var(--ide-warn);color:var(--color-bg);padding:0 6px;font-size:10.5px;letter-spacing:.08em">ENGEL</span><span>${h(flagText)}</span></div>` : ''}
${scm}
</div>
<div data-f="diffbody" data-scroll="diff${gi}" role="region" tabindex="0" aria-label="Diff içeriği · ${h(change?.path ?? '')}" style="flex:1;min-height:0;overflow:auto;font-family:var(--font-mono);font-size:12.5px;line-height:20px"><div style="min-width:max-content;padding-bottom:12px"><div style="position:sticky;top:0;z-index:1;display:grid;grid-template-columns:${cols};background:var(--color-bg);font-family:var(--font-body);font-size:10.5px;letter-spacing:.1em;color:var(--color-neutral-700)">${labels.map((label) => `<span style="padding:3px 12px;border-bottom:1px solid var(--color-divider)">${label}</span>`).join('')}</div>${hunks}${emptyText ? `<div style="padding:16px;color:var(--color-neutral-700);font-family:var(--font-body)">${emptyText}</div>` : ''}</div></div>`;
}

function conflictView(app: App): string {
  const list = app.ui.conflict?.list ?? [];
  const redact = (lines: string[]): string =>
    lines.map((line) => h(redactSecrets(line))).join('\n');
  return `<div data-f="conflict" data-scroll="conflict" tabindex="-1" aria-label="Geri alma çakışması" style="flex:1;overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:16px"><div style="border:1px solid var(--ide-warn);padding:8px 10px;display:flex;flex-direction:column;gap:2px;max-width:760px"><b>Geri alma durdu</b><span>Sonraki bir elle düzenleme, ters yamanın dokunduğu satırlarla çakışıyor. Tüm dosyaların canlı içeriği korundu.</span><span style="color:var(--color-neutral-800)">Satırı uygulanan hâline getirip kaydedersen geri almayı yeniden deneyebilirsin.</span></div>${list.map((conflict) => `<section style="display:flex;flex-direction:column;gap:8px;max-width:760px"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px"><code style="font-family:var(--font-mono);font-size:13px">${h(conflict.path)}:${conflict.line}</code>${btn('conflict-open', 'Canlı dosyada aç', { v: conflict.path, w: conflict.line, cls: 'btn btn-secondary', style: 'margin-left:auto;padding:3px 10px;font-size:13px' })}</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px"><div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span style="font-size:11px;letter-spacing:.1em;color:var(--color-neutral-700)">UYGULANAN</span><pre style="margin:0;padding:6px 8px;min-height:34px;border:1px solid var(--color-accent);overflow:auto;font-family:var(--font-mono);font-size:12.5px;line-height:20px">${conflict.expected.length ? redact(conflict.expected) : '(satır yok)'}</pre></div><div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span style="font-size:11px;letter-spacing:.1em;color:var(--color-neutral-700)">CANLI DÜZENLEME</span><pre style="margin:0;padding:6px 8px;min-height:34px;border:1px dotted var(--color-text);overflow:auto;font-family:var(--font-mono);font-size:12.5px;line-height:20px">${conflict.current.length ? redact(conflict.current) : '(satır silindi)'}</pre></div></div></section>`).join('')}</div>`;
}

function settingsView(app: App): string {
  const s = app.ui.settings;
  const seg = (id: string, label: string, desc: string, options: [string, boolean, string][]) => ({
    label,
    desc,
    control: `<div class="seg" role="radiogroup" aria-label="${label}">${options.map(([text, on, value]) => `<label class="seg-opt" style="padding:2px 10px;font-size:12.5px"><input type="radio" name="${id}" data-act="set" data-v="${id}" data-w="${value}"${on ? ' checked' : ''}><span>${text}</span></label>`).join('')}</div>`,
  });
  const toggle = (
    key: 'minimap' | 'guides' | 'complete' | 'ghost' | 'sr',
    label: string,
    desc: string,
  ) => ({
    label,
    desc,
    control: `<label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px"><input type="checkbox" data-act="set-toggle" data-v="${key}" aria-label="${label}"${s[key] ? ' checked' : ''} style="accent-color:var(--color-accent);width:16px;height:16px;margin:0"><span>${s[key] ? 'Açık' : 'Kapalı'}</span></label>`,
  });
  const lock = (label: string, desc: string, value: string) => ({
    label,
    desc,
    control: `<span style="font-size:12px;line-height:18px;padding:0 7px;border:1px solid var(--color-divider);color:var(--color-neutral-800);white-space:nowrap">${value} · sabit</span>`,
  });
  const sections = [
    {
      title: 'Görünüm',
      rows: [
        seg('theme', 'Tema', 'Koyu ve açık temalar aynı kontrast hedefini izler.', [
          ['Koyu', app.theme === 'dark', 'dark'],
          ['Açık', app.theme === 'light', 'light'],
        ]),
        seg(
          'fontSize',
          'Yazı boyutu',
          'Editör, diff ve terminal için.',
          [12, 13, 14, 16].map(
            (size) =>
              [`${size} px`, s.fontSize === size, String(size)] as [string, boolean, string],
          ),
        ),
        toggle('minimap', 'Minimap', 'Geniş ekranda editörün sağında dosya haritası.'),
        toggle('guides', 'Girinti kılavuzları', 'Girinti düzeylerini ince çizgilerle gösterir.'),
      ],
    },
    {
      title: 'Editör',
      rows: [
        seg(
          'tabSize',
          'Sekme boyutu',
          'Tab ve girinti için boşluk sayısı.',
          [2, 4].map(
            (size) => [String(size), s.tabSize === size, String(size)] as [string, boolean, string],
          ),
        ),
        toggle('complete', 'Otomatik tamamlama', 'Yazarken sembol ve üye önerileri.'),
        toggle('ghost', 'Satır içi öneriler', 'Silik metin olarak gösterilir; Tab ile eklenir.'),
      ],
    },
    {
      title: 'Erişilebilirlik',
      rows: [
        toggle(
          'sr',
          'Ekran okuyucu modu',
          'Editörü ekran okuyucuya göre ayarlar. Monaco erişilebilirlik desteği açılır.',
        ),
      ],
    },
    {
      title: 'Ajan ve güvenlik',
      rows: [
        lock('Onay süresi', 'Onay bir plan sürümü ve grup seçimi için geçerlidir.', '10 dakika'),
        lock('Komut politikası', 'Ajanın önerdiği her komut ayrı onay ister.', 'Tek tek onay'),
        lock('Çalışma seti', 'Aynı anda açık dosya sınırı.', '5 dosya'),
        lock('Geri alma penceresi', 'Geri alınabilir değişiklik setleri.', 'Son 10 set'),
        seg(
          'model',
          'Simüle model',
          'Bir sonraki isteğe uygulanır. Planlar hazır senaryolardan gelir; ağ kullanılmaz.',
          [
            ['Yerel', app.ws.model === 'local', 'local'],
            ['Bulut', app.ws.model === 'cloud', 'cloud'],
          ],
        ),
        app.local
          ? lock(
              'Proje',
              'Dosyalar diskte kalır; diske yalnızca Kaydet yazar.',
              `Yerel klasör · ${app.desktop?.name ?? ''}`,
            )
          : lock('Proje', 'Dosyalar bu sekmede tutulur.', 'Deneme projesi · Bellek içi'),
      ],
    },
  ];
  return `<div data-scroll="settings" style="flex:1;min-height:0;overflow:auto"><div style="max-width:720px;padding:20px 28px 40px;display:flex;flex-direction:column;gap:22px"><div><h1 style="margin:0;font-size:26px">Ayarlar</h1><p style="margin:4px 0 0;color:var(--color-neutral-800)">Bu oturum için geçerli. Deneme projesi · Bellek içi.</p></div>${sections.map((section) => `<section aria-label="${section.title}" style="display:flex;flex-direction:column"><h2 style="margin:0 0 6px;font-size:16px">${section.title}</h2>${section.rows.map((row) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--color-divider)"><div><div style="font-weight:500">${row.label}</div><div style="font-size:12px;color:var(--color-neutral-700);text-wrap:pretty">${row.desc}</div></div><div style="display:flex;align-items:center;gap:6px">${row.control}</div></div>`).join('')}</section>`).join('')}</div></div>`;
}

function keysView(app: App): string {
  const { ui } = app;
  const filter = ui.keyFilter.toLocaleLowerCase('tr');
  const rows = CMDS.filter(
    (entry) =>
      app.cmdOn(entry[0]) &&
      (!filter ||
        entry[1].toLocaleLowerCase('tr').includes(filter) ||
        app.keyLabel(entry[0]).toLowerCase().includes(filter)),
  );
  const cell = 'border-bottom:1px solid var(--color-divider)';
  const head =
    'font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-neutral-700)';
  const rec = ui.rec
    ? `‘${CMDS.find((entry) => entry[0] === ui.rec)?.[1] ?? ''}’ için yeni tuş birleşimine bas · Esc iptal eder`
    : ui.recMsg;
  return `<div style="flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--color-divider)"><h1 style="margin:0;font-size:20px">Klavye kısayolları</h1><input data-f="key-filter" data-in="key-filter" class="input" aria-label="Kısayol ara" placeholder="Komut ya da tuş ara" value="${h(ui.keyFilter)}" style="margin-left:auto;width:240px;max-width:100%;height:28px;font-size:13px"></div>
${rec ? `<div role="status" style="flex:none;padding:8px 16px;border-bottom:1px solid var(--color-divider);background:var(--color-surface);font-size:13px">${h(rec)}</div>` : ''}
<div data-scroll="keys" style="flex:1;min-height:0;overflow:auto;padding:0 16px 20px"><div role="table" aria-label="Kısayollar" style="display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;font-size:13px"><div role="row" style="display:contents"><span role="columnheader" style="padding:8px 8px 6px 0;${cell};${head}">Komut</span><span role="columnheader" style="padding:8px;${cell};${head}">Kısayol</span><span role="columnheader" style="padding:8px;${cell};${head}">Kaynak</span><span role="columnheader" style="padding:8px 0;${cell}"></span></div>${rows
    .map((entry) => {
      const bg = ui.rec === entry[0] ? 'var(--color-accent-100)' : 'transparent';
      const custom = ui.keymap[entry[0]] !== undefined;
      return `<div role="row" style="display:contents"><span role="cell" style="padding:6px 8px 6px 0;${cell};background:${bg}">${h(entry[1])} <span style="font-size:11.5px;color:var(--color-neutral-700)">· ${entry[3]}</span></span><span role="cell" style="padding:6px 8px;${cell};background:${bg}"><kbd style="font-family:var(--font-mono);font-size:12px;padding:0 6px;border:1px solid var(--color-divider);white-space:nowrap">${h(app.keyLabel(entry[0]) || '—')}</kbd></span><span role="cell" style="padding:6px 8px;${cell};color:var(--color-neutral-700);background:${bg};white-space:nowrap">${custom ? 'Kullanıcı' : 'Varsayılan'}</span><span role="cell" style="padding:4px 0;${cell};text-align:right;white-space:nowrap;background:${bg}">${btn('key-edit', 'Değiştir', { v: entry[0], cls: 'btn btn-ghost', style: 'padding:1px 6px;font-size:12px' })}${custom ? btn('key-reset', 'Sıfırla', { v: entry[0], cls: 'btn btn-ghost', style: 'padding:1px 6px;font-size:12px' }) : ''}</span></div>`;
    })
    .join('')}</div></div>`;
}

/** Monaco dışındaki sekme içerikleri; dosya sekmesinde boş döner. */
export function specialView(app: App, gi: number): string {
  const group = app.ui.groups[gi];
  const key = group?.active ?? null;
  let body = '';
  if (!group) body = '';
  else if (!key) body = welcomeView(app);
  else if (app.isFile(key)) body = '';
  else if (key === 'diff' || key.startsWith('scm:')) body = diffView(app, gi, key);
  else if (key === 'conflict') body = app.ui.conflict ? conflictView(app) : '';
  else if (key === 'settings') body = settingsView(app);
  else if (key === 'keys') body = keysView(app);
  else if (key === 'vision') body = visionView(app);
  return `<div data-region="gs${gi}" style="position:absolute;inset:0;z-index:2;display:${body ? 'flex' : 'none'};flex-direction:column;min-height:0;background:var(--color-bg)">${body}</div>`;
}

// ---------------------------------------------------------------- satır içi istek bölgesi
export function inlineZone(
  app: App,
  gi: number,
  path: string,
): { html: string; height: number; after: number } | null {
  const { ui, ws } = app;
  const zone = ui.inline;
  if (zone?.gi !== gi || zone.path !== path) return null;
  const task = zone.task ? (ws.tasks.find((entry) => entry.id === zone.task) ?? null) : null;
  const lh = Math.round(ui.settings.fontSize * 1.54);
  const range = `${name(path)} · ${zone.sl === zone.el ? `satır ${zone.sl}` : `satır ${zone.sl}–${zone.el}`}`;
  const kicker =
    zone.stage === 'prop' && task?.plan
      ? `Önerildi · ${task.id} · plan v${task.plan.rev}`
      : 'Seçime istek';
  let body = '';
  let height = 16 + 20 + 6 + 30 + 6 + 24 + 6;
  if (zone.stage === 'ask') {
    const examples: [string, string][] =
      zone.msg && !task
        ? [
            [
              'middleware.ts dönüş satırı · Süresi dolan oturumu reddet',
              'Süresi dolan oturumu reddet',
            ],
            ['session.ts arayüzü · Bitiş alanı ekle', 'Bitiş alanı ekle'],
            ['token.ts createToken · Bu işlevi belgele', 'Bu işlevi belgele'],
          ]
        : [];
    body = `<div style="display:flex;gap:6px"><input data-f="inline" data-in="inline" class="input" aria-label="Seçili kod için istek" placeholder="Seçili kod için istek · Enter gönderir" value="${h(zone.text)}" style="flex:1;min-width:0;height:28px;font-size:13px">${btn('inline-send', 'Gönder', { cls: 'btn btn-primary', disabled: !zone.text.trim(), style: 'padding:2px 10px;font-size:13px' })}${btn('inline-close', 'Vazgeç', { cls: 'btn btn-ghost', style: 'padding:2px 6px;font-size:13px' })}</div><div style="display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center;font-size:12px;color:${zone.msg ? 'var(--color-text)' : 'var(--color-neutral-700)'}"><span>${h(zone.msg || 'Öneri yalnızca seçili satırlar için hazırlanır; onay ve uygulama ayrı adımlardır.')}</span>${examples.map(([label, text]) => btn('inline-example', label, { v: text, cls: 'btn btn-ghost', style: 'padding:0 4px;font-size:12px' })).join('')}</div>`;
  } else if (task?.inline) {
    const edit = task.inline.edit;
    const base = (ws.files[path] ?? '').split('\n');
    const language = lang(path);
    const rows = [
      ...base
        .slice(edit.start, edit.start + edit.del)
        .map((line) => ({ sign: '−', bg: 'var(--diff-del)', deco: 'line-through', text: line })),
      ...edit.ins.map((line) => ({ sign: '+', bg: 'var(--diff-add)', deco: 'none', text: line })),
    ];
    const done = !!task.applied;
    const finds = ws.findings(task);
    const preview = !finds.length && !done ? ws.typePreview(task) : null;
    const note = done
      ? 'Uygulandı.'
      : ws.stale(task)
        ? 'Plan güncelliğini yitirdi. Kapatıp yeniden iste.'
        : finds.length
          ? `ENGEL · ${finds.map((finding) => RULE[finding.rule]).join(', ')}`
          : task.approval
            ? `Onay geçerli · ${ws.lease(task)} kaldı. Uygulama ayrı bir adım.`
            : `Kontroller temiz${preview ? (preview.errors ? ` · tip önizlemesi: ${preview.errors} hata öngörülüyor` : ' · tip önizlemesi temiz') : ''}. Önce onayla.`;
    const noteColor =
      finds.length || preview?.errors ? 'var(--ide-warn)' : 'var(--color-neutral-800)';
    const canApprove = ws.canApprove(task) && !task.approval;
    const canApply = ws.canApply(task);
    height = 16 + 20 + 6 + rows.length * lh + 8 + 32 + 6;
    body = `<div style="flex:1;min-height:0;overflow:auto;font-family:var(--font-mono);font-size:12.5px;line-height:${lh}px">${rows.map((row) => `<div style="display:flex;background:${row.bg}"><span style="flex:none;width:18px;color:var(--color-neutral-800)">${row.sign}</span><span style="white-space:pre;text-decoration:${row.deco}">${tokens(row.text, language)}</span></div>`).join('')}</div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:12px"><span style="flex:1 1 200px;color:${noteColor}">${h(note)}</span>${btn('inline-approve', task.approval ? `Onaylandı · ${ws.lease(task)}` : 'Onayla', { cls: canApprove ? 'btn btn-primary' : 'btn btn-secondary', disabled: !canApprove, style: 'padding:2px 10px;font-size:13px' })}${btn('inline-apply', 'Uygula', { cls: canApply ? 'btn btn-primary' : 'btn btn-secondary', disabled: !canApply, style: 'padding:2px 10px;font-size:13px' })}${btn('inline-reject', 'Reddet', { cls: 'btn btn-ghost', style: 'padding:2px 6px;font-size:13px' })}</div>`;
  }
  const html = `<div style="box-sizing:border-box;height:100%;padding:6px 18px 6px 0;font-family:var(--font-body);font-size:13px;line-height:1.4;cursor:default"><div class="blueprint" role="region" aria-label="Satır içi istek" style="position:relative;height:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:8px 10px;border:1px dashed var(--color-accent);background:var(--ide-panel)">${corners()}<div style="display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent-800)"><span>${h(kicker)}</span><span style="letter-spacing:0;text-transform:none;color:var(--color-neutral-700);font-family:var(--font-mono)">${h(range)}</span></div>${body}</div></div>`;
  return { html, height, after: zone.el };
}
