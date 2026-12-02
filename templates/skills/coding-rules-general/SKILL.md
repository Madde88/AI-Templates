---
name: coding-rules-general
description: Shared coding rules for all parts of <project>. Use when writing, changing or reviewing code, before adding a dependency, when a value is marked † in the requirements spec, when code deals with units or coordinates, or when unsure where domain logic belongs. Covers naming, small units, error handling, dead code, comments, less is more, pure domain logic, dependencies and generated code.
---

<!-- kit version 2026-12-02 -->

# Shared coding rules

Skeleton: fill the stack-specific parts for your project (for example C# for a .NET API or .NET MAUI app, TypeScript for a Next.js app). Stack-specific rules live in the parts' skills. Where decisions come from and how conflicts are handled: `ask-owner`.

Every rule is written so that a reviewer can answer yes or no. Numbers marked _guideline_ are a **Default**: they may be exceeded with a short justification in the code or the PR report.

## 1. Inviolable rules (from AGENTS.md)

Copy the rules from your `AGENTS.md` here with a check each, for example:

| Rule                                                                           | Check                                                                                                                      |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Domain logic lives in pure modules without UI, framework or I/O dependencies   | Imports in the domain module never point at the UI, web framework, ORM or `fetch`                                          |
| A new dependency requires a justification and an exact version                 | The PR text answers the four questions in section 8                                                                        |
| †-values are named constants with the comment `† <spec file> <requirement ID>` | No bare numbers for † in logic or tests (section 6)                                                                        |
| Generated code is never changed by hand                                        | `git diff` does not touch `<generated paths>` unless the generator was run                                                 |
| Never invent business rules                                                    | Every behavior rule in the diff can be traced to a requirement ID or decision. If it cannot: stop and ask, see `ask-owner` |

## 2. Naming

- The name says _what_ it is or does, in the domain's language. Not `data`, `tmp`, `info`, `helper`, `manager`, `utils`.
- Booleans start with `is`, `has`, `can` or `should`. Functions are verbs. Values and types are nouns.
- Put the unit in the name when the type does not state it: `widthM`, `thresholdMs`, `sizePx`, `angleDeg`.
- Do not abbreviate domain words. Follow the language's own conventions (for example C# `I` prefix and PascalCase; TypeScript without an `I` prefix).

## 3. Small units

Enforce with your linter (no baseline: code over a limit is rewritten, not suppressed). _Guideline_ values:

| Limit                 | Value                                                                     |
| --------------------- | ------------------------------------------------------------------------- |
| Function or method    | at most 40 lines, one task                                                |
| Cyclomatic complexity | at most 10                                                                |
| Parameters            | at most 4 (more: an options object or record)                             |
| Nesting               | at most 3 levels, early returns                                           |
| File                  | at most 300 lines; one public type per file where the language expects it |

- If a function cannot be described without "and", split it.
- No boolean flag parameters that switch behavior. Split into two functions or use a named union type.

## 4. Error handling

- **Validate at boundaries** (API requests and responses, incoming JSON, imported files, local storage, URL, user input). A static type is not validation. Inside the domain the code trusts already validated types.
- **Throw clear errors** with the offending value in the message, using the language's specific exception types.
- **Never swallow errors.** An empty `catch`, `catch { return null }` and `.catch(() => {})` are forbidden. Catch only what you can handle, and log or rethrow with context.
- **Expected failures are values, not exceptions**, when the caller is to choose a path (for example validation results). Unexpected failures are exceptions.
- **Silent fallback values are forbidden** when they hide a bug.
- **Logging is structured:** message templates with named values, never interpolated strings. Never log tokens, credentials, connection strings or personal data.
- Async APIs take a cancellation token or abort signal. Never block on async code.

## 5. Units and coordinate systems

Write your project's convention here (for example: everything in meters, pixels only in the UI layer and named `...Px`; stored coordinates with the origin at the top-left and y downward; conversion at one boundary function). Compare floating-point numbers with a tolerance, not `===`. Never mix units in one expression chain.

## 6. †-values are named constants

A † in the requirements spec means "proposal, not decided". The value must not be hidden as a bare number, so that <owner> can change it in one place.

- The constant gets a descriptive name, the unit in the name and the comment `† <spec file> <requirement ID>` on the line above or after.
- If the value changes in the spec, the constant and its test follow (the test imports the constant).
- If the ID is missing in the spec: write `† issue #<n>` when the value is in the issue's "Decisions that apply" field, or stop and ask (`ask-owner`).

## 7. Domain logic in pure modules

- **Ownership:** domain logic live in the library parts, UI and export in the UI part, storage, auth, ownership checks and authoritative validation in the backend. No rule is written on both sides. Write the split for your project in `references/ownership.md` if it needs more than a paragraph.
- **Pure** means: same input gives same output, no I/O, no global mutable state, no hidden clock or randomness. Time and randomness come in as parameters.
- Domain functions take and return plain data, not DOM nodes, UI state or ORM entities.
- Components and endpoints are thin: they read input, call the domain function and show or save the result. Business rules in a component or controller are a MUST in review.
- Every domain module has unit tests (`testing-standards`).

## 8. New dependencies

Before a dependency is added, the PR text (under "Technical choices") must answer:

1. **What does it solve** that cannot be solved with the standard library or existing code in reasonable time? ("It is convenient" is not enough.)
2. **Which alternatives** were considered, including writing it yourself?
3. **Exact version** (no `^`, `~` or `*`), where it is fetched from, and that the license permits your use.
4. **Cost:** transitive dependencies, package size for client code, maintenance status.

List the dependencies that need <owner>'s decision before they are added (for example a drawing or state library). Mocking libraries need the same justification; write handwritten fakes first.

## 9. Generated code

- Never touch `<generated paths>` or other files marked auto-generated by hand. Change the source and run the generator.
- The generator's output is checked in, and CI requires a clean `git status --porcelain` for it after the run.
- Errors in generated code are fixed in the generator's configuration or the source, never with a hand patch.
- Generated code is exempt from the formatter and linter but must pass the compiler.

## 10. Dead code and comments

**No dead code.** Not checked in: commented-out code, unused functions, exports, parameters, imports and files, `TODO` without a requirement ID or issue number, flags and branches no call reaches, code that exists only for a future stage.

**Comments explain _why_, not _what_.** Write a comment when there is a hidden reason: a requirement ID, an invariant, a browser bug, a decision, a measurement.

- **At most `<max comment lines>` lines per comment, doc comments included**; generated code is exempt. Enforce it with a lint rule or script. More detail belongs in the README or a skill, not in the code.
- Public functions in domain modules have a one-line doc comment stating unit, range and what is thrown.
- Language: code, identifiers, comments, file names and AI files are in <code language>.

## 11. Before you say you are done

- [ ] No bare †-numbers, all constants have `† <spec file> <requirement ID>`
- [ ] No business rule without a requirement ID or decision
- [ ] Domain logic without UI or framework imports, time and randomness as parameters
- [ ] Unit in the name where the type does not state it, no mixed units
- [ ] No empty `catch`, no blocking on async code, no silent fallback values
- [ ] No new dependencies without answers to the four questions (section 8), exact versions
- [ ] No hand-edited generated code
- [ ] No dead code, no commented-out blocks
- [ ] Gates green with no new suppression; comments within the limit (section 12, Q1–Q3)
- [ ] Tests per `testing-standards`, and the gates have been run

## 12. Code quality: less is more

Code a human can read, following modern code standards. One good/bad pair per rule belongs in `references/code-quality.md` if you want examples; the table below is enough to start.

| ID  | Grade  | Rule                                                                                                                    |
| --- | ------ | ----------------------------------------------------------------------------------------------------------------------- |
| Q1  | MUST   | Gates are green with no new suppression for a lint threshold, a modern-syntax rule or the comment rule                  |
| Q2  | MUST   | Comments within the line limit (YAML, ignore files and config: SHOULD)                                                  |
| Q3  | MUST   | No dead or commented-out code                                                                                           |
| Q4  | SHOULD | No abstraction without a second real use (interface with one implementation, pass-through wrapper, option never varied) |
| Q5  | MUST   | No duplicated code or knowledge: a value, string, rule or piece of UI lives in one place and is reused. Before writing a function, component, hook or constant, search for an existing one and reuse it or move it to a shared home; never copy it |
| Q6  | SHOULD | The simplest construct: standard library or language feature before hand-written code                                   |
| Q7  | SHOULD | Modern syntax of the pinned versions (look it up, do not remember it)                                                   |
| Q8  | SHOULD | Names explain; comments only say why                                                                                    |
| Q9  | SHOULD | One level of abstraction per function, early returns                                                                    |
| Q10 | SHOULD | No public API beyond the plan's contract                                                                                |
| Q11 | SHOULD | No speculative generality ("for later")                                                                                 |
| Q12 | SHOULD | A fix or refactor leaves the code smaller or equal, unless it adds required behavior                                    |

Q5 is also a gate: a duplicate-code detector (for example jscpd) runs in `<gate command>` over production code, not tests or generated code. Its baseline is a count of duplicated lines, never a percentage (new code dilutes a percentage and lets a new clone through); it only shrinks, and a failure names each clone pair as `file:line` (`testing-standards` §8).

Look up the pinned version's syntax and rules (`docs-lookup`) instead of using what you remember.

## Continue here

| Need                                           | Skill or file                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| Tests, lint exceptions, gates, troubleshooting | `testing-standards`                                                  |
| Part-specific rules                            | the part's skill, `<part path>/.claude/skills/<part skill>/SKILL.md` |
| Missing decision, <owner>'s answers            | `ask-owner`                                                          |
| Current documentation instead of memory        | `docs-lookup`                                                        |
