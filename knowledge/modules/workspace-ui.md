---
kind: module
tags: [agentic-ide, renderer, monaco, editor, native-files]
verified_commit: b4fd395955b53c0bd77151cbe6a580f77bf72037
sources:
  - design-v2/src/main.ts
  - design-v2/src/monaco.ts
  - design-v2/src/desktop.ts
  - design-v2/src/desktop-views.ts
  - design-v2/src/core/native-files.ts
  - design-v2/src/decorations.ts
  - design-v2/src/palette.ts
  - design-v2/src/views.ts
  - design-v2/src/workspace-views.ts
  - design-v2/v3.css
symbols:
  - design-v2/src/main.ts#App
  - design-v2/src/monaco.ts#createEditors
  - design-v2/src/desktop.ts#Desktop
  - design-v2/src/core/native-files.ts#NativeFiles
  - design-v2/src/decorations.ts#editorFrames
  - design-v2/src/palette.ts#paletteItems
tests:
  - tests/demo-v2/v3-editor-states.e2e.ts
  - tests/demo-v2/v3-native-files.test.ts
  - tests/demo-v2/v3-shell.e2e.ts
  - tests/e2e/workspace.e2e.ts
---

# Workspace UI

## Purpose

Run the Turkish v3 editor shell in Electron and in the browser preview.

## Responsibilities

Coordinate editor tabs, commands, panel and view state, Monaco diagnostics and decorations, and local file drafts. Switch between the practice project and a native folder.

## Source files

Use `design-v2/src/main.ts` for `App`, `monaco.ts` for model and editor lifecycles, and `core/native-files.ts` for local draft/save state. See the [source layout](../../design-v2/README.md#kod-düzeni) for views and styling.

## Important symbols

`App`, `createEditors`, `Desktop`, `NativeFiles`, `editorFrames`, and `paletteItems`.

## Public interfaces

`App` coordinates the `Editors` interface and view functions. `Desktop` uses the `window.agentIde` bridge when available. `NativeFiles` provides async `open`, `reload`, and `save` against an injected API.

## Dependencies

Monaco, Vite, [[modules/simulated-agent|Simulated agent]], and [[modules/electron-shell|Electron shell]]. On disk, file behavior is governed by the [[modules/workspace-boundary|workspace boundary]].

## Invariants

Practice and native tabs, drafts, and Monaco URI namespaces stay separate. Conflicts retain local drafts. Disk writes go through the manual save command and broker.

## Known limitations

Native-folder mode routes the practice-only search, SCM, test, debugger, and agent features to the tutorial. Mixed line endings open read-only.

## Relevant tests

`tests/demo-v2/v3-native-files.test.ts`, `tests/demo-v2/v3-editor-states.e2e.ts`, `tests/demo-v2/v3-shell.e2e.ts`, and `tests/e2e/workspace.e2e.ts`.

## Last verified Git commit

See `verified_commit` in this note's properties.
