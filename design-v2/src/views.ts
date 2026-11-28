import { milestoneLabels, type UndoConflict } from '../../design-prototype/src/history';
import { escapeHtml as h, fileName, icon, type Icon } from '../../design-prototype/src/markup';
import type { Change } from '../../design-prototype/src/plan';
import { WORKSET_LIMIT } from '../../design-prototype/src/project';
import { changeDiff, remaining, type DiffMode } from '../../design-prototype/src/review';
import { redactSecrets } from '../../design-prototype/src/safety';
import type { WorkspaceState } from '../../design-prototype/src/state';
import type { FirstTaskTutorial } from '../../design-prototype/src/tutorial';

interface ButtonOptions {
  value?: string;
  glyph?: Icon;
  tone?: 'primary' | 'danger' | 'quiet';
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
}

export function button(action: string, label: string, options: ButtonOptions = {}): string {
  const { value, glyph, tone, disabled, pressed, className } = options;
  return `<button type="button" class="v2-button${tone ? ' is-' + tone : ''}${className ? ' ' + className : ''}" data-act="${action}"${value === undefined ? '' : ` data-value="${h(value)}"`}${disabled ? ' disabled' : ''}${pressed === undefined ? '' : ` aria-pressed="${String(pressed)}"`}>${glyph ? icon(glyph, 15) : ''}<span>${h(label)}</span></button>`;
}

export function iconButton(action: string, label: string, glyph: Icon, value?: string): string {
  return `<button class="v2-icon-button" type="button" data-act="${action}"${value === undefined ? '' : ` data-value="${h(value)}"`} aria-label="${h(label)}" title="${h(label)}">${icon(glyph, 15)}</button>`;
}

export function welcome(): string {
  return `<section class="v2-welcome">
    <div class="v2-welcome-copy">
      <p class="v2-kicker">${icon('flask', 16)} Deneme projesi · Bellek içi</p>
      <h1>Bir değişikliği<br />uygulamadan önce gör.</h1>
      <p>Örnek bir TypeScript projesini aç. Deneme ajanının planını incele, yapacağı değişiklikleri onayla ve sonucu geri al.</p>
      <div class="v2-actions">
        ${button('start-tutorial', 'İlk Göreve başla', { tone: 'primary', glyph: 'arrow' })}
        ${button('open-practice', 'Deneme projesini aç', { glyph: 'folder' })}
      </div>
    </div>
    <div class="v2-welcome-preview" aria-label="Örnek görev önizlemesi">
      <div class="v2-preview-top">${icon('folder', 16)} auth-lab <span>Örnek çalışma alanı</span></div>
      <div class="v2-preview-file">${icon('code', 15)} session.ts <span>Önerilen diff</span></div>
      <pre class="v2-preview-code"><code><span><i>1</i> <b>export interface</b> AuthSession {</span>
<span><i>2</i>   userId: <em>string</em>;</span>
<span><i>3</i>   token: <em>string</em>;</span>
<span class="is-add"><i>+</i>   expiresAt: <em>Date</em>;</span>
<span><i>5</i> }</span></code></pre>
      <div class="v2-preview-foot">${icon('shield', 15)} Değişiklik uygulanmadan önce onay gerekir.</div>
    </div>
  </section>`;
}

export function fileTree(
  paths: readonly string[],
  active: string,
  dirty: (path: string) => boolean,
  collapsed: ReadonlySet<string>,
): string {
  const folders = new Map<string, string[]>();
  for (const path of paths.toSorted()) {
    const segments = path.split('/');
    for (let depth = 0; depth < segments.length; depth++) {
      const parent = segments.slice(0, depth).join('/');
      const child = segments.slice(0, depth + 1).join('/');
      const children = folders.get(parent) ?? [];
      if (!children.includes(child)) folders.set(parent, [...children, child]);
    }
  }
  function level(parent: string): string {
    return `<ul class="v2-file-tree">${(folders.get(parent) ?? [])
      .map((path) => {
        if (folders.has(path)) {
          const open = !collapsed.has(path);
          return `<li><button type="button" class="v2-file" data-act="folder" data-value="${h(path)}" aria-expanded="${String(open)}">${icon(open ? 'chevron' : 'right', 12)}${icon('folder', 14)}<span>${h(fileName(path))}</span></button>${open ? level(path) : ''}</li>`;
        }
        return `<li><button type="button" class="v2-file" data-act="open-file" data-value="${h(path)}" aria-label="${h(fileName(path))}"${path === active ? ' aria-current="true"' : ''} title="${h(path)}">${icon('file', 14)}<span>${h(fileName(path))}</span>${dirty(path) ? '<small>Kaydedilmedi</small>' : ''}</button></li>`;
      })
      .join('')}</ul>`;
  }
  return level('');
}

export function tabs(
  files: readonly string[],
  path: string,
  diffTab: { readonly open: boolean; readonly active: boolean },
  dirty: (path: string) => boolean,
  snapshot: boolean,
): string {
  const editors = files
    .map(
      (file) => `<div class="v2-tab-wrap">
      ${button('select-tab', fileName(file), { className: 'v2-tab', glyph: 'code', value: file, pressed: !diffTab.active && file === path })}
      <span data-dirty-tab="${h(file)}"${dirty(file) ? '' : ' hidden'} class="v2-tab-dirty">Kaydedilmedi</span>
      ${iconButton('close-file', `${fileName(file)} sekmesini kapat`, 'close', file)}
    </div>`,
    )
    .join('');
  return `${editors}${diffTab.open ? `<div class="v2-tab-wrap">${button('focus-diff', 'Diff', { className: 'v2-tab', glyph: 'diff', pressed: diffTab.active })}${iconButton('close-diff', 'Diff’i kapat', 'close')}</div>` : ''}
    <span class="v2-tab-count" data-testid="v2-tab-count" aria-label="Açık dosya sayısı">${files.length} / ${WORKSET_LIMIT}</span>
    ${snapshot ? '' : button('save', 'Kaydet', { glyph: 'check', tone: 'quiet', disabled: !path || !dirty(path) })}`;
}

interface TaskView {
  state: WorkspaceState;
  dirty: boolean;
  request: string;
  diffPath: string;
  composing: boolean;
  tutorialAllowsApply: boolean;
  tutorialAllowsUndo: boolean;
}

const findingLabel = {
  protected: 'Korumalı dosya',
  secret: 'Maskelenen anahtar örneği',
  boundary: 'Çalışma alanı dışı',
  anchor: 'Beklenen kod bulunamadı',
};

export function taskPanel({
  state,
  dirty,
  request,
  diffPath,
  composing,
  tutorialAllowsApply,
  tutorialAllowsUndo,
}: TaskView): string {
  const plan = state.plan;
  if (!plan || composing) {
    return `<form class="v2-composer" id="request-form">
      <label for="request">Ajan isteği</label>
      <textarea id="request" rows="4" required aria-describedby="request-error" placeholder="Örnek projede hangi değişikliği istiyorsun?">${h(request)}</textarea>
      <p id="request-error" role="alert"></p>
      <div class="v2-actions">${button('fill-request', 'Örnek isteği kullan', { tone: 'quiet' })}${button('fill-docs', 'Belgeleme örneği', { tone: 'quiet' })}</div>
      <button class="v2-button is-primary" type="submit">${icon('arrow', 15)} İsteği gönder</button>
    </form>`;
  }
  const current = state.currentSet;
  if (state.completed && current) {
    return `<section class="v2-section">
      <p class="v2-kicker">${icon('check', 15)} ${h(current.id)}</p>
      <h3>${current.reverted ? 'Set geri alındı' : 'Yama uygulandı'}</h3>
      <p>${h(current.request.text)}</p>
      <ul class="v2-list">${current.applied?.changes.map((change) => `<li><code>${h(change.path)}</code></li>`).join('') ?? ''}</ul>
      <div class="v2-actions">${button('snapshot', 'Seti görüntüle', { value: current.id, glyph: 'history' })}
        ${state.canRollback(current.id) ? button('undo', 'Bu seti geri al', { value: current.id, glyph: 'back', disabled: dirty || !tutorialAllowsUndo }) : ''}
        ${button('new-task', 'Yeni istek', { tone: 'primary', glyph: 'plus' })}</div>
      ${dirty ? '<p class="v2-muted">Geri almadan önce taslağı kaydet veya kapat.</p>' : ''}
      ${!tutorialAllowsUndo && !current.reverted ? '<p class="v2-muted">Geri alma için rehberdeki notu ekleyip kaydet.</p>' : ''}
    </section>`;
  }
  const report = state.security;
  const selected = state.selectedChanges;
  const changes = plan.groups.flatMap((group) => group.changes);
  const approved = state.approval !== null;
  const blocked = Boolean(report?.blocking.length);
  return `<section class="v2-section">
    <div class="v2-section-head"><h3>Plan</h3><code>${h(plan.request.id)} · v${plan.revision}</code></div>
    <p>${h(plan.request.text)}</p>
    <details class="v2-card"><summary>Bağlam kaynakları (${plan.sources.length})</summary>
      <ul class="v2-list">${plan.sources.map((source, index) => `<li>${button('source', `${fileName(source.path)} · ${source.from}–${source.to}`, { value: String(index), glyph: 'code', tone: 'quiet' })}<small>${h(source.reason)}</small></li>`).join('')}</ul>
    </details>
    <fieldset class="v2-list v2-groups"><legend>Değişiklik grupları</legend>
      ${plan.groups.map((group) => `<label class="v2-card v2-group"><input type="checkbox" data-act="group" data-value="${h(group.id)}"${state.isSelected(group.id) ? ' checked' : ''}><span><strong>${h(group.title)}</strong><small>${group.changes.length} dosya${group.linked ? ' · Birlikte uygulanır' : ''}</small></span></label>`).join('')}
    </fieldset>
    ${button('review', 'Diff’i aç', { glyph: 'diff', tone: blocked ? 'quiet' : 'primary', disabled: !changes.length })}
    ${diffPath ? `<ul class="v2-list v2-diff-files">${changes.map((change) => `<li>${button('review-file', fileName(change.path), { value: change.path, glyph: 'code', tone: 'quiet', pressed: change.path === diffPath })}</li>`).join('')}</ul>` : ''}
  </section>
  <section class="v2-section">
    <div class="v2-section-head"><h3>Kontroller</h3><span>${report?.files ?? 0} dosya</span></div>
    ${
      blocked
        ? `<div class="v2-alert is-warning"><strong>${icon('shield', 16)} Uygulama engellendi</strong><ul class="v2-list">${report?.blocking.map((finding) => `<li class="v2-finding"><strong>${findingLabel[finding.rule]}</strong> <code>${h(finding.path)}${finding.line ? `:${finding.line}` : ''}</code></li>`).join('') ?? ''}</ul></div>${button('clean-plan', 'Engelli adımı plandan çıkar', { tone: 'primary', glyph: 'arrow', disabled: dirty })}`
        : `<p class="v2-check">${icon('shield', 16)} ${report?.large ? 'Büyük düzenleme için ayrı inceleme gerekir.' : 'Yazma kontrolleri temiz.'}</p>`
    }
    ${report?.large && !state.largeReviewed ? button('large-review', 'Büyük düzenlemeyi inceledim', { glyph: 'check', disabled: dirty || !state.canReviewLarge }) : ''}
    ${state.planStale ? button('refresh-plan', 'Planı güncelle', { glyph: 'history', disabled: dirty }) : ''}
    ${state.approvalNotice ? `<p class="v2-alert is-warning">${h(state.approvalNotice)}</p>` : ''}
    ${dirty ? '<p class="v2-muted">Devam etmeden önce kaydedilmemiş dosyaları kaydet veya kapat.</p>' : ''}
  </section>
  <section class="v2-section">
    <div class="v2-section-head"><h3>Onay ve uygulama</h3>${state.approval ? `<code data-approval-clock>${remaining(state.approval.expiresAt)}</code>` : ''}</div>
    <p class="v2-muted">${approved ? 'Onay verildi. Yama, uygulamayı seçtiğinde yazılır.' : `${selected.length} dosya seçili. Onay, incelenen plan ve seçim için 10 dakika geçerlidir.`}</p>
    <div class="v2-actions">
      ${button('approve', 'Seçimi onayla', { glyph: 'check', tone: approved ? 'quiet' : 'primary', disabled: approved || dirty || !state.canApprove })}
      ${button('apply', 'Onaylı yamayı uygula', { glyph: 'arrow', tone: 'primary', disabled: dirty || !tutorialAllowsApply || !state.canApply() })}
      ${approved ? button('expire', 'Süre dolumunu göster', { glyph: 'clock', tone: 'quiet' }) : ''}
      ${button('cancel-task', 'Görevi iptal et', { tone: 'quiet' })}
    </div>
  </section>`;
}

export function renderDiff(
  change: Change,
  mode: DiffMode,
  revision: number,
  stale: boolean,
): string {
  return `<div class="v2-diff-head">
      <div><p class="v2-kicker">Önerilen değişiklik · Plan v${revision}</p><h2>${h(change.path)}</h2><p>${h(change.reason)}</p></div>
      <div class="v2-actions" role="group" aria-label="Diff görünümü">${button('diff-mode', 'Birleşik', { value: 'unified', pressed: mode === 'unified' })}${button('diff-mode', 'Yan yana', { value: 'split', pressed: mode === 'split' })}</div>
    </div>${stale ? '<p class="v2-alert is-warning">Bu diff önceki dosya sürümüne ait. Devam etmek için planı güncelle.</p>' : ''}${changeDiff(change, mode)}`;
}

export function historyPanel(state: WorkspaceState, dirty: boolean): string {
  return `${button('snapshot', 'Başlangıç kodunu görüntüle', { value: 'initial', glyph: 'eye', tone: 'quiet' })}
    <ol class="v2-timeline">${state.history
      .toReversed()
      .map((set) => {
        const last = set.frames.at(-1);
        return `<li class="v2-card"><code>${h(set.id)}</code><h3>${h(set.request.text)}</h3>
        <p>${last ? milestoneLabels[last.stage] : ''}</p>
        <div class="v2-actions">${button('snapshot', 'Görüntüle', { value: set.id, glyph: 'eye', tone: 'quiet' })}
          ${set.applied && !set.reverted ? button('undo', 'Bu seti geri al', { value: set.id, glyph: 'back', disabled: dirty || !state.canRollback(set.id) }) : ''}</div>
        ${set.applied && !set.reverted && !state.canRollback(set.id) ? '<small>Son 10 uygulanmış setin dışında.</small>' : ''}
      </li>`;
      })
      .join(
        '',
      )}</ol>${state.history.length ? '' : '<p class="v2-muted">Henüz kaydedilmiş görev yok.</p>'}`;
}

export function tutorialCard(tutorial: FirstTaskTutorial): string {
  if (tutorial.phase === 'idle') return '';
  if (tutorial.phase === 'paused')
    return `<section class="v2-tutorial"><h3>Rehber duraklatıldı</h3>${button('resume-tutorial', 'Rehbere dön', { glyph: 'arrow' })}</section>`;
  if (tutorial.phase === 'finished')
    return `<section class="v2-tutorial"><h3>İlk Görev tamamlandı</h3><div class="v2-actions">${button('start-tutorial', 'Baştan başla')}${button('start-tutorial', 'İpucu olmadan dene', { value: 'no-hints' })}</div></section>`;
  const step = tutorial.current;
  return `<section class="v2-tutorial">
    <p class="v2-kicker">İlk Görev · ${tutorial.index + 1} / 8</p>
    <h3>${h(step.title)}</h3><p>${h(tutorial.completed ? step.feedback : step.action)}</p>
    ${!tutorial.completed && step.example ? `<code>${h(step.example)}</code>` : ''}
    ${tutorial.hints && !tutorial.completed ? `<p class="v2-muted">${h(tutorial.index === 0 ? 'Gezginde src/auth/session.ts dosyasını aç.' : step.hint)}</p>` : ''}
    ${tutorial.why ? `<p>${h(step.why)}</p>` : ''}
    <div class="v2-actions">${tutorial.completed ? button('tutorial-next', tutorial.index === 7 ? 'Bitir' : 'Sonraki adım', { tone: 'primary', glyph: 'arrow' }) : ''}
      ${button('tutorial-why', 'Neden?', { tone: 'quiet', pressed: tutorial.why })}
      ${button('tutorial-hints', 'İpuçları', { tone: 'quiet', pressed: tutorial.hints })}
      ${button('pause-tutorial', 'Duraklat', { tone: 'quiet' })}</div>
  </section>`;
}

export function conflictPanel(conflicts: readonly UndoConflict[]): string {
  return `<section class="v2-section v2-conflicts" aria-label="Geri alma çakışmaları">
    <div class="v2-alert is-danger"><strong>Geri alma durdu</strong><p>Sonraki bir düzenleme aynı satırları değiştirdi. Çalışma alanı korundu.</p></div>
    ${conflicts
      .map(
        (conflict, index) => `<div class="v2-card">
      <h3><code>${h(conflict.path)}:${conflict.line}</code></h3>
      <div class="v2-conflict-columns"><section><h4>Uygulanan</h4><pre>${h(conflict.expected.map(redactSecrets).join('\n'))}</pre></section>
        <section><h4>Canlı düzenleme</h4><pre>${h(conflict.current.map(redactSecrets).join('\n'))}</pre></section></div>
      ${button('conflict-file', 'Canlı dosyada aç', { value: String(index), glyph: 'code' })}
    </div>`,
      )
      .join('')}
  </section>`;
}
