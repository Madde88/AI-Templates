// kit version 2026-12-01
// Proof that readonly-guard limits read-only agents' Skill calls to repo skills.
// Run: pnpm check:ai-tests (or node --test hooks/*.test.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { guardHarness } from './test/readonly-guard-harness.mjs';

const { project, run, hookPayload, cleanup } = guardHarness([]);
for (const dir of [
  '.claude/skills/review-checklist',
  '.claude/skills/ask-owner',
  '.claude/skills/ai-files',
  '.claude/skills/stack-reference',
  'apps/api/.claude/skills/part-skill-a',
  'apps/api/.claude/skills/part-skill-b',
  'schema/.claude/skills/part-skill-c',
  'node_modules/pkg/.claude/skills/evil',
  'a/b/c/.claude/skills/deep',
  '.implement/x/.claude/skills/dot-decoy',
  '.hidden/.claude/skills/dot-decoy',
]) {
  fs.mkdirSync(path.join(project, dir), { recursive: true });
  fs.writeFileSync(path.join(project, dir, 'SKILL.md'), '');
}
// A skill reachable only through a symlinked directory.
const outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'guard-link-')));
fs.mkdirSync(path.join(outside, '.claude', 'skills', 'link-decoy'), { recursive: true });
fs.writeFileSync(path.join(outside, '.claude', 'skills', 'link-decoy', 'SKILL.md'), '');
fs.symlinkSync(outside, path.join(project, 'linked'), 'dir');

const skill = (agent, name) => hookPayload(agent, 'Skill', { skill: name });

const READONLY = ['planner', 'code-reviewer', 'security-reviewer', 'database-reviewer', 'ux-reviewer'];
const denied = (r, agent, name) => r.code === 2 && r.stderr.includes(`${agent} is read-only: skill ${name} is not in its skill allowlist`);

test('database-reviewer: a Skill call without a skill name is blocked', () => {
  for (const toolInput of [{}, { skill: 7 }]) {
    const r = run({ ...skill('database-reviewer', 'x'), tool_input: toolInput });
    assert.equal(r.code, 2);
    assert.match(r.stderr, /skill name missing/);
  }
});

test('every read-only agent may call repo skills through the Skill tool', () => {
  for (const agent of READONLY)
    for (const name of ['review-checklist', 'ask-owner', 'ai-files', 'part-skill-a', 'part-skill-b', 'part-skill-c', 'stack-reference'])
      assert.equal(run(skill(agent, name)).code, 0, `${agent} ${name}`);
});

test('read-only agents are blocked from bundled and plugin skills such as code-review', () => {
  for (const agent of READONLY)
    for (const name of ['code-review', 'security-review', 'simplify', 'data:write-query', 'data:sql-queries'])
      assert.ok(denied(run(skill(agent, name)), agent, name), `${agent} ${name}`);
});

test('a Skill name that is not a plain repo skill directory name is blocked', () => {
  for (const agent of ['planner', 'database-reviewer'])
    for (const name of ['evil', 'deep', '../x', 'review-checklist/../ai-files', 'Review-checklist', '', 'apps/api:part-skill-a'])
      assert.ok(denied(run(skill(agent, name)), agent, name), `${agent} ${JSON.stringify(name)}`);
});

test("a read-only agent's Skill call without a project directory is blocked", () => {
  const payload = { ...skill('code-reviewer', 'review-checklist') };
  delete payload.cwd;
  const r = run(payload, { env: { CLAUDE_PROJECT_DIR: '' } });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /CLAUDE_PROJECT_DIR is not set/);
});

test('Skill calls by agents outside READONLY_AGENTS and the main session are not limited', () => {
  for (const agent of ['web-implementer', 'test-engineer', null])
    for (const name of ['code-review', 'data:write-query']) assert.equal(run(skill(agent, name)).code, 0, `${agent} ${name}`);
});

test('skills in dot directories and symlinked directories do not count as repo skills', () => {
  for (const agent of ['planner', 'database-reviewer'])
    for (const name of ['dot-decoy', 'link-decoy']) assert.ok(denied(run(skill(agent, name)), agent, name), `${agent} ${name}`);
});

test('a project directory that does not exist gives exit 2 for a Skill call', () => {
  const r = run(skill('planner', 'review-checklist'), { env: { CLAUDE_PROJECT_DIR: path.join(project, 'missing') } });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /internal error/);
});

test.after(() => {
  cleanup();
  fs.rmSync(outside, { recursive: true, force: true });
});
