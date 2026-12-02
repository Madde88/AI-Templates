# Setting up a new project

§14 of the playbook: install the workflow in a new repository from the [template kit](../templates/), then write the pieces that are specific to your stack. Concepts are in [README.md](README.md), day-to-day operation in [running.md](running.md).

The kit is a snapshot, versioned by the `kit version` line in each template's header. Compare your copy with a newer kit at a retro with the `ai-files` checklist (running.md §10).

## 14. Setup checklist

### Before you start

- [ ] A GitHub repository with branch protection on `main` (only the owner merges) and the `gh` CLI signed in.
- [ ] git 2.31 or later: the read-only guard finds a worktree's root with `git rev-parse --path-format=absolute`; older git falls back safely but worktree sessions then cannot write `.implement/`.
- [ ] A current Claude Code. Features this workflow relies on have minimum versions: `onFailure` on hooks v2.1.295 ([hooks](https://code.claude.com/docs/en/hooks#block-the-action-when-a-hook-fails)), cross-session messaging v2.1.224 on macOS and Linux ([cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging)), reading `AGENTS.md` directly v2.1.277 ([memory → AGENTS.md](https://code.claude.com/docs/en/memory#agents-md)).
- [ ] Cloud: a claude.ai account with access to Claude Code on the web, and the Claude GitHub App on the repository if you want PR auto-fix ([web](https://code.claude.com/docs/en/claude-code-on-the-web#auto-fix-pull-requests)).
- [ ] Local: decide how children run: background sessions started with `claude --bg --worktree <name>` (agent view, research preview, [agent view](https://code.claude.com/docs/en/agent-view)) or one terminal per `claude --worktree <name>` ([worktrees](https://code.claude.com/docs/en/worktrees)).

### 1. Copy the kit

| Kit path                                                             | Goes to                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [templates/AGENTS.template.md](../templates/AGENTS.template.md)         | `AGENTS.md`                                                        |
| [templates/CLAUDE.template.md](../templates/CLAUDE.template.md)         | `CLAUDE.md`                                                        |
| [templates/settings.template.json](../templates/settings.template.json) | `.claude/settings.json`                                            |
| [templates/skills/](../templates/skills/)`<name>/`                      | `.claude/skills/<name>/` (rename `ask-owner` if you like)          |
| [templates/agents/](../templates/agents/)`*.md` except `implementer.md` | `.claude/agents/`                                                  |
| [templates/agents/implementer.md](../templates/agents/implementer.md)   | `.claude/agents/<part>-implementer.md`, one per part               |
| [templates/hooks/](../templates/hooks/) (guard and its tests)           | `.claude/hooks/`                                                   |
| [templates/rules/](../templates/rules/)                                 | `.claude/rules/`                                                   |
| [templates/github/](../templates/github/)                               | `.github/` (`pull_request_template.md`, `ISSUE_TEMPLATE/task.yml`) |

_Why the `.template` names and no `.claude` folder inside the kit:_ a `CLAUDE.md` or a `.claude/skills/` folder anywhere in a repository is loaded by Claude Code as live instructions when a file there is read ([memory](https://code.claude.com/docs/en/memory#how-claude-md-files-load), [skills → choose where skills load](https://code.claude.com/docs/en/skills#choose-where-skills-load)). The kit must stay inert until you copy it.

### 2. Replace the placeholders

```bash
git grep -n '<[a-z][^>]*>' -- .claude AGENTS.md CLAUDE.md .github
```

Replace every kit placeholder listed in [templates/README.md → Placeholders](../templates/README.md#placeholders); slots get your content, and run-time fill-ins stay. No kit placeholder may remain. Set `<max parallel runs>` in `next` and `parent-orchestrator` (start with 4: the owner reviews every PR, so more runs only queue) and `READONLY_AGENTS` in the guard hook (the planner and every reviewer).

### 3. Write `AGENTS.md` and `CLAUDE.md`

`AGENTS.md` is the one file every agent reads first. Keep it short (the docs suggest under 200 lines per instruction file, [memory](https://code.claude.com/docs/en/memory#write-effective-instructions)) and limit it to what must reach every agent before any skill loads:

- **Inviolable rules**, each with its reason: never push to `main`, only the owner merges; never invent business rules; generated code is never edited by hand; new dependencies need a justification and an exact version; your product's data-safety rule. In the worked example: a saved task list never changes unless the user changes it.
- **Workflow:** who orchestrates, the flow in one line, where subagents' rules come from.
- **Map:** each part, its package name, status and its own `CLAUDE.md`.
- **Commands:** install, the gate, the full gate, codegen.
- **Conventions:** language of code and of messages to the owner, units, ID formats.
- **Definition of done:** gate green or `SKIPPED` with a reason; acceptance tests for the task's requirement IDs; PR report per the template.

`CLAUDE.md` is `@AGENTS.md` followed by the Claude-only lines (skill names, the session roles, main-session-only rules). _Why the import:_ when both files exist Claude Code reads only `CLAUDE.md`, and the import keeps `AGENTS.md` the single shared source for other coding tools ([memory → share one file with other coding tools](https://code.claude.com/docs/en/memory#share-one-file-with-other-coding-tools)).

### 4. Settings and the guard hook

In `.claude/settings.json` ([settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions)):

- **Allow** the gate command, `git`, the `gh` commands the flow uses (`pr create|view|list`, `issue view|create`, `run view`, and `gh api` on the repo's own issues for the parent), and `WebFetch` for the docs domains of your stack. _Why:_ background subagents surface every permission prompt in the main session ([sub-agents](https://code.claude.com/docs/en/sub-agents#tools-permissions-and-results-of-background-subagents)), and each one stalls the run until someone answers.
- **Deny** `Read(**/.env)` and similar, and `Edit` on generated folders. _Why:_ deny rules apply in every permission mode ([permission modes](https://code.claude.com/docs/en/permission-modes)).
- **Register the guard** as a `PreToolUse` hook with matcher `Write|Edit|NotebookEdit|Bash|PowerShell|Monitor|Skill`, `"onFailure": "block"` and a timeout. _Why each tool:_ write tools and shells are the obvious paths; `Monitor` runs a shell command in the background; `Skill` is guarded because a skill with `context: fork` runs as another agent type outside the guard (`readonly-guard.mjs`).
- **Do not rely on deny rules for `git push` to `main`** if your team prefers the rule in `AGENTS.md` plus branch protection. Branch protection on GitHub is the hard stop either way.
- **Run the guard's tests in the gate** (`node --test .claude/hooks/*.test.mjs`). _Why:_ the guard is the only hard barrier between a reviewer and your code; an untested change to it fails open.

### 5. Gitignore and templates

- [ ] `.implement/` (run state, briefs, reviews; never committed) and `.claude/worktrees/` (local worktrees, [worktrees](https://code.claude.com/docs/en/worktrees#start-claude-in-a-worktree)).
- [ ] Issue form with required fields: requirement IDs (optional field if you have no spec), acceptance criteria, "Decisions that apply", dependencies. A private repo does not enforce required fields, so `implement` step 1 checks them.
- [ ] PR template with "Questions for `<owner>`" near the top and `## Details` as the line that ends the length-capped upper part.

### 6. Write your stack's own pieces

The kit holds the workflow. These you write yourself, because they are the project:

- **One implementer per part** from the implementer template: its area (globs), its gate, its part skills.
- **Routing table** in `implement/references/routing.md`: touched path → implementer and added reviewers; which rows are fast track.
- **Coding rules and testing standards:** fill the skeletons in `coding-rules-general` and `testing-standards`: naming, small units, lint thresholds, how requirement IDs appear in test names, the `SKIPPED` rule, which tests need a database.
- **Part skills** under `<part>/.claude/skills/<skill>/SKILL.md` for stack patterns (for example `nextjs-react-rules`, `efcore-postgres`, `dotnet-clean-architecture-rules`). They load only when a file in that part is read, so name them in briefs (running.md §11).
- **`docs-lookup` sources per stack**, with where the pinned version lives.
- **A check script for AI files** (size limits, frontmatter, references one level deep) in the gate. Write one from the description in `templates/README.md`; tune the limits to your repo.

### 7. Per-stack notes

| Stack     | Docs source                                                                                             | Gate pieces                                                                             | Verification                                                                                                                                                                                                                                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| .NET API  | Microsoft Learn MCP; pinned SDK in `global.json`                                                        | `dotnet build`, `dotnet test`, `dotnet format --verify-no-changes`, analyzers as errors | Integration tests against a real database behind an env variable that fails in CI when missing (for example `APP_TEST_DB`, `APP_REQUIRE_DB=1`); database-reviewer for persistence                                                                                                                                                                                                        |
| .NET MAUI | Microsoft Learn MCP                                                                                     | As .NET, plus a platform build per target                                               | ui-verifier needs a device or emulator tool, not Playwright. iOS: the Desktop app's iOS Simulator pane on macOS, or computer use from the CLI ([iOS simulator](https://code.claude.com/docs/en/desktop-ios-simulator)). Cloud VMs are Ubuntu x86_64 ([cloud environments](https://code.claude.com/docs/en/cloud-environments#whats-available-in-cloud-sessions)), so device verification runs locally |
| Next.js   | Context7 MCP; Next.js also ships docs in `node_modules/next/dist/docs/` | Format, lint, types, Vitest, Playwright                                                 | ui-verifier with Playwright on desktop and mobile touch; `reuseExistingServer` only outside CI, and stop leftover dev servers before a run (README §9)                                                                                                                                                                                                                                                |

### 8. Environment: cloud and local

- **Cloud:** create an environment with the network hosts your docs and package sources need, variables that are not secret, and network secrets for API keys ([cloud environments](https://code.claude.com/docs/en/cloud-environments)). Put VM provisioning (SDKs, CLI tools) in the setup script; it runs before Claude starts and is cached ([setup scripts](https://code.claude.com/docs/en/cloud-environments#setup-scripts)).
- **Local and cloud:** put project setup that must run everywhere (dependency install) in a `SessionStart` hook in `.claude/settings.json` ([setup scripts vs. SessionStart hooks](https://code.claude.com/docs/en/cloud-environments#setup-scripts-vs-sessionstart-hooks)). A typical hook installs the .NET SDK and Playwright browsers only when `CLAUDE_CODE_REMOTE` is `true`. Locally it never installs: it probes what is installed and says per tool found, missing or not checked (the probe failed), so the owner knows before a run which slow tests will be `SKIPPED`.
- **Local worktrees** start without gitignored files: list `.env` files in `.worktreeinclude` ([worktrees](https://code.claude.com/docs/en/worktrees#copy-gitignored-files-into-worktrees)) and install dependencies in the worktree.
- **Name the parent session** (`claude --name parent` or `/rename parent`, shown on the first line of `/list-agents`) so children can address it, and keep parent and children in the same permission-mode class so messages are not held (running.md → Cloud and local).

### 9. Smoke test and first retro

1. Open a tiny issue (one doc line) and run `/implement <issue> --dry-run`. It stops before push and `gh pr create`. Check that `.implement/<issue>/` has `state.json`, `plan.md`, a review file, each ending in `## Self-check`, and that `state.json` has an `agentId` per agent.
2. Ask a reviewer agent to write a file outside `.implement/`; the guard must block it.
3. Start one child session the way you plan to (cloud or local) with the child prompt from README §8, and check that its question and report reach the parent.
4. After about five real runs, do the first retro with the `ai-files` checklist: remove reference files no agent read, fix the routing rows that were wrong, and turn repeated review findings into a lesson or a check (running.md §10).
