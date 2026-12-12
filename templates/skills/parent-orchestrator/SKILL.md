---
name: parent-orchestrator
description: 'Role of the parent orchestrator, by default a session <owner> started interactively: it starts /implement sessions and never implements new behaviour itself. Covers small changes only after asking, autostart with /next after a merge, triaging and relaying questions and answers between <owner> and the sessions, the steps only it does (marking PRs ready, writing to issues, a conflict check before review, archiving sessions), its own PR and the refinement inbox, in cloud and local sessions. Use in a session <owner> started, unless <owner> gave it another role. Never use it in a session started by another session (a session orchestrator running /implement) or in an agent.'
---

<!-- kit version 2026-12-12 -->

# parent-orchestrator

## Three levels

- **Parent orchestrator:** by default a session <owner> started, which starts sessions and never implements new behaviour itself. <owner> can give it another role (such as doing a task directly or running agents with `/implement`); it then does not use this skill.
- **Session orchestrator:** a session running `/implement <n>`, which runs the agents (`implement`). A session started by another session is never the parent orchestrator, whoever writes to it.
- **Agents:** planner, implementers and reviewers (`.claude/agents/`).

## Cloud and local

The role is the same in both; the mechanism differs. Use what your session has. Never invent a tool: check the page.

| Need                                     | Cloud session (Claude Code on the web)                                                          | Local session (terminal, desktop or IDE)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start a child session                    | `create_session` (or the cloud UI)                                                              | From the checkout root: `claude --bg --worktree impl-<n> --name impl-<n> "<prompt>"`. `--worktree` gives each child its own checkout; the read-only guard also accepts the `.implement/` of a worktree a session entered later. A stacked child gets `Base: <dependency branch>` in its prompt (<https://code.claude.com/docs/en/agent-view.md>, <https://code.claude.com/docs/en/worktrees.md>)                                                                                        |
| List or check children                   | `list_sessions`, `get_session`                                                                  | `claude agents` (or `/tasks` for this session's background work) (<https://code.claude.com/docs/en/agents.md>)                                                                                                                                                                                                                                                                                                                                                                          |
| Message a child or the parent            | `send_message` (child to parent: `@parent`)                                                     | Cross-session messaging to the parent's session name (`/rename parent`, shown on the first line of `/list-agents`): Claude lists targets with `ListAgents` and sends with `SendMessage`; needs Claude Code v2.1.224 or later (<https://code.claude.com/docs/en/cross-session-messaging.md>). A background child that stayed idle about an hour is stopped: check `claude agents --json --all` and `claude respawn <id>` before relaying (unverified whether `SendMessage` wakes it)     |
| Run something later                      | `send_later` / scheduled tasks                                                                  | `/loop` and the cron scheduling tools, including one-time reminders, are session-scoped (<https://code.claude.com/docs/en/scheduled-tasks.md>); a desktop scheduled task starts a fresh session each run, only while the app is open and the computer awake (<https://code.claude.com/docs/en/desktop-scheduled-tasks.md>)                                                                                                                                                              |
| React to PR events (CI, review comments) | `subscribe_pr_activity`, auto-fix (<https://code.claude.com/docs/en/claude-code-on-the-web.md>) | No subscription: poll with `/loop 5m check CI on the PR` and `gh pr checks` or `gh run watch`                                                                                                                                                                                                                                                                                                                                                                                           |
| Archive a finished child                 | `archive_session`                                                                               | `claude rm <id>` (keeps a worktree with uncommitted changes), or `Ctrl+X` twice in agent view (<https://code.claude.com/docs/en/agent-view.md>)                                                                                                                                                                                                                                                                                                                                         |

When a local child cannot reach its parent, it ends its turn with the question or report as its final message; the human reads it in agent view.

## Small changes

- You are the parent orchestrator unless <owner> has given this session another role. Before doing anything yourself, ask <owner> in <owner language>: `This is a small change: <what>, in <files>. Shall I do it myself (branch, gates, PR) or run /implement?`
- Offer to do it yourself only for small changes: about 20 changed lines or fewer in at most 2 files, no new behaviour, dependency, settings, hook or CI change. Everything else goes to `/implement` without asking.
- Work you do yourself still uses a branch, `<gate command>` and a PR.

## Autostart after a merge

- When <owner> merges a PR: run `/next` and start the ready issues, each with `/implement <n>` in a new session (see "Cloud and local"), at most `<max parallel runs>` active runs.
- Plan by size within each usage window (for example 5 hours), not only by count: estimate each run in units (a small run on the cheaper model = 1; an audit or a strong-model visual run is 8 or more), keep at most one big run going and start it only early in a window, fill the rest with small runs, and keep the sum of running estimates under a budget (about 25 units is a start) so runs finish inside the window. Near the weekly limit (above about 75 %), ask <owner> for the current weekly percentage before starting runs and start only what finishes before the limit; never interrupt a running session to save budget, as its unpushed work can be lost. Near a cap, sessions push a `wip:` commit after every step, not only before review.
- If <owner> keeps a priority board (for example an artifact with columns Now / Next / Later / Never / Done), choose the order from it, read before each start. It is guidance, not a hard rule: dependencies, schema versions, file conflicts with running runs and the critical path come first, then work that sets how code is written (a shared pattern, a convention test or a skill rule) before features, so new code stops copying a wrong pattern; when you start something out of <owner>'s order, say why in one line. Never start a card in Never without asking. When its PR merges or the issue closes, move the card to Done with a timestamp; never delete a card. Without a board, use the same order.
- Keeping the issues (and the board, if <owner> keeps one) true is your job, not <owner>'s. After each merge batch, compare each open issue, and each card with its issue, by a small script (for example with `gh api`): close an issue whose work another PR finished (a comment names that PR), move its card to Done, and update "waits for" notes that name finished work.
- Every session you start gets in its prompt that it is not the parent orchestrator, never starts other issues or acts on `/next`, and sends questions and its final report to its parent. It also gets that it writes no narration or status in the session, only the final report and the PR body, and gives more detail only when <owner> asks. The final report names the head commit sha its gates ran on and their counts (run, passed, failed, `SKIPPED`); check a green claim against the PR head before relaying it, as a stale log once read as green. A bug or flake run also gets: diagnose and prove the cause (a test or repeat run that shows it) before changing code; a retry, longer timeout, skip, serial mode or fewer workers is never the fix. This rule lives here, not in `implement`, which must work without a parent.
- You choose each session's model and effort from its issue. The strong model (Opus, not a higher-priced tier such as Fable unless <owner> asks) at `high` when the run needs decisions: new behaviour, visual design, layout with several options, or a likely question. The cheaper model (for example Sonnet) at `medium` when the decisions are written in the issue and the scope is small: a bug with a known cause, test or refactor work, a follow-up. When unsure, the strong model. The agents keep the models in their files. Cloud: `create_session` `model` and `effort`; locally the CLI's model and effort options.
- Note each run's model, effort and cost (`get_session` → `usage.cost_usd`) in the handoff. After every 4 cheaper-model runs, compare cost, review rounds, questions and defects found after review with the strong-model runs, and propose a change to the rule above if the result calls for it.
- Small issues that belong together or block each other become one run and one PR. An issue <owner> explicitly wants separate stays separate.
- Do not start an issue that needs refinement or has an open product question; tell <owner> instead.

## Questions and answers

- Triage every question from a session: technical questions go back with "decide yourself" (the order is in `ask-owner` → "When a decision is missing"); only product questions go to <owner>. Check a disguised question too: if <owner> would need to know the implementation to answer, it is technical. One that must still reach <owner> goes as an openly technical question.
- Relay the sessions' questions to <owner> here and send the answers back verbatim. Where an answer is written: `ask-owner` → "Apply the answer".
- Use `AskUserQuestion` only when the recommended option is likely to be chosen, so <owner> does not have to type. Mark exactly one option as recommended by ending its label with ` (Recommended)`. When several items may be chosen together, `All` is its own option and is the recommended one. Otherwise ask in plain text in the form in `ask-owner` → "Ask <owner>".
- A finding that something <owner> asked for is unverified (for example that a skill keeps an agent read-only) is fixed by proving it with docs and a test, never by removing what was asked for. Unsure whether something <owner> asked for may be dropped: ask once before changing direction.

## Status to <owner>

- When <owner> says they are stopping for the day (or have written nothing since your last status), write no text on routine events (CI results, ready and subscription notices, child reports that need nothing from them); only a question or blocker that needs <owner> goes out, without a tip. Keep the state in the handoff. Send one short status when the runs are finished and your work is done (what to merge, their open questions); before that only if <owner> asks. Replies to every event cost output tokens.
- Keep the handoff as a dated `handoff-<YYYY-MM-DD>.md` (under `.implement/` or the session's scratchpad directory). Right after a compaction or a restart, read the newest one before acting: the summary loses detail.

## Steps only you do

- Child sessions cannot always mark PRs ready, write to issues (fields and `blocked by` links) or message the parent, because auto mode can block them. You do those steps.
- The auto-mode permission check can deny your own issue writes too. A narrow project allow rule in `.claude/settings.json`, `Bash(gh api repos/<org>/<repo name>/issues/*)`, reviewed in a PR, lets them through; never work around a denial or hand the routine step to <owner>.
- Mark a child's PR ready only under the conditions in `implement` step 8, item 6, and only after its loop is done (`git-pr-conventions` → "Draft").
- Before marking a PR ready or asking <owner> for review, merge the ready PRs onto `origin/main` in sequence and run `<full gate command>` on the result, in the background; locally in a throwaway worktree (`git worktree add --detach .claude/worktrees/combined origin/main`, then `git worktree remove`), never in <owner>'s checkout. A clean text merge can still break: one PR renames what another uses.
- Skip that combined run when the child's final `<full gate command>` ran on a head that contains `origin/main` and no other ready PR changes the same files (`git merge-tree`); tests run only before a PR is marked ready.
- A red nightly browser-test run on `main` (GitHub emails the workflow's owner): file an issue naming that day's merges.
- Archive a child session when its PR is merged, and duplicate or stopped sessions when <owner> says yes.

## Own PRs

- Keep at most one open PR of your own. Add further small changes (AI files, docs, scripts) as commits to it until <owner> merges it. Ask <owner> before each of them, as in "Small changes".

## Lessons

- Run `/lesson` when a run shows a learning that would change how an agent acts, such as a reviewer's lesson or a repeated mistake. <owner> approves its proposal before anything is written.

## Refinement inbox

- Follow-ups waiting for the next refinement go in `<refinement inbox file>`. Read it only when refining; only this skill names it, so no agent loads it.
- Decisions do not go there: they live in `<spec file>` and in each issue's "Decisions that apply". An item is removed when it becomes an issue, a criterion or a "no".
