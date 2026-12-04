import { describe, expect, it } from 'vitest';

import {
  documentationRequest,
  exampleRequest,
  paths,
  redactSecrets,
  Workspace,
  type Task,
} from '../../design-v2/src/engine';

const approvedAt = 1_000;
const linkedPaths = [paths.session, paths.login, paths.middleware];

function start(workspace: Workspace, request = exampleRequest): Task {
  const task = workspace.start(request, [], approvedAt);
  if (!task) throw new Error('Expected the fixture request to start a task');
  return task;
}

function clean(workspace: Workspace): Task {
  const task = start(workspace);
  workspace.revise(task, 'clean', approvedAt);
  return task;
}

function approve(workspace: Workspace, task: Task, path: string): void {
  expect(workspace.review(task, path)).toBe(true);
  expect(workspace.approve(task, approvedAt)).toBe(true);
}

function applyCore(workspace: Workspace): Task {
  const task = clean(workspace);
  approve(workspace, task, paths.session);
  expect(workspace.apply(task, approvedAt + 1)).toBe(true);
  return task;
}

function save(workspace: Workspace, path: string, text: string): void {
  expect(workspace.setBuffer(path, text)).toBe(true);
  expect(workspace.save(path)).toBe(true);
}

describe('V3 approval and application', () => {
  it('requires review and rejects a write at the exact approval expiry', () => {
    const workspace = new Workspace();
    const task = clean(workspace);
    const expiry = approvedAt + 10 * 60 * 1_000;

    expect(workspace.approve(task, approvedAt)).toBe(false);
    expect(workspace.apply(task, approvedAt)).toBe(false);
    approve(workspace, task, paths.session);
    expect(workspace.canApply(task, expiry - 1)).toBe(true);
    expect(workspace.apply(task, expiry)).toBe(false);
    expect(task.approval).toBeNull();
    expect(task.expired).toBe(true);
    expect(workspace.approve(task, expiry + 1)).toBe(false);
    expect(workspace.files).toEqual(workspace.initial);

    workspace.refresh(task);
    expect(workspace.review(task, paths.session)).toBe(true);
    expect(workspace.approve(task, expiry + 1)).toBe(true);
    expect(workspace.apply(task, expiry + 2)).toBe(true);
  });

  it.each([
    [
      'group selection',
      (workspace: Workspace, task: Task) => {
        workspace.toggleGroup(task, 'notes');
      },
    ],
    [
      'plan revision',
      (workspace: Workspace, task: Task) => {
        workspace.refresh(task);
      },
    ],
    [
      'saved content',
      (workspace: Workspace) => {
        save(workspace, paths.session, `${workspace.buffer(paths.session)}// local edit\n`);
      },
    ],
  ] as const)('invalidates the reviewed approval after a change in %s', (_case, change) => {
    const workspace = new Workspace();
    const task = clean(workspace);
    approve(workspace, task, paths.session);

    change(workspace, task);
    const before = { ...workspace.files };
    expect(workspace.reviewed(task)).toBe(false);
    expect(workspace.canApprove(task)).toBe(false);
    expect(workspace.apply(task, approvedAt + 1)).toBe(false);
    expect(workspace.files).toEqual(before);
  });

  it('preserves dirty drafts and committed buffers when application is blocked', () => {
    const workspace = new Workspace();
    const task = clean(workspace);
    approve(workspace, task, paths.session);
    const draft = `${workspace.buffer(paths.login)}// unsaved edit\n`;
    expect(workspace.setBuffer(paths.login, draft)).toBe(true);

    expect(workspace.draftsInSel(task)).toEqual([paths.login]);
    expect(workspace.apply(task, approvedAt + 1)).toBe(false);
    expect(workspace.buffer(paths.login)).toBe(draft);
    expect(workspace.files).toEqual(workspace.initial);
  });

  it('applies the linked group as a unit and leaves the independent group untouched', () => {
    const workspace = new Workspace();
    const task = applyCore(workspace);

    expect(task.applied?.changes.map((change) => change.path)).toEqual(linkedPaths);
    expect(workspace.files[paths.session]).toContain('expiresAt: Date;');
    expect(workspace.files[paths.login]).toContain('return { userId: user.id, token, expiresAt };');
    expect(workspace.files[paths.middleware]).toContain('session.expiresAt.getTime()');
    expect(workspace.files[paths.token]).toBe(workspace.initial[paths.token]);
  });

  it('blocks the protected fixture even when its group is deselected', () => {
    const workspace = new Workspace();
    const task = start(workspace);

    expect(workspace.setBuffer(paths.env, '# local edit\n')).toBe(false);
    expect(workspace.findings(task)).toEqual([
      { rule: 'protected', path: paths.env },
      { rule: 'secret', path: paths.env, line: 4 },
    ]);
    const proposed = workspace.allChanges(task).find((change) => change.path === paths.env);
    if (!proposed) throw new Error('Expected the protected fixture proposal');
    expect(redactSecrets(proposed.after)).toBe(
      `${workspace.buffer(paths.env)}AUTH_TEST_KEY=sk_test_••••••••\n`,
    );

    workspace.toggleGroup(task, 'env');
    expect(workspace.review(task, paths.session)).toBe(true);
    expect(workspace.approve(task, approvedAt)).toBe(false);
    expect(workspace.apply(task, approvedAt + 1)).toBe(false);
    expect(workspace.files).toEqual(workspace.initial);
  });

  it('masks both kinds of synthetic secret on one line and preserves ordinary text', () => {
    const line = redactSecrets(
      'before AUTH_TEST_KEY=sk_test_DEMO_FAKE_KEY_123456 PRIVATE_KEY="fixture_value_12345" after',
    );

    expect(line === 'before AUTH_TEST_KEY=sk_test_•••••••• PRIVATE_KEY="••••••••" after').toBe(
      true,
    );
  });

  it('masks every supported secret form on the same line', () => {
    const line = redactSecrets(
      'APP_API_KEY=example_value_one OTHER_SECRET="example_value_two" ' +
        'sk_test_example_token sk_live_example_token',
    );

    expect(line).toBe(
      'APP_API_KEY=•••••••• OTHER_SECRET="••••••••" sk_test_•••••••• sk_live_••••••••',
    );
  });

  it('blocks approval when a proposed path is outside the workspace', () => {
    const workspace = new Workspace();
    const task = clean(workspace);

    workspace.revise(task, 'outside', approvedAt);
    expect(workspace.findings(task)[0]?.rule).toBe('boundary');
    workspace.review(task, paths.session);
    expect(workspace.approve(task, approvedAt)).toBe(false);
    expect(workspace.apply(task, approvedAt + 1)).toBe(false);
    expect(workspace.files).toEqual(workspace.initial);
  });

  it('requires a separate review of the large patch for each reviewed selection', () => {
    const workspace = new Workspace();
    const task = start(workspace);
    workspace.revise(task, 'large', approvedAt);

    expect(workspace.report(task).large).toBe(true);
    expect(workspace.reviewLarge(task)).toBe(false);
    expect(workspace.review(task, paths.session)).toBe(true);
    expect(workspace.approve(task, approvedAt)).toBe(false);
    expect(workspace.reviewLarge(task)).toBe(true);
    expect(workspace.approve(task, approvedAt)).toBe(true);

    workspace.toggleGroup(task, 'core');
    expect(workspace.report(task)).toEqual({ files: 1, lines: 501, large: true });
    expect(workspace.review(task, paths.token)).toBe(true);
    expect(workspace.approve(task, approvedAt)).toBe(false);
    expect(workspace.apply(task, approvedAt + 1)).toBe(false);
    expect(workspace.files).toEqual(workspace.initial);
  });

  it('keeps approvals bound to their task and invalidates pending plans on apply', () => {
    const workspace = new Workspace();
    const first = clean(workspace);
    const second = start(workspace, documentationRequest);
    approve(workspace, first, paths.session);
    expect(workspace.apply(second, approvedAt + 1)).toBe(false);
    approve(workspace, second, paths.token);

    expect(workspace.apply(first, approvedAt + 1)).toBe(true);
    expect(second.approval).toBeNull();
    expect(workspace.stale(second)).toBe(true);
    expect(workspace.apply(second, approvedAt + 2)).toBe(false);
    expect(workspace.files[paths.token]).toBe(workspace.initial[paths.token]);

    workspace.refresh(second);
    approve(workspace, second, paths.token);
    expect(workspace.cancel(second)).toBe(true);
    expect(workspace.apply(second, approvedAt + 2)).toBe(false);
    expect(workspace.files[paths.token]).toBe(workspace.initial[paths.token]);
  });
});

describe('V3 rollback and history', () => {
  it('preserves a later independent edit and keeps the recorded snapshot unchanged', () => {
    const workspace = new Workspace();
    const originalSession = workspace.buffer(paths.session);
    const task = applyCore(workspace);
    const applied = workspace.buffer(paths.session);
    const appliedFrame = task.frames.at(-1);
    const note = '// later independent edit\n';
    save(workspace, paths.session, applied + note);

    expect(workspace.rollback(task.id)).toEqual({ status: 'reverted' });
    expect(workspace.files).toEqual({
      ...workspace.initial,
      [paths.session]: originalSession + note,
    });
    expect(appliedFrame?.files[paths.session]).toBe(applied);
    expect(task.frames.at(-1)?.stage).toBe('reverted');
    expect(workspace.canRollback(task.id)).toBe(false);
  });

  it('preserves every file on rollback conflict and retries after the conflict is resolved', () => {
    const workspace = new Workspace();
    const task = applyCore(workspace);
    const applied = workspace.buffer(paths.session);
    const overlappingEdit = applied.replace('expiresAt: Date;', 'expiresAt: Date; // local edit');
    expect(workspace.setBuffer(paths.session, overlappingEdit)).toBe(true);
    expect(workspace.rollback(task.id)).toEqual({ status: 'dirty', paths: [paths.session] });
    expect(workspace.buffer(paths.session)).toBe(overlappingEdit);
    expect(workspace.save(paths.session)).toBe(true);
    const beforeRollback = { ...workspace.files };

    expect(workspace.rollback(task.id)).toMatchObject({
      status: 'conflict',
      conflicts: [{ path: paths.session }],
    });
    expect(workspace.files).toEqual(beforeRollback);
    expect(task.frames.at(-1)?.stage).toBe('conflict');
    expect(workspace.canRollback(task.id)).toBe(true);

    save(workspace, paths.session, applied);
    expect(workspace.rollback(task.id)).toEqual({ status: 'reverted' });
    expect(workspace.files).toEqual(workspace.initial);
  });

  it('offers only the ten newest applied sets out of eleven', () => {
    const workspace = new Workspace();
    const startingToken = workspace.buffer(paths.token);
    const [oldest, ...recent] = Array.from({ length: 11 }, (_, index) => {
      if (index > 0) save(workspace, paths.token, startingToken);
      const task = start(workspace, documentationRequest);
      approve(workspace, task, paths.token);
      expect(workspace.apply(task, approvedAt + 1)).toBe(true);
      return task.id;
    });

    if (!oldest) throw new Error('Expected an oldest applied set');
    expect(workspace.canRollback(oldest)).toBe(false);
    expect(recent.every((id) => workspace.canRollback(id))).toBe(true);
    expect(workspace.rollback(oldest)).toEqual({ status: 'unavailable' });
  });
});
