---
name: git-pr-conventions
description: 'Git and PR rules for the project: never push to main, branch name feat/[issue]-[slug], Conventional Commits with requirement ID, stacked PRs and squash merge, the PR template and the PR report, draft on remaining MUST or red gates, screenshots via the orphan branch pr-assets, and attribution lines. Use for branch, commit, push and gh pr create.'
---

<!-- kit version 2026-12-12 -->

# git-pr-conventions

## Inviolable

- **Never push to `main`.** All work goes via branch and PR, and only <owner> merges. This is the primary protection of main (AGENTS.md).
- Add deny rules in `.claude/settings.json` for push to `main`, force-push and `gh pr merge` if you want enforcement beyond the rule in `AGENTS.md` and `CLAUDE.md`. Also enable branch protection on `main` on the host.
- No force-push (`--force`, `-f`, `--force-with-lease`), no rebase of a branch that is already pushed, and never `gh pr merge`.
- In `/implement` only the orchestrator commits and pushes. The agents do not commit, because several agents can work in the same working directory at the same time.

## Branch

- Pattern: `feat/<issue>-<slug>`, e.g. `feat/42-generous-hit-area`. Without an issue: `feat/<id>-<slug>` where `<id>` is the task file's name.
- `<slug>`: English, kebab-case, at most 5 words (from `## Routing` in `plan.md`, or from the issue title in step 1).
- From `/lesson`: `feat/lesson-<slug>`, created from `origin/main` (`lesson` §8).
- Every branch name contains the issue number and part of the issue title, also the parent orchestrator's own branches: work without an issue gets one first. `/lesson` branches follow the line above. A generated session branch name (`claude/...`) is never used for a PR.
- Created from an updated base: `git fetch origin && git switch -c feat/<issue>-<slug> origin/<base>`.
- **Check:** `git branch --show-current` is never `main` before anything is committed.

## Commits (Conventional Commits)

- Language: English, PR reports included (AGENTS.md → Conventions).
- Format: `<type>(<scope>): <summary> [<requirement ID>, …]`
  - `type`: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `ci`, `build`, `perf`.
  - `scope`: the part, e.g. `<part>`, `ai` (the AI files), `spec`, `roadmap`.
  - Requirement IDs in square brackets last, e.g. `feat(<part>): <summary> [<requirement ID>, <requirement ID>]`. Omitted only when the change does not concern any requirement (e.g. `chore`, `ci`).
- The body says _why_ when it is not obvious. Footer: `Refs: #<issue>` and the attribution lines (below).
- In `/implement`: one commit per step that has passed the gates. Step 3 `feat|fix(<scope>): …`, step 5 `fix(<scope>): address review round <n> […]`, step 7 `fix(<scope>): address verification round <n> […]`, <owner>'s answers `docs(ai|spec|roadmap): apply decision on <topic> […]` (a task-specific answer goes to the issue and has no commit, `ask-owner`), step 8 `docs: …`.
- From `/lesson`: `docs(<scope>): apply lesson on <topic> [<requirement ID>, …]` with scope `ai`, `spec`, `roadmap` or `github` (`lesson` §8).
- `.implement/` is gitignored and never committed. Check in step 1: `git check-ignore -q .implement/state.json`.

## Attribution lines

- Commit messages and PR descriptions end with the attribution lines that the **session's system instructions** give, verbatim. They can change between sessions.
- Never write your own lines and never hardcode model names or session links in files in the repo.
- If the instructions give no lines, none are added. <owner>'s own instructions (CLAUDE.md, memory) take precedence. <attribution lines> in the examples of this kit are whatever your environment prints; the kit hardcodes none.
- In `/implement` the orchestrator sends the lines to docs-keeper in the brief, and docs-keeper puts them last in `pr-report.md`.

## Stacked PRs and merge

- If the previous PR is not merged, the next branch starts from its branch, and the PR gets that as base: `gh pr create --base <previous-branch>`.
- <owner> **squash-merges**: the PR title becomes the commit line on `main` and the PR body its message, so the title follows the commit format and the body says `Closes #<n>`. Inside branches, merge commits stay the rule (no rebase, no force-push). After a squash, a dependent branch merges `origin/main` and resolves any conflict on the base's lines in favour of `origin/main`.
- If <owner> requests changes in an earlier PR they are made in that branch. It is then merged into the dependent branches with `git merge <previous-branch>`, without rebase and without force-push.
- When the base's PR is merged: `git merge origin/main` into the dependent branch and change the base with `gh pr edit <nr> --base main`.

## PR

- Created with `gh pr create --base <base> --head <branch> --title "<title>" --body-file .implement/<id>/pr-report.md` (`--draft` for a draft).
- Title: same format as the commit line, e.g. `feat(<part>): <summary> [<requirement ID>]`.
- The description is the PR report: the `## ` and `### ` headings of `.github/pull_request_template.md`, in the same order, without its HTML comments. The section budgets are in the template comments; an empty section says `None.`
- The upper part, everything above the line `## Details`, is at most 3000 characters (aim for 1500–2500) and is written short first, not trimmed afterwards. The detail part below has no cap. 3000 is a default; change it here and in the length check below together.
- The upper part describes the final state against the base and can be read without the chat or the fix rounds. No "along the way" narration (`we removed`, `after review`, `initially`); backstory that explains why the code is as it is stays.
- Intentional exceptions (a pinned prerelease, a deviation from the plan, a spec or the docs) come first under "Important reviewer notes", with the reason.
- Each fact is stated once, in the most specific section. No section per file or per commit.
- Length check before every `gh pr create` and `gh pr edit --body-file`. Exit 1 (over 3000 characters or no `## Details` line) means the body is shortened before it is posted:
  ```bash
  node -e 'const f=process.argv.at(-1),t=require("fs").readFileSync(f,"utf8"),i=t.search(/^## Details$/m);if(i<0){console.error(`${f}: no "## Details" line`);process.exit(1)}const n=[...t.slice(0,i)].length;console.log(`${f}: upper part ${n} characters (max 3000)`);process.exit(n>3000?1:0)' <body-file>
  ```
- If the PR concerns an issue: `Closes #<issue>` in Purpose.
- CI link: `- CI: <pr-url>/checks` under Details → Review results, filled in after `gh pr create` (`implement` step 8).
- **Check:** `gh pr view <pr-url> --json url,isDraft,baseRefName`.

## Draft

Every PR is created as a draft (`--draft`). The orchestrator marks it ready for review only after its own review and fix rounds, verification and the PR report are done and CI is green on the head commit (`implement` step 8). CI skips drafts, so the session's final green `<full gate command>` stands in until the PR is marked ready. If browser tests do not run on PRs, that run is also the PR's browser gate; a PR without code runs the light gates in `testing-standards` §10 instead. It stays a draft, with the reason at the top of the report, when:

- a MUST remains after the third review fix round (re-review r4), or
- a journey or UX MUST still fails after the third verification fix round, or
- a plan gap could not be resolved, or
- the gates are still red after 3 runs, or
- CI is red on the head commit.
  <owner> decides how a draft proceeds.

## Images and evidence

Applies to projects with a UI and a browser test tool.

- CI's e2e job uploads the test report and screenshots as an Actions artifact.
- ui-verifier's screenshots are committed to the orphan branch `pr-assets`, in the folder `<id>/`. The branch is never merged. Step by step: [references/pr-assets.md](references/pr-assets.md).
- The images are embedded as `![<what it shows>](https://github.com/<org>/<repo name>/blob/pr-assets/<id>/<file>.png?raw=true)` (`gh repo view --json nameWithOwner -q .nameWithOwner`); the alt text is never empty, because the GitHub mobile app shows an empty-alt image from a private repo as a blank box.
- The report never links to local files, nor to `.implement/`.
- UI PRs: Validation shows main | branch screenshot pairs from ui-verifier for the first `kind: ui` journey in `plan.md`, desktop and mobile (a second engine when the first is `SKIPPED`), each labelled with browser, viewport, theme and how the screen was reached. Other pairs go in the journey rows under Details → Traceability.
- A journey ui-verifier marks `n/a (not on main)` gets only its branch screenshot. A visual check that was not done is stated plainly; never write "matches main" from reading code.
