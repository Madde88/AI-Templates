#!/usr/bin/env node
// kit version 2026-12-02
// PreToolUse guard for the read-only agents; registered in settings.json so it also fires in subagents.
// Exit 0 lets the call through, exit 2 blocks it (stderr is the reason Claude sees).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// <read-only agents>: the agent file names (without .md) that must never change code. Keep in sync with agents/.
export const READONLY_AGENTS = new Set(['planner', 'code-reviewer', 'security-reviewer', 'database-reviewer', 'ux-reviewer']);

// A skill directory name as Claude Code lists it unprefixed: no ':', '/', '.' or upper case.
const REPO_SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const WRITE_TOOLS = new Set(['Write', 'Edit', 'NotebookEdit']);
// Monitor runs a shell command in the background with Bash's rules (tools-reference#monitor-tool).
const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'Monitor']);

// Anything that could chain, redirect, substitute or expand is rejected outright,
// so the allowlist below only ever sees one simple command.
const FORBIDDEN_SHELL = /[;&|<>`$(){}\\\n\r]/;

// The hook timeout is 10 s and a write runs two git calls.
const GIT_TIMEOUT_MS = 2_000;

/** @param {unknown} input parsed hook stdin
 * @returns {{ allow: true } | { allow: false, reason: string }} */
export function decide(input, env = {}) {
  if (!isObject(input)) return deny('hook input is not a JSON object');
  const agent = input.agent_type;
  if (typeof agent !== 'string' || !READONLY_AGENTS.has(agent)) return { allow: true };

  const tool = input.tool_name;
  if (typeof tool !== 'string') return deny('tool_name missing');
  if (WRITE_TOOLS.has(tool)) return decideWrite(agent, tool, input, env);
  if (SHELL_TOOLS.has(tool)) return decideShell(agent, tool, input.tool_input);
  if (tool === 'Skill') return decideSkill(agent, input, env);
  return { allow: true };
}

// Write tools: only paths below <root>/.implement/ are allowed, for the roots implementRoots finds.
function decideWrite(agent, tool, input, env) {
  const toolInput = input.tool_input;
  if (!isObject(toolInput)) return deny('tool_input missing');
  const target = toolInput.file_path ?? toolInput.notebook_path;
  if (typeof target !== 'string' || target === '') return deny('file path missing');
  const roots = implementRoots(projectDirOf(input, env), input.cwd);
  if (roots.length === 0) return deny('CLAUDE_PROJECT_DIR is not set');
  const root = roots.find((r) => insideImplementDir(r, target));
  if (root === undefined) return deny(`${agent} is read-only: ${tool} is only allowed under .implement/ (got ${target})`);
  // A .claude path segment under .implement/ could plant a skill or agent file that is later loaded.
  if (hasClaudeSegment(root, target)) return deny(`${agent} is read-only: ${tool} to a .claude path is not allowed (got ${target})`);
  return { allow: true };
}

/** Roots whose .implement/ a read-only agent may write: projectDir, plus cwd's git toplevel in the same repository. */
export function implementRoots(projectDir, cwd) {
  if (!projectDir) return [];
  // A session that entered a worktree keeps CLAUDE_PROJECT_DIR at the main checkout; its cwd is in the worktree.
  if (typeof cwd !== 'string' || !path.isAbsolute(cwd)) return [projectDir];
  const here = gitLines(cwd, ['--show-toplevel', '--git-common-dir']);
  const base = gitLines(projectDir, ['--git-common-dir']);
  if (here?.length !== 2 || base?.length !== 1) return [projectDir];
  const [toplevel, commonDir] = here;
  if (realpathOrSelf(commonDir) !== realpathOrSelf(base[0])) return [projectDir];
  return realpathOrSelf(toplevel) === realpathOrSelf(projectDir) ? [projectDir] : [projectDir, toplevel];
}

// Output lines of `git rev-parse`, or null on any failure (the caller falls back to projectDir).
function gitLines(dir, flags) {
  const result = spawnSync('git', ['-C', dir, 'rev-parse', '--path-format=absolute', ...flags], {
    encoding: 'utf8',
    timeout: GIT_TIMEOUT_MS,
    stdio: ['ignore', 'pipe', 'ignore'],
    env: withoutGitEnv(),
  });
  if (result.status !== 0) return null;
  return result.stdout.split('\n').filter((line) => line !== '');
}

// GIT_DIR, GIT_WORK_TREE and similar would redirect the answer, so none are passed on.
function withoutGitEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
}

function hasClaudeSegment(projectDir, target) {
  const root = path.join(realpathOrSelf(path.resolve(projectDir)), '.implement');
  return path
    .relative(root, realpathDeep(path.resolve(projectDir, target)))
    .toLowerCase()
    .split(path.sep)
    .includes('.claude');
}

// Shell tools: PowerShell and WebSocket watches are blocked, commands go through checkCommand.
function decideShell(agent, tool, toolInput) {
  if (tool === 'PowerShell') return deny(`${agent} is read-only: PowerShell is not allowed`);
  // A Monitor WebSocket watch (`ws` input) has no command and is blocked here too.
  if (!isObject(toolInput) || typeof toolInput.command !== 'string') return deny('command missing');
  if ('ws' in toolInput) return deny(`${agent} is read-only: Monitor WebSocket watches are not allowed`);
  const verdict = checkCommand(toolInput.command);
  return verdict === true ? { allow: true } : deny(`${agent} is read-only: ${verdict}`);
}

function projectDirOf(input, env) {
  return env.projectDir || (typeof input.cwd === 'string' ? input.cwd : '');
}

// A `context: fork` skill runs as another agent type, outside this guard; `skill` is not in the docs, so fail closed.
function decideSkill(agent, input, env) {
  const toolInput = input.tool_input;
  if (!isObject(toolInput) || typeof toolInput.skill !== 'string') return deny('skill name missing');
  const projectDir = projectDirOf(input, env);
  if (!projectDir) return deny('CLAUDE_PROJECT_DIR is not set');
  const name = toolInput.skill;
  if (isRepoSkill(projectDir, name)) return { allow: true };
  return deny(
    `${agent} is read-only: skill ${name} is not in its skill allowlist (allowed: repo skills, .claude/skills/ at the root and two levels down)`,
  );
}

// <dir>/.claude/skills/<name>/SKILL.md at the project root or one or two directory levels below it.
function isRepoSkill(projectDir, name) {
  if (!REPO_SKILL_NAME.test(name)) return false;
  const level1 = childDirs(projectDir);
  return [projectDir, ...level1, ...level1.flatMap(childDirs)].some((dir) =>
    fs.existsSync(path.join(dir, '.claude', 'skills', name, 'SKILL.md')),
  );
}

// Real subdirectories without dot directories and node_modules (dependencies are not repo skills).
function childDirs(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules')
    .map((d) => path.join(dir, d.name));
}

/** True when absolute `target` resolves (symlinks included) to a path below <projectDir>/.implement/. */
export function insideImplementDir(projectDir, target) {
  if (target.includes('\0') || !path.isAbsolute(target)) return false;
  const root = path.join(realpathOrSelf(path.resolve(projectDir)), '.implement');
  const resolved = realpathDeep(path.resolve(projectDir, target));
  const rel = path.relative(root, resolved);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/** @returns {true | string} true when allowed, otherwise the reason. */
export function checkCommand(command) {
  const trimmed = command.trim();
  if (trimmed === '') return 'empty command';
  const bad = trimmed.match(FORBIDDEN_SHELL);
  if (bad) return `shell operator ${JSON.stringify(bad[0])} is not allowed (no chaining, redirection or substitution)`;
  const words = splitWords(trimmed);
  if (!words) return 'unbalanced quotes';
  return checkWords(words);
}

function checkWords(words) {
  const texts = words.map((w) => w.text);
  const [cmd, sub] = texts;
  if (cmd === 'ls') return true;
  if (cmd === 'wc') return checkWc(texts.slice(1));
  if (cmd === 'git') return checkGit(words, texts);
  if (cmd === 'gh' && sub === 'issue' && texts[2] === 'view') return true;
  // <gate command>: this repo's gate is `pnpm check`. Another stack replaces checkPnpm (templates/README.md, Install step 4).
  if (cmd === 'pnpm') return checkPnpm(texts.slice(1));
  return notAllowed(cmd);
}

const GIT_READ = new Set(['diff', 'log', 'show', 'status']);
// Local search: on macOS/Linux a subagent with Bash gets no Grep/Glob tools (tools-reference#glob-tool-behavior).
const GIT_SEARCH = new Set(['grep', 'ls-files']);

function checkGit(words, texts) {
  const sub = texts[1];
  if (GIT_READ.has(sub)) return checkGitRead(texts);
  if (GIT_SEARCH.has(sub)) return checkGitSearch(words.slice(2));
  return notAllowed('git');
}

// Allowlist: GNU wc reads file names from --files0-from, and getopt accepts abbreviations of it (--f=).
const WC_LONG = new Set(['--bytes', '--chars', '--lines', '--words', '--max-line-length']);

function checkWc(args) {
  const end = args.indexOf('--');
  const options = end === -1 ? args : args.slice(0, end);
  const bad = options.find((w) => w.startsWith('-') && !WC_LONG.has(w) && !/^-[cmlwL]+$/.test(w));
  if (bad === undefined) return true;
  return `wc option ${bad} is not allowed (allowed: -c -m -l -w -L --bytes --chars --lines --words --max-line-length)`;
}

// Long options that write files, read files outside git or run programs; git accepts unambiguous abbreviations.
const GIT_READ_BLOCKED_LONG = ['--output', '--no-index', '--orderfile', '--ext-diff'];

function isBlockedGitOption(word) {
  if (/^-[^-]*O/.test(word)) return true;
  if (!word.startsWith('--')) return false;
  const name = word.split('=')[0];
  return name.length > 2 && GIT_READ_BLOCKED_LONG.some((blocked) => blocked.startsWith(name));
}

function checkGitRead(texts) {
  const option = texts.find(isBlockedGitOption);
  if (option !== undefined) return `git option ${option} is not allowed (it reads or writes a named file or runs a program)`;
  // A path outside the working tree (or /dev/null) turns `git diff` into an implicit --no-index that prints any file.
  const outside = texts.slice(2).find(pointsOutsideRepo);
  if (outside !== undefined) return `git with a path outside the repository is not allowed: ${outside}`;
  return true;
}

function notAllowed(cmd) {
  return `command not in the read-only allowlist: ${cmd} (allowed: git diff/log/show/status, git grep, git ls-files, gh issue view, pnpm check[:ai|:ai-tests|:full], pnpm test, ls, wc)`;
}

// Allowlist, not denylist: git grep/ls-files have options that run programs (-O) or read outside the index
// (--no-index, --untracked, -f). Short flags may be bundled (`-in`); `e` takes the next word as a pattern.
const GIT_SEARCH_SHORT = new Set(['n', 'i', 'l', 'w', 'c', 'E', 'F', 'I', 'e']);
const GIT_SEARCH_LONG = new Set([
  '--line-number',
  '--ignore-case',
  '--files-with-matches',
  '--word-regexp',
  '--count',
  '--extended-regexp',
  '--fixed-strings',
  '--or',
  '--and',
  '--not',
  // ls-files: these list file names only, never contents.
  '--cached',
  '--others',
  '--exclude-standard',
]);

const TAKES_PATTERN = Symbol('takes a pattern');

function checkGitSearch(args) {
  for (let i = 0; i < args.length; i++) {
    const verdict = checkGitSearchArg(args[i]);
    if (verdict === TAKES_PATTERN) i++;
    else if (verdict !== true) return verdict;
  }
  return true;
}

function checkGitSearchArg({ text, globStart }) {
  // An unquoted glob at the start of a word could expand to a file named like an option (e.g. `-Osh`).
  if (globStart) return 'unquoted glob at the start of a word is not allowed in git grep/ls-files (quote it)';
  // `--` is accepted but checking continues: after `-e --`, git still parses what follows as options.
  if (text === '--') return true;
  if (text.startsWith('--')) return GIT_SEARCH_LONG.has(text) || `git grep/ls-files option ${text} is not allowed`;
  if (text.startsWith('-')) return checkShortFlags(text);
  if (pointsOutsideRepo(text)) return `git with a path outside the repository is not allowed: ${text}`;
  return true;
}

function checkShortFlags(text) {
  const flags = text.slice(1);
  if (flags === '' || ![...flags].every((f) => GIT_SEARCH_SHORT.has(f)))
    return `git grep/ls-files option ${text} is not allowed (allowed: -n -i -l -w -c -E -F -I -e)`;
  // Only an -e that ends the bundle takes the next word; an earlier -e takes the rest of the bundle as the pattern.
  return flags.indexOf('e') === flags.length - 1 ? TAKES_PATTERN : true;
}

// Absolute, home-relative or parent-relative paths, and /dev/null. Revision ranges like main..HEAD pass.
function pointsOutsideRepo(word) {
  return word.startsWith('/') || word.startsWith('~') || /(^|\/)\.\.(\/|$)/.test(word);
}

// pnpm [--filter <pkg> | -F <pkg> | --filter=<pkg>]... [run] (check | check:ai | check:ai-tests | check:full | test), no extra args
// (extra args reach the script, e.g. `pnpm test -u` would rewrite snapshots).
function checkPnpm(args) {
  const start = skipFilters(args);
  if (typeof start === 'string') return start;
  let i = start;
  if (args[i] === 'run') i++;
  const script = args[i];
  if (!script || !/^(check(:(ai|ai-tests|full))?|test)$/.test(script))
    return 'only pnpm check, pnpm check:ai, pnpm check:ai-tests, pnpm check:full and pnpm test are allowed';
  if (i !== args.length - 1) return `extra arguments after pnpm ${script} are not allowed`;
  return true;
}

function isFilterFlag(a) {
  return a === '--filter' || a === '-F' || a.startsWith('--filter=');
}

// Index of the first argument after the --filter flags, or the error message for an invalid value.
function skipFilters(args) {
  let i = 0;
  while (i < args.length && isFilterFlag(args[i])) {
    const pkg = args[i].startsWith('--filter=') ? args[i].slice('--filter='.length) : args[++i];
    if (!pkg || !/^[\w@./^*-]+$/.test(pkg)) return 'invalid pnpm --filter value';
    i++;
  }
  return i;
}

// Minimal word splitting with single and double quotes (operators are already rejected).
// `globStart` marks a word whose first character is an unquoted *, ? or [.
function splitWords(s) {
  const st = { words: [], cur: '', quote: null, inWord: false, globStart: false };
  for (const ch of s) stepWord(st, ch);
  if (st.quote) return null;
  if (st.inWord) st.words.push({ text: st.cur, globStart: st.globStart });
  return st.words;
}

function stepWord(st, ch) {
  if (st.quote) {
    if (ch === st.quote) st.quote = null;
    else st.cur += ch;
  } else if (ch === "'" || ch === '"') {
    st.quote = ch;
    st.inWord = true;
  } else if (ch === ' ' || ch === '\t') {
    // Bash splits on space and tab only; other Unicode spaces stay inside the word.
    endWord(st);
  } else {
    if (!st.inWord) st.globStart = /[*?[]/.test(ch);
    st.cur += ch;
    st.inWord = true;
  }
}

function endWord(st) {
  if (st.inWord) st.words.push({ text: st.cur, globStart: st.globStart });
  st.cur = '';
  st.inWord = false;
  st.globStart = false;
}

function realpathOrSelf(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
}

// Resolve symlinks in the deepest existing ancestor, then re-append the missing tail.
function realpathDeep(p) {
  const tail = [];
  let cur = p;
  for (;;) {
    try {
      return path.join(fs.realpathSync(cur), ...tail);
    } catch {
      const parent = path.dirname(cur);
      if (parent === cur) return p;
      tail.unshift(path.basename(cur));
      cur = parent;
    }
  }
}

function isObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function deny(reason) {
  return { allow: false, reason };
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    // Fail closed: without valid input we cannot tell a read-only agent from anyone else.
    process.stderr.write('readonly-guard: blocked, hook input is not valid JSON\n');
    process.exit(2);
  }
  const result = decide(input, { projectDir: process.env.CLAUDE_PROJECT_DIR });
  if (result.allow) process.exit(0);
  process.stderr.write(`readonly-guard: blocked, ${result.reason}\n`);
  process.exit(2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    process.stderr.write(`readonly-guard: blocked, internal error: ${err?.message ?? err}\n`);
    process.exit(2);
  });
}
