// kit version 2026-12-02
// Proof that readonly-guard finds .implement/ in worktree sessions and only in the same repository.
// Run: pnpm check:ai-tests (or node --test hooks/*.test.mjs)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { git, guardHarness, initGitRepo } from './test/readonly-guard-harness.mjs';

const { project: main, run, write, cleanup } = guardHarness(['.implement/42', 'src']);
initGitRepo(main);

function addWorktree(name) {
  const dir = path.join(main, '.claude', 'worktrees', name);
  git(main, 'worktree', 'add', '-q', '-b', `worktree-${name}`, dir);
  for (const sub of ['src', 'apps/web', '.implement/42']) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  return dir;
}
const wt = addWorktree('wt');

const other = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'guard-other-')));
initGitRepo(other);
fs.mkdirSync(path.join(other, '.implement', '42'), { recursive: true });
after(() => {
  cleanup();
  fs.rmSync(other, { recursive: true, force: true });
});

const plan = (root) => path.join(root, '.implement', '42', 'plan.md');
const attempt = (file, cwd, projectDir) => run({ ...write('planner', file), cwd }, { env: { CLAUDE_PROJECT_DIR: projectDir } });
const allowed = (r) => r.code === 0;
const blocked = (r) => r.code === 2;

test('main checkout: .implement/ writes are allowed and other writes blocked', () => {
  assert.ok(allowed(attempt(plan(main), main, main)));
  assert.ok(blocked(attempt(path.join(main, 'src', 'a.ts'), main, main)));
});

test("--worktree session: the worktree's .implement/ is the root", () => {
  assert.ok(allowed(attempt(plan(wt), wt, wt)));
  assert.ok(blocked(attempt(path.join(wt, 'src', 'a.ts'), wt, wt)));
  assert.ok(blocked(attempt(plan(main), wt, wt)));
});

test("entered worktree: the cwd toplevel adds the worktree's .implement/ and keeps the .claude rule", () => {
  assert.ok(allowed(attempt(plan(wt), wt, main)));
  assert.ok(allowed(attempt(plan(main), wt, main)));
  assert.ok(blocked(attempt(path.join(wt, 'src', 'a.ts'), wt, main)));
  const r = attempt(path.join(wt, '.implement', '42', '.claude', 'skills', 'x', 'SKILL.md'), wt, main);
  assert.ok(blocked(r));
  assert.match(r.stderr, /\.claude/);
});

test("subdirectory cwd: resolves to the worktree's toplevel", () => {
  const cwd = path.join(wt, 'apps', 'web');
  assert.ok(allowed(attempt(plan(wt), cwd, main)));
  assert.ok(allowed(attempt(plan(wt), cwd, wt)));
});

test('a cwd in another repository adds no root', () => {
  assert.ok(blocked(attempt(plan(other), other, main)));
});

test('a cwd outside any git repository falls back to the project dir', () => {
  const plain = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'guard-plain-')));
  fs.mkdirSync(path.join(plain, '.implement', '42'), { recursive: true });
  try {
    assert.ok(blocked(attempt(plan(plain), plain, main)));
    assert.ok(allowed(attempt(plan(main), plain, main)));
  } finally {
    fs.rmSync(plain, { recursive: true, force: true });
  }
});

test('GIT_DIR in the hook env does not widen the roots', () => {
  const env = { CLAUDE_PROJECT_DIR: main, GIT_DIR: path.join(main, '.git') };
  assert.ok(blocked(run({ ...write('planner', plan(other)), cwd: other }, { env })));
});

test('a symlinked .implement/ in the worktree is blocked', () => {
  const link = path.join(main, '.claude', 'worktrees', 'wt-link');
  git(main, 'worktree', 'add', '-q', '-b', 'worktree-wt-link', link);
  fs.mkdirSync(path.join(link, 'src'), { recursive: true });
  fs.symlinkSync(path.join(link, 'src'), path.join(link, '.implement'), 'dir');
  assert.ok(blocked(attempt(path.join(link, '.implement', 'x.md'), link, main)));
});

test('a relative target path is blocked', () => {
  assert.ok(blocked(attempt('.implement/42/plan.md', main, main)));
});
