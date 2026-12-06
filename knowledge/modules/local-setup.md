---
kind: module
tags: [agentic-ide, setup, onboarding, profiles, recent-folders]
verified_commit: b4fd395955b53c0bd77151cbe6a580f77bf72037
sources:
  - src/main/ipc/register-setup-ipc.ts
  - src/main/ipc/setup-broker.ts
  - src/main/ipc/setup-store.ts
  - src/shared/ipc-contract.ts
  - design-v2/src/desktop.ts
  - design-v2/src/desktop-views.ts
symbols:
  - src/main/ipc/register-setup-ipc.ts#registerSetupIpc
  - src/main/ipc/setup-broker.ts#SetupBroker
  - src/main/ipc/setup-store.ts#SetupStore
  - src/main/ipc/setup-store.ts#MAX_RECENT_WORKSPACES
  - src/shared/ipc-contract.ts#SETUP_CHANNELS
  - design-v2/src/desktop-views.ts#sheetView
tests:
  - tests/security/setup-broker.test.ts
  - tests/e2e/onboarding.e2e.ts
---

# Local setup

## Purpose

Provide local-first profile selection and recent workspace history for Electron.

## Responsibilities

Serialize setup state changes, accept explicit cloud consent and write-only credential submission on supported Windows hosts, and reopen a recent folder only after checking its identity.

## Source files

`src/main/ipc/setup-broker.ts` owns setup policy. `setup-store.ts` persists normalized state atomically. `design-v2/src/desktop-views.ts` renders the setup and recent-folder sheets.

## Important symbols

`SetupBroker`, `SetupStore`, `registerSetupIpc`, `SETUP_CHANNELS`, and `MAX_RECENT_WORKSPACES`.

## Public interfaces

The setup subset of `AgentIdeApi` exposes `getSetup`, `configureCloud`, `selectLocalProfile`, `removeCloudKey`, and `openRecentWorkspace`.

## Dependencies

Electron `safeStorage`, Node.js filesystem and crypto APIs, [[modules/electron-shell|Electron shell]] IPC, and [[modules/workspace-boundary|Workspace boundary]] root validation.

## Invariants

The renderer sees summaries and opaque recent-folder IDs. Stored credentials and absolute folder paths stay in the main process. Local mode is the default.

## Known limitations

Manual hybrid setup can persist a credential when OS protection is available. Provider execution is a later stage. See the [setup acceptance evidence](../../docs/evidence/S2-issue-52-onboarding.md).

## Relevant tests

`tests/security/setup-broker.test.ts` and `tests/e2e/onboarding.e2e.ts`.

## Last verified Git commit

See `verified_commit` in this note's properties.
