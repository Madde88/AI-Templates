---
name: ask-owner
description: 'Asking <owner> when a business or product decision is missing (DECISION NEEDED) and applying the answer where it belongs: the "Decisions that apply" field of the issue, a skill, <spec file> or <roadmap file>, never a decision log. Also where the decisions of a task come from and the spec markings (†, unverified, assumed, open question). One question at a time, in <owner language>, with known alternatives and a recommendation; only the orchestrator asks and applies. Use on DECISION NEEDED and when a requirement or decision must be interpreted.'
---

<!-- kit version 2026-12-01 -->

# ask-owner

<owner> decides. Agents map out alternatives, and only the orchestrator asks <owner> and applies the answer where it belongs.

## Where decisions come from

1. **The issue and `plan.md`** carry the task's decisions: the issue's "Decisions that apply" field, which planner copies into `plan.md` → `## Decisions that apply` with a source per decision.
2. **`<spec file>`** (requirements), **`<roadmap file>`** (stages, order and scope) and **the skills** (how code is written) are the source of truth for everything else. Read only the requirement IDs the task concerns.
3. **`<setup spec file>`** (optional) for how the repo and the AI files are set up. Where it and the Claude Code documentation disagree, the documentation applies, and the deviation goes under "Important reviewer notes" in the PR report.
4. A technical **Default** in the spec applies until <owner> says otherwise. It is not a product decision and does not pause the flow.

- A decision in the issue or `plan.md` that contradicts the spec, the roadmap or a skill on product behaviour or scope: do not pick a side. Write `DECISION NEEDED`.
- An issue's wording that would break a skill's quality rule (tests, gates, lint): the skill wins. Note it under "Proposed doc changes"; it is not `DECISION NEEDED`.
- Any other clash between two sources is itself a finding: write it under "Proposed doc changes", and `DECISION NEEDED` if the task depends on which one applies.

## Markings in the requirements spec

This table is the marking convention of the example project; adopt it or replace the rows with your own.

| Marking                               | Meaning                                                                     | What to do                                                                                                                                                                                                                           |
| ------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **†**                                 | A proposed value or rule that is not decided. Makes the criterion testable. | Use the value as a named constant with the comment `† <spec file> <requirement ID>` (`coding-rules-general`). List it under "† values" in the plan and under "Questions for <owner>" in the PR report. Do not pause the flow for it. |
| _[unverified]_                        | Not checked against a primary source.                                       | Do not use as firm fact without marking it in the output.                                                                                                                                                                            |
| _Assumed_                             | Used but not explicitly decided.                                            | Follow the assumption. Do not change it without a decision.                                                                                                                                                                          |
| **Open question** (for example `Q-n`) | Listed in the spec's open-questions section.                                | Do not invent an answer. If the answer is needed for the task: `DECISION NEEDED`.                                                                                                                                                    |

## When a decision is missing

A decision is missing when the task requires a business or product rule (behavior, threshold, default choice, what the user may do) that is not in the issue, `plan.md` → "Decisions that apply", spec, the roadmap or a skill, and is not a †-value.

- Never invent the rule, not even "temporarily".
- The agent writes `DECISION NEEDED: <question> — known alternatives: A) … B) …` in its output file and in the return text, and stops that part of the work.
- Technical choices (library, version, pattern, file structure, which files and tests the diff holds, and limits that protect the system such as request size, rate limits and timeouts, derived from the product rule) are not product decisions and never `DECISION NEEDED`. planner decides them by best practice: first the project's existing pattern (skills, similar code), then the documented convention (`docs-lookup`), else the latest stable version, with the source under "Technical choices", or `(judgment)` when no source settles it. <owner> can change them in the PR.
- A technical choice that no source settles and that is costly to reverse (security, stored data, public API) is not guessed: it goes under "Questions for <owner>" in the PR report with a recommendation, and the flow continues with the recommended option.
- A technical question that must reach <owner> is asked openly as a technical question, with the trade-offs and a recommendation. Never rephrase it as a product question to get past these rules.

## Ask <owner> (orchestrator only)

- **Started by another session** (a session orchestrator that the parent orchestrator started): do not show a dialog. Send the question in the form below to the parent (cloud: `send_message` to `@parent`; local: cross-session messaging, see `parent-orchestrator` → "Cloud and local"), set `status: "needs_decision"` and end the turn. Apply the answer only when the parent's reply quotes <owner> verbatim. Send the final report and every other question for <owner> to the parent too, so that the answers come in one thread.
- **One question at a time.** Wait for the answer before the next question. Meanwhile independent work may continue.
- **Parent orchestrator:** when to use a dialog and when plain text: the `parent-orchestrator` skill.
- Short, **in <owner language>**, without jargon. The form (shown here in English; write it in <owner language>):

```text
Question (<requirement ID>, from <agent> in /implement <id>):
<One sentence on the situation and why a decision is needed now.>
<The question itself, one sentence.>
  A) <option> — <consequence in half a sentence>
  B) <option> — <consequence>
  C) Something else
Recommendation (Claude): <A/B and one sentence why>, or "none".
```

- Only known alternatives: those the agent gave or that are in the requirements spec, the research or the demos. Do not invent alternatives to fill out the list.
- The recommendation is marked as Claude's and is never a decision.
- A question about something visible (layout, a control, a text in place, a behaviour) carries one screenshot per option, from ui-verifier or a quick Playwright capture, so <owner> can answer from a phone without opening the app.

## Apply the answer (orchestrator only)

Never create or append to a decision log. The answer goes where it belongs:

- **Task-specific** (only this issue needs it: scope, a choice or wording within the task) → the issue's "Decisions that apply" field (step 2).
- **Coding rule** (how code is written in this codebase, beyond this issue) → the skill that owns the topic: `coding-rules-general` for all stacks, `testing-standards` for tests and gates, or the part's skill under `<part path>/.claude/skills/` for one part (step 3). Outside `/implement`, <owner> saves rules and learnings with `/lesson`.
- **Product behaviour or scope** (what the app does, a requirement, a † value, an open question, a stage or the order) → `<spec file>`, or `<roadmap file>` for stage, order and scope (step 4).

An answer that decides more than one of these is applied in each place.

1. **Quote verbatim.** Do not correct, summarize or add anything to <owner>'s answer, and keep the language it was given in. If <owner> answers with a letter, write out the option: `"B" (= <the option's text>)`. The line in the issue (a skill gets the sentence in step 3):
   ```text
   - <Topic> (<requirement ID or –>) (<owner> <YYYY-MM-DD>): "<<owner>'s answer, verbatim>". Interpretation: <one sentence, only if the answer needs it>
   ```
2. **Issue.** `gh api repos/{owner}/{repo}/issues/<n> --jq .body > .implement/<id>/issue-body.md`. Under `### Decisions that apply`, replace `_No response_` with the line, or add the line after the last line there. If the heading is missing (the issue predates the field), insert `### Decisions that apply`, a blank line and the line directly before `### Dependencies`, or at the end of the body if that heading is missing too. Then `gh api --method PATCH repos/{owner}/{repo}/issues/<n> -F body=@.implement/<id>/issue-body.md`, and refresh `.implement/<id>/issue.md` as in `implement` step 1. For a task file: edit the same section in the task file and copy it to `.implement/<id>/issue.md` again. No commit.
3. **Skill.** Rewrite the rule the answer refines, in place; add one sentence in the section it belongs to only when no rule covers the topic. End it with the short source `(<owner> <YYYY-MM-DD>)`, never a quote and never a dated line beside the old rule; the verbatim answer stays in the issue or the PR. The skill stays within the `check:ai` limits (`ai-files`). Commit `docs(ai): apply decision on <topic> [<requirement ID>]`.
4. **Spec or roadmap.** Spec: directly under the requirement, or under the open question, add `Decision (<owner> <YYYY-MM-DD>): "<answer, verbatim>".` If the answer settles a † value, write the value and remove its †. Change other requirement text only where it contradicts the answer. Roadmap: under the item, `**Decided <YYYY-MM-DD>:** "<answer, verbatim>" (<owner>).` Commit `docs(spec): apply decision on <topic> [<requirement ID>]` or `docs(roadmap): apply decision on <topic> [<requirement ID>]`.
5. Commits go on the current branch, so the change reaches <owner> in the same PR (`git-pr-conventions`).
6. Log the answer in `state.json` → `decisions` (`kind`, `appliedTo`, `commit`; `implement` → `references/state-schema.md`), send `Answer applied: <appliedTo> — <the line>` via `SendMessage` to the agent's `agentId` (`state.json`) and let it continue.

## Agents never apply answers

- No agent edits the issue's "Decisions that apply" field or applies <owner>'s answer to a skill, the spec or the roadmap, not even to "record" something <owner> said in an earlier session. Only the orchestrator does that, and only after <owner>'s answer in this session.
- Agents map out alternatives and consequences. Only <owner> decides.
- docs-keeper may propose decisions and documentation changes in the PR report, never apply them.
