<!-- kit version 2026-12-01 -->

# Steps 4–8: review, fix, re-review, verify and PR

Read this file when `/implement` reaches step 4, or jumps straight to step 8 (also after a compaction). The rules in `SKILL.md` apply here too: `subagent_type: <agent name>` at start and `SendMessage` to the `agentId` from `state.json`. The file is read with Read and gets no argument substitution, so the awk field references stand as they should.

Round budgets: up to **3 review fix rounds** (`fixRounds`) and, separately, up to **3 verification fix rounds** (`verifyFixRounds`). One round = fix plus re-review.

## Contents

- 4. Review r1
- 5. Fix
- 6. Re-review r(n+1)
- 7. Verify
- 8. PR

## 4. Review r1

```bash
BASE=$(git merge-base origin/<base> HEAD)
git diff "$BASE"..HEAD > .implement/<id>/diff-r1.patch
git diff --name-only "$BASE"..HEAD > .implement/<id>/changed-r1.txt
wc -l .implement/<id>/diff-r1.patch .implement/<id>/changed-r1.txt
```

- Choose reviewers from `changed-r1.txt` against the routing reference (linked from `SKILL.md`). The actual diff decides, not only the plan. code-reviewer always; security-reviewer per the routing; database-reviewer when the routing reference's "Database review" check prints a path. Start them in one message.
- Each brief gives the diff and `plan.md`. Reviewers never read each other's files. ui-verifier and ux-reviewer do not run here (step 7).
- **Check:** common check per file, and count the findings:
  ```bash
  cd .implement/<id> && grep -c '^- \[MUST\]' review-*.md; grep -c '^- \[SHOULD\]' review-*.md
  ```
- Enter the counts in `state.json` → `rounds` (`kind: "review"`, `shaBeforeFix: null`). If MUST and SHOULD are both 0: go to step 7.

**Synthesis on conflict (planner, Task B).** If two reviewers point at the same file, the findings can conflict:

```bash
cd .implement/<id> && for f in review-*.md; do [ -f "$f" ] && grep -E '^- \[(MUST|SHOULD)\]' "$f" | awk '{print $5}' | cut -d: -f1 | sort -u; done | sort | uniq -d
```

- Empty output: no synthesis. Otherwise brief to planner, Task B, with the files and finding IDs. Output: `synthesis.md`.
- Priority: **security > correctness and spec > accessibility and UX > maintainability > style**. If the conflict concerns a business decision it goes to <owner> ("Missing decisions").

## 5. Fix

```bash
git rev-parse HEAD     # save as state.json → rounds[].shaBeforeFix
cd .implement/<id> && grep -hE '^- \[(MUST|SHOULD)\]' review-*.md | awk '{print $3}' | sort -u > ids-r1.txt   # fix round 1
cd .implement/<id> && grep -hE '^- \[(MUST|SHOULD)\]' review-*-r<n>.md | awk '{print $3}' | sort -u > ids-r<n>.txt   # fix round n >= 2 (remaining and new)
```

- Set `fixRounds += 1`.
- Findings go to **fixer** via `SendMessage` to its `agentId` when it exists (`fixer.md`, then `fixer-r<n>.md`).
- The brief lists the finding IDs, points to the What/Where/How/Verify blocks in the review files, and adds `synthesis.md` and any `## Clarifications` if they exist.
- **Check:** common check, and that every ID is answered (a `FIX UNCLEAR` line counts as answered; handle it as in `SKILL.md` → "Stop markers"):
  ```bash
  cd .implement/<id> && cat fixer*.md 2>/dev/null | grep -oE '\b[a-z]{2}[0-9]+-[0-9]+\b' | sort -u | comm -23 ids-r<n>.txt -
  ```
  Empty output = all IDs answered. Otherwise back to the agent.
- Run the gates as in step 3 (own count, at most 3) and commit with `fix(<scope>): address review round <n> [<requirement ID>]`.

## 6. Re-review r(n+1)

```bash
git diff <shaBeforeFix>..HEAD > .implement/<id>/diff-r<n+1>.patch
git diff --name-only <shaBeforeFix>..HEAD > .implement/<id>/changed-r<n+1>.txt
```

- **Scope is the fix diff only** plus the reviewer's own open IDs. The brief gives `<shaBeforeFix>..HEAD` and those IDs, so the reviewer can state `fixed` or `(remaining)` for each. A full re-review is not made.
- **code-reviewer** always runs. **security-reviewer** runs only if it had a MUST or SHOULD. **database-reviewer** runs if it had a MUST or SHOULD, or if the routing reference's "Database review" check prints a path for `<shaBeforeFix>..HEAD`. Files: `review-<agent>-r<n+1>.md`.
- **Check:** `grep -c '^- \[MUST\]' .implement/<id>/review-*-r<n+1>.md`. Remaining findings are listed again with `(remaining)`, so the count covers both remaining and new ones.
- Enter the counts in `state.json` → `rounds` (`kind: "re-review"`).
- MUST or SHOULD above 0 and `fixRounds < 3`: back to step 5. MUST above 0 and `fixRounds = 3` (after re-review r4): `pr.draft: true`, `pr.draftReason: "MUST remaining after round 3"`, go to step 8. SHOULD findings that remain are reported in the PR report under "Not fixed, with reasons".

## 7. Verify

Own budget: `verifyFixRounds`, at most 3, separate from `fixRounds`.

- **ui journeys** (`journeys.ui > 0`): first a worktree of the base for ui-verifier's main screenshots: `mktemp -d` prints `<BASE_WT>` (Bash calls share no variables); `git worktree add --detach <BASE_WT> origin/<base>`, then `<install command> ` in it; the brief gives `<BASE_WT>`. ui-verifier runs the plan's `kind: ui` journeys in desktop and mobile touch (`ui-verifier.md`, screenshots under `ui-verifier/`), then ux-reviewer reviews them with the branch screenshots (`review-ux-reviewer.md`). After ui-verifier's first run: `git worktree remove --force <BASE_WT>`.
- **cli journeys** (`journeys.cli > 0`): you run the commands of each journey from `plan.md` → `## User journeys` and write the output to `verify-cli-v<n>.log` (first run `verify-cli.log`), then compare with the expected result. A journey that cannot be run is `skipped`. cli journeys run on the committed branch after step 3; express change checks as `git diff <base>..HEAD`, never as `git status` or an unstaged `git diff`.
- Record each journey in `state.json` → `verification.journeys[]` (`id`, `kind`, `result`, `evidence`).
- Enter the counts in `state.json` → `rounds` (`kind: "verify"`, and `"verify-re-review"` for `review-code-reviewer-v<n>.md` and `review-database-reviewer-v<n>.md`). A cli-only verification enters one `{kind: "verify", must: 0, should: 0, could: 0}` entry (cli journeys give no findings).
- **Check:** first run: `grep -c '^- \[MUST\]' ui-verifier.md review-ux-reviewer.md 2>/dev/null` and the same with `\[SHOULD\]`; after verify-fix <n>: `grep -c '^- \[MUST\]' ui-verifier-v<n>.md review-ux-reviewer-v<n>.md review-code-reviewer-v<n>.md review-database-reviewer-v<n>.md 2>/dev/null` and the same with `\[SHOULD\]`; plus the failed cli journeys.
- All journeys passed and no MUST or SHOULD from `uv`, `ux`, `cv` or `dv` in those files: go to step 8.
- Otherwise, with `verifyFixRounds < 3`, one verify-fix:
  1. `verifyFixRounds += 1`; save `shaBeforeFix`; `ids-v<n>.txt` with the open IDs (`uv`, `ux`, `cv`, `dv`) and the failed cli journeys.
  2. fixer (`fixer-v<n>.md`). The brief lists the IDs and, for a failed cli journey, the journey row and the log.
  3. Gates as in step 3 and commit `fix(<scope>): address verification round <n> [<requirement ID>]`.
  4. code-reviewer re-reviews that fix diff (`review-code-reviewer-v<n>.md`, IDs `cv<n>-k`). database-reviewer also re-reviews it when the routing reference's "Database review" check prints a path for `<shaBeforeFix>..HEAD` (`review-database-reviewer-v<n>.md`, IDs `dv<n>-k`). Their MUST and SHOULD join the next verify-fix.
  5. Re-verify only the failed journeys (`ui-verifier-v<n>.md`, `review-ux-reviewer-v<n>.md`, `verify-cli-v<n>.log`) and update `verification`.
- `verifyFixRounds = 3` and a journey still fails or a `uv`, `ux`, `cv` or `dv` MUST remains: `pr.draft: true`, `pr.draftReason: "verification failed after verify round 3"`, go to step 8.

## 8. PR

- Brief to docs-keeper, with the PR template, `state.json` and the attribution lines from the session's system instructions (`git-pr-conventions`). `pr-report.md` follows `.github/pull_request_template.md`.
- **Check:** common check on `docs-keeper.md`, the same headings as the template (empty output):
  `diff <(grep -E '^#{2,3} ' .github/pull_request_template.md) <(grep -E '^#{2,3} ' .implement/<id>/pr-report.md)`
  and the length check (`git-pr-conventions` → PR) on `.implement/<id>/pr-report.md`. Over budget: send docs-keeper the printed count via `SendMessage` to shorten the upper part, at most 3 runs as for the gates; still over: `status: "blocked"` and report the count to <owner>.
- If docs-keeper has changed tracked files: run the gates once (one fix via docs-keeper on failure) and commit with `docs: …`.
- **With `--dry-run`:** stop here, before push and `gh pr create`. Set `status: "done"` and print:
  ```bash
  ls -R .implement/<id>
  ```
- **Otherwise:**
  1. `git push -u origin feat/<id>-<slug>` (never `main`).
  2. Screenshots to the orphan branch `pr-assets` according to `git-pr-conventions`, when there are any.
  3. `gh pr create --draft --base <base> --head feat/<id>-<slug> --title "<title according to git-pr-conventions>" --body-file .implement/<id>/pr-report.md`. Always a draft until step 6.
  4. Replace the line `- CI: (added after push)` in `pr-report.md` with `- CI: <pr-url>/checks`, run the length check and `gh pr edit <pr-url> --body-file .implement/<id>/pr-report.md`.
  5. Wait for CI: `gh run watch <run-id> --exit-status`, with the run id from `gh run list --branch feat/<id>-<slug> --limit 1 --json databaseId`. Red: `pr.draft: true`, `pr.draftReason: "CI red"`, put the reason at the top of the report and update the PR body. CI skips draft PRs: here and in item 6 the session's final green `<full gate command>` on the head commit stands in for CI; marking ready starts the one real run, and the parent checks it. If browser tests never run on PRs, that `<full gate command>` is also the PR's only browser run; for a PR without code the light gates in `SKILL.md` step 8 stand in instead.
  6. Only when `pr.draft` is false, CI is green and the PR has no merge conflict with `main` (`gh api repos/<org>/<repo name>/pulls/<n> --jq .mergeable_state` is `clean`; otherwise `git merge origin/main`, gates, push, wait for CI): mark it ready (`gh pr ready <pr-url>`, or the GitHub MCP `update_pull_request` tool with `draft: false` where GraphQL is blocked). Ready means "<owner>'s turn".
  7. **Check:** `gh pr view <pr-url> --json url,isDraft,baseRefName`. Save in `state.json`, `status: "done"`.
- ui-verifier's screenshots are published only via `pr-assets` (`git-pr-conventions`), never as links to local files.
- Report to <owner> in at most 10 lines: PR link, draft or not and why, number of MUST/SHOULD fixed and remaining, and the questions to <owner> (asked in <owner language>).
