---
kind: module
tags: [agentic-ide, tutorial, approval, rollback, simulator]
verified_commit: b4fd395955b53c0bd77151cbe6a580f77bf72037
sources:
  - design-v2/src/agent-views.ts
  - design-v2/src/engine.ts
  - design-v2/src/core/history.ts
  - design-v2/src/core/patch.ts
  - design-v2/src/core/plan.ts
  - design-v2/src/core/project.ts
  - design-v2/src/core/request.ts
  - design-v2/src/core/safety.ts
symbols:
  - design-v2/src/engine.ts#Workspace
  - design-v2/src/core/history.ts#reverseChange
  - design-v2/src/core/patch.ts#patchCounts
  - design-v2/src/core/plan.ts#makePlan
  - design-v2/src/core/project.ts#projectFiles
  - design-v2/src/core/request.ts#APPROVAL_MS
  - design-v2/src/core/safety.ts#checkPlan
tests:
  - tests/demo-v2/v3-engine.test.ts
  - tests/demo-v2/v3-decision-states.e2e.ts
  - tests/demo-v2/v3-simulator-states.e2e.ts
  - tests/demo-v2/v3-task-flow.e2e.ts
---

# Simulated agent

## Purpose

Teach the plan, review, approval, apply, and rollback workflow on the synthetic `auth-lab` project.

## Responsibilities

Build predefined plan variants, check selected changes, bind user approval to the reviewed state, apply eligible changes, and record evidence and rollback outcomes in memory.

## Source files

Start with `design-v2/src/engine.ts`, then follow `core/plan.ts`, `core/safety.ts`, or `core/history.ts` for the relevant lifecycle stage. `agent-views.ts` renders the review controls.

## Important symbols

`Workspace`, `makePlan`, `checkPlan`, `APPROVAL_MS`, `reverseChange`, and `projectFiles`.

## Public interfaces

`Workspace` exposes the lifecycle methods `start`, `review`, `approve`, `apply`, `rollback`, and verification actions used by [[modules/workspace-ui|Workspace UI]]. `reverseChange` merges a reversal with later user edits when possible.

## Dependencies

The synthetic project fixture, the `diff` package, and the renderer's in-memory state. See the [v3 acceptance matrix](../../docs/evidence/V3-ACCEPTANCE.md) for the expected scenarios.

## Invariants

Apply depends on a current approval for the selected reviewed snapshot. Scope changes and expired approval invalidate it. Conflicting rollback preserves the manual edit until resolved.

## Known limitations

Plans, terminal, Git, tests, and debugging are simulated. Reloading the page resets practice state. The practice flow performs no native file writes or model requests.

## Relevant tests

`tests/demo-v2/v3-engine.test.ts`, `tests/demo-v2/v3-decision-states.e2e.ts`, `tests/demo-v2/v3-simulator-states.e2e.ts`, and `tests/demo-v2/v3-task-flow.e2e.ts`.

## Last verified Git commit

See `verified_commit` in this note's properties.
