---
name: next
description: '/next: lists the open issues that can start now, critical path first, proposes at most <max parallel runs> parallel runs with merge-conflict warnings, and reports drift in the "blocked by" links and the critical-path labels. Read-only. For <owner> or the parent orchestrator.'
allowed-tools: Bash(node scripts/next-cli.mjs)
---

<!-- kit version 2026-12-01 -->

# next

Answers "which issues can start now, and which in parallel?" from GitHub "blocked by" links, open PRs and the `critical-path` label. Nothing is kept in a hand-maintained list.

This skill needs `scripts/next-cli.mjs` (with `scripts/next.mjs`, `next-graph.mjs` and their tests). The kit does not copy them: write them from the description in the kit's `templates/README.md`, or drop this skill and the `/next` step in `parent-orchestrator`.

- Ready: open issues whose blockers are all closed and that no open PR already covers (`Closes #n` or a `*/<n>-*` branch), with the issues each unblocks.
- Ranked: `critical-path` label first, then most issues unblocked (transitively), then lowest number.
- Parallel: at most `<max parallel runs>` of the ranked issues, with a warning per pair that shares a `part:` label or both mention `<shared contract term, for example a schema version>`.
- Drift: `#n` in an issue's Dependencies without a "blocked by" link (lines containing "merge before" are ignored), `critical-path` labels that are not a longest open chain, and cycles.

## Run

From the repo root, exactly once: `node scripts/next-cli.mjs`.

## Show

1. The stdout verbatim in a `text` code block.
2. Then 1–3 sentences in <owner language> for <owner>: what can start now and what can run in parallel. Mention any drift or warning.

## Never

- Create, edit, label or close issues or PRs, fix drift, or start `/implement`. The report only proposes.
- Call anything but the script. It uses only `gh api` REST on `repos/{owner}/{repo}/...`, never GraphQL.
- Retry or work around a failure: show the last stderr lines and stop.

## Why at most 4

<owner> reviews and merges every PR, so more parallel runs only queue up. Set `<max parallel runs>` to what <owner> can review. The logic lives in `scripts/next.mjs` with tests in `scripts/next.test.mjs`.
