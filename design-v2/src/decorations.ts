import { diffLines } from './core/patch';
import { paths, type Workspace } from './engine';
import type { Frame } from './monaco';

function runs(lines: number[]): [number, number][] {
  const result: [number, number][] = [];
  for (const line of [...new Set(lines)].sort((a, b) => a - b)) {
    const last = result.at(-1);
    if (last?.[1] === line - 1) last[1] = line;
    else result.push([line, line]);
  }
  return result;
}

/** Editördeki “Önerildi” ve “Uygulandı” çerçeveleri (1 tabanlı satırlar). */
export function editorFrames(ws: Workspace, path: string, text: string): Frame[] {
  if (path === paths.env) return [];
  const frames: Frame[] = [];
  const task = ws.current;
  const proposed =
    task?.plan && task.origin !== 'inline' && ws.open(task) && !ws.stale(task)
      ? ws.selChanges(task).find((change) => change.path === path)
      : undefined;
  if (task?.plan && proposed?.before === text) {
    const lines: number[] = [];
    let line = 0;
    let previousSame = true;
    for (const part of diffLines(proposed.before, proposed.after)) {
      if (!part.added && !part.removed) {
        line += part.value.length;
        previousSame = true;
        continue;
      }
      if (part.removed) {
        const count = part.value.length;
        for (let k = 1; k <= count; k++) lines.push(line + k);
        line += count;
      } else if (previousSame) lines.push(Math.max(1, line));
      previousSame = false;
    }
    for (const [from, to] of runs(lines))
      frames.push({
        from,
        to,
        proposed: true,
        label: `ÖNERİLDİ · ${task.id} · PLAN v${String(task.plan.rev)}`,
      });
  }
  const applied = ws.tasks
    .slice()
    .reverse()
    .find(
      (entry) =>
        entry.applied &&
        !entry.reverted &&
        entry.applied.changes.some((change) => change.path === path),
    );
  if (applied?.applied) {
    const change = applied.applied.changes.find((entry) => entry.path === path);
    if (!change) return frames;
    const old = change.before.split('\n');
    const added = diffLines(change.before, change.after)
      .filter((part) => part.added)
      .flatMap((part) => part.value);
    const lines: number[] = [];
    text.split('\n').forEach((value, index) => {
      if (value && added.includes(value) && !old.includes(value)) lines.push(index + 1);
    });
    for (const [from, to] of runs(lines))
      frames.push({ from, to, proposed: false, label: `UYGULANDI · ${applied.id}` });
  }
  return frames;
}
