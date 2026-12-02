// kit version 2026-12-02
// Shared setup for the readonly-guard tests: temp project, guard runner and payload builders.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GUARD = fileURLToPath(new URL('../readonly-guard.mjs', import.meta.url));

/** Runs git in dir with a fixed identity; throws Error with stderr when git fails. */
export function git(dir, ...args) {
  const identity = ['-c', 'user.name=guard-test', '-c', 'user.email=guard-test', '-c', 'commit.gpgsign=false'];
  const res = spawnSync('git', [...identity, ...args], { cwd: dir, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${res.stderr}`);
  return res.stdout;
}

/** Makes dir a git repo with one empty commit. */
export function initGitRepo(dir) {
  git(dir, 'init', '-q');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'init');
}

/** Creates a temp project with the given sub directories; call `cleanup` after the tests. */
export function guardHarness(dirs) {
  const project = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'guard-')));
  for (const dir of dirs) fs.mkdirSync(path.join(project, dir), { recursive: true });

  function run(payload, { raw, env } = {}) {
    const res = spawnSync(process.execPath, [GUARD], {
      input: raw ?? JSON.stringify(payload),
      env: { ...process.env, CLAUDE_PROJECT_DIR: project, ...env },
      encoding: 'utf8',
    });
    return { code: res.status, stderr: res.stderr };
  }

  const hookPayload = (agent, toolName, toolInput) => ({
    hook_event_name: 'PreToolUse',
    cwd: project,
    ...(agent ? { agent_type: agent, agent_id: 'a1' } : {}),
    tool_name: toolName,
    tool_input: toolInput,
  });
  const write = (agent, file) => hookPayload(agent, 'Write', { file_path: file, content: 'x' });
  const bash = (agent, command) => hookPayload(agent, 'Bash', { command });
  const cleanup = () => fs.rmSync(project, { recursive: true, force: true });

  return { project, run, hookPayload, write, bash, cleanup };
}
