<!-- kit version 2026-12-12 -->

# Screenshots to `pr-assets`

The orchestrator does this in `/implement` step 8, after pushing the feature branch and before `gh pr create`. If there are no images (`ls .implement/<id>/ui-verifier/*.png` is empty) the step is skipped.

It is **one** orphan branch, `pr-assets`, with one folder per task. Git does not allow both `pr-assets` and `pr-assets/<id>` as branches, and the URL `…/blob/pr-assets/<id>/<file>.png` is the same.

```bash
ID=<id>
WT=$(mktemp -d)
git fetch origin pr-assets 2>/dev/null
if git rev-parse -q --verify origin/pr-assets >/dev/null; then
  git worktree add -B pr-assets "$WT" origin/pr-assets
else
  git worktree add --orphan -b pr-assets "$WT"
fi
mkdir -p "$WT/$ID"
cp .implement/$ID/ui-verifier/*.png "$WT/$ID/"
git -C "$WT" add "$ID"
git -C "$WT" commit -m "chore(pr-assets): screenshots for $ID"
git -C "$WT" push origin pr-assets
git worktree remove "$WT"
```

- Requires git 2.42 or later for `--orphan` (check: `git version`). If unsupported: `SKIPPED (git too old)` in the report.
- **Check:** `git ls-tree --name-only origin/pr-assets $ID/` lists the images.
- Embed in the report: `![<what it shows>](https://github.com/<org>/<repo name>/blob/pr-assets/<id>/<file>.png?raw=true)`, never with empty alt text (`git-pr-conventions`).
- `pr-assets` is never the base of a PR and is never merged. A push there is not a push to `main`.
