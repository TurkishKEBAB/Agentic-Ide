---
kind: code-map
tags: [agentic-ide, entry-points]
---

# Code map

- **Desktop startup or protocol.** `bootstrap` in `src/main/index.ts`. See `tests/security/app-protocol.test.ts`.
- **Renderer IPC.** `api` in `src/preload/index.ts` and `src/shared/ipc-contract.ts`. See `tests/security/ipc-broker.test.ts`.
- **Workspace picker and revisions.** `WorkspaceBroker` in `src/main/ipc/workspace-broker.ts`. See `tests/e2e/workspace.e2e.ts`.
- **File protection and saves.** Follow `checkWorkspaceProtection` and `saveVerifiedTextFile` in the [workspace boundary guide](../src/main/workspace/README.md).
- **Editor controls.** `App` in `design-v2/src/main.ts` and `createEditors` in `design-v2/src/monaco.ts`. See `tests/demo-v2/v3-editor-states.e2e.ts`.
- **Drafts and conflicts.** `NativeFiles` in `design-v2/src/core/native-files.ts`. See `tests/demo-v2/v3-native-files.test.ts`.
- **Tutorial and approvals.** `Workspace` in `design-v2/src/engine.ts` and `reverseChange` in `design-v2/src/core/history.ts`. See `tests/demo-v2/v3-engine.test.ts`.
- **Local setup and recent folders.** `SetupBroker` in `src/main/ipc/setup-broker.ts`. See `tests/security/setup-broker.test.ts`.

For the renderer's complete file table, follow the [v3 workspace code guide](../design-v2/README.md#kod-düzeni). Use a module note from [[INDEX]] when the change needs its interfaces and invariants.
