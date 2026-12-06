# Project memory

Use the vault dashboard for unfamiliar work, then read the matching module and the source lines that answer the task. When you already know the relevant file or symbol, go directly to it.

## Open the vault

In Obsidian, select **Open folder as vault**, choose `C:\Develop\Projects\Agentic Ide\Agentic-Ide\knowledge`, then open `INDEX.md`. The repository includes vault link and new-note settings. Each checkout has its own vault path and UI state. Claude Code and Codex read the same project Markdown directly from disk.

Launch either agent in the Git repository. Codex reads [AGENTS.md](../AGENTS.md). Claude Code loads the same text through [CLAUDE.md](../CLAUDE.md). Both have a project SessionStart hook that emits a short pointer when a current handoff exists. Follow the agent’s normal project and hook trust prompts. For Codex, review the project hook in `/hooks` if it is pending approval. The manual handoff command works independently of hook trust.

## Find context

1. **Level 0** loads the short shared instructions. A known target can go directly to source.
2. **Level 1** uses the dashboard or a bounded query to identify the right subsystem.
3. **Level 2** reads the relevant module note and follows a decision or test link when needed.
4. **Level 3** verifies the relevant declaration, call sites, and tests in source.

```powershell
npm run memory:search -- "manual save revision" --scope modules --budget 600
npm run memory:symbols -- saveVerifiedTextFile --limit 3
npm run memory:index
npm run memory:deps -- src/main/workspace/verified-save.ts --limit 15
npm run memory:stats
npm run memory:stats -- --telemetry <agent-jsonl-path>
```

Search ranks active Markdown and returns paths with short excerpts. `--budget` caps the command response in UTF-8 bytes, a conservative token-budget proxy. `--limit` caps result rows. Call `node scripts/memory/cli.mjs <command>` directly to omit npm’s command banner.

Use Ripgrep for known literals. `memory:symbols` narrows results to declarations using the installed TypeScript parser and uses Ripgrep to prefilter uncached source where available. `memory:index` caches symbol locations and imports per worktree. Rerunning it reuses entries whose Git blob and file metadata match. It covers tracked JS and TS in the configured roots. Without TypeScript, a lightweight declaration matcher provides partial JS and TS coverage.

`memory:deps` lists literal imports and indexed incoming relative edges. Run the index first to populate incoming edges. Aliases, runtime-computed imports, and non-JS/TS languages require source inspection or a project-specific adapter. The cache lives under the worktree’s Git administrative directory in `project-memory/`.

`memory:stats -- --telemetry` aggregates Codex `turn.completed` or Claude `result` usage from a local JSON or JSONL input. It reports total input, cached input, cache creation, and output when those fields exist. Keep raw transcripts outside the vault. Output byte counts and agent token telemetry measure different things.

## Maintain a module

```powershell
npm run memory:update
npm run memory:update -- --record knowledge/modules/workspace-boundary.md
npm run memory:validate
```

`update` maps staged and unstaged Git diffs to module references. It also runs validation, which checks source and test hashes, declared symbols, notes with duplicate bodies, and local file links. Hashes are versioned per module in `knowledge/.verification/`, where they stay outside retrieval. `--record` attests a human or agent reviewed the note against the current source and tests. It updates the commit property and corresponding hashes while preserving the note body. Stage and commit the two together. A changed referenced file can require review even when its module text still holds.

`validate --staged` inspects Git’s staged version. `--allow-stale` makes hash drift advisory while broken references and symbols still fail. The local Git pre-commit hook validates the staged snapshot. CI runs strict validation and the memory test suite. Install the hook in a new clone with `npm run memory:init -- --install-hooks`. The installer preserves an existing different hook setup.

## Hand off work

Create a JSON file with the following shape. Use `--stdin` to avoid keeping a draft.

```json
{
  "currentTask": "Review how manual file saves detect external changes",
  "completedWork": ["Located the verified save path"],
  "modifiedFiles": [],
  "remainingWork": ["Review the existing save tests"],
  "decisions": [],
  "testResults": [],
  "blockers": [],
  "nextSteps": ["Inspect saveVerifiedTextFile and its callers"]
}
```

```powershell
npm run memory:handoff -- --status
npm run memory:handoff -- --from codex --to claude --file handoff.json
npm run memory:handoff -- --show --budget 1200
npm run memory:handoff -- --from claude --to codex --file handoff.json --expect <digest>
npm run memory:handoff -- --clear --expect <digest>
```

Use the same worktree for both agent sessions. The current snapshot is scoped to the checked-out branch and worktree. `--branch <name>` can read that branch’s snapshot within the same worktree. Stage durable knowledge as module or decision updates. Review and consolidate an existing handoff before replacing it with its current digest. The CLI locks writes and rejects a stale digest. If a process crashes during a write, confirm its PID has exited before removing the lock file named in the error. Use the CLI to edit handoffs, since Obsidian and text editors do not participate in the lock.

## Install in another repository

Copy `scripts/memory/` into a Git checkout with Node 24 and Git. From that checkout run `node scripts/memory/cli.mjs init`. This seeds the default vault, discovers the active repository from Git, and preserves existing notes and instruction files. In repositories with existing instructions, merge the search and handoff guidance into their canonical instructions and add an `@AGENTS.md` import to any existing Claude instructions as appropriate.

Set `sourceRoots` and `exclude` in `memory.config.json` using [the configuration schema](../scripts/memory/config.schema.json). Add module notes and record them after reviewing tracked files. To use project hooks, copy the relevant repo settings sections, adapting the paths to the target checkout. npm aliases are optional. The standalone CLI keeps knowledge and caches in the active repository.

When publishing a Git hook generated on Windows, stage it with `git add --chmod=+x .githooks/pre-commit` so Unix checkouts can execute it.
