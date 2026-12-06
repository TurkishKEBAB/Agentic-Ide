# Phase 3 memory optimization report

## Verified root causes

- This Codex session started in `C:\Develop\Projects\Agentic Ide`. The Git root is `C:\Develop\Projects\Agentic Ide\Agentic-Ide`, at product revision `b4fd395955b53c0bd77151cbe6a580f77bf72037`. Git rejected the outer folder as outside a repository. Codex discovers project instructions from the Git root down to its launch directory, so the outer launch picked up the global Ruflo reminder and missed the nested instructions. [Codex instruction discovery](https://developers.openai.com/codex/guides/agents-md)
- The global configuration trusted the outer path. Codex app-server `config/read` reported the inner repository’s `.codex` layer as disabled and named the nested path that needed trust. After applying inner project trust for one invocation, `hooks/list` exposed the file-based hook with status `untrusted`. Project trust and trust in the hook’s exact hash are separate. [Codex hook discovery and trust](https://developers.openai.com/codex/hooks)
- The main branch had a local handoff when checked with `handoff --status`. The startup visibility problem came from configuration. The handoff body and its digest were left private.
- The old benchmark changed the prompt between arms and could count a model answer as proof of hook execution. The updated live pilot uses identical prompts and pins model and reasoning effort. Its hook check requires native trace evidence as well as the expected model answer.
- Inside the unelevated Windows read-only sandbox, the original keyword search failed with `spawnSync git EPERM`. Git itself ran when Codex launched it directly. Keyword search needed vault files, but the shared CLI had started Git to resolve repository metadata before dispatching the command.

## Implemented fixes and retrieval behavior

| Task | Routing now |
| --- | --- |
| Known path, exact symbol, or trivial change | Use a targeted source read or Ripgrep. |
| Unfamiliar architecture | Start with `knowledge/INDEX.md`, then read the matching module and verify relevant source and tests. |
| Unfamiliar cross-module task | Start with one module search limited to two rows and 450 UTF-8 bytes. Use dependency lookup when a specific edge matters. |
| Continuation | Read the current branch handoff first with a 1,200-byte budget, then verify relevant claims against Git. |
| Meaningful source or test change | Run `update --affected-only` before review. Update only affected prose and record a verification snapshot after checking it. |

Scoped search now selects files before reading their contents. It locates the vault from the nearest Git worktree marker, including the file marker used by linked worktrees, without spawning Git. The same read-only sandbox command that failed before the change returned the workspace-boundary and editor module notes in two rows and 450 UTF-8 bytes. Dependency lookup places project imports and indexed incoming edges before external dependencies. For example, a three-row lookup for `verified-save.ts` now returns `policy-result.ts`, `protected-paths.ts`, and `relative-path.ts`. The previous result spent those rows on Node built-ins.

The local disk-revision discovery check also illustrates when to skip a note lookup. Direct discovery verified both expected files in three calls and surfaced 3,152 UTF-8 bytes. The deliberately forced memory path took four calls and surfaced 4,080 bytes, including a 350-byte search response and one full note. The routing sends known files and identifiers directly to source. These are context byte counts.

The project’s Windows SessionStart command now resolves the Git root with PowerShell. The hook still sends only a short pointer when the current branch has a handoff. The existing branch and worktree scope, digest check, atomic replacement, and write lock remain in use. The repository’s `CLAUDE.md` still imports `AGENTS.md`.

## Native Codex hook evidence

Two separate ephemeral Codex CLI 0.166.0 sessions in an isolated checkout returned a random word placed in the checkout’s `AGENTS.md` with zero tool calls. One reported `ABSENT` without a fixture handoff and the other reported `PRESENT` with a synthetic handoff. The audited repository hook file was loaded directly with one-invocation trust. The CLI JSON stream omitted native hook events, so these outputs show instruction and pointer delivery.

For execution evidence, a separate fresh, ephemeral Codex app-server thread used the actual project directory. A session flag trusted that project for the invocation. A second session flag trusted only the hash returned for its `SessionStart` hook by `hooks/list`. The app-server emitted the following native events.

| Event | Source | Status | Result |
| --- | --- | --- | --- |
| `hook/started` | Project `.codex/hooks.json`, `sessionStart` | `running` | Repository hook scheduled by Codex. |
| `hook/completed` | Same project file and event | `completed` | 1,096 ms, one `context` entry containing the handoff pointer. |
| `turn/completed` | Fresh ephemeral thread | `completed` | The global configuration hash matched its pre-probe value. |

The handler was loaded from the project file. The app-server probe used native lifecycle events and a real turn, with the handoff text omitted from the diagnostic output. Persistent trust for future sessions is still pending.

## Ruflo audit and recommendation

The 322-byte `%USERPROFILE%\.codex\AGENTS.md` contains the auto-generated Ruflo block that appeared at startup. The global npm installation contains `claude-flow` 3.5.80 and exposes the `claude-flow` command. Tool discovery and `codex mcp list` found no Ruflo or Claude Flow MCP server. The user home contained a `.claude-flow` update-state file, and the repository had no Ruflo hook registration. The hook inventory showed a trusted ECC plugin startup hook, independent of Ruflo.

The duplicate repository reminder was removed. For this repository, the existing memory CLI already handles recall, task routing, handoffs, and verification. Recommend retiring the stale global Ruflo reminder with explicit approval if it has no active use in other projects. The global reminder, configuration, and installed software were left intact. Its 322 bytes measure instruction text size. The pilot used the same global environment for both arms, so it does not isolate Ruflo token or latency overhead.

## Codex-only pilot and actual telemetry

One paired `disk-revision` pilot ran with Codex CLI 0.166.0, `gpt-6.2-sol`, low reasoning effort, an identical prompt, the same product revision, and Windows read-only permissions. Each arm ran in a fresh temporary checkout. The equipped checkout overlaid the project instructions, memory scripts, and vault. Local handoff content was excluded. Counts below came from Codex’s native `turn.completed` and tool events.

| Metric | Baseline | Memory-equipped |
| --- | ---: | ---: |
| Total input tokens | 165,153 | 106,085 |
| Cached input tokens | 143,872 | 84,352 |
| Uncached input tokens | 21,281 | 21,733 |
| Output tokens | 548 | 483 |
| Tool calls | 6 | 5 |
| Explicit production source paths in read or search commands | 5 | 3 |
| Paths surfaced in traces | 22 | 15 |
| Recognized retrieval response bytes | Unavailable | Unavailable, one failed attempt |
| Elapsed time | 27.911 s | 24.212 s |
| Correctness checks | 4/4 | 4/4 |

The four checks covered the source path, test path, function, and error code. Trace-derived path counts reflect explicit shell arguments and surfaced paths, so a broad search can touch files outside those counts. The total input difference coincided with substantial cache variation. Uncached input rose by 452 tokens. This single pair, taken before the sandbox fix, cannot establish token savings from successful retrieval. The sandbox fix was verified with a direct read-only command. No additional paid pilot was run. The current assistant turn’s total token usage was unavailable.

The pilot was read-only, so maintenance was measured separately. On the current checkout with no referenced product files changed, a single local measurement took about 1,514 ms for `update` and 508 ms for `update --affected-only`, with 60 and 27 response bytes respectively. Both found zero affected modules. These command timings include process startup. The staged-change regression test independently verifies that a meaningful source change is surfaced through both the targeted check and the existing Git pre-commit hook.

## Tests and maintenance

- `npm run memory:test` passed 10 of 10 tests, including scoped retrieval, Git-free lookup from a linked worktree, dependency priority, staged impact, native Git pre-commit stale reporting, and the existing branch and write protections.
- `node scripts/memory/cli.mjs validate` and `node scripts/memory/cli.mjs validate --staged` each checked 14 notes and reported zero problems. Strict CI validation remains the full integrity gate. The targeted command reports affected notes without refreshing hashes.
- Syntax and formatting checks passed. The repository excludes `scripts/` from its normal ESLint configuration. An explicit comparison under a forced lint configuration returned identical diagnostics for the original staged scripts and the Phase 3 working copies.
- No production file or vault note was edited for this maintenance change. The vault remains `knowledge/`. The existing module, memory, decision, task, and core document colors remain red, yellow, lime, green, and turquoise.

## Remaining setup and daily workflow

1. Open `C:\Develop\Projects\Agentic Ide\Agentic-Ide` as the workspace and start a fresh Codex session. In PowerShell, use `Set-Location -LiteralPath 'C:\Develop\Projects\Agentic Ide\Agentic-Ide'`, confirm with `git rev-parse --show-toplevel`, then run `codex`.
2. Review and trust that project. In `/hooks`, review the project `.codex/hooks.json` entry and approve its current definition, then start a fresh session. The native probe used invocation-only trust. [Codex trust workflow](https://developers.openai.com/codex/hooks)
3. Use the matching retrieval route above. When resuming work, run `node scripts/memory/cli.mjs handoff --show --budget 1200` and verify its claims. For meaningful unfinished work, write a concise branch handoff using the current digest. [Project memory workflow](docs/PROJECT_MEMORY.md)
4. After substantive code changes, run the affected-only check, verify any reported notes, and stage reviewed notes with their snapshots. Run full validation when preparing changes for review.

Claude Code validation is deferred until its quota returns. This phase invoked only Codex. When Claude Code is available, verify fresh `CLAUDE.md` import and SessionStart delivery separately using the existing harness before considering a cross-agent benchmark.
