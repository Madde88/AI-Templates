<!-- kit version 2026-12-01 -->

# Brief template

The orchestrator writes one brief per agent and run to `.implement/<id>/briefs/<agent>.md` (`<agent>[-r<n>|-v<n>|-retry].md`: fix round, verify round, restart) and starts the agent with the Agent tool, `subagent_type: <agent>` (never fork or `general-purpose`) and the prompt `Brief: <path>`. The brief is short and contains paths, not file contents. The pattern is: role, read first, task, constraints, output, self-check.

```markdown
# Brief: <agent> · <id> · step <n> · round <r>

## Role

<One line about what is special for this task. The rest is in the agent file.>

## Read first

- .implement/<id>/plan.md (section: <…>)
- .implement/<id>/issue.md
- <diff: .implement/<id>/diff-r<n>.patch or git diff <range>> (reviewers)
- <other output files the agent needs, e.g. ui-verifier.md>
- Skills: `docs-lookup` (preloaded), <other root skills beyond the preloaded ones, by name>
- Parts' skills: Read `<part path>/.claude/skills/<skill>/SKILL.md` before you change files in `<part path>/` (one line per match in the routing reference, chosen from `parts:` in `## Routing`)

## Task

<One deliverable, concrete. For fixer: finding IDs to fix.>

## Area

May change: <globs from the plan>
May not change: everything else, especially tests (implementers), production code (test-engineer), `<generated paths>`, `<spec file>`

## Constraints

- <hard rules that apply right now, e.g. "no new dependencies", "fast track">
- Stop with `PLAN GAP:` / `FIX UNCLEAR:` / `TEST WRONG:` / `DECISION NEEDED:` per your agent file; never choose between options yourself.
- Never commit, push or switch branch.

## Output

- .implement/<id>/<output file>
- <other files at the plan's paths>
- Return: at most 10 lines, plus any DECISION NEEDED, TEST WRONG, PLAN GAP and FIX UNCLEAR lines.

## Self-check

<One command or check that gives pass or fail, e.g. `<part test command>`. The result goes under `## Self-check` in the output file.>
```

**Rules for the brief**

- One deliverable per agent. Independent deliverables become separate agents started in the same message.
- Always give reviewers the review range explicitly (`diff-r1.patch` or `<shaBeforeFix>..HEAD`).
- A re-review brief gives `<shaBeforeFix>..HEAD` and the reviewer's own open IDs, so that it can state `fixed` or `(remaining)`.
- A fixer brief lists the finding IDs and points to the What/Where/How/Verify blocks in the review files.
- To docs-keeper: the attribution lines from the session's system instructions, verbatim (`git-pr-conventions`), and whether the brief gives a mandate to change AI files.
- Parts' skills: one line per `SKILL.md` that the routing reference → "Parts' skills" gives for the agent and the values in `parts:` (nothing else), with the path from the root, for example `Read <part path>/.claude/skills/<skill>/SKILL.md before you change files in <part path>/`. Planner gets no lines. If `parts: none`: write `Parts' skills: none`.
- The brief does not repeat the agent file's rules. It gives only what is unique to the run. Every brief that runs a server, a browser or a database also gives the required environment variables and says to stop leftover servers first, because a missing key or a stale reused dev server can cost a whole run.
