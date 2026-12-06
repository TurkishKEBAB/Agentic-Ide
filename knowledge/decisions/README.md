---
kind: decisions
tags: [agentic-ide, decisions]
---

# Decision index

The [existing ADR index](../../docs/adr/README.md) records rationale, status, and revisit conditions. Navigate by area.

- [[modules/electron-shell|Electron shell]] follows [ADR-001](../../docs/adr/ADR-001-electron-monaco-editor-shell.md) and [ADR-002](../../docs/adr/ADR-002-node-runtime-target.md).
- [[modules/workspace-boundary|Workspace boundary]] follows [ADR-008](../../docs/adr/ADR-008-workspace-boundary-terminology.md).
- [[modules/local-setup|Local setup]] follows the [provider boundary](../../docs/adr/ADR-005-cloud-local-provider-boundary.md) and the [credential IPC decision](../../docs/adr/ADR-010-secret-storage-and-ipc-broker.md).
- [[modules/simulated-agent|Simulated agent]] illustrates pieces of the [staged lifecycle contracts](../../docs/adr/ADR-011-staged-implementation-and-versioned-contracts.md). The [MVP shell decision](../../docs/adr/ADR-006-no-shell-execution-in-mvp.md) governs real execution.

[ADR-003](../../docs/adr/ADR-003-local-retrieval-storage.md) describes planned retrieval inside the IDE product. Repository agent memory has its own implementation and benchmark.

Return to [[INDEX]].
