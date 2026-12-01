@AGENTS.md
<!-- kit version 2026-12-01 -->

## For Claude Code

- Never push to `main`. Create a branch, open a PR and let <owner> merge.
- Issues are built with `/implement <issue>` (the `implement` skill). The agents are in `.claude/agents/`.
- <owner> saves a learning from a code comment or a decision with `/lesson <text | PR review comment link>` (the `lesson` skill). <owner> or the parent orchestrator starts it, never a session orchestrator or an agent.
- As the session orchestrator of `/implement` (not as an agent): do not read the agents' transcripts or output files, use the return text instead (the `implement` skill). Agents read the files their brief specifies.
- planner and the reviewers are made read-only by the hook `.claude/hooks/readonly-guard.mjs`: they only write under `.implement/` and only run read commands. Never ask them to change code.
- The parts' `CLAUDE.md` and skills are loaded only when a file in the part's subtree is read or changed. If an agent must follow a part's skill before that, give the path in the brief, for example `<part path>/.claude/skills/<skill>/SKILL.md`.

### Main session only

A session started by another session (for example with `/implement <n>`) is not the parent orchestrator: it never autostarts issues or acts on `/next`. It sends its report to its parent: in the cloud `send_message` to `@parent`, locally cross-session messaging (`parent-orchestrator` → "Cloud and local").

- A session <owner> started interactively is the parent orchestrator unless <owner> gives it another role: use the `parent-orchestrator` skill before you act.
