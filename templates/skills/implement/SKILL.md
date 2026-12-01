---
name: implement
description: '/implement [issue|task file] [--dry-run]: builds an issue from plan to PR — planner (Opus) plans every architectural detail, Sonnet implementers and test-engineer build, code-reviewer (Opus) reviews with fix instructions, fixer fixes, re-review up to 3 rounds, user journeys verified, PR report. The session that runs it is the session orchestrator. Use only when <owner> or the session prompt asks to build that issue or task file with it; never in an agent, and never to start another issue.'
argument-hint: '<issue-number|path to task file> [--dry-run]'
---

<!-- kit version 2026-12-01 -->

# implement

Input: `$ARGUMENTS`. `$0` is the issue number or the path to a task file. The flow is a dry run if `--dry-run` appears anywhere in `$ARGUMENTS` (normally `$1`). If the input is empty: ask <owner> for an issue number or task file and stop.

**You, the session running `/implement`, are the session orchestrator.** The agents in `.claude/agents/` lack `Agent` in `tools` and cannot start other agents, so every agent is started from here. You write briefs, start agents, run gates, commit and create the PR. You write no product code yourself.

References (read when the step needs them, and re-read them after a compaction):

- [references/routing.md](references/routing.md): which agents and reviewers per touched path, the fast track, who owns a failing gate and the parts' skills.
- [references/brief-template.md](references/brief-template.md): the template for every brief.
- [references/state-schema.md](references/state-schema.md): `state.json` and the folder contents.
- [references/review-fix-pr.md](references/review-fix-pr.md): steps 4–8 (review, fix, re-review, verify, PR) with commands and checks.
- `git-pr-conventions` (branch, commits, PR, images), `ask-owner` (questions to <owner> and applying the answers), `review-checklist` (the finding format the checks below count on).

## Lean orchestrator

- Pass paths, not content. An agent is started with the prompt `Brief: .implement/<id>/briefs/<agent>[-r<n>|-v<n>|-retry].md`.
- **Start every agent with the Agent tool and `subagent_type: <agent name>`** (the file name in `.claude/agents/`), never as a fork, without `subagent_type`, or as `general-purpose`. Otherwise the agent inherits your conversation, the agent file's `tools`, `model`, `maxTurns` and `skills` do not apply, and the readonly guard (which reads `agent_type`) does not protect.
- Save the agent ID from the Agent tool in `state.json` → `agents.<key>.agentId`; the key is the brief's name (`code-reviewer-r2`, `fixer-v1`, `fixer-retry`). After a compaction the ID exists only there.
- Read only `state.json`, the end of `gates.log`, the `## Routing` section of `plan.md`, the file lists `changed-r<n>.txt` and the agents' return texts (at most 10 lines).
- Never read transcripts. Check status with `ls -l` and `wc -l`, and count findings with `grep -c`.
- Do not read the codebase, skills or the research in the orchestrator. Name them in the brief; the agent reads them.
- The parts' skills (`<part>/.claude/skills/`) are not preloaded in the agents. Give their `SKILL.md` paths in every brief according to `routing.md` → "Parts' skills", and choose them only from the `parts:` line in `## Routing` (planner excepted).
- Agents run in the background. Be available to <owner> in the meantime. Start independent agents in **one** message. Reuse a finished agent with `SendMessage` when its context is still relevant (TEST WRONG, gate failure, a new fix round).
- **`SendMessage` always goes to `to: <agentId from state.json>`**, never to the agent type. If it cannot be resumed: start a new agent of the same type with the same brief plus a line about what to do now, and save its ID.
- If you need a fact from an output file to answer <owner>: ask the agent via `SendMessage` for one line, instead of reading the file.

## Common check after each agent

Run after every return, before the next step:

```bash
D=.implement/<id>
ls -l "$D/<output file>" && wc -l "$D/<output file>"
grep -c '^## Self-check' "$D/<output file>"          # must be 1
grep -n 'DECISION NEEDED\|TEST WRONG\|PLAN GAP\|FIX UNCLEAR' "$D/<output file>"      # must be empty
```

- Was the agent started with `subagent_type: <agent name>`, and is its `agentId` in `state.json`? Otherwise the result does not count: start it again correctly.
- No file, no `## Self-check`, or the return marked as partial: the agent is **incomplete**, see "maxTurns and restart".
- `DECISION NEEDED`: see "Missing decisions". `TEST WRONG`: send the line via `SendMessage` to test-engineer's `agentId` and the answer back to the implementer. `PLAN GAP` and `FIX UNCLEAR`: see "Stop markers".
- Writing agents: `git status --porcelain` must show only files within the agent's area in `plan.md`. A file outside the area is sent back to the agent.
- Update `state.json` (the agent's `status`, `output`, `restarts`, `agentId`).

## Fast track

If the actual diff touches only documentation or configuration: planner → the owner of the files → gates → **only code-reviewer** (review and re-review) (plus security-reviewer for CI or Claude settings files) → fixer if there are findings → docs-keeper → PR. Journeys of `kind: cli` are still run in step 7; there is no ui-verifier. Conditions and check command: `routing.md` → "Fast track".

## Missing decisions

When an agent writes `DECISION NEEDED`:

1. Triage first: if the question is a technical choice or a skill-versus-issue quality clash (`ask-owner`), `SendMessage` it back to planner ("Task C: decide this yourself and record it under Technical choices") and do not ask <owner>.
2. Otherwise `status: "needs_decision"` in `state.json`. Let independent agents continue; start nothing that depends on the answer.
3. Ask <owner> according to `ask-owner` (one question at a time, in <owner language>; through the parent orchestrator when one started this session, see "Cloud and local") and apply the answer where `ask-owner` says: a task-specific answer in the issue's "Decisions that apply" field, a coding rule in the right skill, product behaviour or scope in `<spec file>` or `<roadmap file>`, committed on this branch. Only you do this, never an agent, and the answer is never appended to a decision log.
4. Log it in `state.json` → `decisions`, send `Answer applied: <appliedTo> — <the line>` via `SendMessage` to the agent's `agentId` and let it continue (planner re-plans). `status: "running"`.

This is the only case where the flow pauses for <owner>. The plan needs no approval.

## Stop markers

Juniors (implementers, test-engineer, fixer) make no architectural decisions. They stop with a marker line in their output file and return text. Log each in `state.json` → `stops`.

- **`PLAN GAP: <step> — <undecided> — options seen: A) … B) …`:** `status` stays `running`. `SendMessage` the line to the planner's `agentId` ("Task C: amend plan.md"). Planner appends `A<n>` under `## Plan amendments` and returns one line (a business rule becomes `DECISION NEEDED`, see "Missing decisions"). Then `SendMessage` the implementer "Plan amended: A<n>". The same gap twice: `status: "blocked"`, `pr.draftReason: "plan gap unresolved"`, report to <owner>.
- **`FIX UNCLEAR: <finding ID> — <what is ambiguous>`:** `SendMessage` the line to the `agentId` of the reviewer that owns the finding prefix (`cr` code-reviewer, `sr` security-reviewer, `dr` database-reviewer, `ux`, `uv`, `cv`, `dv` database-reviewer). The reviewer appends `## Clarifications` to its review file. Then resume the fixer with `SendMessage`.
- **`TEST WRONG`:** unchanged, see the common check.

## maxTurns and restart

- `maxTurns` in the agent file is a hard limit. The return is then marked as partial, and the agent can be resumed.
- Wait for the notification when a background agent is done; in between, check only with `ls -l` and `wc -l`.
- If the agent is incomplete: ask it to continue and finish **once** via `SendMessage` to its `agentId`.
- If that does not help: narrow the task or split it into two briefs (`<agent>-retry.md`), and restart **once** (new `agentId`, `restarts: 1`).
- If the restart fails too: `status: "blocked"`, and report the situation to <owner>: agent, step, which files exist (`ls`) and a proposal.

## Cloud and local

The flow runs the same in a cloud session and in a local terminal; only how a child session reaches its parent differs.

- **Resuming an agent** (`SendMessage` to its `agentId`) works in both: <https://code.claude.com/docs/en/sub-agents.md#resume-subagents>.
- **Questions to <owner> and the final report:** cloud session started by a parent: `send_message` to `@parent`. Local: from a session started by another local session use cross-session messaging (`ListAgents`, `SendMessage`, Claude Code v2.1.224 or later, <https://code.claude.com/docs/en/cross-session-messaging.md>); a session you started yourself asks you directly.
- **Waiting for CI** (step 8 item 5): `gh run watch` works everywhere. A cloud session may subscribe to PR activity; locally poll with `/loop` (<https://code.claude.com/docs/en/scheduled-tasks.md>).
- **Parallel runs** each need their own checkout: locally the parent starts each child with `--worktree` (`parent-orchestrator` → "Cloud and local", <https://code.claude.com/docs/en/worktrees.md>); a cloud session has its own container.

## Evidence

- Evidence instead of claims: every step has a check that you run yourself, and every agent ends its file with `## Self-check`. An agent's "done" without a file and self-check does not count.
- `SKIPPED (<reason>)` never counts as green, whether in gates, tests or UI verification.

## The flow

### 1. Start

```bash
git status --porcelain                                  # must be empty
git check-ignore -q .implement/state.json && echo ignored   # must print "ignored"
git fetch origin
mkdir -p .implement/<id>/briefs
```

- `<id>` = the issue number, or the task file's name without extension in kebab-case.
- The task: `gh issue view <n> > .implement/<id>/issue.md`, or `cp <file> .implement/<id>/issue.md`. Task files must be in the repo, preferably gitignored under `.implement/tasks/`; the session cannot read a file outside the working directory without approval. Do not read it; get the title with `gh issue view <n> --json title -q .title`.
- Issue from `.github/ISSUE_TEMPLATE/task.yml`: a private repo does not enforce its required fields on GitHub. `grep -A2 -E '^### (Requirement IDs|Acceptance criteria)[[:space:]]*$' .implement/<id>/issue.md | grep -c '_No response_'` must be 0; otherwise `status: "blocked"` and ask <owner> to fill them in.
- If `state.json` already exists: resume from `step` and read only `state.json`.
- **Base = the branch you are on when `/implement` starts**, since that is the one with the AI files. Get it with `git branch --show-current` and save it in `state.json` → `base`. If you are on `main`: `git pull --ff-only` first. If you are on another branch (stacked PR, not `worktree-<name>` and no `Base:` in the prompt) it must exist on origin (`git rev-parse --abbrev-ref @{u}`). If the prompt says `Base: <branch>` (a local stacked run; `--worktree` starts from `main`): `git fetch origin <branch>` and that branch is the base. Otherwise, if HEAD is detached (empty output, as in a fresh cloud session) or on a `worktree-<name>` branch without upstream (a local `claude --worktree` session): `git fetch origin main`, and if `git merge-base --is-ancestor HEAD origin/main` succeeds the base is `main`; otherwise `status: "blocked"` and ask <owner>. If another branch has no upstream: `status: "blocked"` and ask <owner>. If the branch is ahead of its upstream (`git status -sb` shows "ahead"): `status: "blocked"` and ask <owner> to push first, otherwise unpushed commits are silently lost when the new branch is created from `origin/<base>`. Apart from those two cases, never choose `origin/main` on your own.
- Branch according to `git-pr-conventions`: `git switch -c feat/<id>-<slug> origin/<base>`.
- `test -d <dependency dir> || <install command>`: a fresh local worktree has no dependencies.
- Write `state.json` with `status: "running"`, `step: 1`.
- **Check:** `git branch --show-current` is the new branch and never `main`, and `test -f .claude/skills/implement/SKILL.md` succeeds on it (otherwise the base is wrong). If the working directory is dirty or `.implement/` is not ignored: `status: "blocked"` and ask <owner>.

### 2. Plan (planner)

- Brief to planner, Task A. Start.
- **Check:** common check on `plan.md`, and `grep -c '^## Routing' plan.md`, `grep -c '^## Architecture decisions' plan.md`, `grep -c '^## Decisions that apply' plan.md` and `grep -c '^## User journeys' plan.md` are each 1. Read only the routing:
  `awk '/^## Routing/{f=1;next} /^## /{f=0} f' .implement/<id>/plan.md`
- Enter `requirements`, `fast-track`, `implementers`, `parallel`, `reviewers`, `parts` and `journeys` (`{ "ui": n, "cli": n }`) in `state.json`. If the `parts:` or `journeys:` line is missing, send back to planner. Compare with `routing.md`; if an agent that the routing requires is missing, send back to planner.
- No approval of the plan is required.

### 3. Implement and gates

- **test-engineer** (not in the fast track) starts in parallel with the implementers and sees only `plan.md`.
- **Implementers** run in parallel only if `parallel: yes`: the files are disjoint and nobody changes a dependency manifest or lockfile. Otherwise in the order `routing.md` gives (shared libraries first, then the backend, then the UI), and the next one starts when the previous has passed the common check.
- **Check:** common check per agent. `TEST WRONG` and `PLAN GAP` are handled before the gates.
- When everyone is done, run the gates:

```bash
<gate command> > .implement/<id>/gates.log 2>&1; echo "exit=$?" >> .implement/<id>/gates.log
tail -n 40 .implement/<id>/gates.log
```

- `exit=0`: commit according to `git-pr-conventions` (`git add -A`, message with requirement ID). Go to step 4.
- Otherwise: find the failing package or task in the last lines (for example `<package>#lint`, or the failing project and target your tool prints), look up the owner in `routing.md` and send via `SendMessage`: the path to `gates.log` and the name of what failed, not the log contents. Run the gates again.
- **At most 3 runs** per gate step. If the third fails: commit anyway (`git add -A`, message `wip: … (gates red)`) so that the draft PR contains the work, set `pr.draft: true` and `pr.draftReason: "gates red"`, and go straight to step 8.
- Gates that cannot be run are `SKIPPED (<reason>)` and never count as green.
- Long suites (`<full gate command>`, a package's slow tests, repeated browser runs) run once per run, in step 8 before the PR, in the background (Bash `run_in_background`, output to `.implement/<id>/full.log`), and you read its last lines when it ends. No agent runs or waits on one; a failure goes to the owner like a gate failure.
- Log every run in `state.json` → `gates`.

### 4. Review r1

- Diff to `diff-r1.patch` and `changed-r1.txt`. Choose reviewers from `changed-r1.txt` against `routing.md`; the actual diff decides.
- **code-reviewer** (always), **security-reviewer** and **database-reviewer** (per the routing) start in one message. They write findings with fix instructions (`review-checklist`: What, Where, How, Verify).
- If two reviewers conflict on the same file: planner (Task B) writes `synthesis.md`. Priority: **security > correctness and spec > accessibility and UX > maintainability > style**; business decisions go to <owner>.
- **Check:** common check per file and count the findings with `grep -c '^- \[MUST\]'` and `grep -c '^- \[SHOULD\]'`. Enter the counts in `state.json` → `rounds` (`kind: "review"`). If MUST and SHOULD are both 0: go to step 7.

### 5. Fix

- Save `rounds[].shaBeforeFix` (`git rev-parse HEAD`) and set `fixRounds += 1`. Collect the IDs of the open MUST and SHOULD in `ids-r<n>.txt`.
- Findings go to fixer. The brief lists the IDs, the review files and any clarifications. Every ID must be answered (regex `\b[a-z]{2}[0-9]+-[0-9]+\b`).
- Gates as in step 3 (own count, at most 3). Commit `fix(<scope>): address review round <n> [<requirement ID>]`.

### 6. Re-review r(n+1)

- Scope is the fix diff only: `git diff <shaBeforeFix>..HEAD` plus the listed finding IDs.
- code-reviewer always; security-reviewer only if it had a MUST or SHOULD; database-reviewer if it had a MUST or SHOULD or the fix diff meets `routing.md` → "Database review". Files `review-<agent>-r<n+1>.md`.
- MUST or SHOULD above 0 and `fixRounds < 3`: back to step 5. MUST above 0 and `fixRounds = 3`: draft PR with `pr.draftReason: "MUST remaining after round 3"`, go straight to step 8. Otherwise go to step 7.

### 7. Verify (own budget of 3 fix rounds)

- Run the journeys listed in `journeys:`. `kind: ui`: ui-verifier (desktop and mobile touch), then ux-reviewer with its screenshots. `kind: cli`: you run the commands of each journey from `plan.md` → `## User journeys` into `verify-cli.log` (after verify-fix <n>: `verify-cli-v<n>.log`) and compare with the expected result.
- A failed journey or a MUST or SHOULD from `uv`, `ux`, `cv` or `dv` (latest round's files only), with `verifyFixRounds < 3`: verify-fix. `verifyFixRounds += 1`, fixer (`fixer-v<n>.md`), gates, commit `fix(<scope>): address verification round <n> [<requirement ID>]`, code-reviewer re-reviews that fix diff (`review-code-reviewer-v<n>.md`, IDs `cv<n>-k`; database-reviewer too when `routing.md` → "Database review" prints a path for the fix diff: `review-database-reviewer-v<n>.md`, IDs `dv<n>-k`; MUST and SHOULD of both join the next verify-fix), then re-verify only the failed journeys.
- `verifyFixRounds = 3` and a journey still fails or a `uv`, `ux`, `cv` or `dv` MUST remains: draft PR with `pr.draftReason: "verification failed after verify round 3"`. The review budget `fixRounds` is not used here.
- Record every journey in `state.json` → `verification`. A journey that could not be run is `skipped`, never `passed`.

### 8. PR

- First the long suites (step 3), once, after the last fix round and merging `origin/main`; a red suite goes to its owner and then runs again (tests run only before the PR is marked ready). A PR that changes no code (the code paths of your CI, see `testing-standards` §10) runs the light gates (formatter check and `<AI-file check command>`) instead of `<full gate command>`.
- docs-keeper writes `pr-report.md` following `.github/pull_request_template.md`. With `--dry-run` the flow stops before push and `gh pr create`. Never push to `main`.
- Details and commands: [references/review-fix-pr.md](references/review-fix-pr.md).

Read [references/review-fix-pr.md](references/review-fix-pr.md) before step 4, and before step 8 when you jump there directly.
