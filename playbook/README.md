# Agentic workflow playbook

A multi-agent Claude Code workflow that takes an issue from plan to pull request at a stated quality bar, with one human owner who decides and merges. It is written from running the workflow in practice (kit version 2026-12-12) so that you can run it in a new .NET API, .NET MAUI or Next.js project, in the cloud (claude.ai/code) or locally (Claude Code CLI or desktop).

## 0. How to read this

- **README.md** (this file, §0–9): the concepts and the rules, each with its reason.
- **[running.md](running.md)** (§10–13): operating it day to day: cloud and local mechanisms, lessons, token cost, usage caps, handoff.
- **[setup.md](setup.md)** (§14): installing the workflow in a new repository from the [template kit](../templates/).
- **[lessons-learned.md](lessons-learned.md)** (§15–16): what running it taught, and a glossary.

Conventions in this playbook:

- **The owner** is the human who makes product decisions and merges.
- Every rule has a one-line **why** and a **source**: a file in the kit, an owner decision or a lesson from running the workflow.
- "In the worked example, …" marks an invented example project, a task-tracker app called Taskly with a web part, an API part and a shared library. Copy the pattern, not the details: requirement IDs such as `TASK-21` and the owner's language belong to the example.
- Claims about Claude Code link to the official docs at `code.claude.com`. Features move fast; re-read the linked page before relying on a detail.
- Cloud and local are both first-class. Where the mechanism differs, [running.md → Cloud and local](running.md#cloud-and-local) has the mapping.

## 1. Why this workflow

- **Define the quality bar first.** Before work starts, write down what "industry standard" means for this task and what counts as "slop". _Why:_ an agent optimises for "done"; without a bar it accepts the first shortcut that passes.
- **One specialist per quality domain.** Each agent has a role, a quality bar, domain criteria and a produce → check → improve loop. _Why:_ a generalist reviewing its own work misses the faults its domain expert would catch. In the kit: planner, implementers per part, test-engineer, code-, security-, database- and ux-reviewer, ui-verifier, fixer, docs-keeper (`.claude/agents/`).
- **Evidence over claims.** Every agent writes an output file that ends with `## Self-check`; the orchestrator checks the file with `ls`, `wc -l` and `grep` before the next step. `SKIPPED (<reason>)` never counts as green. _Why:_ "done" in a return text costs nothing to write; a file with a self-check can be verified. Source: `skills/implement/SKILL.md` → "Evidence".
- **Pure domain logic with tests, no UI dependencies.** _Why:_ agents can test and review a pure module in isolation; UI-coupled logic needs a browser to verify. In the worked example this is rule `TASK-21` in `AGENTS.md`.
- **Never invent business rules.** A missing product decision stops that part of the work and goes to the owner (§6). _Why:_ an invented rule looks plausible, passes review and ships.

## 2. Roles: three levels

```text
owner
  │ talks to
  ▼
parent orchestrator ── the owner's own session: triage, relay, parent-only steps; never implements
  │ starts one child session per issue (at most 4 active)
  ▼
session orchestrator ── a child session running /implement <n>: briefs, gates, commits, PR; writes no product code
  │ starts every agent itself (agents cannot start agents)
  ▼
agents ── planner and reviewers (Opus) decide and assess; implementers, test-engineer, fixer (Sonnet) execute
```

- **Parent orchestrator:** by default a session the owner started. It starts child sessions, triages and relays questions, does the parent-only steps below, and never implements new behaviour itself. Source: `.claude/skills/parent-orchestrator/SKILL.md`.
- **Session orchestrator:** the session that runs `/implement <n>`. It writes briefs, starts agents, runs gates, commits and opens the PR. It stays lean: it passes paths, not content, and reads only return texts (§11). Source: `.claude/skills/implement/SKILL.md` → "Lean orchestrator".
- **Agents:** custom subagents in `.claude/agents/`. Leave `Agent` out of their `tools`, so they cannot start subagents ([sub-agents → available tools](https://code.claude.com/docs/en/sub-agents#available-tools)); every agent is started by the session orchestrator, which keeps one place that knows the state.
- **A child is never the parent, whoever writes to it.** A session started by another session never autostarts issues or acts on `/next`; it sends questions and its report to the parent. _Why:_ a child that believes it is the parent starts duplicate runs. Source: `CLAUDE.md` (owner decision).
- **Start agents by type.** Start every agent with the Agent tool and `subagent_type: <agent name>`, never as a fork or `general-purpose`. _Why:_ otherwise the agent file's `tools`, `model`, `maxTurns` and `skills` do not apply, and a hook cannot tell which agent is calling. Source: `implement` → "Lean orchestrator".

### Steps only the parent does

| Step                                                                    | Why the parent                                                                                                                                    |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mark a child's PR ready for review, only after the child's loop is done | In practice, auto mode blocked child sessions from it (`parent-orchestrator` → "Steps only you do"); "ready" means "owner's turn". |
| Write to issues (fields, `blocked by` links)                            | Same block; and one writer keeps the issue graph consistent for `/next`.                                                                          |
| Run the combined suite before "ready" (§8)                              | Only the parent sees every ready PR at once.                                                                                                      |
| Archive a child session after its PR merged, and stopped ones on a yes  | Keeps the session list readable; cheaper status checks (§11).                                                                                     |

### Read-only by hook, not by instruction

The planner and the reviewers may only write under `.implement/` and run read-only commands. A `PreToolUse` hook enforces it: hooks from settings files also fire inside subagents, and the input carries `agent_type` ([hooks → common input fields](https://code.claude.com/docs/en/hooks#common-input-fields)). Register it with `"onFailure": "block"`, so a crashing or missing hook blocks the call instead of letting everything through ([hooks → block the action when a hook fails](https://code.claude.com/docs/en/hooks#block-the-action-when-a-hook-fails)).

_Why:_ an instruction can be misread or argued around; a hook that fails closed cannot. In the kit: `.claude/hooks/readonly-guard.mjs` (`READONLY_AGENTS`), registered in `.claude/settings.json`, with tests in `.claude/hooks/*.test.mjs`. The kit copy is [templates/hooks/readonly-guard.mjs](../templates/hooks/readonly-guard.mjs).

## 3. Triage: small, medium or project

State the triage in one line before any work: "This is a project: planner, web-implementer, test-engineer; reviewed by code-reviewer and ux-reviewer." _Why:_ the owner sees at once whether the effort matches the task, and can correct it before tokens are spent.

| Class   | Criteria                                                                                                    | Who                                       | Review                               |
| ------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------ |
| Small   | About 20 changed lines or fewer, at most 2 files, no new behaviour, dependency, settings, hook or CI change | The parent itself, after asking the owner | The gate and the owner's PR review   |
| Medium  | One concern, one domain                                                                                     | One specialist agent                      | One independent reviewer agent       |
| Project | Everything else. **In doubt: project**                                                                      | The full `/implement` team (§4)           | Reviewers by touched path, verifiers |

- **Small still uses a branch, the gate and a PR.** The parent asks first ("This is a small change: what, in which files. Do it myself or run `/implement`?"). _Why:_ the owner decides what bypasses the team. Source: `parent-orchestrator` → "Small changes".
- **"Just do it" sets autonomy, not the quality bar.** It means fewer questions, not fewer reviewers. Source: the owner's working preferences (owner decision).
- **Small neighbouring issues run as one PR**, unless the owner wants them separate. _Why:_ one review instead of several; no conflicts between siblings. Source: `parent-orchestrator` (owner decision).
- **Check the issue is ready before starting.** Required issue-form fields filled (requirement IDs, acceptance criteria), no open product question. _Why:_ GitHub does not enforce required issue-form fields in a private repo, and a run started on an open question stops at the first `DECISION NEEDED`. Source: `implement` step 1.
- **Prototype gate for fan-out work.** When many similar items will be produced (icons, migrations, test files), get a small sample approved first. _Why:_ a wrong pattern copied fifty times costs fifty fixes.

## 4. The `/implement` pipeline

`/implement <issue> [--dry-run]` is a skill Claude may invoke, because a cloud `create_session` prompt cannot open with `/` and a message from another session is not a slash command; its description limits it to a session whose prompt asks for it, never an agent ([skills → control who invokes a skill](https://code.claude.com/docs/en/skills#control-who-invokes-a-skill)). The session that runs it is the session orchestrator.

| Step | Who                                                                  | Output                                          | Check by the orchestrator                                         |
| ---- | -------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------- |
| 1    | Orchestrator: clean tree, branch from the current base, `state.json` | `.implement/<id>/`                              | Branch is not `main`; `.implement/` is gitignored                 |
| 2    | planner (Opus): every architectural decision, routing, user journeys | `plan.md`                                       | Required headings present once; routing matches the routing table |
| 3    | Implementers and test-engineer in parallel, then the gate            | Code, acceptance tests, `gates.log`             | Files only in the agent's area; gate exit 0, at most 3 runs       |
| 4    | Reviewers chosen from the actual diff                                | `review-<agent>.md`                             | Count `[MUST]` and `[SHOULD]` lines                               |
| 5    | fixer (Sonnet) on open MUST and SHOULD IDs                           | Commits, `fixer.md`                             | Every finding ID answered; gate green                             |
| 6    | Re-review of the fix diff only                                       | `review-<agent>-r<n>.md`                        | Back to 5 while findings remain, at most 3 rounds                 |
| 7    | Verify user journeys: ui-verifier then ux-reviewer, or CLI commands  | Screenshots, `ui-verifier.md`, `verify-cli.log` | Every journey passed, own budget of 3 rounds                      |
| 8    | docs-keeper writes the PR report; orchestrator pushes, opens a draft | `pr-report.md`, draft PR                        | Length check; CI green before "ready"                             |

- **Routing by touched path.** A table maps paths to the implementer that owns them and the reviewers they add; the actual diff, not the plan, decides at review time. _Why:_ plans drift; the diff is the truth. Source: `skills/implement/references/routing.md`.
- **Fast track for documentation and configuration:** planner → owner of the files → gate → code-reviewer only (plus security-reviewer for CI files and `.claude/settings.json`) → docs-keeper. _Why:_ no test-engineer or UI verification for a diff that has no code. A dependency manifest or a hook is code. Source: `routing.md` → "Fast track".

### Model per role

| Role                                                                     | Model  | Why                                                                                                    |
| ------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------ |
| planner                                                                  | Opus   | Decides every architectural detail up front, so juniors never have to.                                 |
| code-, security-, database-reviewer                                      | Opus   | Assessing needs the strongest model; a reviewer also makes the architectural call a fix needs.           |
| ux-reviewer                                                              | Sonnet | It grades against a written checklist and screenshots; the stronger model was not worth its cost there. |
| Implementers per part, test-engineer, fixer, ui-verifier, docs-keeper    | Sonnet | They execute a precise brief or fix instruction; cheaper and faster, and they stop rather than decide. |
| Research-first specialist (for example an illustrator agent)             | Opus   | Domain research before drawing; an exception, not the default.                                         |

Set `model`, `effort` and `maxTurns` in each agent's frontmatter ([sub-agents → supported frontmatter fields](https://code.claude.com/docs/en/sub-agents#supported-frontmatter-fields)). The planner, code-reviewer, security-reviewer and database-reviewer also set `effort: high`.

### Stop markers

Juniors never choose between options. They write a marker line in their output file and return text, and stop that part of the work.

| Marker                                       | Written by   | Answered by                                                                 |
| -------------------------------------------- | ------------ | --------------------------------------------------------------------------- |
| `DECISION NEEDED: <question> — A) … B) …`    | Any agent    | Orchestrator triages: technical → planner decides; product → the owner (§6) |
| `PLAN GAP: <step> — <undecided> — A) … B) …` | Implementers | planner appends an amendment to `plan.md`                                   |
| `FIX UNCLEAR: <finding ID> — <what>`         | fixer        | The reviewer that owns the finding prefix adds a clarification              |
| `TEST WRONG: <test> — <why>`                 | Implementers | test-engineer fixes the test or confirms it                                 |

_Why:_ a junior that guesses produces plausible code against an undecided rule; a marker turns the guess into a cheap question to the agent that owns the decision. Source: `implement` → "Stop markers".

### State and turn limits

- **`state.json` is the run's memory.** Step, status, every agent's `agentId`, gate runs, rounds and decisions live in `.implement/<id>/state.json`. _Why:_ after a compaction the agent IDs exist only there, and a resumed session continues from `step`. Source: `implement/references/state-schema.md`.
- **maxTurns: continue once, restart once, then blocked.** An agent that hits `maxTurns` returns its output marked as partial and can be resumed ([sub-agents → resume subagents](https://code.claude.com/docs/en/sub-agents#resume-subagents)). Ask it once to finish via `SendMessage` to its `agentId`; if that fails, restart once with a narrower brief; then set `status: "blocked"` and report agent, step, existing files and a proposal. _Why:_ unbounded retries burn tokens on a brief that is too big. Source: `implement` → "maxTurns and restart".

## 5. Review grades and loop limits

| Grade  | Means                                                                                                                            | Evidence required                                                                                                         | Consequence                                      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| MUST   | Wrong or breaks a requirement: failing criterion, invented rule, security flaw, data loss, weakened test, broken inviolable rule | Requirement ID, plan decision or inviolable rule, and `file:line`, test output, screenshot or a concrete failing scenario | Fixed; remaining after the last round → draft PR |
| SHOULD | A real shortcoming that has not yet produced a wrong result: criterion without a test, unhandled edge case, layer violation      | Requirement ID or plan decision, and `file:line`                                                                          | Fixed, or listed with a reason in the PR report  |
| COULD  | Everything else: names, style, alternatives                                                                                      | None                                                                                                                      | Optional                                         |

- **No requirement, decision or demonstrated fault → COULD**, however important it feels. _Why:_ it stops review-driven overdesign. Source: `skills/review-checklist/SKILL.md` → "Grades".
- **"No findings" is a valid result:** `Result: MUST 0 · SHOULD 0 · COULD 0` plus what was checked. _Why:_ a reviewer that must find something invents something.
- **Finding format:** `- [MUST] cr1-1 · path:line · TASK-21 · problem. Evidence: …`, then four lines What, Where, How, Verify. `How` names one solution, never "or". _Why:_ the orchestrator counts findings with `grep`, and a Sonnet fixer can follow one prescribed change without deciding. Source: `review-checklist` → "Report format", "Fix instructions".

### Limits

- At most **3 gate runs** per step, **3 review fix rounds** and, separately, **3 verification fix rounds**. Past a limit: commit, open a **draft** PR and put the reason at the top of the report. _Why:_ a fourth round rarely fixes what three did not; it usually means the plan is wrong, which the owner should see. Source: `implement/references/review-fix-pr.md`. For non-code deliverables the owner's preference is about 2 review rounds.
- **Conflicting reviewers:** planner writes a synthesis brief. Priority: **security > correctness and spec > accessibility and UX > maintainability > style**; a business conflict goes to the owner. _Why:_ a fixed order ends ping-pong between reviewers.

### Who reviews

- **Never the producer.** Reviewers start in a fresh context against the diff, `plan.md` and the requirements. _Why:_ the producer's context carries its own assumptions.
- **Objective checks where possible:** render and look (ui-verifier screenshots on desktop and mobile touch), blind tests (test-engineer writes acceptance tests from `plan.md` only, without seeing the implementation).
- **A final review of the whole:** user journeys end to end after the fixes, and the combined suite across PRs (§8). _Why:_ each part can pass while the whole fails.

## 6. Questions to the owner and decision homes

- **A missing product decision** (behaviour, threshold, default, what the user may do) is never invented, not even temporarily. The agent writes `DECISION NEEDED` with the known alternatives. Source: `skills/ask-owner/SKILL.md`.
- **A technical choice is not a product decision.** The planner decides by the project's existing pattern, then the documented convention (`docs-lookup`), then the latest stable version, and records the source under "Technical choices". _Why:_ the owner should not need to know the implementation to answer. A costly-to-reverse technical choice that no source settles (security, stored data, public API) goes to the PR's "Questions for the owner" with a recommendation, and the run continues with it.
- **Check for disguised technical questions.** If the owner would need to know the implementation to answer, it is technical. One that must reach the owner is asked openly as technical.

### How to ask

- Only orchestrators ask; agents map out alternatives. A child session asks through the parent, which relays the answer verbatim.
- One question at a time, in the owner's language, in **user terms**: what the user sees or can do, not component names. _Why:_ a question phrased in implementation terms got the answer "?".
- Known options only, plus one recommended option, so the owner can click instead of type (the `AskUserQuestion` tool, [tools reference](https://code.claude.com/docs/en/tools-reference#askuserquestion-tool-behavior)). The recommendation is labelled as Claude's and is never the decision.
- A question about something visible carries one screenshot per option, so the owner can answer from a phone.

### Where an answer goes

| The answer is                                      | Home                                                      |
| -------------------------------------------------- | --------------------------------------------------------- |
| Task-specific (scope or wording within one issue)  | The issue's "Decisions that apply" field, quoted verbatim |
| A coding rule beyond this issue                    | The skill that owns the topic, rewritten in place         |
| Product behaviour, a requirement, a proposed value | The requirements spec, at the requirement                 |
| Stage, order or scope                              | The roadmap                                               |

- **Never a decision log.** _Why:_ a log grows, nobody reads it at the moment it matters, and old entries contradict current rules. Agents read the issue, the spec and the skills. Source: `ask-owner` → "Apply the answer".
- **Proposed values become named constants.** A value marked † in the spec is a proposal that makes a criterion testable; the code uses it as a named constant with the comment `† spec <ID>`, lists it under the PR's questions, and does not pause. _Why:_ the run continues and the owner sees every undecided number in one place.
- **Put inviolable product rules in `AGENTS.md`**, where every agent reads them first. Example from the worked example: a saved task list never changes unless the user changes it; a schema change gets a new `schemaVersion` and a migration that keeps what saved lists show.

## 7. Nothing lives only in context

- **Every follow-up, gap or open question becomes an issue or an issue comment at once.** _Why:_ context is compacted and sessions stop at usage caps; what lives only there is lost. Source: a lesson from running the workflow.
- **Lesson candidates collect in one issue** until the owner approves them; approved ones go through `/lesson` (§10).
- **Doc gaps found during a run go under "Proposed doc changes" in the PR report**, never applied by an agent. _Why:_ the owner approves every AI-file change.
- **Items waiting for refinement** go in one inbox file that only the parent reads (`docs/refinement-inbox.md`); an item leaves it when it becomes an issue, a criterion or a "no".
- **A handoff file mirrors the parent's live state** (running.md §13). Test: could a fresh session continue from files and issues alone?

## 8. PR flow

- **Branch and commits:** `feat/<issue>-<slug>`; Conventional Commits with requirement IDs last, `feat(web): generous hit area [TASK-02]`. In `/implement` only the orchestrator commits, because several agents share one working directory. Source: `skills/git-pr-conventions/SKILL.md`.
- **Never push to `main`, never force-push, never rebase a pushed branch, never `gh pr merge`.** Only the owner merges, and a one-time merge permission does not carry over to the next PR (observed; candidate in [lessons-learned](lessons-learned.md#candidates-not-approved)). _Why:_ merging is the owner's review gate. Source: `AGENTS.md`.
- **PR template with a length-capped upper part:** everything above `## Details` is at most 3000 characters, checked by a one-line `node` script before every `gh pr create` or `gh pr edit`. _Why:_ the owner reads the upper part on a phone; details below have no cap. Source: `.github/pull_request_template.md`, `git-pr-conventions` → "PR" (owner decision).
- **Every PR starts as a draft.** It becomes ready only after the review and verification loops, the report and green CI. It stays draft, with the reason first, on red gates after 3 runs, a remaining MUST, a failed journey, an unresolved plan gap or red CI.

### Stacked PRs

A slice that depends on an unmerged PR starts from that PR's branch and opens the PR against it. Merge commits only: no rebase, no force-push. The description says "builds on PR <n>; merge after". After the base merges: `git merge origin/main` and `gh pr edit <n> --base main`. Conflicts with other unmerged PRs wait until they merge, then the child merges `main`. _Why:_ rebasing a pushed branch rewrites what the owner may already have reviewed. Source: `git-pr-conventions` → "Stacked PRs and merge".

### Combined suite before "ready"

Before marking PRs ready or asking for review, the parent merges all ready PR branches onto `origin/main` in sequence and runs the full gate on the result, in the background; locally in a throwaway worktree, never in the owner's checkout (running.md → Local notes). _Why:_ a clean text merge can still break. In one run, one PR moved a test helper while another added new users of its old location; lint was red only in the combination. Source: `parent-orchestrator` → "Steps only you do".

### Child-session prompt essentials

Every child session gets these in its first prompt. Copy and fill in:

```text
/implement <issue> (also <issue> if they run together)
You are not the parent orchestrator. Never start other issues or act on /next.
Send every question for <owner> and your final report to the parent: <cloud: @parent with send_message | local: SendMessage to the parent's session name>.
Decide technical and layout questions yourself (existing pattern → docs → latest stable); ask only product questions, in user terms, with options and one recommendation.
A question about something visible carries one screenshot per option.
Follow-ups and doc gaps go under "Proposed doc changes" in the PR report and as issues, never only in your context.
Before tests: set <required env>, and stop any leftover dev server on <ports>.
Run the full gate (<full gate command>) before the PR. Push once at the end.
Cloud: unsubscribe from PR activity once your report is sent.
Local stacked run: Base: <dependency branch>.
Report in at most 10 lines: PR link, gate result with the head commit sha it ran on and the counts, open questions.
```

## 9. Testing gates

- **One gate command and one slow full gate.** For example `pnpm check` (format, lint, types, tests, AI-file checks) and `pnpm check:full` (adds the slow suites). _Why:_ agents and humans run the same command, so "green" means one thing. Source: `AGENTS.md` → "Commands".
- **Acceptance tests per requirement ID, written first** by test-engineer from `plan.md` only, in parallel with the implementers; the ID is in the test name. _Why:_ tests written without seeing the code test the requirement, not the implementation. Source: `skills/testing-standards/SKILL.md` §3.
- **`SKIPPED` is never green.** An environment-dependent skip prints its reason and fails in CI (for example `APP_REQUIRE_DB=1`). Source: `testing-standards` §5.
- **CI unavailable** (for example billing): the local full gate with the real database becomes authoritative; the PR says so under Validation. (observed; candidate in [lessons-learned](lessons-learned.md#candidates-not-approved))
- **CI runs only what a change needs.** Workflows run on ready PRs only, with path filters; browser tests run nightly on `main` and skip a night with no code change; a PR without code runs a light workflow; long suites run once, before the PR is marked ready. Patterns: `templates/skills/testing-standards/SKILL.md` §10. _Why:_ a private repo's CI quota ran out in 8 days from per-push runs on drafts.
- **Diagnose before fixing.** A bug or flake run proves the cause (a failing test or a repeat run that shows it) before changing code; a flake can be a product bug. Retries, longer timeouts, skips, serial mode and fewer workers are never the fix. Before blaming a PR for a red test, run it with `--repeat-each 10` on `main`. Source: `testing-standards` §6.
- **Reuse before writing.** Search the repo for an existing function, component, hook or constant first; review treats a re-implementation as a MUST (`coding-rules-general` Q5).
- **Shrink-only baselines keep it that way.** A duplicate-code detector scans production code against a baseline of duplicated lines, and a lint baseline counts the findings of rules turned on after code existed (naming, magic numbers); each fails above its baseline with `file:line` and below it until the baseline is lowered. Never a percentage. _Why:_ new code dilutes a percentage, so a new clone passes. Source: `testing-standards` §8.
- **Environment pitfalls cost whole runs.** A missing rate-limit key made dozens of signed-in end-to-end tests fail, and a stale dev server without the key, reused by Playwright's `reuseExistingServer`, gave the same failure. Put the required environment and "stop leftover servers" in every brief and child prompt.
- **Pure-refactor proof for test code:** the sorted test list before and after is identical, requirement IDs are equal, line counts before → after are stated, and an independent reviewer checks behavioural equivalence. A review states the measure it improves: "fewer tests" is not "shorter test code". (observed; candidate in [lessons-learned](lessons-learned.md#candidates-not-approved))
- **Big audits are split per part** (duplication, constants, magic strings, naming, tests), one agent each plus a coverage check, and each ends with a lesson and a gate so the problem does not return. _Why:_ one agent skimming the whole repo misses things and leaves no guard behind. (observed; candidate in [lessons-learned](lessons-learned.md#candidates-not-approved))
