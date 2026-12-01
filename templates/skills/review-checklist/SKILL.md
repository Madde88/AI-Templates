---
name: review-checklist
description: 'Review standard for code-reviewer, security-reviewer, database-reviewer, ux-reviewer and ui-verifier: the grades MUST/SHOULD/COULD, report format with finding ID, file:line, requirement ID and suggestion, and checkpoints for traceability and invented rules, architecture, tests, code quality, security, UX and accessibility, performance and UI verification.'
---

<!-- kit version 2026-12-01 -->

# review-checklist

The review is done in a fresh context against the diff, `plan.md` and the requirements. The goal is that <owner> should not have to read every line, and that the review does not lead to overdesign. Therefore only shortcomings that affect correctness or the requirements are flagged as MUST or SHOULD. Everything else is COULD.

## Grades

| Grade      | Means                                                                                                                                                                                                                                                                                                                                                           | Requirement for using the grade                                                                                                                          | Consequence                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **MUST**   | The change is wrong or breaks the requirements: an acceptance criterion does not hold, an invented business rule, a security flaw against `<security requirement IDs>`, data loss, a weakened test, or a breach of an inviolable rule in `AGENTS.md` (for example hand-edited generated code), or a breach of a MUST rule in `coding-rules-general` §12.        | Requirement ID, plan decision or inviolable rule, **and** evidence: file:line, test output, screenshot or a concrete scenario that gives a wrong result. | Must be fixed. Remaining after the last re-review (r4) → PR as a draft.                     |
| **SHOULD** | A real shortcoming against a requirement or correctness that has not yet produced a wrong result: a criterion without a test, an edge case that the criterion covers but the code does not handle, a partially met accessibility requirement, a layer violation (`<architecture requirement IDs>`), or a breach of a SHOULD rule in `coding-rules-general` §12. | Requirement ID or plan decision, and file:line.                                                                                                          | Fixed by fixer, or reported with a reason under "Not fixed, with reasons" in the PR report. |
| **COULD**  | Everything else: names, structure, style, alternative solutions, improvements without a requirement behind them.                                                                                                                                                                                                                                                | None.                                                                                                                                                    | Optional. fixer takes it only if it is trivial.                                             |

**Rules for grading**

- If you cannot point to a requirement ID, a plan decision (a row under "Decisions that apply" in the issue or `plan.md`), an inviolable rule or a demonstrated fault, the finding is COULD. This applies even if you think it is important.
- No findings is a valid result. Write `Result: MUST 0 · SHOULD 0 · COULD 0` and what you checked. Do not look for something to say.
- A finding that requires a business decision is not a finding but `DECISION NEEDED: <question> — known alternatives: …` (`ask-owner`).
- Do not propose new functionality, new abstractions or new dependencies that the requirements do not require.

## Report format

File: `.implement/<id>/review-<agent>.md` for the initial review (r1); re-reviews are `review-<agent>-r2.md` … `-r4.md` (verification rounds `-v<n>`). ui-verifier uses `ui-verifier.md` (`-v<n>`) with the same finding format. The orchestrator counts the finding lines with `grep`, so the format must be followed exactly.

```markdown
# Review: <agent> · <id> · <r1 | re-review r2…r4>

Basis: <diff file or range>, plan.md[, ui-verifier.md]
Result: MUST <n> · SHOULD <n> · COULD <n>

## Plan conformance (code-reviewer)

| Plan item | Done | file:line |
| --------- | ---- | --------- |

## Findings

- [MUST] cr1-1 · src/features/item/Item.tsx:42 · REQ-02 · The touch target is 32 px at zoom 0.5. Evidence: <test output or screenshot>
  - What: <the change in one sentence>
  - Where: <every file:line or symbol that changes>
  - How: <one prescribed solution, concrete enough to type; no "or", no options>
  - Verify: <command or test name, and the expected result>
- [SHOULD] cr1-2 · src/domain/chain.ts:88 · REQ-01 · … (same four lines)
- [COULD] cr1-3 · … · — · … → Suggestion: …

## Previous findings (re-review only)

- cr1-1: fixed (src/…:44, test REQ-02 … green)
- [MUST] cr1-2 · … · REQ-01 · … (remaining) (What/Where/How/Verify again, with a new How)

## Clarifications

- cr1-2: <exact instruction> (only as the answer to a `FIX UNCLEAR`)

## Checked, no findings

- <area or requirement ID>: <what and how, e.g. command and outcome>

## Self-check

- <the number of finding lines matches the Result line, etc.>
```

- **Finding ID** = prefix + round + running number: `cr` code-reviewer, `sr` security-reviewer, `dr` database-reviewer, `ux` ux-reviewer, `uv` ui-verifier. Re-review r2 uses `cr2-1`; a verification fix re-review uses `cv<n>-k` (database-reviewer `dv<n>-k`). Examples `sr1-2`, `ux2-1`.
- A MUST or SHOULD finding line = `- [GRADE] <ID> · <file:line> · <requirement ID or rule> · <problem>. Evidence: …` followed by the four indented lines What, Where, How, Verify. A COULD stays on one line: `- [COULD] <ID> · <file:line> · <requirement ID or —> · <problem> → Suggestion: <suggestion>`.
- `## Plan conformance` is a table `plan item | done | file:line`. A deviation from the plan without an amendment is SHOULD; a changed contract is MUST.
- A remaining finding is listed again as a finding line with `(remaining)`, so that the count of MUST shows what is left.
- Do not quote whole code blocks. Point with file:line.

## Fix instructions

A MUST or SHOULD is written so that a junior fixer (Sonnet) can follow it without making a decision.

- **One solution.** `How` names one change, never "or" or a list of options.
- **Exact locations.** `Where` lists every file:line or symbol that changes; the fixer touches nothing else.
- **No decision needed.** If the fix needs an architectural call, you make it (you are the advanced reviewer). If it needs a business rule: `DECISION NEEDED` (`ask-owner`), not a finding.
- **Prefer deletion and simplification.** The fix makes the code smaller or equal unless the finding is missing behavior (Q12).
- **Verify is runnable:** a command or test name and the expected result.

## Re-review

Re-review r2–r4 follows a fix round. It exists to confirm the fix, not to start a new review.

- Check each listed finding ID against its `Verify` and write `fixed` or `(remaining)` with a new How.
- Review only the fix diff (`git diff <shaBeforeFix>..HEAD`) plus the listed IDs.
- An edit outside the `Where` locations is a SHOULD.
- A new defect in the fix diff gets a new ID in the current round.
- Never reopen a COULD that was accepted or declined.
- Answer a `FIX UNCLEAR: <ID>` from the fixer under `## Clarifications`.

## Who reviews what

| Area                                          | code-reviewer | security-reviewer | ux-reviewer      | ui-verifier |
| --------------------------------------------- | ------------- | ----------------- | ---------------- | ----------- |
| Traceability and invented rules               | ✔             |                   |                  |             |
| Correctness and bugs                          | ✔             |                   |                  |             |
| Code quality (§12)                            | ✔             |                   |                  |             |
| Security basics (no security-reviewer routed) | ✔             |                   |                  |             |
| Architecture                                  | ✔             | dependencies      |                  |             |
| Tests                                         | ✔             |                   |                  |             |
| Security                                      |               | ✔                 |                  |             |
| UX and accessibility                          |               |                   | ✔                | measures    |
| Performance                                   | ✔             |                   |                  |             |
| UI verification                               |               |                   | reads the result | ✔           |
| User journeys                                 |               |                   | judges           | runs        |

database-reviewer (optional) reviews transactions, row locks and lock order, concurrency and data consistency in persistence diffs, against the checklist in its agent file and the project's persistence skill.

## Traceability and invented rules

- Every behavior rule in the diff (condition, threshold, default choice, error message that steers the flow) is traceable: it points to a requirement ID in `<spec file>`, a decision in the issue or `plan.md` ("Decisions that apply"), or a rule in a skill. A rule without a trace is an **invented rule: MUST**.
- †-values are named constants with the comment `† <spec file> <requirement ID>` (`coding-rules-general`). A †-value as a magic number is SHOULD. A value that lacks † but is not in the requirement is an invented rule.
- <project-specific inviolable rules from `AGENTS.md`, one line each, with the grade a breach gets>
- Every criterion in `plan.md` is met in the diff or reported. A criterion that is missing entirely is MUST.

## Architecture

- Domain logic in pure modules without dependencies on the UI or framework (`<architecture requirement IDs>`). New domain logic in the UI layer is SHOULD.
- <layer rules of your stack, for example "the domain layer does not depend on the ORM or the web framework">.
- Few dependencies, exact versions, justification in the plan. A new dependency without justification is SHOULD.
- Generated code is never edited by hand. A change to a stored data format has a new version and a migration that keeps what saved data shows.
- Units and coordinate systems as in the spec.
- The contract in `plan.md` (signatures, endpoints, test ids) is followed.

## Tests

- Every acceptance criterion has a test with the requirement ID in the name (`testing-standards`); missing: SHOULD. A new test with the same input and assertion as an existing test at the same or a lower level: SHOULD (delete it, cite both file:lines).
- No tests weakened: removed assertions, `.skip`, `.only`, lowered limits, changed expected values, unjustified lint or analyzer suppression: MUST, except a deletion or merge allowed by `testing-standards` §1.5.
- Setup copied between tests or redefined per file, or a test far larger than its neighbours: SHOULD (`testing-standards` §1.6).
- A bug fix has a test that failed before the fix (see `fixer.md`).
- `SKIPPED` with a reason is reported, never as green.

## Code quality (less is more)

Rules: `coding-rules-general` §12 (Q1–Q12). A breach of Q1–Q3 or Q5 is MUST, the rest SHOULD.

- **Q1** No new suppression. Any suppression file, any new inline lint or analyzer disable, or severity override for a lint threshold, a modern-syntax rule or the comment rule is MUST. An exception the plan's Architecture decisions allow is not a finding. Widening a test-only lint override is MUST.
- **Q2** Comments over `<max comment lines>` lines of text in code are MUST (the gates catch most; check YAML and config files as SHOULD).
- **Q3** Dead or commented-out code is MUST.
- **Q4, Q6** Interface with one implementation, pass-through wrapper, option never varied, hand-written code where the standard library or the language has it.
- **Q5** For every new function, component, hook, type or constant in the diff, search the repo (`git grep` on its name and its core expression) for an existing one; a re-implementation of existing code, or a block copied from it, is MUST with the existing `file:line` as evidence.
- **Q7** Syntax older than the pinned versions allow (check the version with `docs-lookup`, not from memory).
- **Q8–Q9** Names that need a comment, functions mixing levels of abstraction.
- **Q10–Q12** Public API beyond the plan, "for later" code, a fix that grows the code.
- A finding that adds a layer, a wrapper or a comment is not allowed. Skip pure style that a gate or Prettier handles (best-practices: reviewers skip what linters catch).

## Security

Replace the bullets with your project's security requirements; keep the shape (one checkable statement per line, with its requirement ID).

- <authentication and session rules, for example "the server stores only what is needed to verify a login, never anything sufficient to impersonate">.
- <transport rule, for example "all traffic over HTTPS">.
- <authorization rule, for example "the server checks that the user owns every resource they access; an endpoint without an owner check is MUST">.
- <data minimization, export and deletion rules>.
- <upload rules: allowed types, size limit, access through signed or owner-checked URLs>.
- No secrets in the diff. No `.env` files checked in. CI actions pinned with a SHA or exact tag.
- No changes that weaken `.claude/settings.json` (deny rules) or `.claude/hooks/readonly-guard.mjs`.

## UX and accessibility

Detailed checkpoints: [references/ux-a11y.md](references/ux-a11y.md). Add your project's requirement IDs to each line.

- Interactive targets are at least 44 × 44 px on screen at all zoom levels (WCAG 2.2 target size is a floor of 24 × 24 px; 44 is the touch guideline). A pinch that starts on an item does not move it.
- Visible keyboard focus. Buttons, menus and dialogs can be used with the keyboard. WCAG 2.2 AA for everything except gesture-only drawing surfaces.
- Every drag movement has an alternative without dragging.
- Animations respect `prefers-reduced-motion`.
- Graphics that carry meaning have an accessible name.
- Light and dark theme follow the operating system and can be chosen manually.
- The user sees status while a backend starts or a request is slow.

## Performance

- State your measurable budgets as requirement IDs (for example a frame-time limit while dragging, or a p95 latency for a core calculation).
- Performance findings require measurement or a concrete cause in the code. "Could become slow" is COULD. A regression of more than `<regression limit>` against the baseline is SHOULD, over the absolute limit MUST.

## UI verification (ui-verifier)

- Every visible criterion is run in desktop and mobile view with touch, in each browser engine the project supports, with a browser test tool that starts the app itself.
- Outcome per criterion: PASSED, FAILED or `SKIPPED (<reason>)`, with one screenshot per criterion and project.
- Console errors and page errors are counted and listed. A console error that breaks a criterion is MUST, otherwise SHOULD.
- A failed criterion is MUST. `SKIPPED` is never a pass.
- ui-verifier changes no product code; scripts and images are under `.implement/<id>/ui-verifier/`.

## AI files

If the diff touches `AGENTS.md`, any `CLAUDE.md`, `.claude/**` or the AI-file check script:

- Check the diff against `ai-files` (invoke it with the Skill tool).
- Read the relevant pages of the Claude Code documentation yourself, per `docs-lookup` (`https://code.claude.com/docs/en/<page>.md`, for example `sub-agents`, `skills`, `hooks`, `settings`, `permissions`, `memory`, `best-practices`). Read-only agents use WebFetch (the readonly guard blocks `curl`) and ask for verbatim quotes, because WebFetch summarises by design. Do not rely on earlier summaries or memory.
- Every finding quotes the documentation verbatim with page and section. If the documentation contradicts the file, it is SHOULD or MUST, not COULD.
- Behavior that the documentation does not confirm is tested live (for example `claude -p`) or marked as unverified.
