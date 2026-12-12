---
name: testing-standards
description: Test standard, lint policy, gates and troubleshooting for <project>. Use when writing or reviewing tests, putting requirement IDs in test names, handling tests that need a database or other external resource, considering a lint or analyzer suppression, running or interpreting the gates (<gate command>), reporting SKIPPED, or troubleshooting a bug (reproduce, failing test, fix).
---

<!-- kit version 2026-12-12 -->

# Test standard

Skeleton: the principles are portable; fill the stack sections for your project (for example a .NET API with xUnit, a .NET MAUI app, a Next.js web app with Vitest and Playwright). Applies to all parts. Each part's `CLAUDE.md` says which commands exist right now. Code rules: `coding-rules-general`. Review template: `review-checklist`. The flow that runs the gates: `implement`.

Numbers marked _guideline_ are a **Default**. Anything that is a †-value in the requirements spec lives as a constant, see `coding-rules-general`.

## 1. Basic rules

1. **Test first.** Acceptance tests are written by test-engineer from `plan.md` (contract and criteria) and are red from the start. The implementer makes them green **without changing them**. If a test seems wrong: report `TEST WRONG: <test, reason>`, do not change it yourself.
2. **One criterion, one test at the lowest level that can show it, carrying the requirement ID** (section 3). A second test needs an input class, a branch or wiring the first cannot reach, named in the plan. A criterion without a test is uncovered and is reported as such.
3. **Test behavior through the public API**, not private details: no test of a test helper, and no test that only restates a constant's value unless a requirement ID or † names it. If the implementation changes but the behavior does not, the tests must stay green.
4. **Deterministic.** No real clock, network or unseeded randomness. Time and randomness come in as parameters (`coding-rules-general` section 7).
5. **Never weaken a test to get green.** This covers `.skip`, `.only`, `todo`, looser tolerance, removed assertions and `retry` that hides a failure. A test failure is fixed in the code or (if the test is wrong) by test-engineer with a justification. Deleting or merging a test the plan or a review finding lists is not weakening when every assertion it drops exists, with the same input, in a named remaining test (file:line).
6. **A test checks one thing** (one behavior). The name says which. Several assertions are ok if they describe the same behavior. Each part keeps shared builders and factory helpers; no setup is copied between tests or redefined per file, and a test's own setup holds only what sets it apart from its neighbours.
7. **Prove, do not assert.** "It works" means: the command was run on the current head, and the final lines are shown (number run, passed, failed, `SKIPPED`) with the commit sha they ran on (`git rev-parse --short HEAD`). A log from an earlier commit is not proof.

## 2. Test pyramid per part

Many unit tests, fewer integration tests, few end-to-end. Fill in the table for your parts.

| Part             | Base (many, fast)                                                  | Middle                                            | Top (few, slow)                                      |
| ---------------- | ------------------------------------------------------------------ | ------------------------------------------------- | ---------------------------------------------------- |
| `<library part>` | `<unit test framework>`: domain and helper functions, edge cases   |                                                   |                                                      |
| `<backend part>` | `<unit test framework>`: domain and application layers without I/O | integration tests against the real database       | API-level flows through the app host                 |
| `<ui part>`      | `<unit test framework>`: domain and helper functions, hooks        | component tests for accessible names and test ids | `<browser test tool>`: desktop and mobile with touch |

A criterion that can be tested as a unit test is not tested with a browser, and a behaviour proven in the domain layer is not repeated in integration tests. A higher level asserts only what the lower cannot: route, status code, persistence, auth, ownership checks, browser layout.

## 3. Requirement ID in test names

The requirement ID comes first in the name, so that filters (`-t`, `--grep`, `--filter`) can select a requirement. A test that covers several requirements lists them: `'REQ-02 REQ-08: ...'`.

- A test without a requirement ID is ok for technical invariants (for example "fromData rejects NaN") but the name then describes the behavior. A reviewer must be able to go from each criterion to a test and back.
- Descriptive names: _behavior and expected outcome_, not method names.
- Stack examples (fill in): JavaScript `describe('REQ-02', …)` selected with `-t REQ-02`; .NET `[Trait("Requirement", "REQ-02")]` selected with `dotnet test --filter "Requirement=REQ-02"`.

## 4. Stack sections (fill in)

Keep each short and move detail into `references/<stack>.md` when it grows (see `ai-files`).

- **Unit tests:** structure (arrange, act, assert), tables for the same behavior with several values, tolerance for floating-point comparisons, assert the error type and not only that something threw, handwritten fakes before mocking libraries (a mocking library is a new dependency), no shared mutable state between tests.
- **`.only` is never checked in**; configure the runner to refuse it in CI.
- **Integration tests against a database or service:** run only against a dedicated test instance named by an environment variable (for example `<TEST_DB variable>`), never a development or production one, and keep credentials out of the repo. Missing variable and `<REQUIRE_DB variable>` unset: the test is **skipped** with a message and reported as `SKIPPED`; missing and set to `1` (CI): the test **fails**. A plain skip-if-missing is not enough, because it cannot fail.
- **Browser tests:** the tool starts the app itself and waits for the URL; projects for desktop and mobile with touch and for each supported engine; a missing engine is `SKIPPED (<engine> missing)` and CI decides. Locate by role and name or test id, never by CSS chains. Use web-first assertions, no fixed sleeps. Retries at most 1 in CI and only to collect a trace; a test that passes only on retry is flaky and counts as a failure to investigate.

## 5. The SKIPPED rule

- **`SKIPPED` never counts as green.** It means "not verified".
- **Every skip has a reason in plain text** that answers: why, what is missing and who or what decides instead (for example `SKIPPED (<TEST_DB variable> not set; CI runs against a service container)`).
- In the PR report (`## Details` → Traceability) every `SKIPPED` is listed with its reason. A skip without a reason is a MUST in review.
- A skip that is _environment-dependent_ (database, browser engine, SDK missing) skips with a message and fails in CI. A skip that is _permanent_ (`.skip`, `todo`) may only exist with an issue number or requirement ID in the reason, and never because a test is inconvenient.
- A test run where **all** tests were skipped, or where the number run is zero, is a failure. Configure your runner to fail on zero tests.

## 6. Troubleshooting: reproduce, failing test, fix

The order is binding:

1. **Reproduce.** Write down expected and actual behavior, exact steps and the exact error message (do not paraphrase). Reproduce locally with one command. If it cannot be reproduced: gather more (logs, input, environment) and change nothing.
2. **Isolate.** Minimize: which module, which input, which change caused it? `git log -p` and `git bisect` on the affected file. Read the entire error output and the stack, not just the last line.
3. **Failing test.** Write or extend a test that fails for the _right reason_ (the same error as in reality) before any fix. The name has the requirement ID if one exists. Run it and see it red.
4. **Cause.** Find the root cause, not the symptom. State the hypothesis, test it, discard it on counter-evidence. Change one thing at a time.
5. **Fix.** The smallest change that makes the test green without changing the test. Consider side effects and edge cases.
6. **Verify.** Run the test, the whole part's tests and the gates (`<gate command>`). Show the final lines.
7. **Prevent.** Keep the regression test from step 3. A reproduction whose input and assertion a kept test also has is removed in the same PR. Gaps in gates or rules: propose a change under "Proposed doc changes" (the PR report's `## Details`).

Rules:

- **Do not guess.** Three attempts without new insight: stop, report the state and what has been tried (the orchestrator allows at most 3 gate attempts, `implement`).
- A bug or flaky test is diagnosed before code changes: prove the cause with a failing test or a repeat run that shows it. A flake can be a product bug. A retry, longer timeout, skip, serial mode or fewer workers is never the fix. Before blaming a PR for a red test, run the same test repeatedly (for example `--repeat-each 10`) on `main`; if it also fails there, the PR is not the cause.
- Fixer: a bug without a failing test is not fixed.
- Report format and template: `references/debugging.md`.

## 7. Exceptions for lint, types and analyzers

Principle: **the gates must be green without exceptions. An exception is a debt that must be justified, limited and searchable.**

Every exception must:

1. **Have a justification on the same line or the line above** that answers _why the rule does not apply here_, not just which rule it is.
2. **Have the smallest possible scope:** a line or an expression before a file, a file before a folder, a folder before a project.
3. **Name the rule.** No blanket suppressions.
4. Be **removable when the cause disappears.** Unused exceptions are reported by the tools and must be removed.

Bulk-suppression files are not used: code over a lint threshold is rewritten. A diff that adds an exception without a justification, with too large a scope or without a rule name is a **SHOULD**. An exception that hides a real bug is a **MUST**.

## 8. Gates

Fill in the table with what your gate command runs. Run the gates when you are done and show the final lines. The orchestrator reads only the final lines of `gates.log` (`implement`).

| Gate               | Tool                                                            | Run with                                   |
| ------------------ | --------------------------------------------------------------- | ------------------------------------------ |
| Format             | `<formatter>`                                                   | `<gate command>`                           |
| Lint and analyzers | `<linter>`, warnings as errors                                  | `<gate command>`                           |
| Types and build    | `<compiler or type checker>`                                    | `<gate command>`                           |
| Tests              | `<unit test framework>`                                         | `<gate command>`, or `<part test command>` |
| Duplication        | a duplicate-code detector, for example jscpd (below)            | `<gate command>`                           |
| Lint baseline      | the linter's count of findings for rules adopted late (below)   | `<gate command>`                           |
| AI files           | `<AI-file check command>`                                       | `<gate command>`                           |
| CI                 | `<gate command>` on ready pull requests that change code (§10) | CI service                                 |
| Slow gates         | integration and browser tests                                   | `<full gate command>`                      |

Shrink-only baseline gates: the duplication gate scans production code only (no tests, no generated code) and compares the duplicated **lines** with a baseline constant; the lint baseline counts the findings per rule of a rule turned on after code existed (for example naming convention, magic numbers; generated code excluded). Above the baseline, fail and name each new finding or clone pair as `file:line`; below it, fail and ask to lower the baseline, so it only shrinks. Never a percentage: new code dilutes it and lets a new finding through (duplication: `coding-rules-general` Q5; naming and magic numbers: `coding-rules-general` §2).

Gate examples: .NET API `dotnet format --verify-no-changes && dotnet build -warnaserror && dotnet test`; .NET MAUI `dotnet build -warnaserror` plus unit tests (device and UI tests run in CI or on a device); Next.js `pnpm check` (format, lint, types, tests).

Where a tool is missing in the environment (SDK, Docker, browser) the result is `SKIPPED (<reason>)` and CI is authoritative. If CI is down, a local full gate with the real database is authoritative; say so in the PR. Send gate and test output to a file and read only its summary (`tail`, `grep`): a whole log in the context costs tokens and buries the failure.

## 9. Before you say you are done

- [ ] Every acceptance criterion has a test with the requirement ID in the name
- [ ] The tests were red before the implementation, and no tests were changed to turn green
- [ ] No `.only`, no `.skip` or `todo` without a reason and ID
- [ ] Every `SKIPPED` has a reason and is listed in the report, no `SKIPPED` counts as green
- [ ] All exceptions have a justification, a named rule and the smallest scope
- [ ] The gates in section 8 have been run, the final lines are shown
- [ ] Bugs have a regression test that failed before the fix

## 10. CI patterns

Describe your workflows with these patterns; the files are yours.

- **Triggers:** run on ready (non-draft) pull requests only, never on drafts and never on push to `main`; every workflow also has a manual trigger (`workflow_dispatch`). The session's final green `<full gate command>` stands in for CI until the PR is marked ready.
- **Path filters:** one workflow for code runs `<gate command>` (not the slow gate); a light workflow for everything else runs only the formatter check and `<AI-file check command>`; slow integration tests sit in their own path-filtered workflow. Keep the list of code paths in one tested place.
- **Browser tests:** they do not run on PRs. A nightly run on `main` does them, and skips a night with no code change. A red nightly run gets an issue naming that day's merges.
- **Required checks:** a path-filtered workflow never runs on some PRs, so a required check on it would block them. Do not set required checks on path-filtered workflows.
- **Workers:** read the worker count and step times from the CI log before optimising; a runner can run fewer workers than its documentation suggests. Set the browser tool's worker count to the runner's CPUs.
- **Long suites** run only for code changes, locally too: a PR without code runs the light gates instead.
- **Minutes:** a private repo's CI quota can run out in days when every push to a draft runs the full gate. Skipping drafts and filtering paths cut a mixed PR from roughly 35 to 16 minutes and a docs-only PR to about 1.

## Continue here

| Need                           | File or skill             |
| ------------------------------ | ------------------------- |
| Troubleshooting template       | `references/debugging.md` |
| Code rules, †, units           | `coding-rules-general`    |
| Review of tests and exceptions | `review-checklist`        |
