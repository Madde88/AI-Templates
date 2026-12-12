<!-- kit version 2026-12-12 -->

# Troubleshooting template

Reproduce, isolate, diagnose, fix, with a failing test before the fix, a requirement ID and a report in English.

## Procedure

| Step            | Do                                                                                           | Done when                                      |
| --------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 1. Reproduce    | Expected, actual, steps, exact error message. One command that shows the failure.            | The failure can be shown on demand             |
| 2. Isolate      | Minimize input. Recent changes (`git log -p -- <file>`, `git bisect`). Read the whole stack. | You can point out the module and input         |
| 3. Failing test | Write the test first. It must fail with the same error as in reality.                        | The test is red for the right reason           |
| 4. Cause        | Hypothesis, test, confirm or discard. One change at a time.                                  | The root cause can be explained in a sentence  |
| 5. Fix          | Smallest change. Do not change the test to get green.                                        | The test is green                              |
| 6. Verify       | The whole part's tests and `<gate command>`. Show the final lines.                           | The gates are green or `SKIPPED` with a reason |
| 7. Prevent      | Keep the regression test. Propose a change to a rule or gate if the gap is systematic.       | The report is written                          |

## Common pitfalls

Add your project's own pitfalls here as you meet them. These are portable:

- **Floating-point errors:** compare with tolerance, and check that units have not been mixed.
- **Randomness and time:** a test that fails sometimes usually has unseeded randomness or a real clock. Seed it and move time in as a parameter.
- **Database:** a test that fails only in CI often lacks isolation or depends on order. Run the test class alone.
- **Flaky tests:** a test that sometimes fails can show a real bug in the product. Prove the root cause first; never loosen the assertion, add a retry or a longer timeout, skip it, or run it serially or with fewer workers. Run the test repeatedly (`--repeat-each 10`) on `main` and on the branch (A/B) before blaming a PR.
- **Browser tests:** check the trace and screenshot from the first retry. Do not add fixed sleeps. A stale dev server from an earlier run can be reused: stop leftover servers first.
- **Missing environment variables or keys:** a run that fails for a missing key costs a whole run; give the required environment in the brief.
- **Generated code:** an error in generated files is fixed in the source or the generator, not in the file.

## Report (in English)

```markdown
## Troubleshooting: <short summary, requirement ID if there is one>

### Reproduction

- **Expected:** ...
- **Actual:** ... (exact error message)
- **Steps:** `<part test command> <filter for the test>`

### Cause

<the root cause in one or two sentences, file:line>

### Fix

<what was changed and why it is enough>

### Prevention

- Test: `<file>` "<test name>" (failed before the fix, green after)
- <optional proposal for a rule or gate change under "Proposed doc changes">
```
