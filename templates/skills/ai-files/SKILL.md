---
name: ai-files
description: 'Rules for changing an AI file: skills (SKILL.md and references/), agent files, rules, hook instructions, CLAUDE.md and AGENTS.md. Use before you create, edit, split, move or review any of them: the size limits and table of contents that check:ai enforces, references one level deep, replacing a rule instead of appending one, short sources (<owner> YYYY-MM-DD), relevance, the retro checklist, and checking against the Claude Code documentation.'
---

<!-- kit version 2026-12-01 -->

# ai-files

Every file an agent loads is short enough to be read whole and holds only rules the agent needs. A skill states the current rule, not its history.

## Before you change an AI file

- Read the Claude Code documentation page for the file type yourself, as `docs-lookup` §2 requires.
- Write only what Claude does not already know and what changes how an agent acts.

## Replace, do not append

- A new or changed rule rewrites the rule it refines, in place. Never add a dated line beside the old rule, and never start a decision log.
- A rule's source is the short form `(<owner> <YYYY-MM-DD>)`, a requirement ID or an issue number. <owner>'s verbatim wording stays in the issue, the PR or a decision line in `<spec file>`.

## Size and structure

`<AI-file check command>` (a script you write; see the kit's `templates/README.md`, not copied into the kit) enforces these rules. Read the limits from the script: `git grep -n -E 'MAX_(SKILL|REFERENCE)_LINES' -- scripts/`. A reasonable start is 300 lines per `SKILL.md`, 200 per reference file and a `## Contents` list above 100.

- A `SKILL.md` stays within `MAX_SKILL_LINES`. Near the limit, move detail into `references/`, one file per domain (Pattern 2 of the skill authoring best practices).
- A reference file stays within `MAX_REFERENCE_LINES`. Above `MAX_REFERENCE_LINES_WITHOUT_TOC` its first `## ` heading is `## Contents`, followed by a list of its other `## ` headings.
- Every reference file is named in its own `SKILL.md` as `references/<file>.md`. A reference file never names or links another reference file, in its own skill or another; point to the skill instead.
- When you split or move text, keep the skill's `name` and `description`, and update every file that pointed at the old place (`git grep -n '<old file or heading>'`).

## Retro checklist

- [ ] Relevance: list the reference files (`git ls-files -- '*.claude/skills/*/references/*.md'`) that no agent read during the runs since the last retro. Remove each one, or signpost it better in its `SKILL.md`.
- [ ] Revisit the reference-file line limit.
- [ ] Templates: compare the copied kit files with the latest published kit, from the `kit version` in their header. Port a fix that matters, then update the header. `/lesson` does not touch the copied kit.
