// kit version 2026-12-01
// Proof that readonly-guard blocks read-only agents outside .implement/ and lets everyone else through.
// Run: pnpm check:ai-tests (or node --test hooks/*.test.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { guardHarness } from './test/readonly-guard-harness.mjs';

const { project, run, write, bash, cleanup } = guardHarness(['.implement/42', 'src']);

for (const agent of ['planner', 'code-reviewer', 'security-reviewer', 'ux-reviewer']) {
  test(`${agent}: Write outside .implement/ is blocked with exit 2`, () => {
    const r = run(write(agent, path.join(project, 'src', 'app.ts')));
    assert.equal(r.code, 2);
    assert.match(r.stderr, /read-only.*\.implement/);
  });
}

test('reviewer: Write inside .implement/<id>/ is allowed', () => {
  assert.equal(run(write('code-reviewer', path.join(project, '.implement', '42', 'review-code-reviewer.md'))).code, 0);
});

test('reviewer: Write to a new subfolder under .implement/ is allowed', () => {
  assert.equal(run(write('planner', path.join(project, '.implement', '43', 'plan.md'))).code, 0);
});

test('reviewer: ".." escape out of .implement/ is blocked', () => {
  const r = run(write('code-reviewer', `${project}/.implement/42/../../src/app.ts`));
  assert.equal(r.code, 2);
});

test('reviewer: sibling prefix ".implement-evil" is blocked', () => {
  assert.equal(run(write('code-reviewer', path.join(project, '.implement-evil', 'x.md'))).code, 2);
});

test('reviewer: the .implement directory itself is not a valid target', () => {
  assert.equal(run(write('code-reviewer', path.join(project, '.implement'))).code, 2);
});

test('reviewer: relative path is resolved against the project and blocked', () => {
  assert.equal(run(write('code-reviewer', 'src/app.ts')).code, 2);
});

test('reviewer: symlink inside .implement/ pointing outside is blocked', () => {
  const link = path.join(project, '.implement', '42', 'escape');
  fs.symlinkSync(path.join(project, 'src'), link);
  assert.equal(run(write('ux-reviewer', path.join(link, 'app.ts'))).code, 2);
});

test('reviewer: Edit and NotebookEdit outside .implement/ are blocked', () => {
  const edit = { ...write('security-reviewer', path.join(project, 'src', 'a.ts')), tool_name: 'Edit' };
  edit.tool_input = { file_path: path.join(project, 'src', 'a.ts'), old_string: 'a', new_string: 'b' };
  assert.equal(run(edit).code, 2);
  const nb = { ...edit, tool_name: 'NotebookEdit', tool_input: { notebook_path: path.join(project, 'n.ipynb') } };
  assert.equal(run(nb).code, 2);
});

const allowedCommands = [
  'git diff',
  'git diff main...HEAD -- apps/web',
  'git log --oneline -5',
  "git log --format='%h %s' -3",
  'git show HEAD~1',
  'git status --porcelain',
  'gh issue view 12',
  'pnpm check',
  'pnpm check:ai',
  'pnpm run check',
  'pnpm test',
  'pnpm --filter @scope/pkg test',
  'pnpm --filter=@scope/web check',
  'ls -la .implement/42',
  'wc -l .implement/42/plan.md',
  'git grep -n readonly-guard',
  "git grep -n -i 'REQ-01' -- docs/spec.md",
  "git grep -l -e foo -- '*.ts'",
  'git grep --or -e a -e b',
  'git grep -n -F x HEAD -- apps/web',
  'git ls-files',
  "git ls-files -- '*.md'",
  'git ls-files apps/web --others --exclude-standard',
  'git grep -e -Osh',
  'git grep -ne foo',
  'git log --oneline main..HEAD',
  'git diff HEAD~1..HEAD',
  'wc -l a b',
  'wc -lw a',
  'wc --lines a',
  'wc -- -a',
  'git log --oneline',
  'git diff --name-only',
  'git log --no-merges',
  'git diff --exit-code',
];
for (const command of allowedCommands) {
  test(`reviewer: Bash allowed: ${command}`, () => {
    assert.equal(run(bash('code-reviewer', command)).code, 0);
  });
}

const deniedCommands = [
  'rm -rf src',
  'git commit -m x',
  'git push origin main',
  'git -C . push',
  'git diff --output=/tmp/x',
  'git diff --no-index .env /dev/null',
  'git diff /dev/null .env',
  'pnpm check:fix',
  'git diff && rm -rf src',
  'git status; touch x',
  'git log || touch x',
  'git diff | tee out.txt',
  'git diff > out.txt',
  'wc -l < plan.md',
  'ls `touch x`',
  'ls $(touch x)',
  'ls ${HOME}',
  'git status\ntouch x',
  'git diff & touch x',
  'pnpm install',
  'pnpm test -u',
  'pnpm check --write',
  'pnpm exec prettier --write .',
  'node --test hooks/readonly-guard.test.mjs',
  'dotnet test',
  'FOO=1 git diff',
  'gh pr merge 1',
  'gh issue create',
  "ls 'unterminated",
  '',
  'grep -rn foo docs',
  'find . -name x',
  'git grep -O foo',
  'git grep -Ovim foo',
  'git grep -nO foo',
  'git grep --open-files-in-pager=sh foo',
  'git grep --open foo',
  'git grep --no-index foo',
  'git grep --no-ind foo',
  'git grep --untracked foo',
  'git grep --no-exclude-standard --untracked foo',
  'git grep -f .env',
  'git grep -nf .env',
  'git grep foo -- /dev/null',
  'git grep foo *',
  'git ls-files ?Osh',
  'git ls-files --output=x',
  'git grep foo | head',
  // round-2 review r2-1: `-e --` must not end option checking, and only space/tab split words
  'git grep -e -- -Osh',
  "git grep -e -- '-Otouch /tmp/pwned'",
  'git grep -ie -- -Osh',
  'git grep -e -- --no-index -e KEY',
  'git grep -e -- --untracked --no-exclude-standard -e KEY',
  'git grep -e -- -f .env',
  'git grep -e\u00a0-- -Osh',
  // sr1-1: with -e not last in the bundle git takes the rest of it as the pattern, so the next word is an option
  'git grep -en -Osh',
  'git grep -Fei -Osh -- package.json',
  'git grep -ee -Osh',
  'git grep -eie -Osh',
  'git grep -nee -Osh -- package.json',
  'git grep --exec=sh foo',
  // r2-2: paths outside the working tree make git diff an implicit --no-index
  'git diff .env /etc/hostname',
  'git diff .env ~/.bashrc',
  'git diff .env ../outside.txt',
  'git show HEAD -- /etc/passwd',
  'git grep foo -- /etc/passwd',
  'git grep foo > out.txt',
  // wc options outside the allowlist and abbreviated file-reading git options
  'wc --files0-from=.env',
  'wc --files0-from .env',
  'wc --files0=.env',
  'wc --files=.env',
  'wc --f=.env',
  'wc -l --files0-from=x',
  'wc -x a',
  'git diff --outp=x',
  'git log --out=x',
  'git log --orderfile=.env',
  'git diff -O.env',
  'git diff -pO.env',
  'git show --ext-diff',
  'git diff --ext HEAD',
];
for (const command of deniedCommands) {
  test(`reviewer: Bash denied: ${JSON.stringify(command)}`, () => {
    const r = run(bash('planner', command));
    assert.equal(r.code, 2);
    assert.match(r.stderr, /readonly-guard: blocked/);
  });
}

test('reviewer: deny messages name only commands the guard allows', () => {
  for (const command of ['pnpm install', 'node --test hooks/readonly-guard.test.mjs']) {
    const r = run(bash('code-reviewer', command));
    assert.equal(r.code, 2, command);
    assert.doesNotMatch(r.stderr, /node --test/, command);
  }
});

test('wc options outside the allowlist are blocked', () => {
  for (const command of ['wc --files0-from=.env', 'wc --f=.env', 'wc -x a', 'wc -lx a']) {
    const r = run(bash('code-reviewer', command));
    assert.equal(r.code, 2, command);
    assert.match(r.stderr, /readonly-guard: blocked/);
  }
  assert.equal(run(bash('code-reviewer', 'wc -lwc --max-line-length -- a')).code, 0);
});

test('abbreviations of git file-reading options are blocked', () => {
  for (const command of ['git diff --outp=x', 'git log --out=x', 'git diff --no-ind a b', 'git log --order=.env', 'git diff -O.env']) {
    const r = run(bash('code-reviewer', command));
    assert.equal(r.code, 2, command);
    assert.match(r.stderr, /readonly-guard: blocked/);
  }
});

test('reviewer: PowerShell is blocked', () => {
  assert.equal(run({ ...bash('code-reviewer', 'Get-ChildItem'), tool_name: 'PowerShell' }).code, 2);
});

test('reviewer: Monitor goes through the same command allowlist as Bash', () => {
  const monitor = (command) => ({ ...bash('security-reviewer', command), tool_name: 'Monitor' });
  assert.equal(run(monitor('git status')).code, 0);
  assert.equal(run(monitor('rm -rf src')).code, 2);
  const ws = { ...bash('security-reviewer', ''), tool_name: 'Monitor', tool_input: { ws: { url: 'wss://x' } } };
  assert.equal(run(ws).code, 2);
});

test('reviewer: Read/Grep pass through untouched', () => {
  const read = { agent_type: 'code-reviewer', tool_name: 'Read', tool_input: { file_path: '/etc/hosts' } };
  assert.equal(run(read).code, 0);
});

test('implementer agent: Write anywhere and any Bash is allowed', () => {
  assert.equal(run(write('web-implementer', path.join(project, 'src', 'app.ts'))).code, 0);
  assert.equal(run(bash('web-implementer', 'pnpm install && pnpm test')).code, 0);
});

test('main session (no agent_type): Write and Bash are allowed', () => {
  assert.equal(run(write(null, path.join(project, 'src', 'app.ts'))).code, 0);
  assert.equal(run(bash(null, 'git diff | head')).code, 0);
});

test('fail closed: invalid JSON is blocked', () => {
  const r = run(null, { raw: '{not json' });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /not valid JSON/);
});

test('fail closed: read-only agent with malformed tool_input is blocked', () => {
  assert.equal(run({ agent_type: 'planner', tool_name: 'Write' }).code, 2);
  assert.equal(run({ agent_type: 'planner', tool_name: 'Write', tool_input: { file_path: 7 } }).code, 2);
  assert.equal(run({ agent_type: 'planner', tool_name: 'Bash', tool_input: {} }).code, 2);
  assert.equal(run({ agent_type: 'planner', tool_input: {} }).code, 2);
});

test('fail closed: no CLAUDE_PROJECT_DIR and no cwd blocks a reviewer write', () => {
  const payload = { agent_type: 'planner', tool_name: 'Write', tool_input: { file_path: '/x/.implement/1/a.md' } };
  assert.equal(run(payload, { env: { CLAUDE_PROJECT_DIR: '' } }).code, 2);
});
test.after(cleanup);
