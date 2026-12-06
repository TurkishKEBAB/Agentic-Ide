---
kind: conventions
tags: [agentic-ide, testing, governance]
---

# Conventions

- Follow [Contributing](../CONTRIBUTING.md), [project standards](../CONTRIBUTION_AND_STANDARDS.md), and [quality gates](../docs/QUALITY_GATES.md). Link requirement and verification evidence when a change affects a thesis claim.
- Use `npm run typecheck` for Electron and test TypeScript. Use `npm run typecheck:demo-v2` for the browser build.
- Use `npm test` for Vitest with coverage or `npx vitest run <test-file>` for a focused test. The Vitest config collects `tests/**/*.test.ts`. [Testing and CI](../TESTING_AND_CI.md) describes the test strategy.
- Electron E2E runs against a production build. Run `npm run build` before `npm run test:e2e`. The browser preview has its own `npm run test:demo-v2` Playwright entry point.
- Treat filesystem, IPC, rollback, and audit changes as high-risk. Find the relevant existing tests through [[CODE_MAP]] and use a focused regression test when changing behavior.

The [Copilot agent profile](../.github/agents/my-agent.agent.md) retains its own guidance. Shared Claude Code and Codex instructions live in [AGENTS.md](../AGENTS.md).
