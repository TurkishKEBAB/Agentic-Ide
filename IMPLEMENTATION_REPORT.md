# Shared project memory implementation

## Delivered

- Repository-local Obsidian dashboard and five verified module notes covering the Electron shell, workspace filesystem boundary, workspace UI, simulated agent, and local setup. The notes link to the existing contribution, architecture, safety, and testing documents.
- Shared `AGENTS.md` for Codex and Claude Code, with a one-line Claude import and progressive retrieval. The app source and existing architecture decisions govern behavior.
- Local Node utilities for initialization, Git diff impact, verified file hashes, note and symbol checks, bounded search, incremental symbol indexing, dependency lookup, token counters, and branch handoffs.
- Separate worktree caches, locked CLI writes, digest-checked handoff replacement, and a bounded set of Git-ignored branch snapshots. Durable decisions and module documentation remain in Git.
- Git pre-commit validation, CI checks, and repository-local SessionStart settings for both agents. Shared notes and the CLI require no Obsidian process.

## Configuration and commands

The vault path is `C:\Develop\Projects\Agentic Ide\Agentic-Ide\knowledge`. In Obsidian, select **Open folder as vault**, select that folder and open [INDEX.md](knowledge/INDEX.md). Windows 10 build 19045, Obsidian 1.11.7, Node 24.13.1, Claude Code 2.1.300, and Codex CLI 0.166.0 were detected.

| Path                                                         | Purpose                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------- |
| `memory.config.json` and `scripts/memory/config.schema.json` | Vault location, code roots, and exclusions              |
| `knowledge/.obsidian/app.json`                               | Vault-specific linking and new note preferences         |
| `knowledge/.verification/`                                   | Reviewed commit IDs and content hashes                  |
| `knowledge/memory/local/`                                    | Worktree-local branch snapshots ignored by Git          |
| `.git/project-memory/`                                       | Cache and lock in the main worktree’s Git directory     |
| `.claude/settings.json` and `.codex/hooks.json`              | Agent session hooks                                     |
| `.githooks/pre-commit`                                       | Staged validation, enabled in the repository Git config |

```powershell
npm run memory:search -- "manual save revision" --scope modules --budget 600
npm run memory:symbols -- saveVerifiedTextFile
npm run memory:index
npm run memory:deps -- src/main/workspace/verified-save.ts
npm run memory:update
npm run memory:validate
npm run memory:handoff -- --show
npm run memory:test
```

Installation in another checkout, handoff JSON, explicit verification, and telemetry commands are documented in [Project memory](docs/PROJECT_MEMORY.md).

## Validation

| Check                            | Result                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Memory tests                     | 9 passed, including separate CLI processes, stale-digest rejection, branch isolation, staged validation, note errors, and bounded retrieval |
| Vault validation                 | 14 notes and 5 module snapshots, no reported issues                                                                                         |
| Product unit tests               | 902 passed, 13 skipped                                                                                                                      |
| Product security suite           | 870 passed, 13 skipped                                                                                                                      |
| Type checks and production build | Passed                                                                                                                                      |
| Electron end-to-end              | 19 passed                                                                                                                                   |
| Instruction-loading probes       | Fresh Codex and Claude Code sessions both received the canonical instructions                                                               |

Fresh Claude Code read a Codex-origin handoff and fresh Codex read a Claude-origin handoff. Native Claude hook events confirmed that the SessionStart pointer appears only when a handoff exists. A fresh Codex session received the same pointer when the project handler was replayed inline under per-invocation trust. Normal project hook activation still needs the interactive trust review. The repository Git pre-commit hook passed against the staged implementation.

## Benchmarks

The three local discovery cases found the correct source and test in every trial. Search returned at most 350 UTF-8 bytes. Reading a full module then verifying source used 3,103–4,080 context bytes, compared with 905–3,152 bytes for direct search. The direct baseline used three calls per case and the equipped workflow used four.

Live disk-revision runs scored 4/4 for both agents in both conditions. Codex observed 111,231 input tokens in the direct run and 88,169 in the equipped run. Claude observed 55,672 and 56,245. The disk-revision traces provide no verified retrieval to attribute those differences to. A fresh equipped Claude approval run used 347 bytes from `memory:search` and scored 4/4. Its direct comparison ended before a score could be verified.

The optional TypeScript index covered 73 files and 734 symbols and reused all entries on unchanged input. It surfaced one declaration per exact query across three trials, while direct Ripgrep returned 4–26 matches and ran faster. In-memory SQLite FTS5 matched the keyword ranker’s 3/3 note accuracy and reduced warm local query latency. The 14-note vault did not justify retaining another index. Semantic and hybrid search, vectors, RAG, and a shared MCP service remain deferred.

The benchmark records exact prompts, caching, tool calls, surfaced files, timings, maintenance overhead, and scoring details. [Reproduce the benchmark](docs/knowledge-benchmark.md)

## Limits and manual steps

- The browser preview suite reported 67 passed and 9 failed. Eight failures reproduced in a clean checkout of the original product commit. The remaining test passed in both the baseline and the focused rerun with this implementation.
- Open the vault in Obsidian to register it in your vault picker. The Markdown, backlinks, and vault settings were checked from disk.
- Review any new trust prompt for the project hooks. Codex can require approval of the specific hook in `/hooks`. Manual handoff commands work independently of native hook trust.
- Use the same worktree for direct Codex and Claude handoffs. A separate checkout has its own local snapshots and index. Coordinate manual edits to shared notes as ordinary Git changes.
- Freshness checks flag changes to declared sources and tests. A reviewer still decides whether those changes invalidate a note’s prose. Credential checks recognize common shapes and depend on the writer keeping sensitive data out of notes and handoffs.
- Token-budget enforcement uses UTF-8 bytes. Agent token counts come from exposed JSONL usage counters. Retrieved bytes and model token usage are separate measurements.
