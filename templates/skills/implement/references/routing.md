<!-- kit version 2026-12-01 -->

# Routing for `/implement`

Planner chooses agents according to the table, and the orchestrator checks the choice against the actual diff (`changed-r<n>.txt`) in step 4. Everything here is a **Default** that <owner> can change. Replace the example rows with your project's parts.

## Path → implementer and reviewers

code-reviewer always reviews. The "Added reviewers" column gives which ones are added.

| Touched path or topic                                                                  | Implementer (owner)                                          | Added reviewers               | Note                                                |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------- | --------------------------------------------------- |
| `<ui part path>/**` with visible UI or flow                                            | `<ui part>-implementer`                                      | ui-verifier, then ux-reviewer |                                                     |
| `<ui part path>/**` without a visible change                                           | `<ui part>-implementer`                                      | —                             |                                                     |
| `<backend part path>/**`                                                               | `<backend part>-implementer`                                 | security-reviewer             |                                                     |
| Persistence in `<backend part path>`: check under "Database review"                    | `<backend part>-implementer`                                 | database-reviewer             | Never fast track. Drop this row without persistence |
| `<shared library paths>/**`                                                            | `<library part>-implementer`                                 | —                             |                                                     |
| Authentication, tokens, sharing, upload                                                | the part's implementer                                       | security-reviewer             | `<security requirement IDs>`                        |
| Dependency manifests and lockfiles (`<manifest files>`)                                | the part's implementer                                       | security-reviewer             | Not in parallel with other implementers             |
| `.github/**`                                                                           | the plan names the owner                                     | security-reviewer             | Fast track, but with security-reviewer              |
| `.claude/settings.json`                                                                | the plan names the owner                                     | security-reviewer             | Fast track, but with security-reviewer              |
| `scripts/**`                                                                           | `<library part>-implementer`                                 | —                             | Code, not fast track                                |
| `.claude/hooks/**`                                                                     | `<library part>-implementer`                                 | security-reviewer             | Code with tests, not fast track                     |
| Root tool configuration (`<root config files>`)                                        | `<library part>-implementer`                                 | —                             | Fast track                                          |
| `README.md`, command lists, `docs/**` except below                                     | docs-keeper, or the part's implementer for the part's README | —                             | Fast track                                          |
| `AGENTS.md`, `CLAUDE.md`, `.claude/agents/**`, `.claude/skills/**`, `.claude/rules/**` | docs-keeper with an explicit mandate in the brief            | —                             | Fast track. Without a mandate: proposals only       |
| Lint or analyzer suppression files (`<suppression files>`)                             | none                                                         | —                             | Not allowed; MUST in review                         |
| `<spec file>`                                                                          | no agent; changes are proposed by docs-keeper                | —                             |                                                     |
| `<generated paths>`                                                                    | only via the generator                                       | —                             | Never changed by hand                               |
| Always (except the fast track)                                                         | test-engineer, in parallel with the implementers             | —                             | Only `plan.md` as input                             |
| Always                                                                                 | planner first, docs-keeper last                              | —                             |                                                     |

<owner>'s answers to `DECISION NEEDED` are applied only by the orchestrator, per `ask-owner`: in the issue's "Decisions that apply" field, a skill, `<spec file>` or `<roadmap file>`. No agent applies them.

## Fast track

The fast track applies when **every** file in the actual diff matches one of the rows marked "Fast track" in the table: documentation and configuration, no code and no tests.

- Then only code-reviewer runs. test-engineer, ui-verifier and ux-reviewer are skipped.
- If the diff touches `.github/**` or `.claude/settings.json`, security-reviewer runs too. A dependency manifest or a hook means the fast track does not apply.
- database-reviewer never runs on the fast track: its check matches only persistence code.
- Check (step 2 against the plan's files, step 4 against the actual diff). The output must be empty; otherwise the normal flow applies, even if the plan said fast track. Adapt the pattern to your fast-track rows:
  ```bash
  grep -vE '^docs/|(^|/)\.claude/(agents|skills|rules)/|^\.claude/settings\.json$|^\.github/|(^|/)(README|CLAUDE|AGENTS)\.md$|^(<root config files, regex-escaped, joined with |>)$' .implement/<id>/changed-r1.txt
  ```

## Database review

Optional section for projects with persistence. database-reviewer runs in review r1 when one of these prints a path, with `<range>` = `$(git merge-base origin/<base> HEAD)..HEAD`. In a re-review it runs when it had a MUST or SHOULD, or when they print a path for `changed-r<n>.txt` and `<shaBeforeFix>..HEAD`.

```bash
grep -E '<persistence path regex>' .implement/<id>/changed-r<n>.txt
git diff --name-only -G'<persistence API regex: bulk update, save, transaction, raw SQL, lock>' <range> -- '<backend source glob>'
```

## Verification

- `kind: ui` journeys: ui-verifier, then ux-reviewer. `kind: cli` journeys: the orchestrator runs the commands in `plan.md`.
- Own budget of 3 verify-fix rounds, separate from the 3 review fix rounds. Fixes by fixer, re-review of the fix by code-reviewer.

## Failing gate → owner

The gate log's last lines name the failing project and task (the format depends on your build tool).

| Project or task                    | Owner                                                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `<ui part>`                        | `<ui part>-implementer`                                                                                  |
| `<backend part>`                   | `<backend part>-implementer`                                                                             |
| `<library part>`                   | `<library part>-implementer`                                                                             |
| Acceptance test that seems wrong   | the implementer writes `TEST WRONG`, the orchestrator sends it to test-engineer                          |
| Comment-length or other style gate | the owner of the file                                                                                    |
| Format or AI-file check on a file  | the owner of the file according to the table above                                                       |
| Unclear who                        | the agent whose area the file is in according to `plan.md`; otherwise planner for a line about the owner |

## Parts' skills

A part's skills (`<part path>/.claude/skills/`) load only after a file in the part has been read, and `skills:` in an agent file silently skips them (`Skill '…' specified in frontmatter was not found` in the debug log). Therefore agent files list only root skills in `skills:`, and the brief gives the path explicitly. Verify this against the Claude Code version you use (<https://code.claude.com/docs/en/skills.md>).

The orchestrator adds one line per match under "Parts' skills" in the brief, in the form `Read <path> before you change files in <part>/` (reviewers: `before you review`). A match is decided **only** by the `parts:` line in `## Routing` in `plan.md` (the orchestrator must not read the rest of the plan or the task). The same list applies to all agents in the run, also reviewers, fixer and round 2. An agent gets the lines where it appears in the "Agents" column.

- planner: no lines in the brief. Planner chooses itself according to its agent file and writes `parts:`.
- test-engineer, code-reviewer and fixer: follow `parts:` like all others.
- If the `parts:` line is missing in `## Routing`: send back to planner (as for a missing agent).
- Step 4: if `changed-r<n>.txt` touches a part that is not in `parts:` (against the paths in the table): send back to planner to complete the line. The brief still reads only the line.

| Value in `parts:`        | Touched path or topic                           | SKILL.md in the brief                                             | Agents                                                                                  |
| ------------------------ | ----------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `<ui part path>`         | `<ui part path>/**`                             | `<ui part path>/.claude/skills/<ui skill>/SKILL.md`               | `<ui part>-implementer`, ui-verifier, and the three below                               |
| `<backend part path>`    | `<backend part path>/**`                        | `<backend part path>/.claude/skills/<backend skill>/SKILL.md`     | `<backend part>-implementer`, security-reviewer, and the three below                    |
| `<backend part path>:db` | persistence code                                | `<backend part path>/.claude/skills/<persistence skill>/SKILL.md` | `<backend part>-implementer`, security-reviewer, database-reviewer, and the three below |
| `<library part path>`    | `<library part path>/**`, or code that calls it | `<library part path>/.claude/skills/<library skill>/SKILL.md`     | `<library part>-implementer`, `<ui part>-implementer`, and the three below              |

"The three below" are test-engineer, code-reviewer and fixer, who read the parts' skills for the parts that `parts:` names. docs-keeper gets none.
