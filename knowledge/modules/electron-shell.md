---
kind: module
tags: [agentic-ide, electron, ipc, startup]
verified_commit: b4fd395955b53c0bd77151cbe6a580f77bf72037
sources:
  - electron.vite.config.ts
  - src/main/index.ts
  - src/main/app-protocol.ts
  - src/main/app-protocol-constants.ts
  - src/main/security.ts
  - src/main/renderer-source.ts
  - src/main/window.ts
  - src/main/window-options.ts
  - src/main/ipc/register-guarded-ipc.ts
  - src/main/ipc/sender-guard.ts
  - src/preload/index.ts
  - src/renderer/src/main.ts
  - src/shared/csp.ts
  - src/shared/ipc-contract.ts
symbols:
  - src/main/index.ts#bootstrap
  - src/main/app-protocol.ts#registerAppProtocol
  - src/main/renderer-source.ts#resolveRendererSource
  - src/main/security.ts#hardenSession
  - src/main/window-options.ts#buildSecureWebPreferences
  - src/main/ipc/sender-guard.ts#isAuthorizedSender
  - src/preload/index.ts#api
tests:
  - tests/security/app-protocol.test.ts
  - tests/security/electron-hardening.test.ts
  - tests/security/ipc-broker.test.ts
  - tests/e2e/shell.e2e.ts
---

# Electron shell

## Purpose

Load the v3 renderer and broker explicit desktop capabilities through an isolated preload.

## Responsibilities

- Register the app protocol, CSP, hardened window/session, and shared IPC handlers at startup.
- Validate IPC senders before dispatching workspace and setup operations.

## Source files

Start at `src/main/index.ts` for startup order, `src/main/renderer-source.ts` for trusted origins, and `src/preload/index.ts` for renderer capabilities. The Electron renderer entry imports `design-v2/src/main.ts`.

## Important symbols

`bootstrap`, `registerAppProtocol`, `resolveRendererSource`, `hardenSession`, `buildSecureWebPreferences`, and `isAuthorizedSender`.

## Public interfaces

The preload exposes `window.agentIde`, typed as `AgentIdeApi` in `src/shared/ipc-contract.ts`. Its named methods return `IpcResult<T>` and forward to the main-process brokers.

## Dependencies

Electron, Electron Vite, [[modules/workspace-ui|Workspace UI]], [[modules/workspace-boundary|Workspace boundary]], and [[modules/local-setup|Local setup]]. See the [Electron shell ADR](../../docs/adr/ADR-001-electron-monaco-editor-shell.md).

## Invariants

Context isolation and sandboxing stay enabled. Node integration stays disabled in the renderer. Only the trusted main frame can invoke the guarded handlers.

## Known limitations

The browser preview has no native IPC bridge. The desktop dev renderer accepts a loopback development server when unpackaged.

## Relevant tests

`tests/security/{app-protocol,electron-hardening,ipc-broker}.test.ts` and `tests/e2e/shell.e2e.ts`.

## Last verified Git commit

See `verified_commit` in this note's properties.
