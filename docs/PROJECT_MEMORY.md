# Project memory

Use the vault dashboard for unfamiliar work, then read the matching module and the source lines that answer the task. When you already know the relevant file or symbol, go directly to it.

## Open the vault

In Obsidian, select **Open folder as vault**, choose `C:\Develop\Projects\Agentic Ide\Agentic-Ide\knowledge`, then open `INDEX.md`. The repository includes vault link and new-note settings. Each checkout has its own vault path and UI state. Claude Code and Codex read the same project Markdown directly from disk.

## Launch from the Git root

```powershell
Set-Location -LiteralPath 'C:\Develop\Projects\Agentic Ide\Agentic-Ide'
git rev-parse --show-toplevel
codex
```

In Codex Desktop or an editor integration, open that same inner folder and start a new session there. The outer `Agentic Ide` folder is outside the repository. Changing directories in an existing session does not reload its startup instructions. Codex reads [AGENTS.md](../AGENTS.md) at startup. Claude Code imports it through [CLAUDE.md](../CLAUDE.md).

Review the inner folder at Codex’s project trust prompt, then open `/hooks` and review the project’s `.codex/hooks.json` entry. Trust applies to the exact hook definition. Start a fresh session after approval. If the current branch has a local handoff, the hook emits a short pointer. Read the handoff only for continuation work. The manual handoff command works independently of hook trust. [Codex hook documentation](https://developers.openai.com/codex/hooks)

## Find context

- Go directly to a known file or exact symbol. Skip vault reads for trivial changes.
- Use [knowledge/INDEX.md](../knowledge/INDEX.md) and the matching module for unfamiliar architecture.
- For an unfamiliar cross-module task, start with one scoped search and verify its best leads in source. Use dependencies when they clarify the next file to inspect.
- For continuation work, read the bounded current-branch handoff first, then verify its claims against Git and source.

```powershell
node scripts/memory/cli.mjs search "manual save revision" --scope modules --limit 2 --budget 450
npm run memory:symbols -- saveVerifiedTextFile --limit 3
npm run memory:index
npm run memory:deps -- src/main/workspace/verified-save.ts --limit 15
npm run memory:stats
npm run memory:stats -- --telemetry <agent-jsonl-path>
```

Search ranks active Markdown within the requested scope and returns paths with short excerpts. `--budget` limits UTF-8 bytes and `--limit` caps result rows. Keyword search reads the vault from the current Git worktree without starting a Git subprocess. Call `node scripts/memory/cli.mjs <command>` directly to omit npm’s command banner.

Use Ripgrep for known literals. `memory:symbols` narrows results to declarations using the installed TypeScript parser and uses Ripgrep to prefilter uncached source where available. `memory:index` caches symbol locations and imports per worktree. Rerunning it reuses entries whose Git blob and file metadata match. It covers tracked JS and TS in the configured roots. Without TypeScript, a lightweight declaration matcher provides partial JS and TS coverage.

`memory:deps` lists project imports and indexed incoming relative edges before external dependencies. Use a warm index for incoming edges. Aliases, runtime-computed imports, and non-JS/TS languages require source inspection or a project-specific adapter. The cache lives under the worktree’s Git administrative directory in `project-memory/`.

`memory:stats -- --telemetry` aggregates Codex `turn.completed` or Claude `result` usage from a local JSON or JSONL input. It reports total input, cached input, cache creation, and output when those fields exist. Keep raw transcripts outside the vault. Output byte counts and agent token telemetry measure different things.

## Maintain a module

```powershell
node scripts/memory/cli.mjs update --affected-only
npm run memory:update -- --record knowledge/modules/workspace-boundary.md
npm run memory:validate
```

`update --affected-only` maps staged and unstaged Git diffs to module references without running the full vault audit. Add `--staged` to check only the proposed commit. Review the reported references, edit any inaccurate prose, and record the note after verifying it against the current source and tests. `--record` updates the commit property and corresponding hashes while preserving the note body. Stage and commit the note and its snapshot in `knowledge/.verification/` together. Use plain `update` or `validate` for the full freshness and integrity audit.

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
