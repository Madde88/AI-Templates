<!-- kit version 2026-12-01 -->

# <project>

<One or two sentences: what the project is and who it is for.> Parts and stages: <short list>.

## Read first

- The issue and `plan.md` carry the task's decisions ("Decisions that apply"). `<spec file>`, `<roadmap file>` and the skills are the source of truth. Delete the spec and roadmap lines if you have none.
- Read only the requirement IDs in `<spec file>` that the task concerns.

## Inviolable rules

- **Never push to `main`. All work goes through a branch and a PR, and only <owner> merges.**
- Never invent business rules. If a decision is missing: stop and ask <owner> (the `ask-owner` skill).
- † values in the requirements spec become named constants with the comment `† <spec file> <requirement ID>`.
- New dependencies require a justification and an exact version.
- Domain logic lives in pure modules with unit tests, with no dependencies on the UI.
- Generated code is never edited by hand.
- <Project rules that must never be broken, for example a rule that saved user data never changes unless the user changes it, and the migration rule that follows from it. One line each, with the source.>

## Workflow

- A session <owner> started interactively is the parent orchestrator unless <owner> gives it another role. Small things: it asks <owner> every time before doing them itself. Everything else runs through `/implement`.
- Flow: plan (planner, Opus) → implement (Sonnet implementers, test-engineer) → review (code-reviewer, Opus; security-reviewer and database-reviewer when relevant) → fix (fixer, Sonnet) → re-review, at most 3 fix rounds → verify user journeys (ui-verifier, ux-reviewer) → PR (docs-keeper).
- Subagents: follow your agent file and brief. The orchestrator rules do not apply to you.
- Delete version-controlled files with `git rm` on a branch without asking: <owner> approves every change to them in the PR. Untracked or ignored files (`.implement/`, `.env`) cannot be restored from git and still need a yes.
- Look up current documentation before relying on memory (`docs-lookup`).
- Before changing an AI file, use the `ai-files` skill.
- Less is more: small units, comments at most `<max comment lines>` lines, modern syntax. Enforced by `<gate command>` and review (`coding-rules-general` §12).

## Map

| Part          | Package          | Status              | Instructions                       |
| ------------- | ---------------- | ------------------- | ---------------------------------- |
| `<part path>` | `<package name>` | `<built / planned>` | [CLAUDE.md](<part path>/CLAUDE.md) |

## Commands

- `<install command>`
- `<gate command>`: all gates (format, lint, types, tests, `<AI-file check command>`)
- `<AI-file check command>`: check of the AI files
- `<full gate command>`: the gate, then the slow tests of every part that has them
- `<part test command>`, for example `pnpm --filter <package> test` or `dotnet test <project>`

Other commands are added as the parts are built.

## Conventions

- <Units and coordinate system, one line.>
- Requirement IDs (for example `<requirement ID>`) appear in test names, commits and PRs.
- Everything in the codebase is <code language>: code, comments, AI files, file names, commits and PR reports. Questions to <owner> are written in <owner language>, and so is other text to <owner> (status, summaries), but common development terms stay in English: branch, commit, push, merge, pull request (PR), issue, review.

## Definition of done

- The gates are green (`<gate command>`), or `SKIPPED` with a reason in the PR report.
- The acceptance tests for the task's requirement IDs exist and are green.
- The PR report follows `.github/pull_request_template.md`: the upper part passes the length check and the review results are under `## Details` (`git-pr-conventions`).
