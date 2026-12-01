---
name: lesson
description: '/lesson [text | PR review comment link | PR number and comment id]: <owner> saves a learning from a code comment or a decision in the one place agents read at the right moment, as briefly as possible, or saves nothing if it would not change how an agent acts. Proposes one home, the wording and the reason, writes only after approval, then branch, gate and PR. Never appends to a log. Started by <owner> or the parent orchestrator, never by a session orchestrator or an agent.'
argument-hint: '<text | PR review comment URL | PR number and comment id>'
---

<!-- kit version 2026-12-01 -->

# lesson

Input: `$ARGUMENTS`. <owner>'s command for code comments and decisions, typed in the chat or given as a PR comment. <owner> or the parent orchestrator starts it, the parent when a run shows a learning that would change how an agent acts; a session orchestrator or an agent never does.

Keep knowledge where agents read it: change the one place that matters, as briefly as possible, or nothing. Talk to <owner> in <owner language>; common development terms stay in English (`AGENTS.md` → Conventions). Write nothing before <owner> approves.

## 1. Input

- Empty: ask <owner> for the text or the link, and stop.
- `https://github.com/<org>/<repo name>/pull/<n>#discussion_r<id>`, or two numbers `<n> <id>` (PR number and comment id): a PR review comment, fetched as below.
- `https://github.com/<org>/<repo name>/pull/<n>#issuecomment-<id>`: a PR conversation comment, fetched with `gh api repos/<org>/<repo name>/issues/comments/<id> --jq '{body, html_url}'`. It has no file or line.
- Anything else is the learning itself. Several separate learnings: ask <owner> to run `/lesson` once per learning, and stop.

Fetch a review comment with the first that works (`{owner}/{repo}` when only numbers were given):

1. `gh api repos/<org>/<repo name>/pulls/comments/<id> --jq '{path, line, original_line, diff_hunk, body, html_url}'`.
2. The GitHub MCP tool `pull_request_read` with `method: get_review_comments` for PR `<n>`; take the comment whose URL matches.
3. Ask <owner> to paste the comment with its file and line.

Use `path`, `line` (`original_line` for an outdated comment) and `diff_hunk` as context: read the file around the line, and let `path` name the part (§5). Quote the comment in the proposal.

## 2. Value test

Save nothing if the input would not change how an agent acts. Name the case and why, propose to save nothing, and stop:

- **One-off**: it concerns only this line or PR (a typo, a single wrong value), not future code.
- **Already enforced**: lint, a test or `<gate command>` already fails on it. Search `<lint and config files>` and `scripts/` with `git grep -n -i`.
- **Already covered**: an existing rule already makes an agent act this way (search as in §4).
- **Obvious**: an agent following the existing skills would do it without being told.

A code fix that the comment implies is proposed separately as an issue draft (§7). `/lesson` never changes product code.

## 3. Enforcement first

If a lint rule, test or check script could enforce the rule, recommend that enforcement as a separate issue instead of prose (§7). Save prose only if <owner> prefers it to the issue.

## 4. Existing text

Search the places agents read with 2–4 key terms: `git grep -n -i -e '<term>' -- AGENTS.md '*CLAUDE.md' '*.claude/*' <spec file> <roadmap file> .github/ISSUE_TEMPLATE .github/pull_request_template.md`. For a task-specific decision, also read the issue (`gh issue view <n>`).

- If the input duplicates, overlaps, changes or conflicts with existing text: edit or replace that text instead of adding a line. That text sets the file, even where §5 would pick another. A rule that refines an existing one rewrites it in place, with no dated line beside it.
- Flag rules in the same file that look obsolete: they name a file, command, symbol or agent that no longer exists (`git ls-files`, `git grep`), or contradict the input or a newer rule. Remove only those <owner> approves.
- Never create or append to a decision log, and never change the old one.

## 5. Home

Exactly one home. Prefer the most specific file that loads on demand: part skill > part `CLAUDE.md` > shared skill > root. A part-specific rule never goes in `AGENTS.md` or the root `CLAUDE.md`.

- **Code pattern in one part** → the part skill whose `description` covers the topic, otherwise the part's `CLAUDE.md` (`git ls-files -- '*/.claude/skills/*/SKILL.md' '*/CLAUDE.md'`).
- **Rule for all parts** → `coding-rules-general` (`testing-standards` for tests and gates); `AGENTS.md` only when the rule must reach every agent before any skill loads.
- **Product behaviour** → `<spec file>`, in the spec's language, at the requirement it concerns. A † value the input settles is written and its † removed.
- **Order or scope** → `<roadmap file>`, at the item it concerns.
- **Task-specific decision** → the issue's "Decisions that apply" field, applied as in `ask-owner` → "Apply the answer", steps 1–2, with files under `.implement/lessons/` (no branch and no commit).
- **Workflow learning** → the `implement` skill, the issue form (`.github/ISSUE_TEMPLATE/task.yml`) or the PR template (`.github/pull_request_template.md`).

## 6. Form and budget

- At most 3 lines: the rule, why, and a pointer to an example (`path:line`, a PR or an issue), never pasted code. Put it in the section its topic belongs to and end it with the short source `(<owner> <YYYY-MM-DD>)`, never the verbatim words (the PR description keeps them, §8). A task-specific decision keeps <owner>'s words verbatim in the issue (`ask-owner`). AI files follow `ai-files`.
- English in AI files and templates; the spec in its own language.
- Size: read the limit from your AI-file check script (`git grep -n 'MAX_SKILL_LINES' -- scripts/`) or from `ai-files` and count the target with `wc -l`. If a `SKILL.md` would end up above the limit or within 10 lines of it, propose merging or removing lines in the same file. Files that your AI-file check sets no limit for have only the 3-line budget.
- Larger than a lesson (more than about 20 changed lines or 2 files, or a settings, hook or CI change; `parent-orchestrator` → "Small changes"): propose an issue for `/implement` instead (§7).

## 7. Proposal and approval

Show <owner>, in <owner language>, before writing anything:

1. **Home**: the file and section, or "Save nothing" with the case from §2.
2. **Wording**: the exact lines, as before and after when text is replaced.
3. **Reason**: why this home, and how it changes what an agent does.
4. **Possibly obsolete**: the rules flagged in §4, if any.
5. **Separate proposals**: issue drafts for enforcement (§3), a code fix (§2) or a change too large for a lesson (§6). Title as a commit line (`git-pr-conventions`), body with the headings of `.github/ISSUE_TEMPLATE/task.yml`.

Write nothing before <owner> approves. Only an explicit yes counts; anything else is a change request or a stop. <owner> approves each item on its own. The approval also answers the question in `parent-orchestrator` → "Small changes".

## 8. Apply

- Approved issue drafts: save each as `.implement/lessons/<slug>-issue.md`, then `gh issue create --title "<title>" --body-file .implement/lessons/<slug>-issue.md`.
- Task-specific decision: apply it as in §5, then stop.
- Nothing else approved: stop.

Everything else goes through a branch, `<gate command>` and a PR (`git-pr-conventions`):

1. `git status --porcelain` prints nothing, and `grep -lsE '"status": *"(running|needs_decision)"' .implement/*/state.json` prints nothing (no `/implement` run is active). Otherwise stop and tell <owner> why.
2. Note the current branch (`git branch --show-current`), then `git fetch origin` and `git switch -c feat/lesson-<slug> origin/main` (`<slug>`: English, kebab-case, at most 5 words). If the text to edit is not on `origin/main`, stop and tell <owner> which branch has it.
3. Make exactly the approved edit (for an AI file, `AGENTS.md`, `CLAUDE.md` or `.claude/**`, read the Claude Code docs page for that file type first, `docs-lookup`), then `<gate command>`. At most 3 runs; still red: stop and show <owner> the last lines, without pushing.
4. Commit `docs(<scope>): apply lesson on <topic> [<requirement ID>, …]`: scope `ai` (`AGENTS.md`, `CLAUDE.md`, `.claude/`), `spec`, `roadmap` or `github` (`.github/`); requirement IDs only if the edited text has them. The footer gives the comment link, if any, and the attribution lines.
5. Write the PR body to `.implement/lessons/<slug>-pr.md` per `git-pr-conventions` → PR. Purpose gives the rule, its home and the reason; Final scope the edited `file:line`; Validation `<gate command>`; Details → Review results "Reviewers: none, <owner> approved the proposal in the session"; Details → Decisions quotes <owner>'s input verbatim, with the link; Details → Proposed doc changes lists flagged rules <owner> kept. Other sections: `None.` The attribution lines go last.
6. `git push -u origin feat/lesson-<slug>`, the length check (`git-pr-conventions` → PR) on the body, then `gh pr create --base main --head feat/lesson-<slug> --title "<commit line>" --body-file .implement/lessons/<slug>-pr.md`. Never push to `main`.
7. Switch back to the branch from step 2 and give <owner> the PR link.

Without `gh`, use the GitHub MCP tools `create_pull_request` and `issue_write` (`method: create`) with the same title and body.
