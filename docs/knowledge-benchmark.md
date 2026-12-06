# Shared knowledge benchmark

## Reproduce

Run from the Git repository root with Node.js 24 and Git. The local baseline uses `rg` when present and falls back to `git grep`.

```powershell
node scripts/memory/benchmark.mjs --mode local --repeat 3
node scripts/memory/benchmark.mjs --mode advanced
node scripts/memory/benchmark.mjs --mode instructions --agent codex
node scripts/memory/benchmark.mjs --mode handoff --agent codex
node scripts/memory/benchmark.mjs --mode hooks --agent codex
node scripts/memory/benchmark.mjs --mode live --agent codex --model gpt-6.2-sol --case disk-revision
npm exec -- vitest run tests/security/ipc-broker.test.ts tests/demo-v2/v3-engine.test.ts tests/demo-v2/v3-native-files.test.ts
```

Live modes use the authenticated installed clients and model quota. Codex is the default. Use `--agent claude` or `--agent both` only when that quota is available. `--condition baseline` or `--condition equipped` selects one arm. The Codex arms use the same prompt and explicit model at low reasoning effort. Each run emits sanitized JSON Lines and removes its temporary checkouts on exit. Agent answers and raw event streams stay in process memory.

## Method

- Both arms start from product source commit `b4fd395955b53c0bd77151cbe6a580f77bf72037`. The equipped arm overlays the working vault, shared instructions and memory CLI. Local/private handoffs and workspace state are excluded from the overlay. Provider configuration is narrowed for the benchmark and inherited authentication is used.
- The cases trace a desktop save conflict, the simulator approval deadline, and a renderer draft conflict. Each case checks the relevant source path and test path independently. Live answers are scored for the required paths and literal symbols or status codes. The tasks measure development discovery and evidence gathering. They require no production edits.
- Local discovery counts actual UTF-8 bytes surfaced by direct search or by retrieval, selected note reads, and targeted source/test verification. `retrievalBytes` measures the CLI response only. `verifiedFiles` counts the targeted source/test paths confirmed. `filesSurfaced` includes paths named in snippets or notes. It is a broader metric than file reads.
- Live telemetry comes from native JSON events. Codex reports input tokens inclusive of cached input. The Claude total sums ordinary input, cache reads, and cache creation. `filesExplicitlyRead` counts targeted paths observed in read/search tool inputs when the client exposes them. `filesSurfaced` counts named source, note, and test paths in tool traces. These fields cover observability in the host event stream. Exact filesystem access would require OS tracing.
- Instruction loading uses a random verification word appended to the real `AGENTS.md` in an isolated checkout. Codex and Claude answer without tools. The handoff check writes a synthetic record with the declared originating harness through the CLI, then asks a fresh receiving harness to open it and return its random task identifier.
- Live timings include agent startup, network and inference time. Local timings include process startup but exclude checkout creation. Shared provider cache history and Windows load can change latency and token counts. These small samples measure the tested cases.

## Local discovery

Each case verified its source and test in all three trials after ranking was tuned. The CLI response stayed within the 350-byte budget in every equipped trial.

| Case                  | Direct/equipped context bytes | Retrieval bytes | Direct/equipped calls | Direct/equipped verified files | Direct/equipped median ms |
| --------------------- | ----------------------------: | --------------: | --------------------: | -----------------------------: | ------------------------: |
| Disk revision         |                 3,152 / 4,080 |             350 |                 3 / 4 |                          2 / 2 |             1,414 / 1,232 |
| Approval expiry       |                   905 / 3,332 |             348 |                 3 / 4 |                          2 / 2 |               895 / 1,931 |
| Native draft conflict |                 2,716 / 3,103 |             350 |                 3 / 4 |                          2 / 2 |                 517 / 902 |

These targeted searches start with task-specific terminology. Opening a full module note added context and a tool call in each trial. Direct search remains the first step when a task already names the file or symbol. The budget is a byte ceiling and a conservative tokenizer bound. The table reports measured bytes.

## Installed agent checks

The instruction-loading probe passed with Codex CLI `0.166.0` and Claude Code `2.1.300`. Claude loaded the random word through the `CLAUDE.md` import of `AGENTS.md`. Each probe used zero tools.

Both handoff directions passed. Claude used one tool for the synthetic Codex-origin record. Codex used four tools for the synthetic Claude-origin record. The installed Claude `SessionStart` hook emitted the navigation pointer only after the checkout held an active handoff, verified in its native hook response events.

The earlier Codex probe replayed the same handler inline. The Phase 3 probe uses the project file directly and can exercise it in an audited temporary checkout with `--trusted-codex-hook-probe`. A model answer test checks startup context delivery. When the CLI stream omits hook events, use the native app-server `hook/started` and `hook/completed` notifications as execution evidence. See the [Phase 3 report](../MEMORY_OPTIMIZATION_REPORT.md) for the live diagnostic and pilot results. For daily use, trust the project and review the individual hook through `/hooks`. [Codex hook trust documentation](https://developers.openai.com/codex/hooks)

The focused Vitest run passed 75 tests and skipped one across all three case files.

## Live agent trials

The case text and correctness checks were fixed within each pair. The installed Codex CLI used its default model in ephemeral runs with a per-invocation unelevated Windows read-only sandbox. The CLI stream omitted the resolved model label. Claude used `claude-sonnet-5-5` with session persistence disabled. The first pair evaluated the presence of the project knowledge system. The approval case additionally exercised an explicit memory lookup in the equipped arm.

| Case            | Client | Arm      | Input tokens | Cached input read | Cache creation | Output tokens | Calls | Paths surfaced | Seconds | Checks | Retrieved context bytes |
| --------------- | ------ | -------- | -----------: | ----------------: | -------------: | ------------: | ----: | -------------: | ------: | -----: | ----------------------: |
| Disk revision   | Codex  | Direct   |      111,231 |            88,448 |              — |           632 |     5 |             13 |    43.7 |    4/4 |                       — |
| Disk revision   | Codex  | Equipped |       88,169 |            79,744 |              — |           391 |     4 |             14 |    32.5 |    4/4 |                       — |
| Disk revision   | Claude | Direct   |       55,672 |            46,750 |          8,912 |         1,609 |     7 |             19 |    25.4 |    4/4 |                       — |
| Disk revision   | Claude | Equipped |       56,245 |            48,111 |          8,124 |         1,501 |     6 |             14 |    42.0 |    4/4 |                       — |
| Approval expiry | Codex  | Direct   |      105,645 |            90,368 |              — |           460 |     5 |              5 |    29.2 |    4/4 |                       — |
| Approval expiry | Codex  | Equipped |      120,999 |           112,256 |              — |           528 |     6 |              6 |    27.1 |    4/4 |                       — |
| Approval expiry | Claude | Equipped |       46,873 |            37,496 |          9,369 |         1,106 |     5 |             10 |    18.1 |    4/4 |                     347 |

The disk-revision traces showed no confirmed memory CLI response. The Codex approval traces showed lookup attempts without verifiable note output. An explicit equipped retry recorded 115,076 input tokens, 93,952 cached input, 504 output tokens, six calls, 46.6 seconds, a failed lookup, and 4/4 source checks. The equipped Claude approval trace returned a 347-byte note search result and read two targeted paths. The Claude approval direct attempt and retry each exited with status 1 and produced zero verified facts. The case therefore provides an equipped measurement and an incomplete direct comparison. The recorded token changes reflect these individual runs and cannot be attributed to the memory system. The local comparison shows where avoiding a note read saves context.

## Retrieval candidates

The TypeScript 6.0.3 index parsed 73 files and recorded 734 symbols in 5.26 seconds. An unchanged refresh reused all 73 entries and parsed zero files in 3.20 seconds. The documentation freshness check ran in 4.66 seconds and found no affected modules. Symbol lookup returned the correct declaration of `saveVerifiedTextFile`. Reverse dependency lookup found the renderer integration and unit test for the native file adapter. Process startup and concurrent Windows workload contributed to these end-to-end timings.

In a 14-note corpus, both the keyword ranker and an in-memory SQLite FTS5 candidate surfaced the required test/source pair among their two top notes for all three cases. Across 30 warm queries per case, the keyword median was 6.733 ms and the FTS5 median was 0.698 ms. FTS5 took 16.07 ms to set up and provided identical discovery accuracy in this experiment. Both ran locally, without model usage. The Node.js 24 SQLite API emitted an experimental-feature warning. The runtime keeps keyword ranking and uses TypeScript for code symbols. Semantic search, vectors, RAG, and an MCP service are deferred while the measured corpus stays small.
