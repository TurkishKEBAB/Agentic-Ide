---
kind: architecture
tags: [agentic-ide, architecture]
---

# Architecture

Electron Vite builds the main process, isolated preload, and renderer. `src/renderer/src/main.ts` imports the v3 workspace from `design-v2/src/main.ts`. The browser preview starts that same workspace without the preload bridge. Monaco provides editors and TypeScript diagnostics.

```text
App + Monaco
  ├── practice mode → Workspace → synthetic files, approvals, and history
  └── desktop mode → NativeFiles / Desktop → window.agentIde → guarded main-process IPC
        ├── WorkspaceBroker → workspace policy → selected folder
        └── SetupBroker → SetupStore + Electron safeStorage
```

The main process owns privileged I/O and grants the workspace root through the native picker or validated recent-folder history. The preload exposes explicit operations and the renderer keeps local drafts apart from the tutorial state. The shared IPC contract carries workspace-relative paths, typed results, and opaque revisions. Privileged agent context helpers are separate from renderer-exposed editor IPC.

Trace the affected edge through [[modules/workspace-ui|Workspace UI]], [[modules/simulated-agent|Simulated agent]], [[modules/electron-shell|Electron shell]], [[modules/workspace-boundary|Workspace boundary]], or [[modules/local-setup|Local setup]]. Planning decisions and their status live in the [[decisions/README|decision index]].
