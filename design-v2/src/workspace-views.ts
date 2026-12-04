import {
  dir,
  glyph,
  isProtected,
  LANG_LABEL,
  lang,
  name,
  ORDER,
  outline,
  search,
  TREE,
} from './engine';
import { badge, btn, chevron, corners, h, RAIL, x } from './html';
import type { App } from './main';
import { FOLDER_ICON, localFilesView, practiceOnly, sheetView, SHIELD_ICON } from './desktop-views';

const RING = '0 0 0 2px var(--ide-guide)';
const RIN = 'inset 0 0 0 2px var(--ide-guide)';
const ICON =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"';

// ---------------------------------------------------------------- başlık çubuğu
export function titleView(app: App): string {
  const { ui, L } = app;
  const sideOn = L.narrow ? ui.drawer === 'side' : ui.side;
  const agentOn = L.narrow ? ui.drawer === 'agent' : ui.agentOpen;
  const ic = (on: boolean) => (on ? 'var(--color-text)' : 'var(--color-neutral-700)');
  const menus = L.narrow
    ? ''
    : `<nav aria-label="Menü çubuğu" style="flex:none;display:flex;align-items:center">${[
        'Dosya',
        'Düzen',
        'Seçim',
        'Görünüm',
        'Kod',
        'Çalıştır',
        'Yardım',
      ]
        .map((id) => {
          const open = ui.menu?.id === id;
          return `<button type="button" data-act="menu" data-v="${id}" data-menu="${id}" aria-haspopup="menu" aria-expanded="${open}" aria-controls="title-menu" class="hv-n3" style="height:26px;padding:0 8px;border:0;background:${open ? 'var(--color-neutral-300)' : 'transparent'};color:var(--color-text);font:inherit;font-size:13px;cursor:pointer">${id}</button>`;
        })
        .join('')}</nav>`;
  const hamburger = L.narrow
    ? `<button type="button" data-act="menu" data-v="all" data-menu="all" class="btn btn-ghost" aria-haspopup="menu" aria-expanded="${ui.menu?.id === 'all'}" aria-controls="title-menu" aria-label="Menü" style="flex:none;width:30px;height:26px;padding:0;color:var(--color-text)"><svg width="16" height="16" ${ICON} stroke-linecap="round"><path d="M4 6h16"></path><path d="M4 12h16"></path><path d="M4 18h16"></path></svg></button>`
    : '';
  const toggles = L.narrow
    ? btn('cmd', 'Ajan', {
        v: 'toggleAgent',
        f: 'agent-toggle',
        cls: 'btn btn-secondary',
        title: 'Ajan paneli · Ctrl I',
        expanded: agentOn,
        extra: 'aria-controls="agent-panel"',
        style: `height:26px;padding:0 8px;font-size:12.5px;gap:6px;box-shadow:${ui.drawer !== 'agent' && app.guideOn && ui.tut.idx >= 2 ? RING : 'none'}`,
      })
    : [
        btn(
          'cmd',
          `<svg width="16" height="16" ${ICON} stroke-linejoin="round"><rect x="3" y="4" width="18" height="16"></rect><path d="M9 4v16"></path></svg>`,
          {
            v: 'toggleSide',
            cls: 'btn btn-ghost',
            pressed: sideOn,
            label: 'Yan panel (Ctrl B)',
            title: 'Yan panel · Ctrl B',
            style: `width:28px;height:26px;padding:0;color:${ic(sideOn)}`,
          },
        ),
        btn(
          'cmd',
          `<svg width="16" height="16" ${ICON} stroke-linejoin="round"><rect x="3" y="4" width="18" height="16"></rect><path d="M3 14h18"></path></svg>`,
          {
            v: 'togglePanel',
            cls: 'btn btn-ghost',
            pressed: ui.panel.open,
            label: 'Alt panel (Ctrl J)',
            title: 'Alt panel · Ctrl J',
            style: `width:28px;height:26px;padding:0;color:${ic(ui.panel.open)}`,
          },
        ),
        btn(
          'cmd',
          `<svg width="16" height="16" ${ICON} stroke-linejoin="round"><rect x="3" y="4" width="18" height="16"></rect><path d="M15 4v16"></path></svg>`,
          {
            v: 'toggleAgent',
            cls: 'btn btn-ghost',
            pressed: agentOn,
            label: 'Ajan paneli (Ctrl I)',
            title: 'Ajan paneli · Ctrl I',
            style: `width:28px;height:26px;padding:0;color:${ic(agentOn)}`,
          },
        ),
      ].join('');
  const themeLabel = app.theme === 'light' ? 'Koyu temaya geç' : 'Açık temaya geç';
  const desktop = app.desktop;
  const local = app.local;
  const projectName = local ? (desktop?.name ?? '') : 'auth-lab';
  const back = app.canReturnLocal
    ? btn('return-local', `${FOLDER_ICON}<span>${h(desktop?.name ?? '')}</span>`, {
        cls: 'btn btn-ghost',
        title: 'Yerel projeye dön',
        label: `Yerel projeye dön: ${desktop?.name ?? ''}`,
        style:
          'display:inline-flex;align-items:center;gap:5px;height:22px;max-width:160px;padding:0 6px;font-family:var(--font-mono);font-size:11.5px;color:var(--color-neutral-800);overflow:hidden;white-space:nowrap',
      })
    : '';
  const project = `<div style="flex:none;display:flex;align-items:center;gap:8px;min-width:0;padding:0 4px 0 10px;border-left:1px solid var(--color-divider)"><span data-testid="workspace-name" title="${h(projectName)}" style="font-family:var(--font-mono);font-size:12px;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis">${h(projectName)}</span><span style="font-size:11.5px;line-height:17px;padding:0 6px;border:1px solid ${local ? 'var(--color-accent)' : 'var(--color-divider)'};color:${local ? 'var(--color-accent-800)' : 'var(--color-neutral-800)'};white-space:nowrap">${local ? 'Yerel klasör · Disk' : 'Deneme projesi · Bellek içi'}</span>${back}</div>`;
  const deskButtons = desktop
    ? [
        btn('open-folder', FOLDER_ICON, {
          cls: 'btn btn-ghost',
          label: 'Klasör aç',
          title: `Klasör aç · ${app.keyLabel('openFolder')}`,
          style: 'width:28px;height:26px;padding:0;color:var(--color-neutral-800)',
        }),
        btn('open-setup', SHIELD_ICON, {
          cls: 'btn btn-ghost',
          label: 'Model ve gizlilik',
          title: 'Model ve gizlilik',
          style: `width:28px;height:26px;padding:0;color:${desktop.localOnly ? 'var(--color-neutral-800)' : 'var(--color-accent-800)'}`,
        }),
      ].join('')
    : '';
  return `<header data-region="title" style="position:relative;z-index:30;display:flex;align-items:center;gap:6px;min-width:0;padding-left:10px;background:var(--ide-chrome);border-bottom:1px solid var(--color-divider);user-select:none">
<img src="${app.markUrl}" alt="Agentic IDE" width="18" height="18" style="flex:none;display:block">${menus}${hamburger}
${project}
<button type="button" data-act="finder" aria-label="Dosya, sembol ya da komut bul (Ctrl P)" aria-keyshortcuts="Control+P" class="hv-bd" style="flex:1 1 auto;min-width:70px;max-width:440px;margin:0 auto;height:26px;display:flex;align-items:center;gap:8px;padding:0 8px;border:1px solid var(--color-divider);background:var(--color-bg);color:var(--color-neutral-700);font:inherit;font-size:12.5px;cursor:pointer"><svg width="14" height="14" ${ICON} stroke-linecap="round" stroke-linejoin="round" style="flex:none"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg><span style="flex:1;min-width:0;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Dosya, sembol ya da komut bul</span><kbd style="flex:none;font-family:var(--font-mono);font-size:11px;border:1px solid var(--color-divider);padding:0 4px;color:var(--color-neutral-800);white-space:nowrap">Ctrl P</kbd></button>
<div style="flex:none;display:flex;align-items:center;gap:2px">${toggles}${deskButtons}${btn('theme', `<svg width="15" height="15" ${ICON}><circle cx="12" cy="12" r="9"></circle><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"></path></svg>`, { cls: 'btn btn-ghost', label: themeLabel, title: themeLabel, style: 'width:28px;height:26px;padding:0;color:var(--color-neutral-800)' })}</div>
${desktop ? '' : `<div aria-hidden="true" title="Demo penceresi" style="flex:none;display:flex;align-self:stretch;margin-left:4px;color:var(--color-neutral-700)"><span style="width:40px;display:grid;place-items:center"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 12h16"></path></svg></span><span style="width:40px;display:grid;place-items:center"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="16" height="16"></rect></svg></span><span style="width:40px;display:grid;place-items:center"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 5l14 14"></path><path d="M19 5 5 19"></path></svg></span></div>`}
</header>`;
}

// ---------------------------------------------------------------- etkinlik çubuğu
export function railView(app: App): string {
  const { ui, ws, L } = app;
  const sideOn = L.narrow ? ui.drawer === 'side' : ui.side;
  const changes = ws.gitChanges();
  const changed = app.local ? 0 : changes.staged.length + changes.unstaged.length;
  const tests = app.local ? undefined : ws.testRun?.results;
  const items = RAIL.map((rail) => {
    const on = sideOn && ui.rail === rail.id;
    let count = '';
    let bg = 'var(--color-accent)';
    if (rail.id === 'scm' && changed) count = String(changed);
    if (rail.id === 'test' && tests) {
      const bad = tests.filter((test) => !test.ok).length;
      if (bad) {
        count = String(bad);
        bg = 'var(--ide-err)';
      }
    }
    if (rail.id === 'debug' && !app.local && ws.dbg.session && !ws.dbg.session.done) {
      count = '1';
      bg = 'var(--ide-warn)';
    }
    const key = app.keyLabel(rail.cmd);
    return `<button type="button" data-act="side" data-v="${rail.id}" aria-pressed="${on}" aria-label="${rail.label}" title="${rail.label}${key ? ` · ${key}` : ''}" class="hv-tx" style="position:relative;height:42px;display:grid;place-items:center;border:0;background:transparent;color:${on ? 'var(--color-text)' : 'var(--color-neutral-700)'};cursor:pointer;box-shadow:${on ? 'inset 2px 0 0 var(--color-accent)' : 'none'}"><svg width="20" height="20" ${ICON} stroke-linecap="round" stroke-linejoin="round"><path d="${rail.d1}"></path><path d="${rail.d2}"></path>${rail.d3 ? `<path d="${rail.d3}"></path>` : ''}</svg>${count ? `<span style="position:absolute;right:4px;top:6px;min-width:15px;height:15px;padding:0 3px;box-sizing:border-box;display:grid;place-items:center;background:${bg};color:var(--color-bg);font-size:10px;line-height:1;font-weight:600">${count}</span>` : ''}</button>`;
  }).join('');
  const settingsOn = app.focusKey() === 'settings';
  return `<nav data-region="rail" aria-label="Görünümler" style="display:flex;flex-direction:column;background:var(--ide-chrome);border-right:1px solid var(--color-divider);padding:4px 0;gap:2px;min-height:0">${items}<button type="button" data-act="cmd" data-v="settings" aria-label="Ayarlar (Ctrl ,)" title="Ayarlar · Ctrl ," class="hv-tx" style="margin-top:auto;height:42px;display:grid;place-items:center;border:0;background:transparent;color:${settingsOn ? 'var(--color-text)' : 'var(--color-neutral-700)'};cursor:pointer"><svg width="20" height="20" ${ICON} stroke-linecap="round"><path d="M4 7h10"></path><path d="M18 7h2"></path><circle cx="16" cy="7" r="2"></circle><path d="M4 17h4"></path><path d="M12 17h8"></path><circle cx="10" cy="17" r="2"></circle></svg></button></nav>`;
}

// ---------------------------------------------------------------- yan panel
const SIDE_TITLE = {
  files: 'Gezgin',
  search: 'Ara',
  scm: 'Kaynak denetimi',
  test: 'Test',
  debug: 'Hata ayıklama',
} as const;
/** Yerel klasörde deneme projesine özgü görünümlerin açıklaması. */
const LOCAL_NOTE = {
  files: '',
  search:
    'Proje araması bu sürümde deneme projesinde çalışır. Açık dosyada Ctrl F ile arayabilirsin.',
  scm: 'Kaynak denetimi deneme projesinin sentetik deposunda çalışır. Yerel klasörde diske yalnızca Kaydet yazar.',
  test: 'Testler deneme projesinin sentetik çalıştırıcısında koşar. Yerel klasörde komut çalıştırılmaz.',
  debug: 'Hata ayıklama deneme projesinde simüle edilir. Yerel klasörde süreç başlatılmaz.',
} as const;
const sectionHead = (title: string, extra = '') =>
  `<div style="display:flex;align-items:center;gap:6px;height:26px;padding:0 12px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--color-neutral-800)">${h(title)}${extra}</div>`;

function filesView(app: App): string {
  const { ui, ws } = app;
  const set = app.workingSet();
  const active = app.focusKey();
  const task = ws.current;
  const open = !!task && ws.open(task);
  const flags = open ? ws.findings(task).map((finding) => finding.path) : [];
  const pending = open ? ws.selChanges(task).map((change) => change.path) : [];
  const applied = app.lastApplied();
  const changes = ws.gitChanges();
  const codes: Record<string, string> = {};
  for (const change of [...changes.unstaged, ...changes.staged]) codes[change.path] = change.code;
  const rows = TREE.filter((node) => !node.up.some((up) => ui.collapsed[up]))
    .map((node) => {
      const pad = 10 + node.depth * 14;
      if (node.folder) {
        const closed = !!ui.collapsed[node.id];
        return `<li role="treeitem" aria-expanded="${!closed}" style="display:flex"><button type="button" data-act="fold" data-v="${node.id}" aria-current="false" title="${node.id}" class="hv-a1" style="flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:24px;padding:0 8px 0 ${pad}px;border:0;background:transparent;box-shadow:none;color:var(--color-text);font-family:var(--font-mono);font-size:12px;text-align:left;cursor:pointer">${chevron(closed ? 'rotate(-90deg)' : 'none', 12, 'color:var(--color-neutral-700)')}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--color-neutral-800)">${node.label}</span></button></li>`;
      }
      const path = node.id;
      const on = active === path;
      const errors = app.diagsFor(path).filter((diag) => diag.severity === 'error').length;
      const badges: string[] = [];
      if (ws.dirty(path)) badges.push(badge('Taslak', 'dotted', 'var(--color-text)'));
      if (flags.includes(path)) badges.push(badge('ENGEL', 'solid', 'var(--ide-warn)'));
      else if (pending.includes(path))
        badges.push(badge('Önerildi', 'dashed', 'var(--color-accent-800)'));
      if (applied.includes(path))
        badges.push(badge('Uygulandı', 'solid', 'var(--color-accent-800)'));
      if (errors) badges.push(badge(`${errors} hata`, 'solid', 'var(--ide-err)'));
      if (isProtected(path)) badges.push(badge('Korumalı', 'solid', 'var(--color-neutral-700)'));
      else if (codes[path]) badges.push(badge(codes[path], 'solid', 'var(--color-neutral-700)'));
      const ring =
        path === 'src/auth/session.ts' && app.tgt(0)
          ? RIN
          : on
            ? 'inset 2px 0 0 var(--color-accent)'
            : 'none';
      return `<li role="treeitem" style="display:flex"><button type="button" data-act="tree" data-v="${h(path)}" aria-current="${on ? 'page' : 'false'}" title="${h(path)}${set.includes(path) ? ' · çalışma setinde' : ''}" class="hv-a1" style="flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:24px;padding:0 8px 0 ${pad}px;border:0;background:${on ? 'var(--color-accent-200)' : 'transparent'};box-shadow:${ring};color:var(--color-text);font-family:var(--font-mono);font-size:12px;text-align:left;cursor:pointer"><span aria-hidden="true" style="flex:none;display:inline-block;width:22px;font-size:9.5px;letter-spacing:.03em;color:var(--color-neutral-700)">${glyph(path)}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${set.includes(path) ? 'var(--color-text)' : 'var(--color-neutral-800)'}">${h(node.label)}</span>${badges.join('')}</button></li>`;
    })
    .join('');
  const path = app.activeFile();
  const cursor = path ? app.cursorInfo() : null;
  const kinds: Record<string, [string, string]> = {
    interface: ['I', 'var(--syn-type)'],
    type: ['T', 'var(--syn-type)'],
    function: ['ƒ', 'var(--syn-fn)'],
    const: ['C', 'var(--syn-number)'],
    property: ['p', 'var(--color-neutral-800)'],
  };
  const symbols = path ? outline(path, ws.buffer(path)) : [];
  const outlineRows = symbols
    .flatMap((symbol) => [
      { symbol, depth: 0 },
      ...symbol.children.map((child) => ({ symbol: child, depth: 1 })),
    ])
    .map(({ symbol, depth }) => {
      const [k, color] = kinds[symbol.kind] ?? ['·', 'var(--color-text)'];
      const current = cursor && cursor.line >= symbol.line && cursor.line <= symbol.end;
      return `<li><button type="button" data-act="open-at" data-v="${h(path ?? '')}" data-w="${symbol.line},${symbol.col},${symbol.name.length}" class="hv-a1" style="width:100%;display:flex;align-items:center;gap:8px;height:24px;padding:0 8px 0 ${12 + depth * 14}px;border:0;background:${current ? 'var(--color-accent-100)' : 'transparent'};color:var(--color-text);font:inherit;text-align:left;cursor:pointer"><span aria-hidden="true" style="flex:none;width:18px;height:15px;display:grid;place-items:center;border:1px solid var(--color-divider);font-family:var(--font-mono);font-size:9.5px;color:${color}">${k}</span><span style="font-family:var(--font-mono);font-size:12px">${h(symbol.name)}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--color-neutral-700);font-family:var(--font-mono);font-size:11px">${h(symbol.detail)}</span></button></li>`;
    })
    .join('');
  return `<ul role="tree" aria-label="auth-lab dosyaları" style="list-style:none;margin:0;padding:4px 0">${rows}</ul>
<div style="border-top:1px solid var(--color-divider)"><button type="button" data-act="outline-toggle" aria-expanded="${ui.outlineOpen}" style="width:100%;height:28px;display:flex;align-items:center;gap:6px;padding:0 12px;border:0;background:transparent;color:var(--color-neutral-800);font:inherit;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;cursor:pointer">${chevron(ui.outlineOpen ? 'none' : 'rotate(-90deg)')}Ana hat<span style="margin-left:auto;letter-spacing:0;text-transform:none;font-weight:400;font-family:var(--font-mono)">${path ? h(name(path)) : ''}</span></button>
${ui.outlineOpen ? `<ul style="list-style:none;margin:0;padding:0 0 8px">${outlineRows}${symbols.length ? '' : `<li style="padding:4px 12px;color:var(--color-neutral-700);font-size:12px">${path ? 'Bu dosyada sembol yok.' : 'Ana hat için bir dosya aç.'}</li>`}</ul>` : ''}</div>`;
}

function searchView(app: App): string {
  const query = app.ui.search;
  const found = search(app.ws.buffers(), query.q, query);
  const canReplace = found.results.some((result) => !isProtected(result.path));
  const toggle = (key: 'cs' | 'word' | 'regex', label: string, title: string, style: string) =>
    `<button type="button" data-act="s-toggle" data-v="${key}" aria-pressed="${query[key]}" title="${title}" style="width:24px;height:22px;margin-right:${key === 'regex' ? 2 : 1}px;border:0;background:${query[key] ? 'var(--color-accent-300)' : 'transparent'};color:var(--color-text);font-size:11px;cursor:pointer;${style}">${label}</button>`;
  const summary = !query.q
    ? 'Projede ara. Sonuçlar kaydedilmemiş taslakları da kapsar.'
    : found.error || (found.total ? `${found.total} sonuç · ${found.files} dosya` : 'Sonuç yok.');
  const results = found.results
    .map((result) => {
      const locked = isProtected(result.path);
      const matches = result.matches
        .slice(0, 50)
        .map((match) => {
          const replace = query.showRep && !locked;
          const pre =
            (match.col > 24 ? '…' : '') +
            match.text.slice(Math.max(0, match.col - 24), match.col).replace(/^\s+/, '');
          return `<button type="button" data-act="open-at" data-v="${h(result.path)}" data-w="${match.line},${match.col + 1},${match.len}" class="hv-a1" style="width:100%;display:flex;gap:8px;align-items:baseline;padding:2px 12px 2px 20px;border:0;background:transparent;color:var(--color-text);font-family:var(--font-mono);font-size:12px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden"><span style="flex:none;width:22px;text-align:right;color:var(--color-neutral-600)">${match.line}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis"><span>${h(pre)}</span><span style="background:var(--ide-sel);text-decoration:${replace ? 'line-through' : 'none'}">${h(match.text.slice(match.col, match.col + match.len))}</span>${replace ? `<span style="background:var(--diff-add)">${h(query.rep)}</span>` : ''}<span>${h(match.text.slice(match.col + match.len, match.col + match.len + 40))}</span></span></button>`;
        })
        .join('');
      return `<li><div style="display:flex;align-items:center;gap:6px;padding:4px 12px;font-size:12px"><span style="font-family:var(--font-mono)">${h(name(result.path))}</span><span style="font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(dir(result.path))}</span>${locked ? '<span style="font-size:10.5px;line-height:15px;padding:0 4px;border:1px solid var(--color-neutral-600);color:var(--color-neutral-800)">Korumalı</span>' : ''}<span style="margin-left:auto;font-size:11px;color:var(--color-neutral-800)">${result.matches.length}</span></div>${matches}</li>`;
    })
    .join('');
  return `<div style="padding:8px 10px 6px 4px;display:flex;gap:4px">
<button type="button" data-act="s-rep-toggle" aria-expanded="${query.showRep}" aria-label="Değiştirme alanı" style="flex:none;width:20px;height:28px;padding:0;border:0;background:transparent;color:var(--color-text);cursor:pointer;display:grid;place-items:center">${chevron(query.showRep ? 'none' : 'rotate(-90deg)')}</button>
<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">
<div style="display:flex;align-items:center;border:1px solid var(--color-neutral-500);background:var(--color-bg)"><input data-f="search" data-in="s-q" aria-label="Projede ara" placeholder="Ara" value="${h(query.q)}" spellcheck="false" style="flex:1;min-width:0;height:26px;border:0;background:transparent;color:var(--color-text);font:inherit;font-size:13px;padding:0 6px">${toggle('cs', 'Aa', 'Büyük/küçük harf duyarlı', '')}${toggle('word', 'ab', 'Tam sözcük', 'text-decoration:underline')}${toggle('regex', '.*', 'Düzenli ifade', 'font-family:var(--font-mono)')}</div>
${query.showRep ? `<div style="display:flex;gap:6px"><input data-f="replace" data-in="s-rep" aria-label="Değiştir" placeholder="Değiştir" value="${h(query.rep)}" spellcheck="false" style="flex:1;min-width:0;height:26px;border:1px solid var(--color-neutral-500);background:var(--color-bg);color:var(--color-text);font:inherit;font-size:13px;padding:0 6px">${btn('s-replace-all', 'Tümünü değiştir', { cls: 'btn btn-secondary', disabled: !canReplace, style: 'padding:0 8px;font-size:12px' })}</div>` : ''}
</div></div>
<div role="status" style="padding:0 12px 6px;font-size:12px;color:${found.error ? 'var(--ide-err)' : 'var(--color-neutral-800)'}">${h(summary)}</div>
<ul style="list-style:none;margin:0;padding:0 0 10px">${results}</ul>`;
}

function scmView(app: App): string {
  const { ws } = app;
  const changes = ws.gitChanges();
  const row = (path: string, code: string, acts: string) =>
    `<div style="display:flex;align-items:center;gap:4px;padding:0 6px 0 0"><button type="button" data-act="open-special" data-v="scm:${h(path)}" class="hv-a1" style="flex:1;min-width:0;display:flex;align-items:center;gap:8px;height:26px;padding:0 6px 0 12px;border:0;background:transparent;color:var(--color-text);font:inherit;text-align:left;cursor:pointer"><span style="flex:none;width:14px;font-family:var(--font-mono);font-size:11.5px;font-weight:600;color:${code === 'M' ? 'var(--color-accent-800)' : 'var(--ide-ok)'}">${code}</span><span style="font-family:var(--font-mono);font-size:12px">${h(name(path))}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${h(path)}</span></button>${acts}</div>`;
  const act = (action: string, label: string, aria: string, path: string) =>
    btn(action, label, {
      v: path,
      cls: 'btn btn-ghost',
      label: aria,
      title: aria,
      style: 'flex:none;padding:0 6px;height:22px;font-size:12px',
    });
  const section = (title: string, count: number, body: string, empty: string) =>
    `<section aria-label="${title}" style="border-top:1px solid var(--color-divider);padding:4px 0 6px">${sectionHead(title, `<span style="letter-spacing:0;font-weight:400">${count}</span>`)}${empty ? `<p style="margin:0;padding:0 12px 4px;font-size:12px;color:var(--color-neutral-700)">${empty}</p>` : ''}${body}</section>`;
  const staged = changes.staged
    .map((change) =>
      row(
        change.path,
        change.code,
        act('unstage', 'Geri çek', `${name(change.path)} dosyasını hazırlıktan çıkar`, change.path),
      ),
    )
    .join('');
  const unstaged = changes.unstaged
    .map((change) =>
      row(
        change.path,
        change.code,
        act('stage', 'Hazırla', `${name(change.path)} dosyasını hazırla`, change.path) +
          act(
            'discard',
            'Geri döndür',
            `${name(change.path)} değişikliklerini geri döndür`,
            change.path,
          ),
      ),
    )
    .join('');
  const commits = ws.git.commits
    .slice()
    .reverse()
    .map(
      (commit) =>
        `<div style="display:flex;align-items:center;gap:4px;padding:0 6px 0 0"><button type="button" data-act="commit-row" class="hv-a1" style="flex:1;min-width:0;display:flex;align-items:center;gap:8px;height:26px;padding:0 6px 0 12px;border:0;background:transparent;color:var(--color-text);font:inherit;text-align:left;cursor:pointer"><span style="flex:none;width:14px"></span><span style="font-family:var(--font-mono);font-size:12px">${commit.hash}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${h(commit.msg)} · ${commit.files.length} dosya</span></button></div>`,
    )
    .join('');
  return `<div style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">
<textarea data-f="commitmsg" data-in="git-msg" class="input" aria-label="Commit mesajı" placeholder="Commit mesajı · Ctrl Enter ile commit" style="min-height:52px;font-size:13px;resize:vertical">${h(ws.git.msg)}</textarea>
<div style="display:flex;gap:6px">${btn('commit', changes.staged.length ? `Commit · ${changes.staged.length} dosya` : 'Commit', { cls: 'btn btn-primary', disabled: !changes.staged.length || !ws.git.msg.trim(), style: 'flex:1;padding:4px 10px;font-size:13px' })}${btn('stage-all', 'Tümünü hazırla', { cls: 'btn btn-secondary', disabled: !changes.unstaged.length, style: 'padding:4px 8px;font-size:12.5px' })}</div>
<p style="margin:0;font-size:11.5px;color:var(--color-neutral-700)">Dal main · uzak depo yok · commitler bellek içinde tutulur.</p></div>
${section('Hazırlanan', changes.staged.length, staged, changes.staged.length ? '' : 'Hazırlanan değişiklik yok.')}
${section('Değişiklikler', changes.unstaged.length, unstaged, changes.unstaged.length ? '' : 'Çalışma ağacı temiz.')}
${section('Commit geçmişi', ws.git.commits.length, commits, '')}`;
}

function testView(app: App): string {
  const { ws } = app;
  const run = ws.testRun;
  const list = app.testList();
  const suites: { name: string; tests: typeof list }[] = [];
  for (const test of list) {
    let suite = suites.find((entry) => entry.name === test.suite);
    if (!suite) {
      suite = { name: test.suite, tests: [] };
      suites.push(suite);
    }
    suite.tests.push(test);
  }
  const failed = run ? run.results.filter((test) => !test.ok).length : 0;
  const summary = run
    ? `${run.results.length - failed}/${run.results.length} geçti${failed ? ` · ${failed} kaldı` : ''}${run.cv !== ws.cv ? ' · kod değişti, yeniden çalıştır' : ''}`
    : 'Henüz çalıştırılmadı.';
  const color =
    run && failed ? 'var(--ide-err)' : run ? 'var(--ide-ok)' : 'var(--color-neutral-800)';
  const body = suites
    .map(
      (suite) =>
        `<section aria-label="${h(suite.name)}" style="padding:4px 0"><div style="padding:4px 12px;font-family:var(--font-mono);font-size:12px;color:var(--color-neutral-800)">${h(suite.name)}</div>${suite.tests
          .map((test) => {
            const bad = !test.notRun && !test.ok;
            const border = test.notRun
              ? 'var(--color-divider)'
              : test.ok
                ? 'var(--ide-ok)'
                : 'var(--ide-err)';
            const tagColor = test.notRun
              ? 'var(--color-neutral-700)'
              : test.ok
                ? 'var(--ide-ok)'
                : 'var(--color-bg)';
            return `<div style="display:flex;flex-direction:column;gap:2px;padding:3px 8px 3px 12px"><div style="display:flex;align-items:center;gap:8px"><span style="flex:none;min-width:44px;text-align:center;font-size:10.5px;letter-spacing:.05em;line-height:16px;padding:0 4px;border:1px solid ${border};background:${bad ? 'var(--ide-err)' : 'transparent'};color:${tagColor}">${test.notRun ? '—' : test.ok ? 'GEÇTİ' : 'KALDI'}</span><span style="flex:1;min-width:0;font-size:12.5px">${h(test.name)}</span><span style="flex:none;font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${test.notRun ? '' : `${test.ms} ms`}</span></div>${bad ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;padding-left:52px;font-size:12px;color:var(--color-neutral-800)"><span>${h(test.msg)}</span>${btn('open-at', 'Kaynağa git', { v: test.path, w: `${test.line},1,0`, cls: 'btn btn-ghost', style: 'padding:0 4px;font-size:12px' })}${btn('test-debug', 'Hata ayıkla', { cls: 'btn btn-ghost', style: 'padding:0 4px;font-size:12px' })}</div>` : ''}</div>`;
          })
          .join('')}</section>`,
    )
    .join('');
  return `<div style="padding:10px 12px;display:flex;flex-direction:column;gap:8px;border-bottom:1px solid var(--color-divider)"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${btn('run-tests', 'Tümünü çalıştır', { cls: 'btn btn-primary', style: 'padding:3px 10px;font-size:13px' })}<span role="status" style="font-size:12.5px;color:${color}">${summary}</span></div><p style="margin:0;font-size:11.5px;color:var(--color-neutral-700);text-wrap:pretty">Demo içi senaryo paketi · proje dosyası değildir. Kaydedilmiş içerik üzerinde çalışır.</p></div>${body}`;
}

function debugView(app: App): string {
  const { ws } = app;
  const session = ws.dbg.session;
  const frame = ws.dbgFrame();
  const active = !!session && !session.done;
  const status = !session
    ? 'Çalışmıyor.'
    : session.done
      ? `Bitti · ${session.result}`
      : frame
        ? `Duraklatıldı · ${name(frame.path)}:${frame.line} · ${frame.fn}`
        : 'Çalışıyor.';
  const row = (
    a: string,
    b: string,
    c: string,
    bg: string,
    act: string,
    v?: string,
    w?: string,
    cursor = 'pointer',
  ) =>
    `<button type="button" data-act="${act}"${v !== undefined ? ` data-v="${h(v)}"` : ''}${w !== undefined ? ` data-w="${h(w)}"` : ''} class="hv-a1" style="width:100%;display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr) auto;gap:8px;align-items:baseline;padding:2px 12px;border:0;background:${bg};color:var(--color-text);font-family:var(--font-mono);font-size:12px;text-align:left;cursor:${cursor}"><span style="color:var(--color-accent-800)">${h(a)}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(b)}</span><span style="color:var(--color-neutral-700);font-size:11px">${h(c)}</span></button>`;
  const breakpoints: { path: string; line: number }[] = [];
  for (const path of Object.keys(ws.dbg.bps))
    for (const line of ws.dbg.bps[path] ?? []) breakpoints.push({ path, line });
  const sections = [
    {
      title: 'Değişkenler',
      empty: frame ? '' : 'Bir kesme noktasında durunca görünür.',
      rows: frame
        ? frame.vars
            .map((v) =>
              row(v[0], v[1], v[2], 'transparent', 'noop', undefined, undefined, 'default'),
            )
            .join('')
        : '',
      watch: false,
    },
    {
      title: 'İzleme',
      empty: ws.dbg.watch.length ? '' : 'İzlenecek ifade yok. Tıklanan satır listeden çıkar.',
      rows: ws.dbg.watch
        .map((watch, index) => {
          const found = frame?.vars.find((v) => v[0] === watch);
          return row(
            watch,
            found ? found[1] : frame ? 'kapsamda değil' : '—',
            found ? found[2] : '',
            'transparent',
            'watch-remove',
            String(index),
          );
        })
        .join(''),
      watch: true,
    },
    {
      title: 'Çağrı yığını',
      empty: frame ? '' : 'Bir kesme noktasında durunca görünür.',
      rows: frame
        ? frame.stack
            .map((entry, index) => {
              const match = /^(.+):(\d+)$/.exec(entry.loc);
              const path = match ? ORDER.find((file) => name(file) === match[1]) : undefined;
              return path
                ? row(
                    entry.fn,
                    entry.loc,
                    index === 0 ? 'şu an' : '',
                    index === 0 ? 'var(--color-accent-100)' : 'transparent',
                    'open-at',
                    path,
                    `${match?.[2] ?? '1'},1,0`,
                  )
                : row(
                    entry.fn,
                    entry.loc,
                    index === 0 ? 'şu an' : '',
                    index === 0 ? 'var(--color-accent-100)' : 'transparent',
                    'noop',
                    undefined,
                    undefined,
                    'default',
                  );
            })
            .join('')
        : '',
      watch: false,
    },
    {
      title: 'Kesme noktaları',
      empty: breakpoints.length ? '' : 'Satır numarasının solundaki boşluğa tıkla ya da F9.',
      rows: breakpoints
        .map((bp) =>
          row(
            `${name(bp.path)}:${bp.line}`,
            (ws.files[bp.path] ?? '').split('\n')[bp.line - 1]?.trim() ?? '',
            '',
            frame?.path === bp.path && frame.line === bp.line
              ? 'var(--color-accent-100)'
              : 'transparent',
            'open-at',
            bp.path,
            `${bp.line},1,0`,
          ),
        )
        .join(''),
      watch: false,
    },
  ];
  return `<div style="padding:10px 12px;display:flex;flex-direction:column;gap:8px;border-bottom:1px solid var(--color-divider)"><div style="font-size:12px;color:var(--color-neutral-800)">Senaryo · giriş ve istek denetimi</div><div style="display:flex;flex-wrap:wrap;gap:6px">${btn('dbg', active ? 'Devam · F5' : 'Başlat · F5', { v: 'start', cls: 'btn btn-primary', style: 'padding:3px 10px;font-size:13px' })}${active ? btn('dbg', 'Adım', { v: 'over', cls: 'btn btn-secondary', title: 'Adım üzerinden · F10', style: 'padding:3px 8px;font-size:12.5px' }) + btn('dbg', 'İçine', { v: 'into', cls: 'btn btn-secondary', title: 'İçine adım · F11', style: 'padding:3px 8px;font-size:12.5px' }) + btn('dbg', 'Dışına', { v: 'out', cls: 'btn btn-secondary', title: 'Dışına adım · Shift F11', style: 'padding:3px 8px;font-size:12.5px' }) + btn('dbg', 'Durdur', { v: 'stop', cls: 'btn btn-ghost', title: 'Durdur · Shift F5', style: 'padding:3px 6px;font-size:12.5px' }) : ''}</div><div role="status" style="font-size:12.5px">${h(status)}</div></div>
${sections.map((section) => `<section aria-label="${section.title}" style="padding:4px 0 8px;border-bottom:1px solid var(--color-divider)"><div style="height:26px;display:flex;align-items:center;padding:0 12px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--color-neutral-800)">${section.title}</div>${section.empty ? `<p style="margin:0;padding:0 12px;font-size:12px;color:var(--color-neutral-700);text-wrap:pretty">${section.empty}</p>` : ''}${section.rows}${section.watch ? `<div style="padding:4px 12px 0"><input data-f="watch" data-in="watch" class="input" aria-label="İzleme ifadesi ekle" placeholder="İfade ekle · Enter" value="${h(ws.dbg.winput)}" style="width:100%;box-sizing:border-box;height:26px;font-family:var(--font-mono);font-size:12px"></div>` : ''}</section>`).join('')}`;
}

export function sideView(app: App): string {
  const { ui, L } = app;
  const display = L.narrow ? (ui.drawer === 'side' ? 'flex' : 'none') : ui.side ? 'flex' : 'none';
  const title = SIDE_TITLE[ui.rail];
  const body =
    display === 'none'
      ? ''
      : app.local
        ? ui.rail === 'files'
          ? localFilesView(app)
          : practiceOnly(title, LOCAL_NOTE[ui.rail])
        : ui.rail === 'files'
          ? filesView(app)
          : ui.rail === 'search'
            ? searchView(app)
            : ui.rail === 'scm'
              ? scmView(app)
              : ui.rail === 'test'
                ? testView(app)
                : debugView(app);
  return `<aside data-region="side" id="side-panel" aria-label="${title}" style="display:${display};flex-direction:column;min-width:0;min-height:0;background:var(--ide-panel);border-right:1px solid var(--color-divider);position:${L.narrow ? 'absolute' : 'relative'};top:0;bottom:0;left:${L.narrow ? `${L.railW}px` : 'auto'};width:${L.narrow ? 'min(300px, 86%)' : 'auto'};z-index:8;box-shadow:${L.narrow ? 'var(--shadow-lg)' : 'none'}">
<div style="height:32px;flex:none;display:flex;align-items:center;gap:8px;padding:0 6px 0 12px;border-bottom:1px solid var(--color-divider)"><h2 style="margin:0;font-family:var(--font-body);font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--color-neutral-800)">${title}</h2><span style="font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${ui.rail === 'files' ? 'auth-lab' : ui.rail === 'scm' ? 'main' : ''}</span>${L.narrow ? btn('close-drawer', x(14), { cls: 'btn btn-ghost', label: 'Yan paneli kapat', style: 'margin-left:auto;width:26px;height:24px;padding:0;color:var(--color-text)' }) : ''}</div>
<div data-scroll="side-${ui.rail}" style="flex:1;min-height:0;overflow:auto">${body}</div>
</aside>`;
}

// ---------------------------------------------------------------- alt panel
export function panelView(app: App): string {
  const { ui, ws, L } = app;
  const tab = ui.panel.tab;
  const counts = app.counts;
  const pending = app.local ? 0 : ws.pendingCommands();
  const height = Math.max(140, Math.min(320, Math.round(L.bodyH * (L.short ? 0.45 : 0.32))));
  const tabs = (
    [
      ['problems', 'Sorunlar', counts.e + counts.w],
      ['terminal', 'Terminal', pending],
      ['debug', 'Hata ayıklama konsolu', 0],
    ] as const
  )
    .map(([id, label, count]) => {
      const on = tab === id;
      const bg = id === 'problems' && counts.e ? 'var(--ide-err)' : 'var(--color-neutral-400)';
      const color = id === 'problems' && counts.e ? 'var(--color-bg)' : 'var(--color-text)';
      return `<button type="button" role="tab" aria-selected="${on}" data-act="ptab" data-v="${id}" style="display:flex;align-items:center;gap:6px;padding:0 10px;border:0;background:transparent;color:${on ? 'var(--color-text)' : 'var(--color-neutral-700)'};font:inherit;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;white-space:nowrap;box-shadow:${on ? 'inset 0 -2px 0 var(--color-accent)' : 'none'}">${label}${count > 0 ? `<span style="font-size:10.5px;letter-spacing:0;line-height:15px;padding:0 5px;background:${bg};color:${color}">${count}</span>` : ''}</button>`;
    })
    .join('');
  const lineColor = (kind: string) =>
    kind === 'err'
      ? 'var(--ide-err)'
      : kind === 'ok'
        ? 'var(--ide-ok)'
        : kind === 'dim'
          ? 'var(--color-neutral-700)'
          : kind === 'agent'
            ? 'var(--color-accent-800)'
            : 'var(--color-text)';
  let body = '';
  if (ui.panel.open && tab === 'problems') {
    const anyDraft = app.draftPaths().length > 0;
    const files = app.filePaths().filter((path) => app.diagsFor(path).length);
    body = `${files.length ? '' : '<p style="margin:0;padding:10px 14px;color:var(--color-neutral-700);font-size:12.5px">Sorun yok. Tanılamalar kaydedilmemiş taslakları da kapsar.</p>'}<ul style="list-style:none;margin:0;padding:4px 0">${files
      .map((path) => {
        const diags = app.diagsFor(path);
        return `<li><div style="display:flex;align-items:center;gap:8px;padding:3px 14px;font-size:12px"><span style="font-family:var(--font-mono)">${h(name(path))}</span><span style="font-family:var(--font-mono);color:var(--color-neutral-700)">${h(dir(path))}</span><span style="font-size:11px;color:var(--color-neutral-800)">${diags.length} sorun</span>${anyDraft ? '<span style="font-size:11px;line-height:15px;padding:0 4px;border:1px dotted var(--color-text)">Taslak üzerinde</span>' : ''}</div>${diags.map((diag) => `<button type="button" data-act="open-at" data-v="${h(path)}" data-w="${diag.line},${diag.col},${Math.max(0, diag.endCol - diag.col)}" class="hv-a1" style="width:100%;display:flex;align-items:baseline;gap:8px;padding:3px 14px 3px 28px;border:0;background:transparent;color:var(--color-text);font:inherit;font-size:12.5px;text-align:left;cursor:pointer"><span style="flex:none;font-size:10.5px;letter-spacing:.06em;padding:0 5px;background:${diag.severity === 'error' ? 'var(--ide-err)' : 'var(--ide-warn)'};color:var(--color-bg)">${diag.severity === 'error' ? 'HATA' : 'UYARI'}</span><span style="flex:1;min-width:0">${h(diag.message)}</span><span style="flex:none;font-family:var(--font-mono);font-size:11.5px;color:var(--color-neutral-700)">${h(diag.code)} · ${diag.line}:${diag.col}</span></button>`).join('')}</li>`;
      })
      .join('')}</ul>`;
  } else if (ui.panel.open && app.local) {
    body =
      tab === 'terminal'
        ? practiceOnly(
            'Terminal',
            'Terminal komutları deneme projesinde simüle edilir. Yerel klasörde hiçbir komut çalıştırılmaz.',
          )
        : practiceOnly('Hata ayıklama konsolu', LOCAL_NOTE.debug);
  } else if (ui.panel.open && tab === 'terminal') {
    body = `<div data-act="term-focus" style="min-height:100%;box-sizing:border-box;padding:6px 14px 8px;font-family:var(--font-mono);font-size:12.5px;line-height:19px;cursor:text"><div style="color:var(--color-neutral-700);font-family:var(--font-body);font-size:11.5px;margin-bottom:4px">Sentetik kabuk · /bellek/auth-lab · ağ kapalı · ajan komutları tek tek onaylanır</div>${ws.term.lines.map((line) => `<div style="white-space:pre-wrap;color:${lineColor(line.k)}">${h(line.t)}</div>`).join('')}${pending ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:6px 0;padding:6px 8px;border:1px dashed var(--color-accent);font-family:var(--font-body);font-size:12.5px"><span>Ajan ${pending} komut önerdi. Her komut ayrı onay ister.</span>${btn('show-verify', 'Görev panelinde gör', { cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' })}</div>` : ''}<div style="display:flex;align-items:center;gap:8px"><span style="color:var(--color-accent-800)">auth-lab $</span><input data-f="term" data-in="term" aria-label="Terminal komutu" value="${h(ws.term.input)}" spellcheck="false" autocomplete="off" style="flex:1;min-width:0;height:20px;border:0;background:transparent;color:var(--color-text);font:inherit;padding:0"></div></div>`;
  } else if (ui.panel.open) {
    body = `<div style="padding:6px 14px;font-family:var(--font-mono);font-size:12.5px;line-height:19px">${ws.dbg.console.map((line) => `<div style="white-space:pre-wrap;color:${lineColor(line.k === 'agent' ? 'out' : line.k)}">${h(line.t)}</div>`).join('')}<div style="display:flex;align-items:center;gap:8px;margin-top:2px"><span style="color:var(--color-accent-800)">›</span><input data-f="dbg-eval" data-in="dbg-input" aria-label="İfade değerlendir" placeholder="${ws.dbgFrame() ? 'Değişken adı yaz · Enter' : 'Duraklatıldığında değişken değerlendir'}" value="${h(ws.dbg.input)}" spellcheck="false" style="flex:1;min-width:0;height:20px;border:0;background:transparent;color:var(--color-text);font:inherit;padding:0"></div></div>`;
  }
  return `<section data-region="panel" aria-label="Alt panel" style="display:${ui.panel.open ? 'flex' : 'none'};flex-direction:column;height:${height}px;flex:none;min-height:0;border-top:1px solid var(--color-divider);background:var(--ide-panel)">
<div style="height:30px;flex:none;display:flex;align-items:stretch;padding:0 6px 0 8px;border-bottom:1px solid var(--color-divider)"><div role="tablist" aria-label="Alt panel" style="display:flex;align-items:stretch;gap:2px;min-width:0;overflow-x:auto">${tabs}</div><div style="margin-left:auto;display:flex;align-items:center;gap:2px">${tab === 'terminal' ? btn('term-clear', 'Temizle', { cls: 'btn btn-ghost', style: 'padding:0 6px;height:24px;font-size:12px' }) : ''}${btn('cmd', x(13), { v: 'togglePanel', cls: 'btn btn-ghost', label: 'Alt paneli kapat (Ctrl J)', title: 'Kapat · Ctrl J', style: 'width:26px;height:24px;padding:0;color:var(--color-neutral-800)' })}</div></div>
<div data-scroll="panel-${tab}" style="flex:1;min-height:0;overflow:auto">${body}</div>
</section>`;
}

// ---------------------------------------------------------------- durum çubuğu
/** Yerel klasör durum çubuğu: disk durumu, dosya durumu ve model profili. */
function localStatusView(app: App): string {
  const { ui, L } = app;
  const desktop = app.desktop;
  const path = app.activeFile();
  const cursor = path ? app.cursorInfo() : null;
  const key = app.focusKey();
  const base = desktop?.loading
    ? 'Klasör içeriği yükleniyor…'
    : desktop?.truncated
      ? 'Liste sınırına ulaşıldı'
      : 'Yerel çalışma alanı';
  const span = (text: string, extra = '') =>
    `<span style="flex:none;padding:0 7px${extra}">${h(text)}</span>`;
  const sb =
    'flex:none;height:100%;padding:0 7px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer';
  const active = path
    ? L.narrow
      ? name(path)
      : path
    : key === 'settings'
      ? 'Ayarlar'
      : key === 'keys'
        ? 'Klavye kısayolları'
        : 'dosya yok';
  return `<footer data-region="status" aria-label="Durum çubuğu" style="display:flex;align-items:center;gap:0;min-width:0;padding:0 4px;background:var(--color-accent);color:var(--color-bg);font-size:12px;font-weight:500;white-space:nowrap;overflow:hidden">
<button type="button" data-act="cmd" data-v="viewFiles" title="Gezgin" class="hv-sb" style="${sb};display:flex;align-items:center;gap:5px">${FOLDER_ICON.replace('width="15" height="15"', 'width="13" height="13"')}<span>${h(desktop?.name ?? '')}</span></button>
<span data-testid="status" role="status" style="flex:none;padding:0 7px">${h(desktop && desktop.status !== '' ? desktop.status : base)}</span>
<button type="button" data-act="show-panel" data-v="problems" title="Sorunlar · Ctrl Shift M" class="hv-sb" style="${sb}">Hata ${app.counts.e} · Uyarı ${app.counts.w}</button>
<span style="flex:1 1 auto;min-width:8px"></span>
<span style="flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;padding:0 7px">Etkin: ${h(active)}</span>
${path ? span(app.fileStateLabel(path)) : ''}
${path && cursor ? span(`Sat ${cursor.line}, Süt ${cursor.col}${cursor.cursors > 1 ? ` · ${cursor.cursors} imleç` : ''}${cursor.selected ? ` · ${cursor.selected} seçili` : ''}`) : ''}
${!L.narrow && path ? span(`UTF-8 · ${ui.settings.tabSize} boşluk`) : ''}
${L.narrow ? '' : span(`Profil: ${desktop?.localOnly === false ? 'Manuel hibrit' : 'Yalnızca yerel'}`, ';font-weight:700')}
</footer>`;
}

export function statusView(app: App): string {
  if (app.local) return localStatusView(app);
  const { ui, ws, L } = app;
  const changes = ws.gitChanges();
  const changed = changes.staged.length + changes.unstaged.length;
  const run = ws.testRun;
  const session = ws.dbg.session;
  const task = ws.current;
  const plan = !!task?.plan;
  const done = !!task?.applied;
  const finds = task && plan && !done && !task.cancelled ? ws.findings(task) : [];
  const stale = !!task && ws.stale(task);
  const large =
    !!task &&
    plan &&
    !done &&
    !task.cancelled &&
    ws.report(task).large &&
    !finds.length &&
    !ws.largeOk(task);
  const stopped = !!task?.conflict && !task.reverted;
  const pending = ws.pendingCommands();
  const key = app.focusKey();
  const path = app.activeFile();
  const cursor = path ? app.cursorInfo() : null;
  const tut = ui.tut;
  const active =
    key === 'diff' && task
      ? `Diff · ${L.narrow ? name(task.diffPath ?? '') : (task.diffPath ?? '')}`
      : key === 'conflict' && ui.conflict
        ? `Çakışma · ${ui.conflict.id}`
        : key?.startsWith('scm:')
          ? `Çalışma ağacı · ${name(key.slice(4))}`
          : key === 'settings'
            ? 'Ayarlar'
            : key === 'keys'
              ? 'Klavye kısayolları'
              : path
                ? L.narrow
                  ? name(path)
                  : path
                : 'dosya yok';
  const fileState = !path
    ? ''
    : ui.snap
      ? 'Salt okunur · geçmiş'
      : isProtected(path)
        ? 'Salt okunur · korumalı'
        : ws.dirty(path)
          ? 'Taslak · kaydedilmedi'
          : 'Kaydedildi';
  const agent = ui.snap
    ? 'Geçmiş görüntüleniyor'
    : stopped
      ? 'Geri alma durdu'
      : !plan || done || task.cancelled
        ? pending
          ? `${pending} komut onay bekliyor`
          : 'Hazır'
        : stale
          ? 'Plan güncel değil'
          : finds.length
            ? 'İnceleme bekliyor · engel var'
            : task.approval
              ? 'Uygulama bekliyor'
              : 'İnceleme bekliyor';
  const sb =
    'flex:none;height:100%;padding:0 7px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer';
  const span = (text: string, extra = '') =>
    `<span style="flex:none;padding:0 7px${extra}">${h(text)}</span>`;
  const lease = task?.approval ? ws.lease(task) : '';
  return `<footer data-region="status" aria-label="Durum çubuğu" style="display:flex;align-items:center;gap:0;min-width:0;padding:0 4px;background:var(--color-accent);color:var(--color-bg);font-size:12px;font-weight:500;white-space:nowrap;overflow:hidden">
<button type="button" data-act="cmd" data-v="viewScm" title="Kaynak denetimi" class="hv-sb" style="${sb};display:flex;align-items:center;gap:5px"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="2"></circle><circle cx="6" cy="18" r="2"></circle><circle cx="18" cy="8" r="2"></circle><path d="M6 8v8"></path><path d="M18 10a6 6 0 0 1-6 6H8"></path></svg>main${changed ? ` · ${changed} değişiklik` : ''}</button>
<button type="button" data-act="show-panel" data-v="problems" title="Sorunlar · Ctrl Shift M" class="hv-sb" style="${sb}">Hata ${app.counts.e} · Uyarı ${app.counts.w}</button>
${run ? `<button type="button" data-act="sb-tests" class="hv-sb" style="${sb}">Test ${run.results.filter((test) => test.ok).length}/${run.results.length}${run.cv !== ws.cv ? ' · eski' : ''}</button>` : ''}
${session && !session.done ? span('Hata ayıklama: duraklatıldı') : ''}
${tut.phase === 'active' || tut.phase === 'paused' ? `<button type="button" data-act="focus-guide" style="flex:none;margin:0 4px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-size:11.5px;line-height:16px;padding:0 6px;cursor:pointer">İlk Görev ${tut.idx + 1}/8${tut.phase === 'paused' ? ' · duraklatıldı' : ''}</button>` : ''}
<span style="flex:1 1 auto;min-width:8px"></span>
<span style="flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;padding:0 7px">Etkin: ${h(active)}</span>
${path ? span(fileState) : ''}
${path && cursor ? span(`Sat ${cursor.line}, Süt ${cursor.col}${cursor.cursors > 1 ? ` · ${cursor.cursors} imleç` : ''}${cursor.selected ? ` · ${cursor.selected} seçili` : ''}`) : ''}
${!L.narrow && path ? span(LANG_LABEL[lang(path)]) + span(`UTF-8 · LF · ${ui.settings.tabSize} boşluk`) : ''}
${span(`Ajan: ${agent}`, ';font-weight:700')}
${plan && !done && !task.cancelled && !L.narrow ? span(finds.length ? `Kontroller: ${finds.length} engel` : large ? 'Kontroller: zorunlu inceleme' : 'Kontroller: temiz') + span(task.approval ? `Onay: geçerli ${lease}` : task.expired ? 'Onay: süresi doldu' : 'Onay: yok') : ''}
${L.narrow ? '' : span('Ajan komutları: tek tek onay')}
</footer>`;
}

// ---------------------------------------------------------------- menüler, bağlam menüsü, palet
export function overlayView(app: App): string {
  const { ui, L } = app;
  const parts: string[] = [];
  if (ui.menu) {
    const sections = app.menuSections();
    const labelled = ui.menu.id === 'all' || ui.menu.id === 'Yardım';
    let index = 0;
    parts.push(
      `<div role="presentation" data-act="menu-bg" style="position:absolute;inset:0;z-index:60"></div><div id="title-menu" data-menu-list="1" role="menu" aria-label="${ui.menu.id === 'all' ? 'Menü' : h(ui.menu.id)}" class="elev-lg" style="position:absolute;z-index:61;left:${ui.menu.left}px;top:${ui.menu.top}px;min-width:290px;max-height:${Math.max(200, L.H - 60)}px;overflow:auto;background:var(--color-bg);border:1px solid var(--color-neutral-500);padding:4px 0;display:flex;flex-direction:column">${sections.map((section, si) => `<div role="group" aria-label="${h(section.label)}" style="display:flex;flex-direction:column;padding:2px 0;border-top:${si ? '1px solid var(--color-divider)' : '0'}">${labelled ? `<div aria-hidden="true" style="padding:6px 12px 2px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-neutral-700)">${h(section.label)}</div>` : ''}${section.items.map((item) => `<button type="button" data-act="menu-item" data-v="${index++}" role="${item.checked === null ? 'menuitem' : 'menuitemcheckbox'}"${item.checked === null ? '' : ` aria-checked="${item.checked}"`} class="hv-a1" style="display:flex;align-items:center;gap:10px;border:0;background:transparent;color:var(--color-text);font:inherit;font-size:13px;text-align:left;cursor:pointer;padding:3px 12px;min-height:26px"><span aria-hidden="true" style="width:12px;flex:none;font-size:11px;color:var(--color-accent-800)">${item.checked ? '✓' : ''}</span><span style="flex:1">${h(item.label)}</span><span style="font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${h(item.key)}</span></button>`).join('')}</div>`).join('')}</div>`,
    );
  }
  if (ui.ctx) {
    parts.push(
      `<div role="presentation" data-act="ctx-bg" style="position:absolute;inset:0;z-index:62"></div><div data-menu-list="1" role="menu" aria-label="Editör" class="elev-lg" style="position:absolute;z-index:63;left:${ui.ctx.x}px;top:${ui.ctx.y}px;min-width:250px;background:var(--color-bg);border:1px solid var(--color-neutral-500);padding:4px 0;display:flex;flex-direction:column">${app
        .ctxItems()
        .map(
          (item, index) =>
            `<button type="button" data-act="ctx-item" data-v="${index}" role="menuitem" class="hv-a1" style="display:flex;align-items:center;gap:10px;border:0;border-top:${item.rule ? '1px solid var(--color-divider)' : '0'};background:transparent;color:var(--color-text);font:inherit;font-size:13px;text-align:left;cursor:pointer;padding:3px 12px;min-height:26px"><span style="flex:1">${h(item.label)}</span><span style="font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${h(item.key)}</span></button>`,
        )
        .join('')}</div>`,
    );
  }
  if (ui.palette) {
    const items = app.paletteList();
    const selected = Math.min(ui.palette.i, Math.max(0, items.length - 1));
    parts.push(
      `<div role="presentation" data-act="pal-bg" style="position:absolute;inset:0;z-index:70;background:color-mix(in srgb,var(--color-bg) 40%,transparent)"><div role="dialog" aria-label="Bul" data-act="noop" class="blueprint elev-lg" style="position:absolute;top:44px;left:50%;transform:translateX(-50%);width:min(600px,calc(100% - 24px));background:var(--color-bg);border:1px solid var(--color-neutral-500);display:flex;flex-direction:column">${corners()}<input data-f="palette" data-in="palette" class="input" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" aria-activedescendant="${items.length ? `pal-${selected}` : ''}" aria-label="Dosya, sembol, komut ya da ajan isteği" value="${h(ui.palette.q)}" placeholder="@dosya, #sembol, :satır, /komut ya da ajana istek" spellcheck="false" style="border:0;border-bottom:1px solid var(--color-divider);font-size:13.5px;height:38px"><div id="palette-list" data-scroll="palette" role="listbox" aria-label="Sonuçlar" style="max-height:320px;overflow:auto;padding:4px 0">${items
        .slice(0, 40)
        .map((item, index) => {
          const on = index === selected;
          return `<div role="option" id="pal-${index}" aria-selected="${on}" data-act="pal-item" data-v="${index}" class="hv-a1" style="display:flex;gap:10px;align-items:center;min-height:28px;padding:0 12px;cursor:pointer;background:${on ? 'var(--color-accent-200)' : 'transparent'};box-shadow:${on ? 'inset 2px 0 0 var(--color-accent)' : 'none'}"><span style="flex:none;min-width:58px;font-size:10.5px;color:var(--color-neutral-700)">${h(item.kind)}</span><span style="font-family:var(--font-mono);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(item.label)}</span><span style="margin-left:auto;flex:none;font-size:11.5px;color:var(--color-neutral-700)">${h(item.detail)}</span></div>`;
        })
        .join(
          '',
        )}${items.length ? '' : '<div style="padding:6px 12px;font-size:12px;color:var(--color-neutral-700)">Sonuç yok.</div>'}</div><div style="padding:5px 12px;border-top:1px solid var(--color-divider);font-size:11.5px;color:var(--color-neutral-700)">@ dosya · # sembol · : satır · / komut · düz metin ajana istek olur · Esc kapatır</div></div></div>`,
    );
  }
  parts.push(sheetView(app));
  return `<div data-region="overlay">${parts.join('')}</div>`;
}
