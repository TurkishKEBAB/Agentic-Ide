import { counts, modelLabels, name, RULE, type Task } from './engine';
import { btn, corners, h, x } from './html';
import type { App } from './main';
import { localAgentView } from './desktop-views';

/** Simüle model seçimi; bir sonraki isteğe uygulanır. */
function modelPicker(app: App): string {
  const current = app.ws.model;
  const options = (['local', 'cloud'] as const)
    .map(
      (id) =>
        `<label class="seg-opt" title="${h(modelLabels[id])}" style="padding:1px 9px;font-size:12px"><input type="radio" name="agent-model" data-act="model" data-v="${id}"${current === id ? ' checked' : ''}><span>${id === 'local' ? 'Yerel' : 'Bulut'}</span></label>`,
    )
    .join('');
  return `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px"><span style="font-size:11.5px;color:var(--color-neutral-700)">Model</span><div class="seg" role="radiogroup" aria-label="Simüle model">${options}</div><span style="font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${h(modelLabels[current].split(' · ')[1] ?? '')}</span></div>`;
}

export const STEPS = [
  {
    ev: 'file-opened',
    title: 'Bir dosya aç',
    what: 'Oturum sözleşmesi bu görevin başlangıç noktası.',
    why: 'Ajan bir değişiklik önermeden önce mevcut kodu görürsün.',
    action: 'Gezginde src/auth/session.ts dosyasına tıkla ya da Ctrl P ile aç.',
    fb: 'session.ts editörde açıldı.',
  },
  {
    ev: 'practice-saved',
    title: 'Kendi notunu kaydet',
    what: 'Yazdığın yorum, ajanın yamasından bağımsız bir düzenleme olacak.',
    why: 'Görevin sonunda ajan değişikliklerini geri alıp kendi notunun yerinde kaldığını göreceksin.',
    action: 'Bu yorumu session.ts dosyasının sonuna yaz, sonra Ctrl S ile kaydet.',
    ex: '// İlk görev notu',
    fb: 'Kendi yorumun kaydedildi.',
  },
  {
    ev: 'request-sent',
    title: 'Ajan isteğini gönder',
    what: 'Ajan isteğini bir değişiklik planına dönüştürür.',
    why: 'Örnek metni yerleştirmek isteği göndermez; gönderme kararını sen verirsin.',
    action: 'Örnek isteği kullan ile alanı doldur, sonra Gönder’e bas.',
    fb: 'İstek gönderildi ve plan v1 hazır.',
  },
  {
    ev: 'source-reviewed',
    title: 'Planın kaynağını incele',
    what: 'Bağlam, planın dayandığı dosyaları ve satırları gösterir.',
    why: 'Öneriyi gerekçesiyle ve ilgili kodla karşılaştırabilirsin.',
    action: 'Bağlam bölümünden bir dosya satırını aç.',
    fb: 'Planın dayanağını gördün.',
  },
  {
    ev: 'diff-reviewed',
    title: 'İlk diff’i incele',
    what: 'v1 oturum sözleşmesini ve onu kullanan dosyaları birlikte güncellemeyi öneriyor.',
    why: 'Diff, uygulamadan önce hangi satırların değişeceğini gösterir.',
    action: 'Plan bölümündeki Diff’i aç düğmesine bas.',
    fb: 'v1 diff’ini açtın. Kod henüz değişmedi.',
  },
  {
    ev: 'safe-diff-reviewed',
    title: 'Engelli adımı çıkar, v2’yi incele',
    what: 'v1, korumalı .env dosyasına sahte bir anahtar eklemeyi öneriyor; güvenlik kontrolü yazmayı engelliyor.',
    why: 'Engelli adımı çıkarmak planı değiştirir; onaydan önce yeni diff’e bakman gerekir.',
    action:
      'Onay düğmelerinin üstündeki Engelli adımı plandan çıkar düğmesine bas ve v2 diff’ini incele.',
    fb: 'v2 diff’i incelendi; yazma kontrolleri temiz.',
  },
  {
    ev: 'patch-applied',
    title: 'Onayla, sonra uygula',
    what: 'İncelediğin v2 oturum grubunu yazmaya hazır.',
    why: 'Onay bu plan ve grup seçimi için 10 dakika geçerlidir. Kod yalnızca uygulama düğmesine bastığında değişir.',
    action: 'Önce Seçili grubu onayla, ardından Onaylı yamayı uygula düğmesine bas.',
    fb: 'Yama uygulandı; zaman çizelgesine bir değişiklik seti eklendi.',
  },
  {
    ev: 'patch-undone',
    title: 'Değişiklik setini geri al',
    what: 'Uygulanan yama zaman çizelgesinde bir set olarak duruyor.',
    why: 'Geri alma setin değişikliklerini tersine çevirir; ayrı satırdaki yorumun korunur.',
    action: 'Bu yorumu session.ts sonuna ekleyip kaydet, sonra Bu seti geri al düğmesine bas.',
    ex: '// Geri almada korunacak not',
    fb: 'Yama geri alındı; sonradan kaydettiğin yorum korundu.',
  },
] as const;
export type StepEvent = (typeof STEPS)[number]['ev'];
const HINTS = [
  'Gezgin solda. src/auth altındaki session.ts satırına tıkla.',
  'Kaydet yerine Ctrl S ya da ⌘S kullanabilirsin.',
  'İstek, AuthSession arayüzüne expiresAt: Date eklerken iki kullanımını da günceller.',
  'session.ts satırında ajanın hangi arayüze baktığını görebilirsin.',
  'Bağlı grupta session.ts, login.ts ve middleware.ts dosyalarını ayrı ayrı açabilirsin.',
  'v2 diff’inde .env kaybolur. Seçili oturum grubu üç dosyayı birlikte günceller.',
  'Onay ve uygulama ayrı düğmeler. Ctrl Enter onaylar, Ctrl Shift Enter uygular.',
  'expiresAt alanı gider, dosyanın sonundaki yorum kalır.',
];
export const EXT = {
  expiry: {
    name: 'Süresi dolan onay',
    stages: [
      'Diff’i incele ve seçili grubu onayla.',
      'Süre dolumunu göster düğmesini seç. Uygulama için yeni onay istenecek.',
      'Yamayı yeniden incele ve grubu yeniden onayla.',
      'Yeni diff incelemesiyle geçerli onayı yeniden aldın.',
    ],
  },
  conflict: {
    name: 'Çakışmalı geri alma',
    stages: [
      'Bu seti geri al düğmesine bas. session.ts içindeki dış düzenleme ters yamayla çakışacak.',
      'Geri alma durdu. Çakışma ayrıntısı editörde açık; canlı içerik korundu.',
    ],
  },
} as const;

const RING = '0 0 0 2px var(--ide-guide)';
const RIN = 'inset 0 0 0 2px var(--ide-guide)';
const STY = {
  done: ['var(--color-accent)', 'var(--color-accent)', 'var(--color-bg)', 'var(--color-text)'],
  current: ['var(--color-accent)', 'transparent', 'var(--color-accent-800)', 'var(--color-text)'],
  wait: [
    'var(--color-divider)',
    'transparent',
    'var(--color-neutral-700)',
    'var(--color-neutral-700)',
  ],
  block: ['var(--ide-warn)', 'var(--ide-warn)', 'var(--color-bg)', 'var(--ide-warn)'],
} as const;
type Kind = keyof typeof STY;

function checkRows(app: App, task: Task): string {
  const { ws } = app;
  const done = !!task.applied;
  const finds = done ? [] : ws.findings(task);
  const report = ws.report(task);
  const ok = ws.largeOk(task);
  const row = (label: string, desc: string, rules: string[], large = false) => {
    const hit = finds.filter((finding) => rules.includes(finding.rule));
    const bad = hit.length > 0;
    const need = large && report.large && !ok;
    const state = bad ? 'ENGEL' : large && report.large ? (ok ? 'İNCELENDİ' : 'ZORUNLU') : 'TEMİZ';
    const bg = bad ? 'var(--ide-warn)' : 'transparent';
    const color = bad ? 'var(--color-bg)' : need ? 'var(--ide-warn)' : 'var(--ide-ok)';
    const border = bad || need ? 'var(--ide-warn)' : 'var(--ide-ok)';
    const detail = bad
      ? hit.map((finding) => `${finding.path}${finding.line ? `:${finding.line}` : ''}`).join(', ')
      : desc;
    return checkRow(
      state,
      bg,
      color,
      border,
      label,
      bad
        ? btn('diff-at', h(detail), {
            v: hit[0]?.path ?? '',
            cls: 'btn btn-ghost',
            style: 'padding:0 3px;font-size:12px;font-family:var(--font-mono)',
          })
        : `<span style="color:var(--color-neutral-700)">${h(detail)}</span>`,
    );
  };
  const rows = [
    row('Çalışma alanı sınırı', 'Yalnızca auth-lab içindeki göreli yollar.', ['boundary']),
    row('Korumalı dosya', '.env, anahtar dosyaları ve .agentignore yazmaya kapalı.', ['protected']),
    row('Diff’te sır', 'Eklenen satırlarda kimlik bilgisi desenleri aranır.', ['secret']),
    row(
      'Büyük düzenleme',
      `${report.files} dosya · ${report.lines} satır. Eşik 20 dosya ya da 500 satır.`,
      [],
      true,
    ),
  ];
  if (finds.some((finding) => finding.rule === 'anchor'))
    rows.push(
      row('Bağlam değişti', 'Yama için gereken kod satırı bulunamadı. Planı yenile.', ['anchor']),
    );
  if (!finds.length && ws.selChanges(task).length && !done) {
    const preview = ws.typePreview(task);
    const color = preview.errors ? 'var(--ide-err)' : 'var(--ide-ok)';
    rows.push(
      checkRow(
        preview.errors ? `${preview.errors} HATA` : 'TEMİZ',
        'transparent',
        color,
        color,
        'Tip denetimi önizlemesi',
        `<span style="color:var(--color-neutral-700)">${h(preview.errors ? `Uygulama sonrası öngörülen: ${preview.first.join(', ')}. Onayı engellemez.` : 'Uygulama sonrası tip hatası öngörülmüyor.')}</span>`,
      ),
    );
  }
  return rows.join('');
}
const checkRow = (
  state: string,
  bg: string,
  color: string,
  border: string,
  label: string,
  detail: string,
) =>
  `<div style="display:grid;grid-template-columns:82px minmax(0,1fr);gap:8px;align-items:baseline;padding:3px 0"><span style="font-size:10.5px;letter-spacing:.06em;text-align:center;padding:0 4px;background:${bg};color:${color};border:1px solid ${border}">${h(state)}</span><span style="font-size:12px;min-width:0"><span>${h(label)}</span> ${detail}</span></div>`;

function tasksView(app: App): string {
  const { ui, ws, L } = app;
  const task = ws.current;
  const tut = ui.tut;
  const ex = ui.ex && !ui.ex.done ? ui.ex : null;
  const tgt = (index: number) => app.tgt(index);
  const done = !!task?.applied;
  const plan = !!task?.plan;
  const finds = task && plan && !done && !task.cancelled ? ws.findings(task) : [];
  const flags = finds.map((finding) => finding.path);
  const stale = !!task && ws.stale(task);
  const canApprove = ws.canApprove(task);
  const canApply = ws.canApply(task);
  const reviewed = !!task && ws.reviewed(task);
  const large =
    !!task &&
    plan &&
    !done &&
    !task.cancelled &&
    ws.report(task).large &&
    !finds.length &&
    !ws.largeOk(task);
  const selGroups = task ? ws.selGroups(task) : [];
  const stopped = !!task?.conflict && !task.reverted;
  const lease = task?.approval ? ws.lease(task) : '';
  const verify = task?.verify ?? [];
  const planRev = task?.plan?.rev ?? 0;
  const planSources = task?.plan?.sources ?? [];
  const planGroups = task?.plan?.groups ?? [];
  const appliedChanges = task?.applied?.changes ?? [];
  const conflicts = task?.conflict ?? [];
  const parts: string[] = [];

  if (ui.ex) {
    const e = EXT[ui.ex.kind];
    parts.push(
      `<section data-f="exercise" tabindex="-1" aria-label="Alıştırma" style="border:1px solid var(--color-divider);padding:10px 12px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;align-items:center;gap:8px"><span style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent-800)">Alıştırma · ${e.name}</span>${btn('ex-close', 'Kapat', { cls: 'btn btn-ghost', style: 'margin-left:auto;padding:1px 5px;font-size:12px' })}</div><div>${e.stages[ui.ex.stage]}</div>${ui.ex.done ? btn('ex-close', 'Bitir', { cls: 'btn btn-secondary', style: 'align-self:flex-start;padding:2px 10px;font-size:13px' }) : ''}</section>`,
    );
  }
  if (tut.phase === 'idle')
    parts.push(
      `<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--color-neutral-700)"><span style="flex:1">İlk Görev rehberi · 8 adım</span>${btn('tut', 'Başlat', { v: 'start', cls: 'btn btn-ghost', style: 'padding:1px 6px;font-size:13px' })}</div>`,
    );
  if (tut.phase === 'active') {
    const step = STEPS[tut.idx] ?? STEPS[0];
    const hintsOn = tut.hints;
    const hint =
      tut.idx === 0 && L.narrow
        ? 'Soldaki Gezgin simgesiyle dosyaları aç, sonra session.ts satırına tıkla.'
        : HINTS[tut.idx];
    const last = tut.idx === STEPS.length - 1;
    parts.push(
      `<section data-f="guide" tabindex="-1" aria-label="İlk Görev rehberi" class="blueprint" style="position:relative;border:1px solid var(--ide-guide);padding:10px 12px;display:flex;flex-direction:column;gap:6px">${corners()}<div style="display:flex;align-items:center;gap:6px"><span style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ide-guide)">İlk Görev · ${tut.idx + 1}/${STEPS.length}</span>${btn('tut', 'Duraklat', { v: 'pause', cls: 'btn btn-ghost', style: 'margin-left:auto;padding:1px 5px;font-size:12px' })}${btn('tut', 'Kapat', { v: 'close', cls: 'btn btn-ghost', style: 'padding:1px 5px;font-size:12px' })}</div><div style="font-family:var(--font-heading);font-weight:600;font-size:17px;line-height:1.2">${step.title}</div><div style="text-wrap:pretty">${step.action}</div>${'ex' in step ? `<code style="align-self:flex-start;font-family:var(--font-mono);font-size:12px;background:var(--color-surface);border:1px solid var(--color-divider);padding:3px 8px;user-select:all">${h(step.ex)}</code>` : ''}${hintsOn && !tut.done ? `<div style="font-size:12px;color:var(--color-neutral-800)"><b>İpucu</b> · ${h(hint)}</div>` : ''}${tut.why ? `<div style="font-size:12px;color:var(--color-neutral-800)">${step.what} ${step.why}</div>` : ''}${tut.done ? `<div role="status" style="font-size:12px;color:var(--color-accent-800)"><b>Tamamlandı.</b> ${step.fb} ${last ? '' : `Sırada: ${STEPS[tut.idx + 1]?.title ?? ''}.`}</div>` : ''}<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">${btn('tut', 'Neden?', { v: 'why', cls: 'btn btn-ghost', expanded: tut.why, style: 'padding:1px 5px;font-size:12px' })}${btn('tut', hintsOn ? 'İpuçları açık' : 'İpuçları kapalı', { v: 'hints', cls: 'btn btn-ghost', pressed: hintsOn, style: 'padding:1px 5px;font-size:12px' })}${btn('tut', 'Önceki', { v: 'prev', cls: 'btn btn-secondary', disabled: tut.idx === 0, style: 'margin-left:auto;padding:2px 9px;font-size:13px' })}${btn('tut', last ? 'Bitir' : 'Sonraki', { v: 'next', cls: tut.done ? 'btn btn-primary' : 'btn btn-secondary', disabled: !tut.done, style: 'padding:2px 10px;font-size:13px' })}</div></section>`,
    );
  }
  if (tut.phase === 'paused')
    parts.push(
      `<div style="border:1px solid var(--color-divider);padding:8px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span style="flex:1 1 160px">İlk Görev duraklatıldı · Adım ${tut.idx + 1}/${STEPS.length}</span>${btn('tut', 'Sürdür', { v: 'resume', f: 'resume', cls: 'btn btn-secondary', style: 'padding:2px 10px;font-size:13px' })}</div>`,
    );
  if (tut.phase === 'finished')
    parts.push(
      `<div style="border:1px solid var(--color-divider);padding:10px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span style="flex:1 1 100%">İlk Görev tamamlandı.</span>${btn('tut', 'Baştan başla', { v: 'restart', cls: 'btn btn-secondary', style: 'padding:2px 9px;font-size:13px' })}${btn('tut', 'İpucu olmadan dene', { v: 'unguided', cls: 'btn btn-secondary', style: 'padding:2px 9px;font-size:13px' })}${btn('tut', 'Kapat', { v: 'close', cls: 'btn btn-ghost', style: 'padding:2px 6px;font-size:13px' })}${app.desktop ? `<span style="flex:1 1 100%;font-size:12px;color:var(--color-neutral-800)">Sıradaki adım: aynı editörü kendi projende kullan.</span>${btn('open-folder', 'Proje aç', { cls: 'btn btn-primary', style: 'padding:2px 10px;font-size:13px' })}` : ''}</div>`,
    );

  if (ws.tasks.length) {
    const openCount = ws.tasks.filter((entry) => !entry.applied && !entry.cancelled).length;
    const rows = ws.tasks
      .slice()
      .reverse()
      .map((entry) => {
        const d = !!entry.applied;
        const state = entry.cancelled
          ? 'İptal'
          : d
            ? entry.reverted
              ? 'Geri alındı'
              : entry.conflict
                ? 'Geri alma durdu'
                : 'Uygulandı'
            : ws.stale(entry)
              ? 'Güncel değil'
              : ws.findings(entry).length
                ? 'ENGEL'
                : entry.approval
                  ? 'Onaylandı'
                  : 'İnceleme bekliyor';
        const color =
          state === 'ENGEL' || state === 'Geri alma durdu' || state === 'Güncel değil'
            ? 'var(--ide-warn)'
            : d && !entry.reverted
              ? 'var(--color-accent-800)'
              : 'var(--color-neutral-800)';
        const on = entry.id === ws.taskId;
        return `<button type="button" data-act="task" data-v="${entry.id}" aria-current="${on}" class="hv-a1" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;padding:6px 10px;border:0;border-top:1px solid var(--color-divider);background:${on ? 'var(--color-accent-100)' : 'transparent'};box-shadow:${on ? 'inset 2px 0 0 var(--color-accent)' : 'none'};color:var(--color-text);font:inherit;text-align:left;cursor:pointer"><code style="font-family:var(--font-mono);font-size:11.5px;color:var(--color-neutral-800)">${entry.id}</code><span style="font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h((entry.origin === 'inline' ? 'Satır içi · ' : '') + entry.text)}</span><span style="font-size:11px;line-height:15px;padding:0 5px;border:1px ${d || entry.cancelled ? 'solid' : 'dashed'} ${color};color:${color};white-space:nowrap">${state}</span></button>`;
      })
      .join('');
    parts.push(
      `<section aria-label="Görev kuyruğu" style="display:flex;flex-direction:column;border:1px solid var(--color-divider)"><div style="display:flex;align-items:center;gap:8px;padding:5px 6px 5px 10px"><span style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-neutral-800)">Kuyruk · ${openCount} açık</span>${btn('new-task', 'Yeni görev', { cls: 'btn btn-ghost', style: 'margin-left:auto;padding:0 6px;font-size:12px' })}</div>${rows}</section>`,
    );
  }

  const st = (state: string, kind: Kind) => ({ state, kind });
  const S = [
    task
      ? st(`Gönderildi · ${task.id}`, 'done')
      : st(ui.reqText.trim() ? 'Yazılıyor' : 'Bekliyor', 'current'),
    plan
      ? st(
          `${planSources.length} kaynak${task.pins.length ? ` · ${task.pins.length} sabit` : ''}`,
          'done',
        )
      : st('Bekliyor', 'wait'),
    !plan
      ? st('Bekliyor', 'wait')
      : task.cancelled
        ? st('İptal edildi', 'wait')
        : stale
          ? st('Güncelliğini yitirdi', 'block')
          : !selGroups.length && !done
            ? st('Grup seçilmedi', 'current')
            : st(`v${planRev} · ${selGroups.length}/${planGroups.length} grup`, 'done'),
    !plan || task.cancelled
      ? st('Bekliyor', 'wait')
      : done
        ? st('Temiz', 'done')
        : finds.length
          ? st(`${finds.length} engel`, 'block')
          : large
            ? st('Zorunlu inceleme', 'current')
            : st('Temiz', 'done'),
    !plan || task.cancelled
      ? st('Bekliyor', 'wait')
      : done
        ? st('Kullanıldı', 'done')
        : task.approval
          ? st(`Geçerli · ${lease}`, 'done')
          : finds.length || stale
            ? st('Kapalı', 'wait')
            : task.expired && !reviewed
              ? st('Süresi doldu', 'current')
              : !reviewed
                ? st('Diff incelenmedi', 'current')
                : canApprove
                  ? st('Verilebilir', 'current')
                  : st('Bekliyor', 'wait'),
    done
      ? task.reverted
        ? st('Geri alındı', 'done')
        : stopped
          ? st('Geri alma durdu', 'block')
          : st(`${appliedChanges.length} dosya yazıldı`, 'done')
      : canApply
        ? st('Hazır', 'current')
        : st('Bekliyor', 'wait'),
    !verify.length
      ? st('Bekliyor', 'wait')
      : verify.some((command) => command.state === 'proposed')
        ? st(
            `${verify.filter((command) => command.state === 'proposed').length} komut onay bekliyor`,
            'current',
          )
        : verify.some((command) => command.state === 'done' && !command.ok)
          ? st('Sorun bulundu', 'block')
          : st('Tamamlandı', 'done'),
  ];
  const currentIndex = S.findIndex((entry) => entry.kind === 'current' || entry.kind === 'block');
  const titles = ['İstek', 'Bağlam', 'Plan', 'Kontroller', 'Onay', 'Uygulama', 'Doğrulama'];
  const steps = titles
    .map((title, index) => {
      const entry = S[index] ?? st('Bekliyor', 'wait');
      const style = STY[entry.kind];
      let body = '';
      if (index === 0) {
        if (!task) {
          const mentions = ui.mention ? app.mentions() : [];
          const mentionIdx = ui.mention?.i ?? 0;
          body = `<div style="display:flex;flex-direction:column;gap:6px;padding-left:28px">${ui.gate ? `<div role="status" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:12px;border:1px solid var(--color-neutral-500);padding:6px 8px"><span style="flex:1 1 160px">${h(ui.gate.text)}</span>${ui.gate.btn ? btn('gate', h(ui.gate.btn), { cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' }) : ''}</div>` : ''}<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px"><span style="font-size:11.5px;color:var(--color-neutral-700)">Bağlam</span>${ui.pins.map((pin, pinIndex) => `<span style="display:inline-flex;align-items:center;gap:2px;height:20px;padding:0 2px 0 6px;border:1px solid var(--color-accent);font-family:var(--font-mono);font-size:11.5px;color:var(--color-accent-800)">${h(pin.label)}<button type="button" data-act="pin-remove" data-v="${pinIndex}" aria-label="${h(pin.label)} sabitlemesini kaldır" style="width:16px;height:16px;display:grid;place-items:center;border:0;background:transparent;color:inherit;cursor:pointer;padding:0">${x(10, 2)}</button></span>`).join('')}${ui.pins.length ? '' : '<span style="font-size:11.5px;color:var(--color-neutral-700)">Yok · @ ile dosya ya da sembol sabitle</span>'}</div><textarea data-f="composer" data-in="req" class="input" aria-label="Ajan isteği" aria-controls="mention-list" placeholder="Ajandan ne istiyorsun? @ ile bağlam ekle" style="min-height:${L.short ? 52 : 68}px;font-size:13px;box-shadow:${tgt(2) ? RIN : 'none'}">${h(ui.reqText)}</textarea>${mentions.length ? `<div id="mention-list" role="listbox" aria-label="Bağlam önerileri" class="elev-md" style="border:1px solid var(--color-neutral-500);background:var(--color-bg);padding:2px 0">${mentions.map((item, mentionIndex) => `<div role="option" aria-selected="${mentionIndex === mentionIdx}" data-act="mention" data-v="${mentionIndex}" style="display:flex;gap:8px;align-items:center;height:24px;padding:0 8px;background:${mentionIndex === mentionIdx ? 'var(--color-accent-200)' : 'transparent'};cursor:pointer;font-size:12.5px"><span style="min-width:54px;font-size:10.5px;color:var(--color-neutral-700)">${h(item.kind)}</span><span style="font-family:var(--font-mono)">${h(item.label)}</span><span style="margin-left:auto;font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${h(item.detail)}</span></div>`).join('')}</div>` : ''}${modelPicker(app)}<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">${btn('use-example', 'Örnek isteği kullan', { cls: 'btn btn-ghost', style: 'padding:2px 4px;font-size:13px' })}${btn('use-doc', 'Belgeleme örneği', { cls: 'btn btn-ghost', style: 'padding:2px 4px;font-size:13px' })}${btn('send', 'Gönder · Enter', { cls: 'btn btn-primary', disabled: !ui.reqText.trim(), style: 'margin-left:auto;padding:3px 12px;font-size:13px' })}</div><p style="margin:0;font-size:12px;color:var(--color-neutral-700)">Planlar bu demoda hazır senaryolardan gelir; ağ bağlantısı kullanılmaz.</p></div>`;
        } else {
          body = `<div style="padding-left:28px;display:flex;flex-direction:column;gap:4px"><div>“${h(task.text)}”</div><div style="font-size:11.5px;color:var(--color-neutral-700)">${h(modelLabels[task.model])} · Simülasyon</div>${task.pins.length ? `<div style="font-family:var(--font-mono);font-size:11.5px;color:var(--color-accent-800)">${h(task.pins.map((pin) => pin.label).join('  '))}</div>` : ''}</div>`;
        }
      }
      if (index === 1 && plan) {
        body = `<ul style="list-style:none;margin:0 0 0 28px;padding:0;display:flex;flex-direction:column;gap:2px;box-shadow:${tgt(3) ? RIN : 'none'}">${planSources.map((source, sourceIndex) => `<li><button type="button" data-act="source" data-v="${sourceIndex}" class="hv-a1" style="width:100%;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;align-items:baseline;padding:3px 6px;border:0;background:transparent;color:var(--color-text);font:inherit;text-align:left;cursor:pointer"><code style="font-family:var(--font-mono);font-size:12px;color:var(--color-accent-800)">${h(name(source.path))}:${source.from}${source.to > source.from ? `–${source.to}` : ''}</code><span style="font-size:12px;color:var(--color-neutral-800)">${h(source.reason)}</span></button></li>`).join('')}</ul>`;
      }
      if (index === 2 && plan) {
        const locked = done || task.cancelled;
        const hlDiff =
          tgt(4) || (ex?.kind === 'expiry' && ex.stage === 2 && task.needReview) ? RING : 'none';
        body = `<div style="padding-left:28px;display:flex;flex-direction:column;gap:6px">${planGroups
          .map((group) => {
            const flagged = group.changes.some((change) => flags.includes(change.path));
            return `<div style="border:1px solid ${flagged ? 'var(--ide-warn)' : 'var(--color-divider)'};padding:8px 10px;display:flex;flex-direction:column;gap:6px"><label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer"><input type="checkbox" data-act="group-toggle" data-v="${group.id}"${task.sel[group.id] ? ' checked' : ''}${locked ? ' disabled' : ''} style="margin:3px 0 0;accent-color:var(--color-accent)"><span style="flex:1;min-width:0"><b>${h(group.title)}</b><br><span style="font-size:12px;color:var(--color-neutral-700)">${h((group.linked ? 'Bağlı grup · ' : '') + group.detail)}</span></span>${flagged ? '<span style="flex:none;background:var(--ide-warn);color:var(--color-bg);padding:0 5px;font-size:10.5px;letter-spacing:.08em">ENGEL</span>' : ''}</label><div style="display:flex;flex-wrap:wrap;gap:4px;padding-left:21px">${group.changes
              .map((change) => {
                const c = counts(change);
                return `<button type="button" data-act="diff-at" data-v="${h(change.path)}" title="${h(change.path)} diff’ini aç" class="hv-card" style="border:1px solid var(--color-divider);background:transparent;color:var(--color-text);font-family:var(--font-mono);font-size:11.5px;padding:1px 6px;cursor:pointer">${h(change.path.startsWith('..') ? change.path : name(change.path))} +${c.a} −${c.r}</button>`;
              })
              .join('')}</div></div>`;
          })
          .join(
            '',
          )}<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">${btn('open-diff', 'Diff’i aç', { f: 'diffbtn', cls: 'btn btn-secondary', style: `padding:3px 10px;font-size:13px;box-shadow:${hlDiff}` })}${locked ? '' : btn('revise-plan', 'Planı yeniden oluştur', { cls: 'btn btn-ghost', title: 'Aynı istekle yeni plan sürümü; onay ve inceleme sıfırlanır', style: 'padding:3px 6px;font-size:12.5px' })}</div></div>`;
      }
      if (index === 3 && plan && !task.cancelled) {
        const locked = done || task.cancelled;
        body = `<div style="padding-left:28px;display:flex;flex-direction:column;gap:2px">${checkRows(app, task)}<details style="margin-top:4px;font-size:12px"><summary style="cursor:pointer;color:var(--color-neutral-700);padding:2px 0">Diğer güvenlik örnekleri</summary><div style="display:flex;flex-wrap:wrap;gap:6px;padding:6px 0">${btn('ex-variant', 'Çalışma alanı sınırı', { v: 'outside', cls: 'btn btn-secondary', disabled: locked, style: 'padding:2px 8px;font-size:12px' })}${btn('ex-variant', 'Büyük düzenleme', { v: 'large', cls: 'btn btn-secondary', disabled: locked, style: 'padding:2px 8px;font-size:12px' })}${btn('ex-variant', 'Korumalı dosya ve sır', { v: 'initial', cls: 'btn btn-secondary', disabled: locked, style: 'padding:2px 8px;font-size:12px' })}</div></details></div>`;
      }
      if (index === 4 && plan && !task.cancelled) {
        const reviewText = done
          ? 'Yapıldı'
          : reviewed
            ? `Yapıldı · plan v${planRev}`
            : task.expired
              ? 'Yeniden gerekli'
              : task.origin === 'inline'
                ? 'Satır içi görünümde'
                : 'Gerekli: seçili bir dosyanın diff’ini aç';
        const approvalText = done
          ? `Kullanıldı · ${task.id} uygulandı`
          : task.approval
            ? `Geçerli · ${lease} kaldı`
            : task.expired
              ? 'Süresi doldu'
              : 'Yok';
        const scope = `Plan v${planRev} · ${selGroups.map((group) => group.title).join(', ') || 'grup yok'} · ${new Set(ws.selChanges(task).map((change) => change.path)).size} dosya`;
        body = `<div style="padding-left:28px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 10px;font-size:12px"><span style="color:var(--color-neutral-700)">Diff incelemesi</span><span>${h(reviewText)}</span><span style="color:var(--color-neutral-700)">Onay</span><span>${h(approvalText)}</span><span style="color:var(--color-neutral-700)">Kapsam</span><span>${h(scope)}</span></div>${task.approval && !done ? btn('expire-now', 'Süre dolumunu göster', { cls: 'btn btn-ghost', style: `margin-left:24px;align-self:flex-start;padding:1px 5px;font-size:12px;box-shadow:${ex?.kind === 'expiry' && ex.stage === 1 ? RING : 'none'}` }) : ''}`;
      }
      if (index === 5 && done) {
        const applyText = `${appliedChanges.map((change) => name(change.path)).join(', ')}${task.reverted ? ' ilk hâline döndü.' : ' yazıldı.'}`;
        body = `<div style="padding-left:28px;display:flex;flex-direction:column;gap:6px;font-size:12px"><span>${h(applyText)}</span>${stopped ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;border:1px solid var(--ide-warn);padding:6px 8px"><span style="flex:1 1 100%">Geri alma durdu · <code style="font-family:var(--font-mono)">${h(conflicts.map((conflict) => `${conflict.path}:${conflict.line}`).join(', '))}</code>. Canlı içerik korundu.</span>${btn('show-conflict', 'Çakışma ayrıntısını aç', { v: task.id, cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' })}</div>` : ''}</div>`;
      }
      if (index === 6 && verify.length) {
        body = `<div style="padding-left:28px;display:flex;flex-direction:column;gap:6px">${verify
          .map((command, commandIndex) => {
            const pending = command.state === 'proposed';
            const label = pending
              ? 'Onay bekliyor'
              : command.state === 'rejected'
                ? 'Reddedildi'
                : command.ok
                  ? 'Geçti'
                  : 'Sorun var';
            const color = pending
              ? 'var(--color-accent-800)'
              : command.state === 'rejected'
                ? 'var(--color-neutral-700)'
                : command.ok
                  ? 'var(--ide-ok)'
                  : 'var(--ide-err)';
            return `<div style="border:1px ${pending ? 'dashed' : 'solid'} ${pending ? 'var(--color-accent)' : 'var(--color-divider)'};padding:6px 8px;display:flex;flex-direction:column;gap:5px"><div style="display:flex;align-items:center;gap:8px"><code style="font-family:var(--font-mono);font-size:12px">${h(command.cmd)}</code><span style="margin-left:auto;font-size:11px;line-height:15px;padding:0 5px;border:1px solid ${color};color:${color};white-space:nowrap">${label}</span></div><div style="font-size:12px;color:var(--color-neutral-800)">${h(command.why)}</div>${pending ? `<div style="display:flex;gap:6px">${btn('verify-run', 'Çalıştır', { v: commandIndex, cls: 'btn btn-primary', style: 'padding:2px 10px;font-size:12.5px' })}${btn('verify-reject', 'Reddet', { v: commandIndex, cls: 'btn btn-ghost', style: 'padding:2px 6px;font-size:12.5px' })}</div>` : ''}${command.state === 'done' ? `<div style="font-size:12px;color:${command.ok ? 'var(--ide-ok)' : 'var(--ide-err)'}">${h(command.out ?? '')}</div>` : ''}</div>`;
          })
          .join('')}</div>`;
      }
      return `<li aria-current="${index === currentIndex ? 'step' : 'false'}" style="display:flex;flex-direction:column;gap:8px;padding:10px 0;border-top:1px solid var(--color-divider)"><div style="display:flex;align-items:center;gap:8px"><span aria-hidden="true" style="flex:none;width:20px;height:20px;display:grid;place-items:center;border:1px solid ${style[0]};background:${style[1]};color:${style[2]};font-family:var(--font-mono);font-size:11px">${index + 1}</span><h3 style="margin:0;font-size:15px;line-height:1.2">${title}</h3><span style="margin-left:auto;font-size:12px;text-align:right;color:${style[3]}">${h(entry.state)}</span></div>${body}</li>`;
    })
    .join('');
  parts.push(
    `<ol aria-label="Görev adımları" style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column">${steps}</ol>`,
  );
  return `<div style="max-width:100%;margin:0 auto;padding:10px 14px 16px;display:flex;flex-direction:column;gap:12px">${parts.join('')}</div>`;
}

function footerView(app: App): string {
  const { ui, ws } = app;
  const task = ws.current;
  if (!task?.plan || ui.agentTab !== 'tasks') return '';
  const ex = ui.ex && !ui.ex.done ? ui.ex : null;
  const done = !!task.applied;
  if (done) {
    const stopped = !!task.conflict && !task.reverted;
    const proposed = task.verify.some((command) => command.state === 'proposed');
    const note =
      task.notice ||
      (task.reverted
        ? `${task.id} geri alındı. Sonraki bağımsız düzenlemeler korundu.`
        : stopped
          ? `${task.id} uygulandı. Geri alma çakışma nedeniyle durdu; canlı içerik korundu.`
          : `${task.id} uygulandı · ${task.applied?.changes.length ?? 0} dosya yazıldı.${proposed ? ' Doğrulama komutları onay bekliyor.' : ''}`);
    return `<div style="flex:none;border-top:1px solid var(--color-divider);padding:10px 14px 12px"><div style="max-width:100%;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span role="status" style="flex:1 1 100%;font-size:12px;text-wrap:pretty">${h(note)}</span>${ws.canRollback(task.id) ? btn('undo', 'Bu seti geri al', { v: task.id, f: 'undo', cls: 'btn btn-secondary', style: `padding:3px 10px;font-size:13px;box-shadow:${app.tgt(7) || ui.ex?.kind === 'conflict' ? RING : 'none'}` }) : ''}${btn('new-task', 'Yeni görev', { f: 'newtask', cls: 'btn btn-secondary', style: 'padding:3px 10px;font-size:13px' })}</div></div>`;
  }
  if (task.cancelled) return '';
  const finds = ws.findings(task);
  const stale = ws.stale(task);
  const canApprove = ws.canApprove(task);
  const canApply = ws.canApply(task);
  const reviewed = ws.reviewed(task);
  const large = ws.report(task).large && !finds.length && !ws.largeOk(task);
  const selGroups = ws.selGroups(task);
  const lease = task.approval ? ws.lease(task) : '';
  let note = task.notice;
  if (!note) {
    const drafts = ws.draftsInSel(task);
    note = task.approval
      ? drafts.length
        ? `Seçili dosyada kaydedilmemiş taslak var: ${drafts.map(name).join(', ')}. Önce kaydet ya da bırak.`
        : `Onay geçerli · ${lease} kaldı. Uygulama ayrı bir adım.`
      : finds.length
        ? 'Engelleyici bulgu giderilmeden onay verilemez.'
        : stale
          ? 'Kod plandan sonra değişti. Planı yenile.'
          : !ws.selChanges(task).length
            ? 'En az bir grup seç.'
            : !reviewed
              ? 'Onaydan önce seçili bir dosyanın diff’ini aç.'
              : large
                ? 'Büyük düzenleme: onaydan önce ayrı inceleme kararı ver.'
                : 'Diff incelendi. Onay 10 dakika geçerli olur.';
  }
  const hlApprove =
    (app.tgt(6) && !task.approval) ||
    (ex?.kind === 'expiry' && (ex.stage === 0 || (ex.stage === 2 && reviewed)))
      ? RING
      : 'none';
  const approveLabel = task.approval
    ? `Onaylandı · ${lease}`
    : task.expired
      ? 'Yeniden onayla'
      : selGroups.length > 1
        ? 'Seçili grupları onayla'
        : 'Seçili grubu onayla';
  return `<div style="flex:none;border-top:1px solid var(--color-divider);padding:10px 14px"><div style="max-width:100%;margin:0 auto;display:flex;flex-direction:column;gap:8px">
${finds.length ? `<div style="border:1px solid var(--ide-warn);padding:8px 10px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:8px;align-items:center"><span style="background:var(--ide-warn);color:var(--color-bg);padding:0 6px;font-size:10.5px;letter-spacing:.08em">ENGEL</span><b>Onay kapalı · ${finds.length} bulgu</b></div><div style="display:flex;flex-wrap:wrap;gap:2px 8px">${finds.map((finding) => btn('diff-at', `<code style="font-family:var(--font-mono)">${h(finding.path)}${finding.line ? `:${finding.line}` : ''}</code>&nbsp;· ${h(RULE[finding.rule])}`, { v: finding.path, cls: 'btn btn-ghost', style: 'padding:0 3px;font-size:12px' })).join('')}</div>${btn('remove-blocked', 'Engelli adımı plandan çıkar', { cls: 'btn btn-secondary', disabled: task.plan.problems.length > 0, style: `align-self:flex-start;padding:3px 9px;font-size:13px;box-shadow:${app.tgt(5) ? RING : 'none'}` })}</div>` : ''}
${large ? `<div style="border:1px solid var(--ide-warn);padding:8px 10px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:8px;align-items:center"><span style="border:1px solid var(--ide-warn);color:var(--ide-warn);padding:0 6px;font-size:10.5px;letter-spacing:.08em">ZORUNLU</span><b>Büyük düzenleme · ayrı inceleme kararı</b></div>${btn('review-large', 'Büyük düzenlemeyi inceledim', { cls: 'btn btn-secondary', disabled: !ws.canReviewLarge(task), style: 'align-self:flex-start;padding:3px 9px;font-size:13px' })}</div>` : ''}
${stale ? `<div style="border:1px solid var(--ide-warn);padding:8px 10px;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span style="flex:1 1 160px;font-size:12px">Plan güncelliğini yitirdi: kod plandan sonra değişti.</span>${btn('refresh-plan', 'Planı yenile', { cls: 'btn btn-secondary', style: 'padding:3px 9px;font-size:13px' })}</div>` : ''}
<p role="status" style="margin:0;font-size:12px;color:var(--color-neutral-800);text-wrap:pretty">${h(note)}</p>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${btn('approve', approveLabel, { f: 'approve', keys: 'Control+Enter', cls: canApprove && !task.approval ? 'btn btn-primary' : 'btn btn-secondary', disabled: !!task.approval || !canApprove, style: `padding:6px 8px;font-size:13.5px;box-shadow:${hlApprove}` })}${btn('apply', 'Onaylı yamayı uygula', { f: 'apply', keys: 'Control+Shift+Enter', cls: canApply ? 'btn btn-primary' : 'btn btn-secondary', disabled: !canApply, style: `padding:6px 8px;font-size:13.5px;box-shadow:${app.tgt(6) && task.approval ? RING : 'none'}` })}</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-size:11.5px;color:var(--color-neutral-700)">${btn('cancel-task', 'Görevi iptal et', { cls: 'btn btn-ghost', style: 'padding:1px 4px;font-size:12px' })}<span style="margin-left:auto">Ctrl Enter onaylar · Ctrl Shift Enter uygular</span></div>
</div></div>`;
}

const QA_SUGGEST = [
  'AuthSession nerede kullanılıyor?',
  'Bu dosya ne yapıyor?',
  'Neden tip hatası var?',
  'Hangi testler kalıyor?',
];
function askView(app: App): string {
  const { ui } = app;
  return `<div style="padding:10px 14px 16px;display:flex;flex-direction:column;gap:12px"><p style="margin:0;font-size:12px;color:var(--color-neutral-700)">Soru-cevap modu · Ajan kodu okur ve açıklar; dosyalar değişmez.</p>${ui.qa.length ? '' : `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:4px">${QA_SUGGEST.map((question, index) => btn('qa-suggest', question, { v: index, cls: 'btn btn-ghost', style: 'padding:1px 4px;font-size:12.5px' })).join('')}</div>`}${ui.qa.map((entry) => `<div style="display:flex;flex-direction:column;gap:6px"><div style="align-self:flex-end;max-width:88%;padding:6px 10px;border:1px solid var(--color-divider);background:var(--color-surface);font-size:13px">${h(entry.q)}</div><div class="blueprint" style="position:relative;display:flex;flex-direction:column;gap:6px;padding:8px 10px;border:1px solid var(--color-divider)">${corners()}<span style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent-800)">Ajan</span>${entry.paras.map((para) => `<p style="margin:0;font-size:13px;text-wrap:pretty">${h(para)}</p>`).join('')}${entry.refs.length ? `<div style="display:flex;flex-wrap:wrap;gap:4px">${entry.refs.map((ref) => `<button type="button" data-act="open-at" data-v="${h(ref.path)}" data-w="${ref.line},1,0" class="hv-bd" style="border:1px solid var(--color-divider);background:transparent;color:var(--color-accent-800);font-family:var(--font-mono);font-size:11.5px;padding:1px 6px;cursor:pointer">${h(ref.label)}</button>`).join('')}</div>` : ''}</div></div>`).join('')}</div>`;
}

function timeView(app: App): string {
  const { ws } = app;
  const exConflict = app.ui.ex?.kind === 'conflict' && !app.ui.ex.done;
  const items: string[] = [];
  const item = (
    id: string,
    status: string,
    line: string,
    color: string,
    fill: string,
    text: string,
    rest: string,
  ) =>
    `<li style="display:grid;grid-template-columns:16px minmax(0,1fr);gap:10px"><span aria-hidden="true" style="display:flex;flex-direction:column;align-items:center"><span style="flex:none;width:11px;height:11px;margin-top:4px;border:1px ${line} ${color};background:${fill}"></span><span style="flex:1;width:1px;margin-top:3px;background:var(--color-divider)"></span></span><div style="min-width:0;display:flex;flex-direction:column;gap:4px;padding-bottom:14px"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px"><code style="font-family:var(--font-mono);font-size:12px">${h(id)}</code><span style="font-size:11px;line-height:15px;padding:0 5px;border:1px ${line} ${color};color:${color}">${h(status)}</span></div><div style="font-size:12.5px">${h(text)}</div>${rest}</div></li>`;
  for (const commit of ws.git.commits.slice(1).reverse())
    items.push(
      item(
        commit.hash,
        `Commit · ${commit.files.length} dosya`,
        'solid',
        'var(--color-neutral-800)',
        'transparent',
        commit.msg,
        `<div style="display:flex;flex-wrap:wrap;gap:6px">${btn('cmd', 'Kaynak denetimi', { v: 'viewScm', cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' })}</div>`,
      ),
    );
  for (const task of ws.tasks.slice().reverse()) {
    const conflict = !!task.conflict && !task.reverted;
    const applied = !!task.applied;
    const status = conflict
      ? 'Geri alma durdu'
      : task.reverted
        ? 'Geri alındı'
        : applied
          ? 'Uygulandı'
          : task.cancelled
            ? 'İptal edildi'
            : 'Önerildi';
    const color = conflict
      ? 'var(--ide-warn)'
      : applied && !task.reverted
        ? 'var(--color-accent)'
        : 'var(--color-neutral-600)';
    const canUndo = applied && !task.reverted;
    const allowed = ws.canRollback(task.id);
    const frames = task.frames.length
      ? `<div style="display:flex;flex-direction:column;gap:1px">${task.frames.map((frame, index) => `<button type="button" data-act="snap" data-v="${task.id}" data-w="${index}" title="Bu adımdaki kodu görüntüle" class="hv-frame" style="display:grid;grid-template-columns:22px minmax(0,1fr);gap:6px;border:0;background:transparent;color:var(--color-neutral-800);font:inherit;font-size:12px;text-align:left;padding:1px 2px;cursor:pointer"><span style="font-family:var(--font-mono);font-size:11px;color:var(--color-neutral-700)">${String(index + 1).padStart(2, '0')}</span><span>${h(`${app.mile(frame.stage)}${frame.stage === 'plan' && frame.rev ? ` v${frame.rev}` : ''} · ${frame.detail}`)}</span></button>`).join('')}</div>`
      : '';
    const buttons = `<div style="display:flex;flex-wrap:wrap;gap:6px">${btn('snap-view', 'Görüntüle', { v: task.id, cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' })}${canUndo ? btn('undo', 'Bu seti geri al', { v: task.id, cls: 'btn btn-secondary', disabled: !allowed, style: `padding:1px 8px;font-size:12px;box-shadow:${(app.tgt(7) || exConflict) && allowed ? RING : 'none'}` }) : ''}${conflict ? btn('show-conflict', 'Çakışma ayrıntısı', { v: task.id, cls: 'btn btn-ghost', style: 'padding:1px 4px;font-size:12px' }) : ''}</div>`;
    items.push(
      item(
        task.id,
        status,
        applied || task.cancelled ? 'solid' : 'dashed',
        color,
        applied && !task.reverted ? 'var(--color-accent)' : 'transparent',
        `${task.origin === 'inline' ? 'Satır içi · ' : ''}${task.text}`,
        frames +
          buttons +
          (canUndo && !allowed
            ? '<div style="font-size:11px;color:var(--color-neutral-700)">Geri alma penceresi dışında (son 10 set)</div>'
            : ''),
      ),
    );
  }
  items.push(
    item(
      'Başlangıç',
      'İlk sürüm',
      'solid',
      'var(--color-neutral-600)',
      'var(--color-neutral-600)',
      'Projenin ilk dosya içerikleri.',
      `<div style="display:flex;flex-wrap:wrap;gap:6px">${btn('snap', 'Görüntüle', { v: 'initial', w: 0, cls: 'btn btn-secondary', style: 'padding:1px 8px;font-size:12px' })}</div>`,
    ),
  );
  return `<div style="padding:12px 14px 16px"><ol aria-label="Zaman çizelgesi" style="list-style:none;margin:0;padding:0">${items.join('')}</ol></div>`;
}

export function agentView(app: App): string {
  const { ui, ws, L } = app;
  const display = L.narrow
    ? ui.drawer === 'agent'
      ? 'flex'
      : 'none'
    : ui.agentOpen
      ? 'flex'
      : 'none';
  const openCount = ws.tasks.filter((task) => !task.applied && !task.cancelled).length;
  const tabs = (
    [
      ['tasks', 'Görevler', openCount],
      ['ask', 'Sor', 0],
      ['time', 'Zaman', 0],
    ] as const
  )
    .map(([id, label, count]) => {
      const on = ui.agentTab === id;
      return `<button type="button" role="tab" aria-selected="${on}" data-act="atab" data-v="${id}" style="display:flex;align-items:center;gap:6px;padding:0 10px;border:0;background:transparent;color:${on ? 'var(--color-text)' : 'var(--color-neutral-700)'};font:inherit;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;box-shadow:${on ? 'inset 0 -2px 0 var(--color-accent)' : 'none'}">${label}${count > 0 ? `<span style="font-size:10.5px;letter-spacing:0;line-height:15px;padding:0 5px;border:1px solid var(--color-divider)">${count}</span>` : ''}</button>`;
    })
    .join('');
  const body =
    display === 'none'
      ? ''
      : app.local
        ? localAgentView(app)
        : ui.agentTab === 'tasks'
          ? tasksView(app)
          : ui.agentTab === 'ask'
            ? askView(app)
            : timeView(app);
  const ask =
    ui.ask?.slot === 'agent'
      ? `<div role="alertdialog" aria-label="Onay gerekiyor" style="flex:none;display:flex;flex-direction:column;gap:8px;padding:10px 14px;border-bottom:1px solid var(--color-neutral-500);background:var(--color-surface)"><span>${h(ui.ask.text)}</span><div style="display:flex;flex-wrap:wrap;gap:8px">${ui.ask.opts.map((option, index) => btn('ask-opt', h(option.label), { v: index, f: index === 0 ? 'ask-first' : undefined, cls: option.primary ? 'btn btn-primary' : 'btn btn-secondary', style: 'padding:3px 10px;font-size:13px' })).join('')}</div></div>`
      : '';
  const askInput =
    ui.agentTab === 'ask' && display !== 'none' && !app.local
      ? `<div style="flex:none;border-top:1px solid var(--color-divider);padding:10px 14px;display:flex;gap:6px"><textarea data-f="ask" data-in="qa" class="input" aria-label="Kod hakkında soru" placeholder="Kod hakkında sor · Enter gönderir" style="flex:1;min-height:40px;font-size:13px">${h(ui.qaText)}</textarea>${btn('qa-send', 'Sor', { cls: 'btn btn-primary', disabled: !ui.qaText.trim(), style: 'align-self:flex-end;padding:4px 12px;font-size:13px' })}</div>`
      : '';
  return `<aside data-region="agent" id="agent-panel" aria-label="Ajan" style="display:${display};flex-direction:column;min-width:0;min-height:0;background:var(--ide-panel);border-left:1px solid var(--color-divider);position:${L.narrow ? 'absolute' : 'relative'};top:0;bottom:0;right:0;width:${L.narrow ? 'min(400px, 94%)' : 'auto'};z-index:8;box-shadow:${L.narrow ? 'var(--shadow-lg)' : 'none'}">
<div style="height:32px;flex:none;display:flex;align-items:stretch;padding:0 4px;border-bottom:1px solid var(--color-divider)">${app.local ? '<h2 style="margin:0;align-self:center;padding:0 10px;font-family:var(--font-body);font-size:11.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase">Ajan</h2>' : `<div role="tablist" aria-label="Ajan görünümü" style="display:flex;align-items:stretch">${tabs}</div>`}${L.narrow ? btn('close-drawer', x(14), { cls: 'btn btn-ghost', label: 'Ajan panelini kapat', style: 'margin-left:auto;align-self:center;width:26px;height:24px;padding:0;color:var(--color-text)' }) : ''}</div>
${ask}<div data-scroll="agent-${ui.agentTab}" style="flex:1;min-height:0;overflow:auto">${body}</div>${display === 'none' || app.local ? '' : footerView(app)}${askInput}
</aside>`;
}
