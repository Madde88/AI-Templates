---
paths:
  - '<generated paths glob>'
  - '<migrations glob>'
---

<!-- kit version 2026-12-01 -->

# Generated code

- Never edit generated files by hand (settings.json can deny Edit there). Change the source (`<schema or model source>`), run `<generator command>` and commit the result. CI requires that `git status --porcelain -- <generated paths>` is empty after the generator.
- Database migrations are created with `<migration command>`. Files the migration tool generates, such as model snapshots, are never edited by hand.
- A migration that already exists on `main` is never changed. Create a new one instead.
- Generated code is excluded from the formatter and linter but must pass the compiler or type checker with the project's flags. Do not turn off warnings in generated code outside the one project that owns it.
