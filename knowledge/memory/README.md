---
kind: memory-guide
tags: [agentic-ide, handoff]
---

# Handoffs

Read the current handoff before resuming work from another session. Record the task, completed work, changed files, remaining work, relevant decisions, test results, blockers, and the next concrete step. Confirm the branch and Git revision against the worktree before continuing.

```powershell
npm run memory:handoff -- --show
npm run memory:handoff -- --status
npm run memory:handoff -- --from codex --to claude --file <json-path>
```

Use an existing digest from `--status` with `--expect <digest>` to replace the handoff you reviewed. Use `--clear --expect <digest>` after its work has been consolidated. Each branch stores a current Markdown handoff in the ignored `knowledge/memory/local/` directory.

Use `--list` to find completed branch snapshots. Review one with `--show --branch <name>` and clear it with `--clear --branch <name> --expect <digest>`. Each worktree holds up to 32 branch snapshots.

The JSON body has a string `currentTask` and string arrays `completedWork`, `modifiedFiles`, `remainingWork`, `decisions`, `testResults`, `blockers`, and `nextSteps`. Keep drafts outside the vault.

Write a concise summary after a meaningful change. Promote durable findings into the existing module note or ADR, and use Git history for obsolete durable context. Keep credentials, raw transcripts, and personal notes out of the vault.

See [[tasks/README|Task notes]] for durable task-specific links and [[INDEX]] to find the relevant module.
