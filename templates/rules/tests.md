---
paths:
  - '**/*.test.*'
  - '**/*.spec.*'
  - '**/test/**'
  - '**/tests/**'
  - '**/e2e/**'
---

<!-- kit version 2026-12-01 -->

# Tests

- Follow the `testing-standards` skill (`<repo>/.claude/skills/testing-standards/SKILL.md`) for patterns, gates and the `SKIPPED` rule.
- Test names contain the requirement ID the test verifies, for example `<requirement ID>`.
- Never weaken, skip or remove a test to get green. A test that seems wrong is reported as `TEST WRONG: <test, reason>`.
- Implementers do not change acceptance tests written by test-engineer.
