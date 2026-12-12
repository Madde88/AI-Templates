# Lessons learned

§15–16 of the playbook. What running the workflow taught, as rules with their source, and a glossary. The reasons behind each rule are in [README.md](README.md) and [running.md](running.md) at the section named in brackets.

## 15. Lessons

Each line in the sections below is approved: its source is a rule in an AI file of the kit (the owner reviews and merges every change to them, `AGENTS.md`) or an owner decision. What the parent orchestrator observed in its runs but the owner has not approved is under [Candidates](#candidates-not-approved).

### Roles [§2]

- There are three levels: parent orchestrator, session orchestrator, agents. A session started by another session is never the parent, whoever writes to it. — `CLAUDE.md`, `parent-orchestrator` (owner decision)
- The parent never implements new behaviour; it starts `/implement` sessions and relays. — `parent-orchestrator` (owner decision)
- Session orchestrators read agents' return texts, never their transcripts or output files. — `CLAUDE.md`, `implement` → "Lean orchestrator"
- Start every agent with `subagent_type`; a fork or `general-purpose` agent ignores the agent file and escapes the guard. — `implement` → "Lean orchestrator"
- Read-only is enforced by a hook that fails closed, not by an instruction. A finding that a rule is unverified is fixed by proving it with docs and a test, never by dropping what the owner asked for. — `.claude/hooks/readonly-guard.mjs` (owner decision)
- Child sessions may be blocked from marking PRs ready and writing to issues; the parent does those steps. — `parent-orchestrator` → "Steps only you do"

### Triage [§3]

- Small changes (about 20 lines, at most 2 files, no behaviour, dependency, settings, hook or CI change) only after asking the owner; everything else goes to `/implement`. — `parent-orchestrator` → "Small changes"
- Small issues that belong together or block each other run as one run and one PR, unless the owner wants them separate. — `parent-orchestrator` (owner decision)
- Do not start an issue that needs refinement or has an open product question. — `parent-orchestrator` (owner decision)
- "Just do it" sets autonomy, not the quality bar; state the triage in one line first. — the owner's working preferences (owner decision)

### Pipeline and review [§4–5]

- The planner decides every architectural detail; juniors stop with a marker instead of choosing. — `implement` → "Stop markers"
- maxTurns: continue once, restart once with a narrower brief, then blocked. — `implement` → "maxTurns and restart"
- At most 3 gate runs, 3 review fix rounds and 3 verification fix rounds; then a draft PR with the reason. — `implement/references/review-fix-pr.md` (owner decision)
- No requirement, plan decision or demonstrated fault means COULD; "no findings" is a valid result. — `review-checklist` → "Grades"

### Questions and decisions [§6]

- Technical questions from a child go back with "decide yourself"; only product questions reach the owner. A question the owner could answer only by knowing the implementation is technical; if it must reach the owner, ask it openly as technical. — `parent-orchestrator`, `ask-owner` (owner decision)
- Relay a child's question and the owner's answer verbatim. — `parent-orchestrator` (owner decision)
- Offer clickable options only when the recommended one is likely; mark exactly one as recommended. — `parent-orchestrator` (owner decision)
- A question about something visible carries one screenshot per option. — `ask-owner` (owner decision)
- Answers go to the issue, a skill, the spec or the roadmap; never to a decision log. — `ask-owner` → "Apply the answer" (owner decision)

### Nothing only in context [§7]

- Every follow-up, gap or open question becomes an issue or an issue comment at once. — a lesson from running the workflow, approved in practice
- An agent denied an action that is its job gets a narrow, written allow rule in the repository (paired with deny rules), reviewed in a PR; the owner is not made to do the routine step, and the denial is never worked around. — `parent-orchestrator` (owner decision)
- Follow-ups waiting for refinement go in one inbox file that only the parent reads. — `parent-orchestrator` → "Refinement inbox"

### PR flow [§8]

- Only the owner merges. — `AGENTS.md`
- Before "ready", merge all ready branches onto `main` in sequence and run the full gate. A clean text merge broke lint once: one PR moved a test helper, another added users of its old path. — `parent-orchestrator` (owner decision)
- A slice that depends on an unmerged PR starts from its branch and uses merge commits only, no rebase or force-push. — `git-pr-conventions` → "Stacked PRs and merge"
- The PR's upper part is at most 3000 characters, written short first; details below have no cap. — `git-pr-conventions` (owner decision)
- PR images always have alt text: the GitHub mobile app shows an empty-alt image from a private repo as a blank box. — `git-pr-conventions` (owner decision)
- The parent keeps at most one open PR of its own and adds small changes to it as commits. — `parent-orchestrator` → "Own PRs" (owner decision)

### Running [§10–13]

- `/lesson` proposes one home, the wording and the reason, writes only after the owner's yes, and replaces rules instead of appending. Only the owner or the parent starts it. — `lesson` (owner decision)
- A skill states the current rule, not its history. — `ai-files` (owner decision)
- Read the documentation, not memory; for every AI-file change, read the Claude Code docs page first. — `docs-lookup` (owner decision)
- Night mode: no text on routine events, only questions and blockers; one status when the runs are done, with what to merge and the open questions. — `parent-orchestrator` (owner decision)
- Keep the handoff as a dated file and read the newest one right after a compaction or a restart. — `parent-orchestrator` (owner decision)
- At most 4 active child runs, critical path first, then work that sets a pattern (a shared helper, a convention test, a skill rule) before features. — `next` (limit), `parent-orchestrator` (order) (owner decision; raised from 3)
- A child's final report names the head commit sha its gates ran on and the counts; a run once reported green from a stale log. — `parent-orchestrator`, `testing-standards` §1
- After each merge batch the parent closes issues another PR finished and keeps the board true. — `parent-orchestrator` (owner decision)

### Flaky tests and CI [§9, §12]

- A bug or flake run proves the cause before changing code; a flake can be a product bug, and retries, longer timeouts, skips, serial mode and fewer workers are never the fix. — `testing-standards` §6, `parent-orchestrator`
- Before blaming a PR for a red test, run the same test with `--repeat-each 10` on `main` (A/B). — `testing-standards` §6, `references/debugging.md`
- Read the CI log for worker count and step times before optimising: a 2-CPU runner reported "1 worker" until the worker count was set. — `testing-standards` §10
- CI minutes run out: a private repo's quota was used up in 8 days by per-push CI on drafts. Run workflows only on ready PRs with path filters, skip push-to-`main` runs, run browser tests nightly with a code-path skip and give non-code PRs a light workflow; a mixed PR went from about 35 to about 16 minutes and a docs-only PR to about 1. — `testing-standards` §10
- Long test runs only for code changes, locally too, and once per run before the PR. — `implement` step 3 and step 8

### Usage and budget [§12]

- Plan parallel runs by size per usage window, not only by count; keep one big run at most, early in a window. — `parent-orchestrator`
- Check the weekly limit before starting runs, and never interrupt a running session to save budget. — `parent-orchestrator`
- Near a usage cap, push a `wip:` commit after every step, not only before review. — lesson from running the workflow
- Reuse existing code: search for an existing function, component, hook or constant before writing one; a re-implementation is a MUST finding in review. — `coding-rules-general` Q5, `review-checklist` Q5
- Write decisions with their real owner: the owner's decisions as "(Owner YYYY-MM-DD)", the orchestrator's as the issue number. — `ask-owner`

### Candidates (not approved)

These are **candidate, not approved**. They are not rules; each waits for the owner's decision through `/lesson`. "Observed" items come from the parent orchestrator's runs; the rest were collected in an issue of candidates. Items marked _stack_ would not transfer as generic rules.

- Check an older issue's criteria against `main` before starting it; other PRs may have done parts of it [§3]. — observed, not approved
- Ask in user terms: a question the owner answered with "?" had been phrased in implementation terms [§6]. — observed, not approved
- Lesson candidates collect in one issue until approved [§7]. — observed, not approved
- A one-time merge permission does not carry over [§8]. — observed, not approved
- A stacked PR says "builds on PR <n>; merge after", and conflicts with unmerged PRs wait for their merge [§8]. — observed, not approved
- When two PRs touch the same file, decide the merge order up front; the second merges `main` after the first [§8]. — observed, not approved
- Run a new scheduled workflow once by hand right after it merges; the first scheduled run can be delayed or skipped [§9]. — observed, not approved
- Put the required environment and "stop leftover servers" in every brief and child prompt: a missing rate-limit key made dozens of signed-in end-to-end tests fail, and a stale dev server reused by `reuseExistingServer` gave the same failure [§9]. — observed, not approved
- When CI is unavailable, the local full gate with the real database is authoritative, and the PR says so [§9]. — observed, not approved
- A pure refactor of test code is proven: sorted test list unchanged, requirement IDs equal, line counts before → after, an independent equivalence review [§9]. — observed, not approved
- Big audits are split per part with a coverage check, and each ends with a lesson and a gate [§9]. — observed, not approved
- Repeat new or changed end-to-end tests (`--repeat-each 10`) on every browser and viewport project they run on, not only Chromium: a one-in-ten mobile WebKit flake from a changed tap helper passed a Chromium-only repeat [§9]. — observed, not approved
- Check state cheapest first: notifications, then session summaries, then transcript events only when stuck (about 10× the cost) [§11]. — observed, not approved
- Before the owner sleeps, schedule a restart check after the usage window resets, and restart stopped sessions with "continue where you were" [§12]. — observed, not approved
- Near a usage cap, a run saves on extra rounds, never on the review screenshots or required gates [§12]. — observed, not approved
- Write a handoff file before `/compact`; keep nothing in context that is not also in a file or an issue [§13]. — observed, not approved

- Fix every security COULD finding, not only MUST and SHOULD. — candidate, not approved
- Cap the planner's research (time or sources) so planning does not eat the run's budget. — candidate, not approved
- A question with an obvious answer is a requirement, not a question: write it into the plan instead of asking. — candidate, not approved
- Land cross-cutting changes (renames, moved helpers) in their own small PR first. — candidate, not approved
- Every review states the measure it improves ("fewer tests" is not "shorter test code"). Today this is practice for test-refactor reviews only. — candidate, not approved
- Record the stale-server failure in the testing skill: a server on the e2e port without the required key is reused by `reuseExistingServer`. — candidate, not approved (_stack_: Playwright)
- Measure touch targets from viewport screenshots: Chromium full-page screenshots drop coarse-pointer emulation. — candidate, not approved (_stack_: Playwright)
- Enforce `'use client'` for barrel-exported hook files with a check. — candidate, not approved (_stack_: Next.js)
- Safari and iOS have no `requestIdleCallback`; feature-detect it. — candidate, not approved (_stack_: web)

## 16. Glossary

| Term                 | Meaning                                                                                                                                                           |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner                | The human who makes product decisions, answers questions and merges. In the worked example, the project's maintainer.                                                                 |
| Parent orchestrator  | The owner's own session. Starts child sessions, triages and relays questions, does the parent-only steps, never implements.                                       |
| Child session        | A session the parent started, usually running `/implement <n>`. Reports to the parent; never acts as the parent.                                                  |
| Session orchestrator | The session running `/implement`. Writes briefs, starts every agent, runs gates, commits, opens the PR; writes no product code.                                   |
| Agent                | A custom subagent in `.claude/agents/` with its own model, tools, turn limit and preloaded skills. Cannot start other agents.                                     |
| Senior, junior       | Opus agents that decide or grade (planner, reviewers) and Sonnet agents that execute a precise brief and stop with a marker (implementers, test-engineer, fixer). |
| Brief                | A short file per agent run under `.implement/<id>/briefs/`: role, read first, task, area, constraints, output, self-check. Paths, not content.                    |
| Routing              | The table that maps touched paths to the implementer that owns them and the reviewers they add. The actual diff decides.                                          |
| Fast track           | The shortened flow for a diff with only documentation and configuration: no test-engineer, no UI verification, code-reviewer only.                                |
| Gate                 | The one command that must be green before a commit (for example `pnpm check`). The full gate adds the slow suites.                                      |
| Journey              | A user journey from the plan, verified end to end: `kind: ui` by ui-verifier and ux-reviewer, `kind: cli` by running its commands.                                |
| Stop marker          | A line a junior writes instead of choosing: `DECISION NEEDED`, `PLAN GAP`, `FIX UNCLEAR`, `TEST WRONG`.                                                           |
| Self-check           | The `## Self-check` section that ends every agent's output file; without it the agent's work does not count.                                                      |
| Decision home        | The one place an answer is written: the issue's "Decisions that apply", a skill, the requirements spec or the roadmap. Never a log.                               |
| † value              | In a requirements spec, a proposed value that makes a criterion testable. Used as a named constant and listed as a question; not a decision.                |
| Draft reason         | Why a PR stays a draft, stated first in the report: gates red, MUST remaining, verification failed, plan gap, CI red.                                             |
| Stacked PR           | A PR whose base is another unmerged PR's branch. Merge commits only; "builds on PR <n>; merge after".                                                                 |
| Combined suite       | All ready PR branches merged onto `main` in sequence, with the full gate run on the result, before any is marked ready.                                           |
| Part                 | A deployable or package with its own `CLAUDE.md`, skills and implementer (for example `apps/web`, `apps/api`).                                                    |
| Handoff file         | The parent's dated file of live state (runs, questions, check-ins, next steps), written before `/compact` and read first after it, so a new session can continue. |
| Lesson               | A learning saved by `/lesson` in exactly one AI file, after the owner's approval.                                                                                 |
| Retro                | The periodic review of the AI files with the `ai-files` checklist, about every five runs.                                                                         |
