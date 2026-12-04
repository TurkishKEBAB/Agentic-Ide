import { badge, btn, chevron, corners, h, x } from './html';
import type { App } from './main';

const ICON =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"';
export const FOLDER_ICON = `<svg width="15" height="15" ${ICON} stroke-linejoin="round"><path d="M3 6h6l2 2h10v11H3z"></path></svg>`;
export const SHIELD_ICON = `<svg width="15" height="15" ${ICON} stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 7.7 8 9 4.6-1.3 8-4.5 8-9V6z"></path><path d="m9 12 2 2 4-4"></path></svg>`;

/** Masaüstü pencereleri: kurulum, çalışma alanı hataları ve onaylar. */
export type Sheet =
  | { kind: 'setup'; message: string; error: boolean; consent: boolean }
  | { kind: 'error'; title: string; text: string }
  | { kind: 'disk'; path: string }
  | { kind: 'reload'; path: string }
  | { kind: 'switch'; recentId: string | null }
  | { kind: 'recent' };

const KICK =
  'font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent-800)';
const SECTION =
  'font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--color-neutral-800);margin:0';

/** Uzantıdan kısa dosya işareti (TS, MD, JSON…). */
export const extGlyph = (path: string): string => {
  const match = /\.([a-z0-9]{1,4})$/i.exec(path);
  return match?.[1] ? match[1].toUpperCase() : '·';
};

const profileName = (app: App) =>
  app.desktop?.localOnly === false ? 'Manuel hibrit' : 'Yalnızca yerel';

// ---------------------------------------------------------------- karşılama
function recentList(app: App, compact = false): string {
  const recent = app.desktop?.recent ?? [];
  const rows = (compact ? recent.slice(0, 3) : recent)
    .map(
      (project) =>
        `<li>${btn('open-recent', `${FOLDER_ICON}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left">${h(project.name)}</span>`, { v: project.id, cls: 'hv-a1', style: 'width:100%;display:flex;align-items:center;gap:8px;height:28px;padding:0 8px;border:0;background:transparent;color:var(--color-text);font:inherit;font-family:var(--font-mono);font-size:12.5px;cursor:pointer' })}</li>`,
    )
    .join('');
  return `<section role="region" aria-label="Son projeler" style="display:flex;flex-direction:column;gap:4px;min-width:0"><h2 style="${SECTION}">Son projeler</h2>${rows ? `<ul style="list-style:none;margin:0;padding:0;border-top:1px solid var(--color-divider)">${rows}</ul>` : '<p style="margin:0;padding-top:6px;border-top:1px solid var(--color-divider);font-size:12.5px;color:var(--color-neutral-700)">Henüz açılmış bir klasör yok.</p>'}</section>`;
}

function profileBlock(app: App): string {
  const setup = app.desktop?.setup;
  const local = app.desktop?.localOnly !== false;
  const detail = !setup
    ? 'Ayarlar yükleniyor…'
    : local
      ? 'Bulut modeli kapalı. Bağlam bu bilgisayardan çıkmaz.'
      : 'Bulut modeli yalnızca sen seçtiğinde kullanılır.';
  return `<section aria-label="Model profili" style="display:flex;flex-direction:column;gap:6px;min-width:0"><h2 style="${SECTION}">Model profili</h2><div style="display:flex;align-items:center;gap:8px;padding-top:6px;border-top:1px solid var(--color-divider)"><span aria-hidden="true" style="flex:none;width:8px;height:8px;background:${local ? 'var(--ide-ok)' : 'var(--color-accent)'}"></span><b style="font-family:var(--font-heading);font-size:17px;font-weight:600">${profileName(app)}</b></div><p style="margin:0;font-size:12.5px;color:var(--color-neutral-800);text-wrap:pretty">${detail}</p>${btn('open-setup', `${SHIELD_ICON}<span>Profili yönet</span>`, { cls: 'btn btn-secondary', style: 'align-self:flex-start;display:inline-flex;align-items:center;gap:6px;padding:3px 10px;font-size:12.5px' })}</section>`;
}

const card = (
  act: string,
  v: string,
  kicker: string,
  title: string,
  desc: string,
  key: string,
  extra = '',
  accent = false,
) =>
  `<button type="button" data-act="${act}" data-v="${h(v)}" aria-label="${h(title)}" title="${h(desc)}" class="blueprint hv-card"${extra} style="position:relative;display:flex;flex-direction:column;gap:4px;align-items:flex-start;padding:14px 14px 12px;border:1px solid ${accent ? 'var(--color-accent)' : 'var(--color-divider)'};background:${accent ? 'var(--color-accent-100)' : 'transparent'};color:var(--color-text);font:inherit;text-align:left;cursor:pointer;min-height:104px">${corners()}<span style="${KICK}">${kicker}</span><span style="font-family:var(--font-heading);font-size:18px;font-weight:600;line-height:1.15">${title}</span><span style="font-size:12.5px;color:var(--color-neutral-800);text-wrap:pretty">${desc}</span><span style="margin-top:auto;font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${key}</span></button>`;

/** Masaüstü karşılama: deneme modunda giriş ekranı, yerel modda klasör özeti. */
export function desktopWelcome(app: App): string {
  const desktop = app.desktop;
  if (!desktop) return '';
  if (app.local) {
    const count = desktop.filePaths().length;
    return `<div data-scroll="welcome" style="flex:1;min-height:0;overflow:auto"><div style="max-width:780px;padding:30px 32px 28px;display:flex;flex-direction:column;gap:22px">
<div style="display:flex;align-items:center;gap:14px"><img src="${app.markUrl}" alt="" width="40" height="40" style="flex:none"><div style="min-width:0"><span style="${KICK}">Yerel klasör</span><h1 style="margin:2px 0 0;font-size:30px;line-height:1.05;overflow-wrap:anywhere">${h(desktop.name ?? '')}</h1><p style="margin:3px 0 0;color:var(--color-neutral-800);text-wrap:pretty">${count} dosya listelendi. Dosyalar diskte kalır; yalnızca Ctrl S ile yazılır.</p></div></div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">${card('cmd', 'quickOpen', 'Dosya', 'Dosya bul', 'Ada ya da yola göre ara ve editörde aç.', app.keyLabel('quickOpen'), '', true)}${card('cmd', 'viewFiles', 'Gezgin', 'Klasör ağacı', 'Klasörleri aç, dosyaları çalışma setine ekle.', app.keyLabel('viewFiles'))}${card('mode-practice', '', 'Ajan', 'Deneme projesine geç', 'Planlama, diff ve onay akışı bellek içi projede çalışır.', 'Yerel dosyalar değişmez')}${card('open-setup', '', 'Gizlilik', 'Model profili', `${profileName(app)} profil. Anahtar ve onay ayarları.`, 'Masaüstü')}</div>
</div></div>`;
  }
  return `<div data-scroll="welcome" style="flex:1;min-height:0;overflow:auto"><div style="max-width:820px;padding:30px 32px 28px;display:flex;flex-direction:column;gap:24px">
<div style="display:flex;align-items:center;gap:14px"><img src="${app.markUrl}" alt="" width="40" height="40" style="flex:none"><div><span style="${KICK}">Masaüstü</span><h1 style="margin:2px 0 0;font-size:30px;line-height:1.05">Agentic IDE</h1><p style="margin:3px 0 0;color:var(--color-neutral-800);text-wrap:pretty">Yerel bir klasörde düzenle. Ajan akışını bellek içindeki auth-lab deneme projesinde dene.</p></div></div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">${card('open-folder', '', 'Yerel', 'Klasör aç', 'Dosyalar diskte kalır; kaydetmeden hiçbir şey yazılmaz.', app.keyLabel('openFolder'), ' data-testid="open-folder"', true)}${card('welcome', '1', 'Rehber', 'İlk Göreve başla', 'Düzenle, iste, incele, onayla, uygula ve geri al: sekiz adım.', 'Deneme projesi')}${card('welcome', '0', 'Deneme', 'session.ts dosyasını aç', 'Bellek içi auth-lab projesi; görevlerin başlangıç noktası.', 'Ctrl P')}${card('welcome', '3', 'Ajan', 'Kod hakkında sor', 'Dosyaları değiştirmeden açıklama ve başvuru.', 'Ctrl Shift A')}</div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px 28px">${recentList(app, true)}${profileBlock(app)}</div>
</div></div>`;
}

// ---------------------------------------------------------------- yerel gezgin
export function localFilesView(app: App): string {
  const desktop = app.desktop;
  if (!desktop) return '';
  const { ui } = app;
  const active = app.focusKey();
  const set = app.workingSet();
  const nodes = desktop.tree().filter((node) => !node.up.some((up) => ui.collapsed[up]));
  const rows = nodes
    .map((node) => {
      const pad = 10 + node.depth * 14;
      if (node.folder) {
        const closed = !!ui.collapsed[node.id];
        return `<li role="treeitem" aria-expanded="${!closed}" style="display:flex"><button type="button" data-act="fold" data-v="${h(node.id)}" title="${h(node.id)}" class="hv-a1" style="flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:24px;padding:0 8px 0 ${pad}px;border:0;background:transparent;color:var(--color-text);font-family:var(--font-mono);font-size:12px;text-align:left;cursor:pointer">${chevron(closed ? 'rotate(-90deg)' : 'none', 12, 'color:var(--color-neutral-700)')}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--color-neutral-800)">${h(node.label)}</span></button></li>`;
      }
      const path = node.id;
      const on = active === path;
      const state = desktop.state(path);
      const errors = app.diagsFor(path).filter((diag) => diag.severity === 'error').length;
      const badges: string[] = [];
      if (state === 'saving')
        badges.push(badge('Kaydediliyor', 'dashed', 'var(--color-accent-800)'));
      else if (state === 'conflict')
        badges.push(badge('Diskte değişti', 'solid', 'var(--ide-warn)'));
      else if (state === 'dirty') badges.push(badge('Taslak', 'dotted', 'var(--color-text)'));
      if (state && !desktop.canEdit(path))
        badges.push(badge('Salt okunur', 'solid', 'var(--color-neutral-700)'));
      if (errors) badges.push(badge(`${errors} hata`, 'solid', 'var(--ide-err)'));
      return `<li role="treeitem" style="display:flex"><button type="button" data-act="tree" data-v="${h(path)}" data-path="${h(path)}" aria-current="${on ? 'page' : 'false'}" title="${h(path)}${set.includes(path) ? ' · çalışma setinde' : ''}" class="hv-a1" style="flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:24px;padding:0 8px 0 ${pad}px;border:0;background:${on ? 'var(--color-accent-200)' : 'transparent'};box-shadow:${on ? 'inset 2px 0 0 var(--color-accent)' : 'none'};color:var(--color-text);font-family:var(--font-mono);font-size:12px;text-align:left;cursor:pointer"><span aria-hidden="true" style="flex:none;display:inline-block;width:28px;font-size:9.5px;letter-spacing:.03em;color:var(--color-neutral-700)">${h(extGlyph(path))}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${set.includes(path) ? 'var(--color-text)' : 'var(--color-neutral-800)'}">${h(node.label)}</span>${badges.join('')}</button></li>`;
    })
    .join('');
  const note = desktop.loading
    ? 'Klasör içeriği yükleniyor…'
    : !nodes.length
      ? 'Bu klasörde gösterilecek dosya yok.'
      : '';
  return `<div style="display:flex;align-items:center;gap:6px;padding:6px 8px 4px 12px">${btn('open-folder', `${FOLDER_ICON}<span>Başka klasör</span>`, { cls: 'btn btn-secondary', title: `Başka bir klasör aç · ${app.keyLabel('openFolder')}`, style: 'display:inline-flex;align-items:center;gap:6px;padding:2px 8px;font-size:12px' })}${btn('mode-practice', 'Deneme projesi', { cls: 'btn btn-ghost', title: 'Bellek içi auth-lab projesine geç', style: 'margin-left:auto;padding:2px 6px;font-size:12px' })}</div>
${desktop.truncated ? '<p role="status" style="margin:0 12px 4px;padding:4px 8px;border:1px solid var(--ide-warn);font-size:12px">Liste sınırına ulaşıldı · bazı dosyalar gösterilmiyor.</p>' : ''}
<ul role="tree" id="file-tree" aria-label="${h(desktop.name ?? '')} dosyaları" style="list-style:none;margin:0;padding:2px 0 8px">${rows}</ul>${note ? `<p style="margin:0;padding:4px 12px;font-size:12px;color:var(--color-neutral-700)">${h(note)}</p>` : ''}`;
}

/** Yerel modda deneme projesine özgü görünümlerin yerine geçen kısa açıklama. */
export function practiceOnly(title: string, text: string): string {
  return `<div class="blueprint" style="position:relative;margin:12px;padding:12px;border:1px dashed var(--color-divider);display:flex;flex-direction:column;gap:8px">${corners()}<span style="${KICK}">${h(title)}</span><p style="margin:0;font-size:12.5px;color:var(--color-neutral-800);text-wrap:pretty">${h(text)}</p>${btn('mode-practice', 'Deneme projesine geç', { cls: 'btn btn-secondary', style: 'align-self:flex-start;padding:3px 10px;font-size:12.5px' })}</div>`;
}

export function localAgentView(app: App): string {
  return `<div style="padding:12px 14px;display:flex;flex-direction:column;gap:12px"><section class="blueprint" aria-label="Ajan" style="position:relative;padding:14px;border:1px solid var(--color-divider);display:flex;flex-direction:column;gap:8px">${corners()}<span style="${KICK}">Yerel klasör · ${h(app.desktop?.name ?? '')}</span><b style="font-family:var(--font-heading);font-size:18px;font-weight:600;line-height:1.2">Ajan bu sürümde deneme projesinde çalışır.</b><p style="margin:0;font-size:12.5px;color:var(--color-neutral-800);text-wrap:pretty">Yerel dosyalarını okuyup değiştirmez. Plan, diff incelemesi, onay ve geri alma akışını bellek içindeki auth-lab projesinde dene; yerel taslakların ayrı kalır.</p>${btn('mode-practice', 'Deneme projesine geç', { cls: 'btn btn-primary', style: 'align-self:flex-start;padding:4px 12px;font-size:13px' })}</section><dl style="margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;font-size:12px"><dt style="color:var(--color-neutral-700)">Model profili</dt><dd style="margin:0">${profileName(app)}</dd><dt style="color:var(--color-neutral-700)">Yazma</dt><dd style="margin:0">Yalnızca Ctrl S · revizyon denetimli</dd><dt style="color:var(--color-neutral-700)">Korumalı yollar</dt><dd style="margin:0">.env ve uygulama verisi okunmaz</dd></dl></div>`;
}

// ---------------------------------------------------------------- pencereler
function setupBody(app: App, sheet: Extract<Sheet, { kind: 'setup' }>): string {
  const desktop = app.desktop;
  const setup = desktop?.setup ?? null;
  const busy = !!desktop?.setupBusy;
  const message = `<p role="${sheet.error ? 'alert' : 'status'}" style="margin:0;font-size:12.5px;${sheet.message ? `padding:6px 8px;border:1px solid ${sheet.error ? 'var(--ide-warn)' : 'var(--color-accent)'}` : ''}">${h(sheet.message)}</p>`;
  if (!setup)
    return `${message}<p style="margin:0;color:var(--color-neutral-800)">${sheet.error ? '' : 'Model ve gizlilik ayarları yükleniyor…'}</p>`;
  const local = setup.profile === 'local-only';
  const profile = `<section aria-label="Model profili" style="display:flex;flex-direction:column;gap:6px"><h3 style="${SECTION}">Model profili</h3><div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding-top:6px;border-top:1px solid var(--color-divider)"><span aria-hidden="true" style="flex:none;width:8px;height:8px;background:${local ? 'var(--ide-ok)' : 'var(--color-accent)'}"></span><b style="font-family:var(--font-heading);font-size:17px;font-weight:600">${local ? 'Yalnızca yerel' : 'Manuel hibrit'}</b><span style="flex:1 1 200px;font-size:12px;color:var(--color-neutral-800)">${local ? 'Bağlam bu bilgisayardan çıkmaz.' : 'Bulut modeli yalnızca sen seçtiğinde kullanılır.'}</span>${local ? '' : btn('setup-local', 'Yalnızca yerele geç', { cls: 'btn btn-secondary', disabled: busy, style: 'padding:3px 10px;font-size:12.5px' })}</div></section>`;
  let cloud = '';
  if (setup.cloudConfigured)
    cloud += `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:2px 0"><span style="flex:1 1 200px">API anahtarı kayıtlı.</span>${btn('setup-remove-key', 'Bulut anahtarını kaldır', { cls: 'btn btn-secondary', disabled: busy, style: 'padding:3px 10px;font-size:12.5px' })}</div>`;
  if (setup.cloudAvailable) {
    const label = setup.cloudConfigured ? 'Yeni Anthropic API anahtarı' : 'Anthropic API anahtarı';
    cloud += `<div style="display:flex;flex-direction:column;gap:8px"><label for="setup-key" style="font-size:12.5px;font-weight:500">${label}</label><input id="setup-key" data-f="setup-key" data-keep type="password" class="input" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="4096" aria-describedby="setup-key-note" style="height:30px;font-size:13px;font-family:var(--font-mono)"><span id="setup-key-note" style="font-size:11.5px;color:var(--color-neutral-700)">Anahtar işletim sisteminin şifreli deposunda tutulur; bu pencereye geri okunmaz.</span><label style="display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;align-items:start;font-size:12.5px;cursor:pointer"><input id="setup-consent" type="checkbox" data-act="setup-consent"${sheet.consent ? ' checked' : ''} style="margin:2px 0 0;width:15px;height:15px;accent-color:var(--color-accent)"><span style="text-wrap:pretty">Bulut modelini seçtiğimde ilgili çalışma alanı bağlamının Anthropic’e gönderilmesine izin veriyorum.</span></label>${btn('setup-submit', setup.cloudConfigured ? 'Anahtarı güncelle' : 'Bulut profilini etkinleştir', { cls: 'btn btn-primary', disabled: busy, style: 'align-self:flex-start;padding:4px 12px;font-size:13px' })}</div>`;
  } else
    cloud += `<p style="margin:0;padding:6px 8px;border:1px dashed var(--color-divider);font-size:12.5px">Güvenli depolama kullanılamıyor. Yerel profille devam edebilirsin.</p>`;
  return `${message}${profile}<section aria-label="Anthropic" style="display:flex;flex-direction:column;gap:6px"><h3 style="${SECTION}">Anthropic · bulut modeli</h3><div style="padding-top:6px;border-top:1px solid var(--color-divider);display:flex;flex-direction:column;gap:8px">${cloud}</div></section>${recentList(app)}`;
}

const sheetButtons = (...buttons: string[]) =>
  `<div style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;padding-top:4px">${buttons.join('')}</div>`;
const secondary = (act: string, label: string, v?: string) =>
  btn(act, label, { v, cls: 'btn btn-secondary', style: 'padding:4px 12px;font-size:13px' });
const primary = (act: string, label: string, v?: string) =>
  btn(act, label, { v, cls: 'btn btn-primary', style: 'padding:4px 12px;font-size:13px' });
const pathCode = (path: string) => `<code style="font-family:var(--font-mono)">${h(path)}</code>`;

export function sheetView(app: App): string {
  const sheet = app.sheet;
  if (!sheet) return '';
  let kicker = 'Çalışma alanı';
  let title: string;
  let body: string;
  if (sheet.kind === 'setup') {
    kicker = 'Masaüstü · Gizlilik';
    title = 'Model ve gizlilik';
    body = setupBody(app, sheet);
  } else if (sheet.kind === 'error') {
    title = sheet.title;
    body = `<p style="margin:0;text-wrap:pretty">${h(sheet.text)}</p>${sheetButtons(primary('sheet-close', 'Tamam'))}`;
  } else if (sheet.kind === 'disk') {
    kicker = 'Revizyon denetimi';
    title = 'Dosya değişti';
    body = `<p style="margin:0;text-wrap:pretty">${pathCode(sheet.path)} dosyasının diskteki sürümü değişti. Taslağına dönebilir veya diskteki sürümü seçebilirsin. Diske hiçbir şey yazılmadı.</p>${sheetButtons(secondary('sheet-close', 'Taslağa dön'), primary('reload-file', 'Diskteki sürümü yükle', sheet.path))}`;
  } else if (sheet.kind === 'reload') {
    title = 'Dosyayı yeniden yükle';
    body = `<p style="margin:0;text-wrap:pretty">${pathCode(sheet.path)} için diskteki sürümü açmak mevcut taslağı kapatır.</p>${sheetButtons(secondary('sheet-close', 'Vazgeç'), primary('reload-confirm', 'Taslağı bırak ve yükle', sheet.path))}`;
  } else if (sheet.kind === 'switch') {
    title = 'Kaydedilmemiş dosyalar';
    body = `<p style="margin:0;text-wrap:pretty">Başka bir klasör açarsan yerel taslaklar kapanır. İptal ederek düzenlemene dönebilirsin.</p><ul style="margin:0;padding-left:18px;font-family:var(--font-mono);font-size:12px">${(app.desktop?.native.dirtyPaths() ?? []).map((path) => `<li>${h(path)}</li>`).join('')}</ul>${sheetButtons(secondary('sheet-close', 'Vazgeç'), primary('switch-confirm', sheet.recentId ? 'Taslakları bırak ve projeyi aç' : 'Taslakları bırak ve klasör seç', sheet.recentId ?? ''))}`;
  } else {
    title = 'Klasör açılamadı';
    body = `<p style="margin:0;text-wrap:pretty">Son proje artık açılamıyor. Konumunu klasör seçicisinden seçebilirsin.</p>${sheetButtons(secondary('sheet-close', 'Vazgeç'), primary('switch-confirm', 'Klasör seç'))}`;
  }
  const tone =
    sheet.kind === 'disk' || sheet.kind === 'error' || sheet.kind === 'recent'
      ? 'var(--ide-warn)'
      : 'var(--color-neutral-500)';
  return `<div role="presentation" data-act="sheet-bg" style="position:absolute;inset:0;z-index:80;display:grid;place-items:center;padding:24px;background:color-mix(in srgb,var(--color-bg) 62%,transparent)"><section role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-sheet="${sheet.kind}" data-act="noop" class="blueprint elev-lg" style="position:relative;width:min(${sheet.kind === 'setup' ? 560 : 480}px,100%);max-height:100%;overflow:auto;box-sizing:border-box;display:flex;flex-direction:column;gap:14px;padding:18px 20px 20px;background:var(--color-bg);border:1px solid ${tone}">${corners()}<header style="display:flex;align-items:flex-start;gap:10px"><div style="flex:1;min-width:0"><span style="${KICK}">${h(kicker)}</span><h2 id="sheet-title" style="margin:2px 0 0;font-size:22px;line-height:1.1">${h(title)}</h2></div>${btn('sheet-close', x(14), { cls: 'btn btn-ghost', label: 'Pencereyi kapat', title: 'Kapat · Esc', style: 'flex:none;width:28px;height:26px;padding:0;color:var(--color-text)' })}</header>${body}</section></div>`;
}
