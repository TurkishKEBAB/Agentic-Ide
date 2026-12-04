import { name, paths, type Task } from './engine';
import { btn, corners, h } from './html';
import type { App } from './main';

/** Vizyon katmanı: MVP dışı dört örnek özellik, ayrı bir sekmede. */
export type VisionCard = 'tests' | 'verifier' | 'note' | 'risk';

export interface VisionState {
  card: VisionCard | null;
  high: boolean;
  checked: string[];
  confirmed: boolean;
}

export const freshVision = (): VisionState => ({
  card: null,
  high: false,
  checked: [],
  confirmed: false,
});

export const RISK_FILES = [paths.session, paths.login, paths.middleware];

const CARDS: { id: VisionCard; kicker: string; title: string; desc: string; action: string }[] = [
  {
    id: 'tests',
    kicker: 'Kanıt',
    title: 'Test kanıtı',
    desc: 'Uygulanan setin test sonuçları, kanıt olarak aynı kayda eklenir.',
    action: 'Test sonuçlarını aç',
  },
  {
    id: 'verifier',
    kicker: 'Doğrulama',
    title: 'İkinci ajan',
    desc: 'Bağımsız bir doğrulayıcı, dosyalar arası tutarlılığı inceler.',
    action: 'Görüşü aç',
  },
  {
    id: 'note',
    kicker: 'Not',
    title: 'Proaktif not',
    desc: 'Sessiz bir not var. Açtığında bir takip isteği hazırlayabilirsin.',
    action: 'Notu aç',
  },
  {
    id: 'risk',
    kicker: 'Onay',
    title: 'Riske göre onay',
    desc: 'Risk arttığında, açık onaydan önce dosya dosya inceleme yapılır.',
    action: 'İki yolu karşılaştır',
  },
];

const BADGE =
  '<span style="flex:none;font-size:10.5px;line-height:15px;letter-spacing:.06em;padding:0 5px;border:1px dashed var(--color-accent);color:var(--color-accent-800);white-space:nowrap">Vizyon · MVP dışı</span>';

/** Geri alınmamış son uygulamanın "uygulandı" görüntüsü ve üç sentetik kontrol. */
export function visionEvidence(app: App): {
  task: Task | null;
  checks: [string, boolean][];
} {
  const task =
    app.ws.tasks
      .slice()
      .reverse()
      .find((entry) => entry.applied && !entry.reverted) ?? null;
  const files = task?.frames.findLast((frame) => frame.stage === 'applied')?.files;
  if (!task || !files) return { task: null, checks: [] };
  return {
    task,
    checks: [
      ['Oturum tipi bitiş tarihini içeriyor', /expiresAt:\s*Date/.test(files[paths.session] ?? '')],
      [
        'Giriş bitiş tarihini üretiyor',
        (files[paths.login] ?? '').includes('new Date(Date.now() + SESSION_TTL_MS)'),
      ],
      [
        'Ara katman süresi dolan oturumu reddediyor',
        (files[paths.middleware] ?? '').includes('expiresAt.getTime() > Date.now()'),
      ],
    ],
  };
}

function result(title: string, sub: string, tone = 'var(--color-accent)'): string {
  return `<div style="display:flex;flex-direction:column;gap:2px;padding:8px 10px;border:1px solid ${tone};background:var(--color-surface)"><b style="font-family:var(--font-heading);font-size:16px;font-weight:600;line-height:1.2">${title}</b><span style="font-size:12px;color:var(--color-neutral-800);text-wrap:pretty">${sub}</span></div>`;
}

function detail(app: App, card: VisionCard): string {
  const vision = app.ui.vision;
  const evidence = visionEvidence(app);
  if (card === 'tests') {
    if (!evidence.task)
      return `<p style="margin:0;color:var(--color-neutral-800)">Kanıt kartı bir set uygulandığında açılır.</p>`;
    const passed = evidence.checks.filter(([, ok]) => ok).length;
    return `${result(`${passed}/${evidence.checks.length} kontrol geçti`, `Sentetik test kanıtı · ${h(evidence.task.id)} uygulama görüntüsü`)}<ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column">${evidence.checks
      .map(
        ([label, ok]) =>
          `<li style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:7px 2px;border-top:1px solid var(--color-divider)"><span aria-hidden="true" style="width:16px;height:16px;display:grid;place-items:center;border:1px solid ${ok ? 'var(--ide-ok)' : 'var(--ide-warn)'};color:${ok ? 'var(--ide-ok)' : 'var(--ide-warn)'};font-size:11px;line-height:1">${ok ? '✓' : '!'}</span><span>${label}</span><b style="font-size:12px;color:${ok ? 'var(--ide-ok)' : 'var(--ide-warn)'}">${ok ? 'Geçti' : 'Eksik'}</b></li>`,
      )
      .join('')}</ul>`;
  }
  if (card === 'verifier')
    return `${result(evidence.task ? 'Bağlı grup bütünlüğü incelendi' : 'Örnek doğrulayıcı görüşü', 'Bağımsız doğrulayıcı · Simüle edilmiş değerlendirme')}<p style="margin:0;max-width:62ch;text-wrap:pretty">Arayüzdeki bitiş tarihi, girişte üretilen değer ve ara katmandaki karşılaştırma aynı sözleşmeyi izliyor. Doğrulayıcı eşitlik sınırının testte açıkça belirtilmesini öneriyor.</p>`;
  if (card === 'note')
    return `${result('Süre sabitinin amacını belgele', `Oturum süresinin kaynağı <code style="font-family:var(--font-mono)">${h(paths.token)}</code> dosyasında. Kısa bir yorum, bu sabitin giriş sırasında kullanıldığını görünür kılar.`)}<div>${btn('vision-note', 'Ajan isteğini hazırla', { cls: 'btn btn-primary', style: 'padding:4px 12px;font-size:13px' })}</div>`;
  const all = vision.checked.length === RISK_FILES.length;
  return `<div class="seg" role="radiogroup" aria-label="Örnek risk seviyesi" style="align-self:flex-start">${(
    [
      ['low', 'Düşük risk', !vision.high],
      ['high', 'Yüksek risk', vision.high],
    ] as const
  )
    .map(
      ([value, label, on]) =>
        `<label class="seg-opt" style="padding:2px 10px;font-size:12.5px"><input type="radio" name="vision-risk" data-act="vision-risk" data-v="${value}"${on ? ' checked' : ''}><span>${label}</span></label>`,
    )
    .join(
      '',
    )}</div><p style="margin:0;max-width:62ch;text-wrap:pretty">${vision.high ? 'Her dosyanın inceleme kararını işaretle, sonra bağlı gruba tek bir açık onay ver.' : 'Küçük değişiklik için tek bir açık onay yeterli.'}</p>${
    vision.high
      ? `<div role="group" aria-label="Dosya incelemeleri" style="display:flex;flex-direction:column">${RISK_FILES.map(
          (path) =>
            `<label style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 2px;border-top:1px solid var(--color-divider);cursor:pointer"><input type="checkbox" data-act="vision-risk-file" data-v="${h(path)}"${vision.checked.includes(path) ? ' checked' : ''} style="margin:0;width:15px;height:15px;accent-color:var(--color-accent)"><code style="font-family:var(--font-mono);font-size:12px">${h(path)}</code><span style="font-size:12px;color:var(--color-neutral-700)">İncelendi</span></label>`,
        ).join('')}</div>`
      : ''
  }${vision.confirmed ? result('Örnek onay kaydedildi', 'Bu karar vizyon gösterimine aittir; çalışma alanına yazılmaz.', 'var(--ide-ok)') : ''}<div>${btn('vision-approve', 'Örnek onay ver', { cls: 'btn btn-primary', disabled: vision.confirmed || (vision.high && !all), style: 'padding:4px 12px;font-size:13px' })}</div>`;
}

/** Vizyon sekmesi: dört kart ve seçili kartın ayrıntısı. */
export function visionView(app: App): string {
  const vision = app.ui.vision;
  const evidence = visionEvidence(app);
  const intro = evidence.task
    ? `Kanıt kaynağı: <code style="font-family:var(--font-mono)">${h(evidence.task.id)}</code> · ${h(evidence.task.applied?.changes.map((change) => name(change.path)).join(', ') ?? '')}`
    : 'Dört örnek özellik. Test kanıtı kartı bir set uygulandığında açılır.';
  const cards = CARDS.map((card) => {
    const on = vision.card === card.id;
    const disabled = card.id === 'tests' && !evidence.task;
    return `<article class="blueprint" style="position:relative;display:flex;flex-direction:column;gap:6px;padding:14px 14px 12px;border:1px solid ${on ? 'var(--color-accent)' : 'var(--color-divider)'};background:${on ? 'var(--color-accent-100)' : 'transparent'};min-height:150px">${corners()}<div style="display:flex;align-items:center;gap:8px"><span style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent-800)">${card.kicker}</span><span style="margin-left:auto">${BADGE}</span></div><h2 style="margin:0;font-family:var(--font-heading);font-size:18px;font-weight:600;line-height:1.15">${card.title}</h2><p style="margin:0;font-size:12.5px;color:var(--color-neutral-800);text-wrap:pretty">${card.desc}</p>${btn('vision-card', `${card.action}<span aria-hidden="true">→</span>`, { v: card.id, cls: on ? 'btn btn-primary' : 'btn btn-secondary', pressed: on, disabled, extra: 'aria-controls="vision-detail"', style: 'margin-top:auto;align-self:flex-start;display:inline-flex;gap:6px;padding:3px 10px;font-size:12.5px' })}</article>`;
  }).join('');
  const open = vision.card ? CARDS.find((card) => card.id === vision.card) : undefined;
  const panel = open
    ? `<section id="vision-detail" aria-label="${open.title}" style="display:flex;flex-direction:column;gap:10px;padding:14px 16px;border:1px solid var(--color-divider);border-top:2px solid var(--color-accent)"><div style="display:flex;align-items:center;gap:10px"><span style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent-800)">${open.kicker}</span><h2 style="margin:0;font-size:17px">${open.title}</h2>${btn('vision-back', 'Kapat', { cls: 'btn btn-ghost', style: 'margin-left:auto;padding:1px 6px;font-size:12px' })}</div>${detail(app, open.id)}</section>`
    : `<p id="vision-detail" style="margin:0;font-size:12.5px;color:var(--color-neutral-700)">Bir kart seç; ayrıntı burada açılır.</p>`;
  return `<div data-scroll="vision" style="flex:1;min-height:0;overflow:auto"><div style="max-width:880px;padding:22px 28px 36px;display:flex;flex-direction:column;gap:18px"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px 14px"><div style="flex:1 1 320px"><span style="font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--color-neutral-700)">08 · Kanıt</span><h1 style="margin:2px 0 0;font-size:28px;line-height:1.05">Vizyon katmanı</h1><p style="margin:6px 0 0;color:var(--color-neutral-800);text-wrap:pretty">${intro}</p></div>${BADGE}</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">${cards}</div>${panel}</div></div>`;
}
