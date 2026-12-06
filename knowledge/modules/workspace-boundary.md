---
kind: module
tags: [agentic-ide, workspace, filesystem, revision, save]
verified_commit: b4fd395955b53c0bd77151cbe6a580f77bf72037
sources:
  - src/main/ipc/register-workspace-ipc.ts
  - src/main/ipc/workspace-broker.ts
  - src/main/workspace/agent-workspace.ts
  - src/main/workspace/containment.ts
  - src/main/workspace/list-workspace.ts
  - src/main/workspace/policy-result.ts
  - src/main/workspace/protected-paths.ts
  - src/main/workspace/relative-path.ts
  - src/main/workspace/resolve-path.ts
  - src/main/workspace/verified-read.ts
  - src/main/workspace/verified-save.ts
  - src/main/workspace/workspace-root.ts
symbols:
  - src/main/ipc/workspace-broker.ts#WorkspaceBroker
  - src/main/workspace/agent-workspace.ts#listAgentWorkspace
  - src/main/workspace/list-workspace.ts#listWorkspace
  - src/main/workspace/protected-paths.ts#checkWorkspaceProtection
  - src/main/workspace/relative-path.ts#parseWorkspaceRelativePath
  - src/main/workspace/resolve-path.ts#resolveWorkspacePath
  - src/main/workspace/verified-read.ts#readWorkspaceTextSnapshot
  - src/main/workspace/verified-save.ts#saveVerifiedTextFile
tests:
  - tests/editor/issue-33/listing.test.ts
  - tests/safety/issue-45/protected-content.test.ts
  - tests/safety/issue-49/filesystem.test.ts
  - tests/safety/issue-49/lexical.test.ts
  - tests/safety/issue-49/properties.test.ts
  - tests/security/ipc-broker.test.ts
  - tests/e2e/workspace.e2e.ts
---

# Workspace boundary

## Purpose

Mediate desktop access to the selected folder and enforce main-process policy for discovery, reading, and manual saves.

## Responsibilities

Select and verify the workspace root, resolve relative paths, list bounded entries, read bounded UTF-8, and stage replacement saves with revision checking. Apply additional exclusions to agent context access.

## Source files

Start at `src/main/ipc/workspace-broker.ts`. Follow `src/main/workspace/resolve-path.ts` for canonicalization, `protected-paths.ts` for exclusions, and `verified-save.ts` for write behavior. The [workspace boundary guide](../../src/main/workspace/README.md) has the full file map and policy details.

## Important symbols

`WorkspaceBroker`, `parseWorkspaceRelativePath`, `resolveWorkspacePath`, `checkWorkspaceProtection`, `readWorkspaceTextSnapshot`, `saveVerifiedTextFile`, and `listAgentWorkspace`.

## Public interfaces

The editor uses `chooseWorkspace`, `listFiles`, `readFile`, and `saveFile` through [[modules/electron-shell|Electron shell]] IPC. Main-process `listAgentFiles` and `readAgentFile` expose stricter access for future indexing.

## Dependencies

Node.js filesystem, path and crypto APIs. [[modules/workspace-ui|Workspace UI]] consumes the editor interface. [[modules/local-setup|Local setup]] reuses workspace root verification for recent folders.

## Invariants

The renderer uses workspace-relative paths. Manual saves replace existing eligible files only when the revision still matches. Agent reads enforce protected-path policy for both discovery and explicit requests.

## Known limitations

File operations are bounded. This application policy assumes the local-process threat model described in the [boundary guide](../../src/main/workspace/README.md#limits-stated-not-hidden).

## Relevant tests

Use the listing test under `tests/editor/`, the filesystem and protection tests under `tests/safety/`, `tests/security/ipc-broker.test.ts`, and `tests/e2e/workspace.e2e.ts`.

## Last verified Git commit

See `verified_commit` in this note's properties.
