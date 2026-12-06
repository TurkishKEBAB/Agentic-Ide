---
kind: state
tags: [agentic-ide, state]
---

# Current state

Runtime snapshot reviewed at `b4fd395955b53c0bd77151cbe6a580f77bf72037`.

- Electron loads the v3 workspace. The same UI runs as a browser preview using synthetic `auth-lab` data. See [[modules/workspace-ui|Workspace UI]].
- Desktop users can choose a folder, list files, open supported text files, and manually save existing writable files with conflict detection. See [[modules/workspace-boundary|Workspace boundary]].
- The tutorial simulates planning, review, apply, rollback, testing, and debugging in memory. A live provider and real agent execution remain future work. See [[modules/simulated-agent|Simulated agent]].
- Desktop setup supports local and manual hybrid profiles, Windows-protected credential storage, and recent folders. See [[modules/local-setup|Local setup]].

Use the [repository README](../README.md#current-status) and [v3 acceptance matrix](../docs/evidence/V3-ACCEPTANCE.md) for shipped behavior and evidence. Use [[memory/README|Handoffs]] for in-progress work.
