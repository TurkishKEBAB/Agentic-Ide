import { exportsIndex, name, ORDER, outline } from './engine';
import type { App } from './main';

/** Komut kimliği, etiket, varsayılan tuş, menü ve yalnızca editörde çalışıp çalışmadığı. */
export const CMDS: [string, string, string, string, ('editor' | '')?][] = [
  ['openFolder', 'Klasör aç…', 'Ctrl+O', 'Dosya'],
  ['reloadFile', 'Diskteki sürümü yükle', '', 'Dosya'],
  ['save', 'Kaydet', 'Ctrl+S', 'Dosya'],
  ['saveAll', 'Tümünü kaydet', 'Ctrl+Alt+S', 'Dosya'],
  ['closeTab', 'Sekmeyi kapat', 'Alt+W', 'Dosya'],
  ['settings', 'Ayarlar', 'Ctrl+,', 'Dosya'],
  ['keys', 'Klavye kısayolları', '', 'Dosya'],
  ['setup', 'Model ve gizlilik', '', 'Dosya'],
  ['practice', 'Deneme projesine geç', '', 'Dosya'],
  ['returnLocal', 'Yerel projeye dön', '', 'Dosya'],
  ['undo', 'Geri al', 'Ctrl+Z', 'Düzen', 'editor'],
  ['redo', 'Yinele', 'Ctrl+Shift+Z', 'Düzen', 'editor'],
  ['find', 'Projede ara', 'Ctrl+Shift+F', 'Düzen'],
  ['replace', 'Projede değiştir', 'Ctrl+Shift+H', 'Düzen'],
  ['comment', 'Satırı yorum yap', 'Ctrl+/', 'Düzen', 'editor'],
  ['selectAll', 'Tümünü seç', 'Ctrl+A', 'Seçim', 'editor'],
  ['addNext', 'Sonraki eşleşmeyi seç', 'Ctrl+D', 'Seçim', 'editor'],
  ['selectAllOcc', 'Tüm eşleşmeleri seç', 'Ctrl+Shift+L', 'Seçim', 'editor'],
  ['cursorAbove', 'Üste imleç ekle', 'Ctrl+Alt+ArrowUp', 'Seçim', 'editor'],
  ['cursorBelow', 'Alta imleç ekle', 'Ctrl+Alt+ArrowDown', 'Seçim', 'editor'],
  ['lineUp', 'Satırı yukarı taşı', 'Alt+ArrowUp', 'Seçim', 'editor'],
  ['lineDown', 'Satırı aşağı taşı', 'Alt+ArrowDown', 'Seçim', 'editor'],
  ['dupLine', 'Satırı çoğalt', 'Shift+Alt+ArrowDown', 'Seçim', 'editor'],
  ['fold', 'Katla', 'Ctrl+Shift+[', 'Seçim', 'editor'],
  ['unfold', 'Katlamayı aç', 'Ctrl+Shift+]', 'Seçim', 'editor'],
  ['quickOpen', 'Dosya bul', 'Ctrl+P', 'Görünüm'],
  ['palette', 'Komut paleti', 'Ctrl+Shift+P', 'Görünüm'],
  ['agentLine', 'Ajana istek', 'Ctrl+K', 'Görünüm'],
  ['symbolFile', 'Dosyada sembole git', 'Ctrl+Shift+O', 'Görünüm'],
  ['gotoLine', 'Satıra git', 'Ctrl+G', 'Görünüm'],
  ['viewFiles', 'Gezgin', 'Ctrl+Shift+E', 'Görünüm'],
  ['viewScm', 'Kaynak denetimi', 'Ctrl+Shift+G', 'Görünüm'],
  ['viewTest', 'Test', 'Ctrl+Shift+Y', 'Görünüm'],
  ['viewDebug', 'Hata ayıklama', 'Ctrl+Shift+D', 'Görünüm'],
  ['toggleSide', 'Yan paneli aç/kapat', 'Ctrl+B', 'Görünüm'],
  ['togglePanel', 'Alt paneli aç/kapat', 'Ctrl+J', 'Görünüm'],
  ['toggleAgent', 'Ajan panelini aç/kapat', 'Ctrl+I', 'Görünüm'],
  ['problems', 'Sorunlar', 'Ctrl+Shift+M', 'Görünüm'],
  ['terminal', 'Terminal', 'Ctrl+`', 'Görünüm'],
  ['split', 'Editörü böl', 'Ctrl+\\', 'Görünüm'],
  ['minimap', 'Minimap', '', 'Görünüm'],
  ['theme', 'Temayı değiştir', '', 'Görünüm'],
  ['def', 'Tanıma git', 'F12', 'Kod', 'editor'],
  ['peek', 'Tanımı önizle', 'Alt+F12', 'Kod', 'editor'],
  ['refs', 'Başvuruları bul', 'Shift+F12', 'Kod', 'editor'],
  ['hover', 'Bilgi kartını göster', 'Ctrl+Shift+Space', 'Kod', 'editor'],
  ['complete', 'Önerileri göster', 'Ctrl+Space', 'Kod', 'editor'],
  ['inline', 'Seçime istek', 'Ctrl+K', 'Kod', 'editor'],
  ['ask', 'Ajana sor', 'Ctrl+Shift+A', 'Kod'],
  ['approve', 'Seçili grubu onayla', 'Ctrl+Enter', 'Kod'],
  ['apply', 'Onaylı yamayı uygula', 'Ctrl+Shift+Enter', 'Kod'],
  ['stageAll', 'Tüm değişiklikleri hazırla', '', 'Kod'],
  ['showPlan', 'Planı göster', '', 'Kod'],
  ['showDiff', 'Diff’i aç', '', 'Kod'],
  ['showChecks', 'Kontrolleri göster', '', 'Kod'],
  ['showHistory', 'Geçmişi göster', '', 'Kod'],
  ['vision', 'Vizyon katmanı', '', 'Görünüm'],
  ['dbgStart', 'Hata ayıklamayı başlat / devam', 'F5', 'Çalıştır'],
  ['dbgOver', 'Adım üzerinden', 'F10', 'Çalıştır'],
  ['dbgInto', 'İçine adım', 'F11', 'Çalıştır'],
  ['dbgOut', 'Dışına adım', 'Shift+F11', 'Çalıştır'],
  ['dbgStop', 'Durdur', 'Shift+F5', 'Çalıştır'],
  ['bp', 'Kesme noktası ekle/kaldır', 'F9', 'Çalıştır', 'editor'],
  ['runTests', 'Tüm testleri çalıştır', '', 'Çalıştır'],
  ['tsc', 'Tip denetimi (terminal)', '', 'Çalıştır'],
];
export const MENUS = ['Dosya', 'Düzen', 'Seçim', 'Görünüm', 'Kod', 'Çalıştır', 'Yardım'];

/** Monaco eylemleri: tasarımdaki editör komutlarının karşılıkları. */
export const MONACO_ACTIONS: Record<string, string> = {
  undo: 'undo',
  redo: 'redo',
  comment: 'editor.action.commentLine',
  selectAll: 'editor.action.selectAll',
  addNext: 'editor.action.addSelectionToNextFindMatch',
  selectAllOcc: 'editor.action.selectHighlights',
  cursorAbove: 'editor.action.insertCursorAbove',
  cursorBelow: 'editor.action.insertCursorBelow',
  lineUp: 'editor.action.moveLinesUpAction',
  lineDown: 'editor.action.moveLinesDownAction',
  dupLine: 'editor.action.copyLinesDownAction',
  fold: 'editor.fold',
  unfold: 'editor.unfold',
  def: 'editor.action.revealDefinition',
  peek: 'editor.action.peekDefinition',
  refs: 'editor.action.referenceSearch.trigger',
  hover: 'editor.action.showHover',
  complete: 'editor.action.triggerSuggest',
};

/** Komut paletinde `/` sonrası kısa adlar. */
export const ALIASES: Record<string, string> = {
  dosyalar: 'quickOpen',
  plan: 'showPlan',
  diff: 'showDiff',
  kontroller: 'showChecks',
  geçmiş: 'showHistory',
  tema: 'theme',
  vizyon: 'vision',
  yardım: 'keys',
};

const KIND_TR: Record<string, string> = {
  interface: 'arayüz',
  type: 'tip',
  function: 'işlev',
  const: 'sabit',
  property: 'özellik',
};

export function chord(event: KeyboardEvent): string | null {
  const map: Record<string, string> = {
    Backquote: '`',
    Backslash: '\\',
    BracketLeft: '[',
    BracketRight: ']',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Semicolon: ';',
    Quote: "'",
    Minus: '-',
    Equal: '=',
    Space: 'Space',
  };
  const code = event.code || '';
  let key = event.key;
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
  else if (/^Digit\d$/.test(code)) key = code.slice(5);
  else if (map[code] !== undefined) key = map[code];
  else if (key === ' ') key = 'Space';
  else if (key.length === 1) key = key.toUpperCase();
  if (!key || ['Control', 'Shift', 'Alt', 'Meta', 'Dead', 'Unidentified', 'Process'].includes(key))
    return null;
  return `${event.ctrlKey || event.metaKey ? 'Ctrl+' : ''}${event.shiftKey ? 'Shift+' : ''}${event.altKey ? 'Alt+' : ''}${key}`;
}

export interface PaletteItem {
  kind: string;
  label: string;
  detail: string;
  run: () => void;
}

export function paletteItems(app: App): PaletteItem[] {
  const ui = app.ui;
  if (!ui.palette) return [];
  const raw = ui.palette.q.replace(/^\s+/, '');
  const local = app.local;
  const open = app.workingSet();
  const files = (term: string): PaletteItem[] =>
    app
      .filePaths()
      .map((path) => {
        const lower = path.toLowerCase();
        const file = name(lower);
        const rank = !term
          ? 1
          : file === term || file.replace(/\.\w+$/, '') === term
            ? 0
            : lower.includes(term)
              ? 1
              : app.text(path).toLowerCase().includes(term)
                ? 2
                : 9;
        return { path, rank };
      })
      .filter((entry) => entry.rank < 9)
      .sort((a, b) => a.rank - b.rank)
      .map((entry) => ({
        kind: 'dosya',
        label: entry.path,
        detail: entry.rank === 2 ? 'İçerikte eşleşme' : open.includes(entry.path) ? 'Açık' : '',
        run: () => {
          app.openFile(entry.path);
        },
      }));
  const symbols = (term: string, only: string | null): PaletteItem[] => {
    const items: PaletteItem[] = [];
    if (local) return items;
    for (const path of ORDER) {
      if (only && path !== only) continue;
      for (const symbol of outline(path, app.ws.buffer(path))) {
        if (!term || symbol.name.toLowerCase().includes(term))
          items.push({
            kind: KIND_TR[symbol.kind] ?? symbol.kind,
            label: symbol.name,
            detail: `${name(path)}:${symbol.line}`,
            run: () => {
              app.openAt(path, symbol.line, symbol.col, symbol.name.length);
            },
          });
        if (only)
          for (const child of symbol.children)
            if (!term || child.name.toLowerCase().includes(term))
              items.push({
                kind: 'özellik',
                label: `${symbol.name}.${child.name}`,
                detail: `${name(path)}:${child.line}`,
                run: () => {
                  app.openAt(path, child.line, child.col, child.name.length);
                },
              });
      }
    }
    return items;
  };
  const commands = (term: string): PaletteItem[] => {
    const aliased = new Map(
      term
        ? Object.entries(ALIASES)
            .filter(([alias, id]) => alias.startsWith(term) && app.cmdOn(id))
            .map(([alias, id]) => [id, alias])
        : [],
    );
    const ordered = [
      ...CMDS.filter((entry) => aliased.has(entry[0])),
      ...CMDS.filter(
        (entry) =>
          !aliased.has(entry[0]) &&
          app.cmdOn(entry[0]) &&
          (entry[1].toLocaleLowerCase('tr').includes(term) ||
            entry[0].toLowerCase().includes(term)),
      ),
    ];
    return ordered.map((entry) => {
      const alias = aliased.get(entry[0]);
      return {
        kind: 'komut',
        label: entry[1],
        detail: alias ? `/${alias}` : app.keyLabel(entry[0]),
        run: () => {
          app.run(entry[0]);
        },
      };
    });
  };
  if (raw.startsWith('@')) return files(raw.slice(1).trim().toLowerCase());
  if (raw.startsWith('#'))
    return symbols(
      raw.slice(1).trim().toLowerCase(),
      ui.palette.fileOnly ? app.activeFile() : null,
    );
  if (raw.startsWith('/') || raw.startsWith('>'))
    return commands(raw.slice(1).trim().toLocaleLowerCase('tr'));
  if (raw.startsWith(':')) {
    const line = parseInt(raw.slice(1), 10);
    const path = app.activeFile();
    if (!path)
      return [{ kind: 'satır', label: 'Önce bir dosya aç', detail: '', run: () => undefined }];
    const total = app.text(path).split('\n').length;
    return line
      ? [
          {
            kind: 'satır',
            label: `${name(path)}:${Math.min(line, total)}`,
            detail: 'Satıra git',
            run: () => {
              app.openAt(path, Math.min(line, total), 1, 0);
            },
          },
        ]
      : [
          {
            kind: 'satır',
            label: `Satır numarası yaz (1–${total})`,
            detail: '',
            run: () => undefined,
          },
        ];
  }
  const text = raw.trim();
  if (!text) return [...files(''), ...commands('').slice(0, 6)];
  if (local)
    return [...files(text.toLowerCase()), ...commands(text.toLocaleLowerCase('tr')).slice(0, 5)];
  return [
    {
      kind: 'ajan',
      label: `Ajana gönder: “${text}”`,
      detail: 'Enter',
      run: () => {
        app.sendFromPalette(text);
      },
    },
    ...files(text.toLowerCase()),
    ...symbols(text.toLowerCase(), null).slice(0, 5),
    ...commands(text.toLocaleLowerCase('tr')).slice(0, 5),
  ];
}

export function mentionItems(
  app: App,
  query: string,
): { kind: string; label: string; detail: string; path: string; line: number }[] {
  const term = query.toLowerCase();
  const items: { kind: string; label: string; detail: string; path: string; line: number }[] = [];
  if (app.local) return items;
  for (const path of ORDER)
    if (path.toLowerCase().includes(term))
      items.push({ kind: 'dosya', label: `@${name(path)}`, detail: path, path, line: 1 });
  const index = exportsIndex(app.ws.buffers());
  for (const [symbol, entry] of Object.entries(index))
    if (symbol.toLowerCase().includes(term))
      items.push({
        kind: KIND_TR[entry.kind] ?? 'sembol',
        label: `@${symbol}`,
        detail: `${name(entry.path)}:${entry.line}`,
        path: entry.path,
        line: entry.line,
      });
  return items.filter((item) => !app.ui.pins.some((pin) => pin.label === item.label)).slice(0, 7);
}
