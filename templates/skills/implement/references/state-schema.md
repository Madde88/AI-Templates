<!-- kit version 2026-12-01 -->

# `state.json` and the state folder

The folder `.implement/<id>/` is gitignored. The orchestrator owns `state.json` and rewrites the whole file on every change. No agent writes to it.

## Contents

- Folder contents
- Schema
- Values

## Folder contents

```
.implement/<id>/
├─ state.json                 orchestrator
├─ issue.md                   the task (gh issue view or copy of the task file)
├─ briefs/<agent>[-r<n>|-v<n>|-retry].md   the key in agents is the brief's name
├─ plan.md                    planner (step 2)
├─ test-engineer.md           test-engineer (step 3)
├─ <part>-implementer.md      the implementers (step 3)
├─ gates.log                  latest gate run, last line exit=<code>
├─ diff-r1.patch  changed-r1.txt
├─ review-code-reviewer.md  review-security-reviewer.md  review-database-reviewer.md  review-ux-reviewer.md
├─ ui-verifier.md  ui-verifier/*.png  ui-verifier/<temporary scripts>
├─ synthesis.md               planner (step 4, only on conflict)
├─ ids-r<n>.txt               finding IDs to fix (step 5)
├─ fixer.md  fixer-r2.md  fixer-r3.md   fixer (step 5)
├─ diff-r2..r4.patch  changed-r2..r4.txt  review-*-r2..r4.md
├─ verify-cli.log  verify-cli-v<n>.log   orchestrator (step 7)
├─ ui-verifier-v<n>.md  review-ux-reviewer-v<n>.md  review-code-reviewer-v<n>.md  review-database-reviewer-v<n>.md  fixer-v<n>.md   (step 7)
├─ pr-report.md  docs-keeper.md   docs-keeper (step 8)
```

## Schema

```json
{
  "id": "42",
  "input": { "kind": "issue", "ref": "42" },
  "title": "Generous hit area for items",
  "branch": "feat/42-generous-hit-area",
  "base": "main",
  "dryRun": false,
  "status": "running",
  "step": 3,
  "fixRounds": 0,
  "verifyFixRounds": 0,
  "fastTrack": false,
  "requirements": ["REQ-02", "REQ-05"],
  "plan": {
    "implementers": ["web-implementer"],
    "parallel": true,
    "reviewers": ["code-reviewer", "ui-verifier", "ux-reviewer"],
    "parts": ["apps/web"],
    "journeys": { "ui": 2, "cli": 1 }
  },
  "agents": {
    "planner": { "agentId": "a1b2c3d4", "status": "done", "output": "plan.md", "restarts": 0 },
    "web-implementer": { "agentId": "e5f6a7b8", "status": "running", "output": "web-implementer.md", "restarts": 0 },
    "code-reviewer-r2": { "agentId": "c9d0e1f2", "status": "done", "output": "review-code-reviewer-r2.md", "restarts": 0 }
  },
  "gates": [
    { "step": 3, "attempt": 1, "exit": 1, "failed": ["web#lint"], "owner": "web-implementer" },
    { "step": 3, "attempt": 2, "exit": 0 }
  ],
  "commits": ["2d3a20a"],
  "rounds": [
    {
      "round": 1,
      "kind": "review",
      "files": ["review-code-reviewer.md"],
      "range": "<merge-base>..<sha>",
      "shaBeforeFix": null,
      "must": 1,
      "should": 2,
      "could": 3
    }
  ],
  "stops": [{ "marker": "PLAN GAP", "agent": "web-implementer", "routedTo": "planner", "resolved": true, "amendment": "A1" }],
  "verification": { "journeys": [{ "id": "J1", "kind": "cli", "result": "passed", "evidence": "verify-cli.log" }] },
  "decisions": [
    {
      "question": "…",
      "askedBy": "planner",
      "askedAt": "2026-11-02",
      "answeredAt": "2026-11-02",
      "kind": "task",
      "appliedTo": "issue 42, Decisions that apply",
      "commit": null
    }
  ],
  "pr": { "url": null, "draft": false, "draftReason": null },
  "updatedAt": "2026-11-02T10:15:00Z"
}
```

## Values

| Field                          | Allowed values                                                                                                                                                                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `input.kind`                   | `issue`, `file`                                                                                                                                                                                                                                                                |
| `status`                       | `running` (the flow is in progress), `needs_decision` (waiting for <owner>'s answer to `DECISION NEEDED`), `blocked` (stopped for another reason, e.g. a failed restart or a dirty working directory; <owner> has received a report), `done` (PR created, or dry run finished) |
| `step`                         | 1–8 according to `SKILL.md` (1 Start, 2 Plan, 3 Implement + gates, 4 Review, 5 Fix, 6 Re-review, 7 Verify, 8 PR)                                                                                                                                                               |
| `agents.<key>`                 | The key is the brief's name: `<agent>`, `<agent>-r<n>`, `<agent>-v<n>` or `<agent>-retry`, so that a new run does not overwrite the previous one.                                                                                                                              |
| `agents.<key>.agentId`         | The agent ID that the Agent tool gave when the agent was started with `subagent_type: <agent>`. `SendMessage` goes to it (`to`). If it is missing or the agent cannot be resumed: new agent with the same brief and a new ID.                                                  |
| `agents.<name>.status`         | `pending`, `running`, `done`, `partial` (maxTurns reached or self-check missing), `failed` (also after restart), `skipped`                                                                                                                                                     |
| `agents.<name>.restarts`       | 0 or 1. More than one restart is never made.                                                                                                                                                                                                                                   |
| `gates[].attempt`              | 1–3 per gate step (step 3, step 5, step 7 and step 8)                                                                                                                                                                                                                          |
| `pr.draftReason`               | `null`, `"gates red"`, `"MUST remaining after round 3"`, `"verification failed after verify round 3"`, `"plan gap unresolved"`, `"CI red"`                                                                                                                                                 |
| `fixRounds`, `verifyFixRounds` | 0–3 each: review budget and the separate verification budget.                                                                                                                                                                                                                  |
| `rounds[].kind`                | `review`, `re-review`, `verify`, `verify-re-review`. Files, `range`, `shaBeforeFix` (or `null`) and the MUST/SHOULD/COULD counts per round.                                                                                                                                    |
| `commits`                      | Short SHAs of the commits the orchestrator made on the branch, in order.                                                                                                                                                                                                       |
| `updatedAt`                    | UTC time of the last write, taken from `date -u +%FT%TZ` at write time, never a placeholder.                                                                                                                                                                                   |
| `stops[]`                      | `marker` (`PLAN GAP`, `FIX UNCLEAR`, `TEST WRONG`), `agent`, `routedTo`, `resolved`, `amendment` (`A<n>` or `null`).                                                                                                                                                           |
| `verification.journeys[]`      | `id`, `kind` (`ui`/`cli`), `result` (`passed`, `failed`, `skipped`), `evidence` (file).                                                                                                                                                                                        |

`decisions[]`: `question`, `askedBy`, `askedAt`, `answeredAt`, `kind` (`task`, `coding-rule` or `product`), `appliedTo` (`issue #<n>, Decisions that apply`, or the file and section, for example `<spec file> REQ-12`) and `commit` (short SHA, `null` for `task`). See `ask-owner`.

`dryRun: true` and `status: "done"` mean that the dry run stopped before push and `gh pr create`.
