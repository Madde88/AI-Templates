// kit version 2026-12-01
// Proof that readonly-guard keeps database-reviewer read-only.
// Run: pnpm check:ai-tests (or node --test hooks/*.test.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { guardHarness } from './test/readonly-guard-harness.mjs';

const { project, run, write, bash, cleanup } = guardHarness(['.implement/42', 'src']);

test('database-reviewer is read-only: Write outside .implement/ is blocked with exit 2', () => {
  const r = run(write('database-reviewer', path.join(project, 'src', 'app.ts')));
  assert.equal(r.code, 2);
  assert.match(r.stderr, /database-reviewer is read-only.*\.implement/);
});

test('database-reviewer may write its review file under .implement/<id>/', () => {
  assert.equal(run(write('database-reviewer', path.join(project, '.implement', '42', 'review-database-reviewer.md'))).code, 0);
});

test('database-reviewer: Bash outside the read-only allowlist is blocked', () => {
  assert.equal(run(bash('database-reviewer', 'git commit -m x')).code, 2);
  assert.equal(run(bash('database-reviewer', 'git diff')).code, 0);
});

test('database-reviewer: Write, Edit and NotebookEdit outside .implement/ are blocked with exit 2', () => {
  const file = path.join(project, 'src', 'app.ts');
  for (const [tool, input] of [
    ['Write', { file_path: file, content: 'x' }],
    ['Edit', { file_path: file, old_string: 'a', new_string: 'b' }],
    ['NotebookEdit', { notebook_path: path.join(project, 'n.ipynb') }],
  ]) {
    const r = run({ ...write('database-reviewer', file), tool_name: tool, tool_input: input });
    assert.equal(r.code, 2, tool);
    assert.match(r.stderr, new RegExp(`database-reviewer is read-only: ${tool} is only allowed under \\.implement/`));
  }
});

test('database-reviewer: database-mutating commands a skill might suggest are blocked with exit 2', () => {
  for (const command of [
    'psql -c "DELETE FROM tasks"',
    'dotnet ef database update',
    'dotnet ef migrations add X',
    'docker compose exec db psql -c "TRUNCATE tasks"',
  ]) {
    const r = run(bash('database-reviewer', command));
    assert.equal(r.code, 2, command);
    assert.match(r.stderr, /database-reviewer is read-only: command not in the read-only allowlist/);
  }
});

test('a .claude path under .implement/ is blocked for Write, Edit and NotebookEdit with exit 2', () => {
  for (const dir of ['.claude', '.CLAUDE', '.Claude']) {
    const skillFile = path.join(project, '.implement', '231', dir, 'skills', 'x', 'SKILL.md');
    for (const agent of ['planner', 'code-reviewer', 'security-reviewer', 'database-reviewer', 'ux-reviewer']) {
      for (const [tool, key] of [
        ['Write', 'file_path'],
        ['Edit', 'file_path'],
        ['NotebookEdit', 'notebook_path'],
      ]) {
        const r = run({ ...write(agent, skillFile), tool_name: tool, tool_input: { [key]: skillFile } });
        assert.equal(r.code, 2, `${dir} ${agent} ${tool}`);
        assert.match(r.stderr, /\.claude/i, `${dir} ${agent} ${tool}`);
      }
    }
  }
});

test('normal review files under .implement/<id>/ still pass next to the .claude block', () => {
  for (const name of ['review-code-reviewer.md', 'notes/claude.md', 'x.claude/review.md'])
    assert.equal(run(write('security-reviewer', path.join(project, '.implement', '42', name))).code, 0, name);
});

test.after(cleanup);
