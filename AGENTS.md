# Shared project instructions

- Source and tests govern behavior. Follow [CONTRIBUTING.md](CONTRIBUTING.md) when changing code.
- For a known path, exact identifier, or trivial change, go straight to source with a targeted read or `rg`.
- For unfamiliar architecture, start at [knowledge/INDEX.md](knowledge/INDEX.md) and read the matching module. For unfamiliar cross-module work, start with `node scripts/memory/cli.mjs search "<task>" --scope modules --limit 2 --budget 450`. Follow the relevant paths, using `deps <path> --limit 5` when a dependency edge matters. Verify the answer against targeted source and tests.
- When continuing prior work, check the branch handoff first with `node scripts/memory/cli.mjs handoff --show --budget 1200`. Read a startup handoff pointer only when it is relevant to the task.
- After substantive source or test changes, run `node scripts/memory/cli.mjs update --affected-only`. Review only the reported modules, update any inaccurate prose, and run `update --record <note>` after checking its claims. Never refresh verification hashes as a substitute for review.
- After meaningful unfinished work, save a concise branch handoff. Read or update it using [the handoff guide](knowledge/memory/README.md). Keep credentials out of memory and verify recalled claims against Git.
