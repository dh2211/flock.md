// Replays the sequence that spec/templates/AGENTS_SUPERPOWERS.md prescribes
// through the real pre-commit hook in scratch Git repositories, and tries the
// mistakes the gate is meant to refuse. No superpowers code runs: the documents
// come from examples/superpowers, cut back to what the skills write on their
// own. The sequence is written out by hand: a change to the instruction section
// has to be made in this replay as well.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), flock = resolve(here, '..');
const slash = p => p.replace(/\\/g, '/');
const checker = slash(join(here, 'check.mjs'));
const gitStateTool = slash(join(here, 'git-state.mjs'));
// No hook, signing, template or identity of the machine running the tests takes
// part; the replay points GIT_CONFIG_GLOBAL at an empty file of its own.
const env = { ...process.env, FLOCK_CHECKER: checker, GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'Flock Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Flock Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
for (const name of ['NODE_TEST_CONTEXT', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[name];

const DESIGN = 'docs/superpowers/specs/2026-12-02-article-slugs-design.md';
const DESIGN2 = 'docs/superpowers/specs/2026-12-03-tags-design.md';
const PLAN = 'docs/superpowers/plans/2026-12-02-article-slugs.md';
const WORKLOG = 'docs/worklog/2026-12-02-article-slugs.md';
const STATE = 'docs/STATE.md', ROADMAP = 'docs/ROADMAP.md', TEST = 'test/slug.test.mjs';
const BRANCH = 'feat/article-slugs';
const example = join(flock, 'examples/superpowers');
const now = () => new Date().toISOString();
// Every step of the replay, in order: the part it belongs to, what was tried,
// whether the outcome was the expected one, and what Git and the hook said.
const steps = [];
let part = '';
const section = title => { part = title; };

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, env, encoding: 'utf8' });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}
const git = (cwd, ...args) => run('git', args, cwd);
const head = cwd => git(cwd, 'rev-parse', 'HEAD').out;
const write = (root, rel, text) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
const read = (root, rel) => readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n');
const sha = (root, rel) => createHash('sha256').update(readFileSync(join(root, rel))).digest('hex');
// The committed version of a text file, so a refused attempt leaves nothing behind.
const committed = (root, rel) => `${git(root, 'show', `HEAD:${rel}`).out}\n`;
const check = root => run(process.execPath, [checker, root, '--handoff'], root);
const gitState = root => run(process.execPath, [gitStateTool, root], root);
const suite = root => run(process.execPath, ['--test', TEST], root);

// What a failed step shows: the lines in which Git, the checker or the hook give a reason.
const said = r => {
  const lines = (r.out ?? '').split('\n').map(line => line.trim()).filter(Boolean);
  const telling = lines.filter(line => /^(MUST|Handoff|Git state|Note|flock|error|fatal|CONFLICT|\[)/.test(line));
  return (telling.length ? telling : lines).slice(0, 12);
};
const record = (label, ok, detail, r) => steps.push({ part, label, ok, detail, said: said(r) });
const REMINDER = 'flock: checkpoint file not staged';
// A refusal counts only when the stage that printed the expected text is the
// stage that refused: the document check for a line of the checker, the Git
// gate for a line of git-state. The hook runs the gate only after the document
// check has passed.
function refusedFor(r, expect) {
  const line = r.out.split('\n').map(text => text.trim()).find(text => text.includes(expect)) ?? '';
  const documents = r.out.includes('flock: document checks failed'), gate = r.out.includes('flock: checkpoint disagrees with Git, or the staged changes contradict');
  return line.startsWith('Git state: ') ? gate && !documents : /^(MUST|Handoff): /.test(line) && documents && !gate;
}
// expect: 'accept' or a text the refusal has to contain.
// keep: leave the index as it is after a refusal, for a merge that is still to be concluded.
function commit(root, label, expect, message, paths = ['-A'], keep = false) {
  git(root, 'add', ...paths);
  const r = git(root, 'commit', '-m', message);
  const ok = expect === 'accept' ? r.status === 0 : r.status !== 0 && refusedFor(r, expect);
  record(label, ok, `exit ${r.status}, expected ${expect === 'accept' ? 'the commit to pass' : `a refusal naming "${expect}"`}`, r);
  if (r.status !== 0 && !keep) git(root, 'reset', '-q');
  return r;
}
function expectRun(label, r, holds, detail) {
  record(label, holds(r), `exit ${r.status}${detail ? `, ${detail(r)}` : ''}`, r);
}

// ---------- documents, cut back to what the skills write ----------
const exDesign = read(example, DESIGN), exPlan = read(example, PLAN);
const bareDesign = exDesign.replace(/^\*\*(?:Status|Approved|Target|Blueprint|Worklog):\*\*[^\n]*\n/gm, '').replace(/\n{3,}/g, '\n\n');
const design = labels => bareDesign.replace(/^(# [^\n]*\n)\n/, `$1\n${labels}\n\n`);
const APPROVED = '**Approved:** 2026-12-02';
const linked = (status, evidence) => [`**Status:** ${status}`, APPROVED, '**Target:** v1',
  '**Blueprint:** [Plan](../plans/2026-12-02-article-slugs.md)', '**Worklog:** [Outcomes](../../worklog/2026-12-02-article-slugs.md)',
  ...(evidence ? [`**Evidence:** [Final](../../worklog/2026-12-02-article-slugs.md#${evidence})`] : [])].join('\n');
const roundsBlock = /## Rounds\n\n(?:- \[[ x]\] [^\n]*\n)+\n/;
const names = ['Basic slug', 'Accented letters', 'Unique slugs'];
const rounds = done => `## Rounds\n\n${names.map((name, i) => `- [${i < done ? 'x' : ' '}] T${i + 1} - ${name}`).join('\n')}\n\n`;
const barePlan = exPlan.replace(roundsBlock, '').replace(/\*\*Feature:\*\*[^\n]*\n\n/, '');
const plan = (done, above = false) => {
  const withFeature = exPlan.replace(roundsBlock, '');
  return above ? withFeature.replace(/^---\n\n/m, `---\n\n${rounds(done)}`) : withFeature.replace('## Global Constraints', `${rounds(done)}## Global Constraints`);
};
const roadmap = rows => `# Work index\n\n| Item | Target | Status | Docs |\n|---|---|---|---|\n${rows ?? ''}`;
const row = (status, target = 'v1') => `| Article slugs | ${target} | ${status} | [Design](superpowers/specs/2026-12-02-article-slugs-design.md) |\n`;
const tagsRow = '| Tags |  | Design | [Design](superpowers/specs/2026-12-03-tags-design.md) |\n';
const tagsDesign = approved => `# Tags - design\n\n**Status:** Design\n${approved ? '**Approved:** 2026-12-03\n' : ''}\n## Intent\n\nArticles get tags.\n`;
const worklogStart = base => `# Article slugs - worklog

**Feature:** [Design](../superpowers/specs/2026-12-02-article-slugs-design.md)
**Blueprint:** [Plan](../superpowers/plans/2026-12-02-article-slugs.md)

Base branch: main. This branch starts from commit ${base}.

## Verification start

**Result:** NOT-RUN
**Checks:** Whole-feature checks have not run. They run after the last task and the final review.
**Checked:** ${now()}
**Code ref:** working-tree
**Acceptance:** NOT-REQUIRED
`;
function state({ branch, base, round, anchor = 'verification-start', codeRef = 'working-tree', note = 'Nothing is in progress.', next, guard = 'None beyond the design document.', blockers = 'None.' }) {
  const active = round ? `**Feature:** [Article slugs](superpowers/specs/2026-12-02-article-slugs-design.md)
**Blueprint:** [Plan](superpowers/plans/2026-12-02-article-slugs.md)
**Worklog:** [Outcomes](worklog/2026-12-02-article-slugs.md)
**Round:** ${round}
` : '**Feature:** none\n';
  return `# Current work

${active}**Updated:** ${now()}
**Branch:** ${branch}
**Base commit:** ${base}
**Code ref:** ${codeRef}
**Workspace:** same-worktree
${round ? `**Verification:** [Latest](worklog/2026-12-02-article-slugs.md#${anchor})\n` : ''}
## Checkpoint

${note}

## Next action

${next ?? (round ? `Run plan task ${round.slice(1)} with superpowers:subagent-driven-development, or the step named in Checkpoint.` : 'Brainstorm the next item with the owner.')}

## Working tree

Clean after the last commit.

## Blockers

${blockers}

## Guardrails

${guard}
`;
}
const notRun = (title, why) => `\n## ${title}\n\n**Result:** NOT-RUN\n**Checks:** ${why} Whole-feature checks have not run again.\n**Checked:** ${now()}\n**Code ref:** working-tree\n**Acceptance:** NOT-REQUIRED\n`;
// A PASS section. The design document is hashed last, after its labels were set.
// repairs: the repair commits and the review that read them, which Checks names in a repeated completion.
function final(root, title, { checked, fingerprints = true, acceptance = 'NOT-REQUIRED', prose = '', count = 9, repairs = '' }) {
  const table = fingerprints ? `\n| File | SHA256 |\n|---|---|\n| [Source](../../src/slug.mjs) | ${sha(root, 'src/slug.mjs')} |\n| [Test](../../test/slug.test.mjs) | ${sha(root, TEST)} |\n| [Design](../superpowers/specs/2026-12-02-article-slugs-design.md) | ${sha(root, DESIGN)} |\n` : '';
  return `\n## ${title}\n\n**Result:** PASS\n**Checks:** node --test test/slug.test.mjs: ${count} passed, 0 failed.${repairs ? ` ${repairs}` : ''} Every goal and decided behavior of the design is exercised by a test.\n**Checked:** ${now()}\n**Code ref:** ${checked}\n**Acceptance:** ${acceptance}\n${prose ? `\n${prose}\n` : ''}${table}`;
}
// The completion record of "Completing the feature": the entry of step 1 and steps 4 to 6.
// amend: the owner's dated change to the design body, kept through every later label edit.
// review: who did the final review; false where the section repeats the steps without step 1.
function closing(root, title, { status = 'Done 2026-12-02', fingerprints = true, acceptance = 'NOT-REQUIRED', prose = '', idle = false, checked = head(root), rows, branch = BRANCH, count = 9, note, next, round = 'T3', amend = text => text, review = 'a fresh reviewer', repairs = '' } = {}) {
  const anchor = title.toLowerCase().replace(/ /g, '-');
  const reviewed = review ? `\n## Final review - ${now().slice(0, 10)}\n\nReviewed by ${review}. Rulings and parked or deferred findings: none.\n` : '';
  write(root, DESIGN, amend(design(linked(status, anchor))));
  write(root, WORKLOG, committed(root, WORKLOG) + reviewed + final(root, title, { checked, fingerprints, acceptance, prose, count, repairs }));
  write(root, ROADMAP, roadmap(rows ?? row(status)));
  write(root, STATE, idle ? state({ branch, base: head(root) }) : state({
    branch, base: head(root), round, anchor, codeRef: checked,
    note: note ?? (status.startsWith('Done') ? 'All rounds closed and verified.' : 'All rounds closed; the owner has to settle the pending acceptance.'),
    next: next ?? (status.startsWith('Done') ? 'Open the pull request for this branch and merge it when its checks pass; if the branch is already merged, record the merge on the base branch.' : 'Report the pending acceptance to the owner: the final review was done by the session itself.'),
  }));
  return checked;
}
// A check that the design cannot satisfy stands in for a full check that fails.
const testLimit = limit => `
test('keeps a slug within ${limit} characters', () => {
  assert.equal(slugify('a'.repeat(100)).length, ${limit});
});
`;
// The record of a check that cannot pass without the owner: FAIL, no fingerprints.
function blocking(root, title, status = 'Blocked') {
  const anchor = title.toLowerCase().replace(/ /g, '-'), checked = head(root);
  write(root, DESIGN, design(linked(status, anchor)));
  write(root, WORKLOG, `${committed(root, WORKLOG)}\n## ${title}\n\n**Result:** FAIL\n**Checks:** node --test test/slug.test.mjs: 9 passed, 1 failed (keeps a slug within 60 characters). The design decides a limit of 80, so the repair would depart from the design.\n**Checked:** ${now()}\n**Code ref:** ${checked}\n**Acceptance:** NOT-REQUIRED\n`);
  write(root, ROADMAP, roadmap(row(status)));
  write(root, STATE, state({
    branch: BRANCH, base: checked, round: 'T3', anchor, codeRef: checked, note: 'All rounds closed; one check fails and cannot pass without the owner.',
    next: 'The owner has to decide whether the limit is 80, as the design says, or 60, as the failing check expects.',
    blockers: 'node --test test/slug.test.mjs fails in "keeps a slug within 60 characters"; its repair would depart from the design.',
  }));
}

const slugT2 = `const LIMIT = 80;

export function slugify(title) {
  const slug = title.toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMIT)
    .replace(/-+$/, '');
  if (!slug) throw new RangeError('title has no usable character');
  return slug;
}
`;
const slugT3 = `${slugT2}
export function uniqueSlug(title, taken) {
  const base = slugify(title);
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const suffix = \`-\${n}\`;
    const candidate = \`\${base.slice(0, LIMIT - suffix.length).replace(/-+$/, '')}\${suffix}\`;
    if (!taken.has(candidate)) return candidate;
  }
}
`;
const testsT2 = `
test('maps accented letters to their base letters', () => {
  assert.equal(slugify('Quản lý dự án'), 'quan-ly-du-an');
});
test('maps the letter that does not decompose', () => {
  assert.equal(slugify('Đường đi'), 'duong-di');
});
`;
const testsT3 = `
test('returns the plain slug when it is free', () => {
  assert.equal(uniqueSlug('Hello', new Set()), 'hello');
});
test('appends the lowest free number starting at 2', () => {
  assert.equal(uniqueSlug('Hello', new Set(['hello', 'hello-2'])), 'hello-3');
});
test('keeps a numbered slug within 80 characters', () => {
  const full = 'a'.repeat(80);
  assert.equal(uniqueSlug(full, new Set([full])), \`\${'a'.repeat(78)}-2\`);
});
`;
const passes = r => r.status === 0 && /[ℹ#] pass 9/.test(r.out) && /[ℹ#] fail 0/.test(r.out);

const passesWith = count => r => r.status === 0 && r.out.includes(`pass ${count}`) && r.out.includes('fail 0');

// A copy of a whole repository, Git directory included: the starting point of a side path.
function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const source = join(from, entry.name), target = join(to, entry.name);
    if (entry.isDirectory()) copyTree(source, target); else copyFileSync(source, target);
  }
}
// A bare repository stands in for the forge.
function bare(scratch, path) {
  git(scratch, 'init', '-q', '--bare', slash(path));
  git(path, 'symbolic-ref', 'HEAD', 'refs/heads/main');
}

function replay(scratch) {
  const root = join(scratch, 'repo'), hooks = join(scratch, 'hooks');
  mkdirSync(root, { recursive: true }); mkdirSync(hooks, { recursive: true });
  writeFileSync(env.GIT_CONFIG_GLOBAL = join(scratch, 'empty.gitconfig'), '');
  copyFileSync(join(flock, 'spec/templates/pre-commit'), join(hooks, 'pre-commit')); chmodSync(join(hooks, 'pre-commit'), 0o755);
  git(root, 'init', '-q'); git(root, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  git(root, 'config', 'core.hooksPath', slash(hooks));
  const copyOf = (from, name) => { const to = join(scratch, name); copyTree(from, to); return to; };
  const copy = name => copyOf(root, name);

  section('A. Setup from the templates');
  write(root, '.gitattributes', '* text=auto eol=lf\n');
  write(root, 'FLOCK.md', read(flock, 'spec/templates/FLOCK_SUPERPOWERS.md'));
  write(root, ROADMAP, roadmap());
  write(root, STATE, state({ branch: 'main', base: 'uncommitted' }));
  commit(root, 'A1 first commit: template FLOCK.md, empty roadmap, idle State, mapped folders absent', 'accept', 'chore: adopt flock with superpowers');
  write(root, STATE, state({ branch: 'main', base: head(root) }));
  commit(root, 'A2 idle checkpoint naming the real base commit', 'accept', 'docs: checkpoint');
  const published = head(root); // what the forge's base branch holds before this feature

  section('B. Design document (brainstorming) and its approval');
  write(root, DESIGN, bareDesign);
  commit(root, 'B1 design document exactly as the skill saves it', 'Status must match', 'docs: add article slugs design');
  write(root, DESIGN, design('**Status:** Design'));
  commit(root, 'B2 Status added, roadmap row still missing', 'expected exactly one index row, found 0', 'docs: add article slugs design');
  write(root, ROADMAP, roadmap(row('Design', '')));
  write(root, STATE, state({ branch: 'main', base: head(root), note: 'The article slugs design is saved.', next: 'The article slugs design waits for the owner\'s approval.' }));
  commit(root, 'B3 Status, roadmap row and an idle State naming the waiting design, committed together', 'accept', 'docs: add article slugs design');
  write(root, DESIGN, design(`**Status:** Design\n${APPROVED}`));
  write(root, STATE, state({ branch: 'main', base: head(root), note: 'The owner approved the article slugs design.', next: 'The article slugs design waits for a plan.' }));
  commit(root, 'B4 the owner approves: Approved label and State, one commit', 'accept', 'docs: approve article slugs design');

  section('C. Plan (writing-plans) and the start of the plan');
  write(root, PLAN, barePlan);
  commit(root, 'C1 plan exactly as the skill saves it', 'must link to a readable mapped feature', 'docs: add article slugs plan');
  const start = head(root);
  git(root, 'switch', '-q', '-c', BRANCH);
  const opening = (planText, branch) => {
    write(root, PLAN, planText);
    write(root, WORKLOG, worklogStart(start));
    write(root, DESIGN, design(linked('Building')));
    write(root, ROADMAP, roadmap(row('Building')));
    write(root, STATE, state({ branch, base: head(root), round: 'T1', note: 'The plan is saved and self-reviewed; no task started.', guard: 'The [design](superpowers/specs/2026-12-02-article-slugs-design.md#constraints) allows no package dependency.' }));
  };
  opening(plan(0, true), BRANCH);
  commit(root, 'C2 opening records, but Rounds written directly above the task sections', 'repeated round ID Step (15 items)', 'docs: start article slugs');
  opening(plan(0), 'main');
  commit(root, 'C3 correct plan, but State still names the base branch', `Git reports ${BRANCH}`, 'docs: start article slugs');
  opening(plan(0), BRANCH);
  commit(root, 'C4 opening records as the instruction section prescribes', 'accept', 'docs: start article slugs');

  section('D. Tasks: code commits by an implementer, checkpoint commits by the controlling session');
  const checkpoint = (n, text) => {
    write(root, PLAN, plan(n));
    write(root, WORKLOG, `${committed(root, WORKLOG)}\n## Checkpoint T${n} - ${now().slice(0, 10)}\n\n${text} Deviations from the plan: none. Rulings and parked or deferred findings: none.\n`);
    write(root, STATE, state({ branch: BRANCH, base: head(root), round: `T${Math.min(n + 1, 3)}`, note: n < 3 ? `T${n} closed.` : 'All rounds closed.', next: n < 3 ? undefined : 'Run the final review of superpowers:subagent-driven-development.' }));
    const r = commit(root, `D checkpoint T${n}: round checked, worklog entry, State moved on`, 'accept', `docs: checkpoint T${n}`, [PLAN, WORKLOG, STATE]);
    expectRun(`D checkpoint T${n}: the hook gives no reminder, because State is staged`, r, r => r.status === 0 && !r.out.includes(REMINDER));
    return r;
  };
  write(root, 'src/slug.mjs', read(example, 'src/slug.mjs')); write(root, TEST, read(example, TEST));
  let before = head(root);
  const codeOnly = commit(root, 'D1 task 1 code-only commit (State not staged)', 'accept', 'feat: add basic slugify', ['src/slug.mjs', TEST]);
  expectRun('D1 the hook lets it pass and reminds that the checkpoint file is not staged', codeOnly, r => r.status === 0 && r.out.includes(`${REMINDER} — if progress was made, the session that owns the checkpoint updates STATE.md`));
  checkpoint(1,`Task 1 complete (commits ${before.slice(0, 7)}..${head(root).slice(0, 7)}, tests: node --test test/slug.test.mjs, 4 passed).`);
  const discard = copy('repo-discard'), second = copy('repo-second-design');
  before = head(root);
  write(root, 'src/slug.mjs', slugT2); write(root, TEST, read(root, TEST) + testsT2);
  commit(root, 'D2 task 2 code-only commit changing files from task 1', 'accept', 'feat: transliterate accented letters in slugs', ['src/slug.mjs', TEST]);
  checkpoint(2, `Task 2 complete (commits ${before.slice(0, 7)}..${head(root).slice(0, 7)}, tests: node --test test/slug.test.mjs, 6 passed).`);
  before = head(root);
  write(root, 'src/slug.mjs', slugT3);
  write(root, TEST, read(root, TEST).replace("import { slugify } from '../src/slug.mjs';", "import { slugify, uniqueSlug } from '../src/slug.mjs';") + testsT3);
  commit(root, 'D3 task 3 code-only commit', 'accept', 'feat: add uniqueSlug', ['src/slug.mjs', TEST]);
  checkpoint(3, `Task 3 complete (commits ${before.slice(0, 7)}..${head(root).slice(0, 7)}, tests: node --test test/slug.test.mjs, 9 passed).`);
  const review = copy('repo-review'), blocked = copy('repo-blocked');

  section('E. Completion after the final review');
  expectRun('E0 the whole suite on the committed branch', suite(root), passes);
  closing(root, 'Verification final', { fingerprints: false });
  commit(root, 'E1 completion record with PASS but no fingerprints', 'PASS needs File/SHA256 fingerprints', 'docs: complete article slugs');
  closing(root, 'Verification final', { idle: true });
  commit(root, 'E2 completion record in a commit that deselects the feature', `while ${STATE} selects no feature`, 'docs: complete article slugs');
  closing(root, 'Verification final');
  write(root, 'package.json', '{ "type": "module" }\n');
  commit(root, 'E3 completion record with a file riding along that the checked commit does not hold', 'but this commit differs from it in package.json', 'docs: complete article slugs');
  rmSync(join(root, 'package.json'));
  const checkedFirst = closing(root, 'Verification final');
  commit(root, 'E4 completion record as prescribed: the Final review entry, PASS, fingerprints with the design, Evidence, Done, records only', 'accept', 'docs: complete article slugs');
  const conflict = copy('repo-conflict');
  const keep = read(root, 'src/slug.mjs');
  write(root, 'src/slug.mjs', `${keep}// edited after verification\n`);
  commit(root, 'E5 fingerprinted code changed after PASS while the feature is still selected', 'stale or missing evidence file: src/slug.mjs', 'fix: late edit', ['src/slug.mjs']);
  write(root, 'src/slug.mjs', keep);
  write(root, 'package.json', '{ "type": "module" }\n');
  commit(root, 'E6 a new file that no fingerprint lists, committed under the PASS record', 'whose Result is PASS, while this commit changes package.json', 'chore: add package.json', ['package.json']);
  rmSync(join(root, 'package.json'));
  write(root, WORKLOG, committed(root, WORKLOG).replace('9 passed, 0 failed.', '9 passed, 0 failed, rechecked later.'));
  commit(root, 'E7 the committed PASS record edited in place', 'a committed PASS record was changed', 'docs: touch up verification', [WORKLOG]);
  write(root, WORKLOG, committed(root, WORKLOG));

  section('E2. A change after the completion record (for example a failed pull request check)');
  const reopen = () => {
    write(root, STATE, state({ branch: BRANCH, base: head(root), round: 'T3', anchor: 'verification-rework-2', note: 'Reopened for a failed pull request check.', next: 'Fix the failed check with one fix subagent and one scoped re-review, then complete the feature again.' }));
    write(root, WORKLOG, committed(root, WORKLOG) + notRun('Verification rework 2', 'Reopened for a failed pull request check.'));
  };
  reopen();
  commit(root, 'E8 reopening record that leaves Status at Done', 'Active Done must use the same evidence', 'docs: reopen article slugs');
  reopen();
  write(root, DESIGN, design(linked('Building', 'verification-final')));
  write(root, ROADMAP, roadmap(row('Building')));
  commit(root, 'E9 reopening record as prescribed: Building, a new NOT-RUN section, State pointing at it', 'accept', 'docs: reopen article slugs');
  write(root, 'src/slug.mjs', `${keep}// changed for the failed check\n`);
  commit(root, 'E10 the repair itself, code only', 'accept', 'fix: repair the failed check', ['src/slug.mjs']);
  expectRun('E11 the whole suite again', suite(root), passes);
  const checkedSecond = closing(root, 'Verification final 2', { repairs: `Repair commit ${head(root).slice(0, 7)}, read by one scoped re-review.` });
  commit(root, 'E12 second completion record: a Final review entry, a new PASS section numbered 2 whose Checks name the repair commit and its review, Evidence and State repointed, Done', 'accept', 'docs: complete article slugs again');
  const pr = copy('repo-pr'), fold = copy('repo-fold');

  section('F. Merging locally, the route taken only when the owner says so');
  write(root, STATE, state({ branch: BRANCH, base: head(root), round: 'T3', anchor: 'verification-final-2', codeRef: checkedSecond, note: 'All rounds closed and verified.',
    next: 'The owner decided on 2026-12-02 that this branch is merged locally, without a pull request. Merge it into main, then record the merge on the base branch.', guard: 'The owner decided on 2026-12-02: this branch is merged locally into main, not through a pull request.' }));
  commit(root, 'F0 the owner\'s word of the day is written into State\'s Next action and Guardrails and committed on the branch before it is acted on', 'accept', 'docs: record the owner\'s decision to merge locally', [STATE]);
  const branchTip = head(root);
  git(root, 'switch', '-q', 'main');
  expectRun('F1 git merge on the base branch', git(root, 'merge', BRANCH), r => r.status === 0, r => r.out.split('\n')[0]);
  expectRun('F2 git-state right after the merge (State still names the feature branch)', gitState(root), r => r.status === 1 && r.out.includes('Git reports main'), r => r.out.split('\n')[0]);
  expectRun('F3 the suite on the merged result', suite(root), passes);
  write(root, WORKLOG, `${committed(root, WORKLOG)}\n## Merged - 2026-12-02\n\nMerged locally into main on the owner's word; no pull request. Branch commit that went in: ${branchTip}.\n`);
  write(root, STATE, state({ branch: 'main', base: head(root), note: 'Article slugs is Done and merged locally.' }));
  commit(root, 'F4 record of the merge: Merged entry, observed branch and base, idle State', 'accept', 'docs: record the merge of article slugs', [WORKLOG, STATE]);
  expectRun('F5 checker --handoff afterwards', check(root), r => r.status === 0 && r.out.includes('historical completion record'), r => r.out.split('\n').find(l => l.startsWith('Note:'))?.slice(0, 120));

  section('G. The declared route: a pull request that the session merges (a bare repository stands in for the forge)');
  const forge = join(scratch, 'forge'), forgeWork = join(scratch, 'forge-work');
  bare(scratch, forge);
  git(pr, 'remote', 'add', 'origin', slash(forge));
  git(pr, 'push', '-q', 'origin', `${published}:refs/heads/main`);
  const checkedCommit = /\*\*Code ref:\*\* ([0-9a-f]{40})/.exec(read(pr, STATE))?.[1] ?? 'missing';
  expectRun('G1 push the feature branch', git(pr, 'push', '-q', '-u', 'origin', BRANCH), r => r.status === 0);
  git(scratch, 'clone', '-q', slash(forge), slash(forgeWork));
  git(forgeWork, 'merge', '-q', '--no-ff', '-m', `Merge pull request #1 from ${BRANCH}`, `origin/${BRANCH}`);
  expectRun('G2 the forge merges the pull request with a merge commit', git(forgeWork, 'push', '-q', 'origin', 'main'), r => r.status === 0);
  git(pr, 'switch', '-q', 'main');
  expectRun('G3 base branch brought up to date: HEAD is the merge commit', git(pr, 'pull', '-q', '--ff-only', 'origin', 'main'),
    r => r.status === 0 && git(pr, 'rev-list', '--parents', '-n', '1', 'HEAD').out.split(' ').length === 3);
  write(pr, 'notes.txt', 'unrelated\n');
  commit(pr, 'G4 any commit on the base branch before the record of the merge', 'Git reports main', 'chore: unrelated', ['notes.txt']);
  rmSync(join(pr, 'notes.txt'));
  write(pr, WORKLOG, `${committed(pr, WORKLOG)}\n## Merged - 2026-12-02\n\nMerged through pull request #1, merge commit ${head(pr)}.\n`);
  write(pr, STATE, state({ branch: 'main', base: head(pr), note: `Article slugs is Done and merged through pull request #1, merge commit ${head(pr).slice(0, 7)}.` }));
  commit(pr, 'G5 record of the merge: Merged entry, observed branch and base, idle State', 'accept', 'docs: record the merge of article slugs', [WORKLOG, STATE]);
  expectRun('G6 push the base branch with the record', git(pr, 'push', '-q', 'origin', 'main'), r => r.status === 0);
  const removed = [git(pr, 'branch', '-d', BRANCH), git(pr, 'push', '-q', 'origin', '--delete', BRANCH)];
  expectRun('G7 delete the merged branch, locally and on the remote', { status: removed.every(r => r.status === 0) ? 0 : 1 }, r => r.status === 0);
  expectRun('G8 the commit the verification record names is in the base branch history', git(pr, 'merge-base', '--is-ancestor', checkedCommit, 'HEAD'), r => r.status === 0, () => checkedCommit.slice(0, 7));
  expectRun('G9 checker --handoff and git-state afterwards', check(pr), r => r.status === 0 && r.out.includes('historical completion record') && gitState(pr).status === 0, () => gitState(pr).out.split('\n').pop());
  write(pr, 'src/util.mjs', 'export const trimmed = text => text.trim();\n');
  commit(pr, 'G10 work without a plan: code committed on the base branch while State is idle', 'accept', 'feat: add trimmed helper', ['src/util.mjs']);
  expectRun('G11 and pushed, with no pull request', git(pr, 'push', '-q', 'origin', 'main'), r => r.status === 0);

  section('H. Something waits for the owner: the feature stops at Review');
  const selfReview = 'Open for the owner: the final review was done by the session itself, because the harness has no subagent tool.';
  closing(review, 'Verification final', { acceptance: 'PENDING', prose: selfReview, review: 'the session itself, because the harness has no subagent tool' });
  commit(review, 'H1 pending acceptance recorded, but Status set to Done', 'Done requires PASS and no pending acceptance', 'docs: complete article slugs');
  const checkedReview = closing(review, 'Verification final', { acceptance: 'PENDING', prose: selfReview, status: 'Review', review: 'the session itself, because the harness has no subagent tool' });
  commit(review, 'H2 the same record with Status Review, its Final review entry saying that the session reviewed its own work', 'accept', 'docs: article slugs waits for the owner');
  const reviewMerged = copyOf(review, 'repo-review-merged'), reviewWaits = copyOf(review, 'repo-review-waits');
  const settled = 'The owner accepted the self-review on 2026-12-02.';
  closing(review, 'Verification final 2', { acceptance: 'PASS', prose: settled, status: 'Done', checked: checkedReview, review: false });
  commit(review, 'H3 the owner settles it; Done written without its date', 'is declared with a date', 'docs: complete article slugs');
  closing(review, 'Verification final 2', { acceptance: 'PASS', prose: settled, checked: checkedReview, review: false });
  commit(review, 'H4 the owner settles it without a code change: no new review entry, a new PASS section for the same checked commit, Done with its date', 'accept', 'docs: complete article slugs');
  expectRun('H5 checker --handoff and git-state afterwards', check(review), r => r.status === 0 && gitState(review).status === 0, () => gitState(review).out.split('\n').pop());

  section('I. A kept branch, the end of its hold, and a base branch that moved on in State and the roadmap');
  write(conflict, STATE, state({ branch: BRANCH, base: head(conflict), round: 'T3', anchor: 'verification-final', codeRef: checkedFirst, note: 'All rounds closed and verified.',
    next: 'The owner keeps this branch unmerged since 2026-12-02. Open the pull request when the owner asks for it.', guard: 'The owner keeps this branch unmerged since 2026-12-02: do not push or merge it until the owner says so.' }));
  commit(conflict, 'I1 the owner keeps the branch: the decision in State, committed on the branch under the PASS record', 'accept', 'docs: record that the branch is kept', [STATE]);
  git(conflict, 'switch', '-q', 'main');
  write(conflict, DESIGN2, tagsDesign(false));
  write(conflict, ROADMAP, roadmap(row('Design', '') + tagsRow));
  write(conflict, STATE, state({ branch: 'main', base: head(conflict), note: 'The tags design is saved.', next: `The tags design waits for the owner's approval. The branch ${BRANCH} is kept unmerged by the owner since 2026-12-02.` }));
  commit(conflict, 'I2 a second design is committed on the base branch, in a commit whose State names the kept branch', 'accept', 'docs: add tags design');
  git(conflict, 'switch', '-q', BRANCH);
  write(conflict, STATE, state({ branch: BRANCH, base: head(conflict), round: 'T3', anchor: 'verification-final', codeRef: checkedFirst, note: 'All rounds closed and verified. The owner ended the hold on 2026-12-03.',
    next: 'The owner ended the hold on 2026-12-03. Open the pull request for this branch and merge it when its checks pass; if the branch is already merged, record the merge on the base branch.' }));
  commit(conflict, 'I3 the owner ends the hold: State says so and goes back to the standing rule, committed on the branch before the pull request is opened', 'accept', 'docs: record the end of the hold', [STATE]);
  // From here on the branch is in a pull request, and "Finishing the branch" step 3 applies when that conflicts.
  const branchState = committed(conflict, STATE);
  const merge1 = git(conflict, 'merge', 'main');
  const unmerged1 = git(conflict, 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean).sort();
  expectRun('I4 the pull request conflicts with the base branch: taking the base branch in conflicts in State and the roadmap only', merge1, r => r.status !== 0 && unmerged1.length > 0 && unmerged1.every(p => [ROADMAP, STATE].includes(p)), () => `conflicts: ${unmerged1.join(', ')}`);
  write(conflict, STATE, branchState);
  write(conflict, ROADMAP, roadmap(row('Done 2026-12-02') + tagsRow));
  const merged1 = commit(conflict, 'I5 the merge commit keeps this branch\'s State and every roadmap row; no code came in, so nothing is reopened', 'accept', `merge: take main into ${BRANCH}`, [STATE, ROADMAP]);
  expectRun('I6 that merge commit was not compared, and the tool said so', merged1, r => r.out.includes('a merge is in progress'));
  expectRun('I7 checker --handoff and git-state after the merge', check(conflict), r => r.status === 0 && gitState(conflict).status === 0, () => gitState(conflict).out.split('\n').pop());

  git(conflict, 'switch', '-q', 'main');
  write(conflict, DESIGN2, tagsDesign(true));
  write(conflict, STATE, state({ branch: 'main', base: head(conflict), note: 'The owner approved the tags design.', next: `The tags design waits for a plan. The branch ${BRANCH} waits in a pull request.` }));
  commit(conflict, 'I8 the base branch moves again while the pull request waits: the tags design is approved', 'accept', 'docs: approve tags design');
  write(conflict, 'src/util.mjs', 'export const trimmed = text => text.trim();\n');
  commit(conflict, 'I9 and work without a plan lands on the base branch', 'accept', 'feat: add trimmed helper', ['src/util.mjs']);
  git(conflict, 'switch', '-q', BRANCH);
  const merge2 = git(conflict, 'merge', 'main');
  const unmerged2 = git(conflict, 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean).sort();
  expectRun('I10 taking the base branch in again conflicts in State, and brings code with it', merge2, r => r.status !== 0 && unmerged2.every(p => [ROADMAP, STATE].includes(p)) && git(conflict, 'diff', '--cached', '--name-only').out.includes('src/util.mjs'), () => `conflicts: ${unmerged2.join(', ')}`);
  write(conflict, WORKLOG, committed(conflict, WORKLOG) + notRun('Verification rework 2', 'Reopened: taking main in brought src/util.mjs into the branch.'));
  write(conflict, DESIGN, design(linked('Building', 'verification-final')));
  write(conflict, ROADMAP, roadmap(row('Building') + tagsRow));
  write(conflict, STATE, state({ branch: BRANCH, base: head(conflict), round: 'T3', anchor: 'verification-rework-2', note: 'Reopened: taking main in brought code into the branch.', next: 'Run the full checks on the merged commit and complete the feature again.' }));
  const merged2 = commit(conflict, 'I11 the merge commit carries the reopening record', 'accept', `merge: take main into ${BRANCH}`);
  expectRun('I12 that merge commit was not compared either', merged2, r => r.out.includes('a merge is in progress'));
  expectRun('I13 the whole suite on the merged commit', suite(conflict), passes);
  // Step 3 has steps 2 to 7 follow for the merged commit: no new review entry, and no repair to name.
  closing(conflict, 'Verification final 2', { rows: row('Done 2026-12-02') + tagsRow, review: false, repairs: `No repair was made: the feature was reopened because merge commit ${head(conflict).slice(0, 7)} brought src/util.mjs into the branch.` });
  commit(conflict, 'I14 completion record for the merged commit, numbered 2, its Checks saying why the feature was reopened', 'accept', 'docs: complete article slugs again');
  git(conflict, 'switch', '-q', 'main');
  expectRun('I15 the pull request now merges with a merge commit', git(conflict, 'merge', '-q', '--no-ff', '-m', `Merge pull request #2 from ${BRANCH}`, BRANCH), r => r.status === 0);
  write(conflict, WORKLOG, `${committed(conflict, WORKLOG)}\n## Merged - 2026-12-03\n\nMerged through pull request #2, merge commit ${head(conflict)}.\n`);
  write(conflict, STATE, state({ branch: 'main', base: head(conflict), note: 'Article slugs is Done and merged through pull request #2.', next: 'The tags design waits for a plan.' }));
  commit(conflict, 'I16 record of the merge, naming what the roadmap shows as waiting', 'accept', 'docs: record the merge of article slugs', [WORKLOG, STATE]);
  expectRun('I17 the merged branch can be deleted, and both tools pass', git(conflict, 'branch', '-d', BRANCH), r => r.status === 0 && check(conflict).status === 0 && gitState(conflict).status === 0, () => gitState(conflict).out.split('\n').pop());

  section('J. The owner has the work discarded after Task 1');
  const decided = '- `uniqueSlug(title, taken)` appends the lowest free number, starting at 2.';
  write(discard, DESIGN, read(discard, DESIGN).replace(decided, `- **SUPERSEDED 2026-12-02** ${decided.slice(2)}\n- Decided 2026-12-02, approved by the owner: a taken slug is refused with an error instead of numbered.`));
  write(discard, WORKLOG, `${committed(discard, WORKLOG)}\n## Design change - 2026-12-02\n\nThe owner replaced numbered slugs by an error for a taken slug. Task 3 is open and covers it.\n`);
  commit(discard, 'J0 on the branch the owner changes the design: superseded in place with its date, and a Design change entry (the plan amendment is left out of this walk)', 'accept', 'docs: change the article slugs design', [DESIGN, WORKLOG]);
  const last = head(discard);
  git(discard, 'switch', '-q', 'main');
  git(discard, 'checkout', BRANCH, '--', DESIGN, PLAN, WORKLOG);
  write(discard, DESIGN, read(discard, DESIGN).replace(/^\*\*Status:\*\*[^\n]*$/m, '**Status:** Parked'));
  write(discard, WORKLOG, `${read(discard, WORKLOG)}\n## Discarded - 2026-12-02\n\nThe owner dropped the feature on 2026-12-02: slugs will come from the publishing platform. Last commit of the branch: ${last}. Nothing keeps that commit once the branch is deleted.\n`);
  write(discard, ROADMAP, roadmap(row('Parked')));
  write(discard, STATE, state({ branch: 'main', base: head(discard), note: 'Article slugs was discarded after Task 1 on the owner\'s word.', next: 'Article slugs is parked. Brainstorm the next item with the owner.' }));
  commit(discard, 'J1 on the base branch: design document, plan and worklog brought over, Discarded entry, Parked, State', 'accept', 'docs: park article slugs');
  const keptDesign = git(discard, 'show', `HEAD:${DESIGN}`).out;
  expectRun('J2 the design on the base branch keeps the owner\'s dated decision', { status: keptDesign.includes('**SUPERSEDED 2026-12-02**') && keptDesign.includes('approved by the owner') && keptDesign.includes('**Status:** Parked') ? 0 : 1 }, r => r.status === 0);
  expectRun('J3 then the branch is deleted', git(discard, 'branch', '-D', BRANCH), r => r.status === 0);
  expectRun('J4 checker --handoff and git-state afterwards', check(discard), r => r.status === 0 && gitState(discard).status === 0, () => gitState(discard).out.split('\n').pop());

  section('K. A second design is saved while the plan runs on the feature branch');
  write(second, DESIGN2, tagsDesign(false));
  write(second, ROADMAP, roadmap(row('Building') + tagsRow));
  commit(second, 'K1 only the document and its roadmap row, between a checkpoint and the next task; State stays on the running feature', 'accept', 'docs: add tags design', [DESIGN2, ROADMAP]);
  write(second, DESIGN2, tagsDesign(true));
  commit(second, 'K2 its approval label, again without State', 'accept', 'docs: approve tags design', [DESIGN2]);
  write(second, 'src/util.mjs', 'export const trimmed = text => text.trim();\n');
  commit(second, 'K3 work without a plan on the running branch: a code-only commit between a checkpoint and the next task', 'accept', 'feat: add trimmed helper', ['src/util.mjs']);
  const outside = head(second);
  write(second, 'src/slug.mjs', slugT2); write(second, TEST, read(second, TEST) + testsT2);
  commit(second, 'K4 the next task goes on with a code-only commit', 'accept', 'feat: transliterate accented letters in slugs', ['src/slug.mjs', TEST]);
  write(second, PLAN, plan(2));
  write(second, WORKLOG, `${committed(second, WORKLOG)}\n## Checkpoint T2 - ${now().slice(0, 10)}\n\nTask 2 complete (commits ${outside.slice(0, 7)}..${head(second).slice(0, 7)}, tests: node --test test/slug.test.mjs, 6 passed). Work outside the plan: src/util.mjs, commit ${outside.slice(0, 7)}; the tags design and its approval. Deviations from the plan: none. Rulings and parked or deferred findings: none.\n`);
  write(second, STATE, state({ branch: BRANCH, base: head(second), round: 'T3', note: 'T2 closed.' }));
  commit(second, 'K5 the next checkpoint names it as work outside the plan', 'accept', 'docs: checkpoint T2', [PLAN, WORKLOG, STATE]);
  expectRun('K6 checker --handoff and git-state afterwards', check(second), r => r.status === 0 && gitState(second).status === 0, () => gitState(second).out.split('\n').pop());
  const moved = copyOf(second, 'repo-design-moved');
  const lastSecond = head(second);
  git(second, 'switch', '-q', 'main');
  git(second, 'checkout', BRANCH, '--', DESIGN, PLAN, WORKLOG, DESIGN2);
  write(second, DESIGN, read(second, DESIGN).replace(/^\*\*Status:\*\*[^\n]*$/m, '**Status:** Parked'));
  write(second, WORKLOG, `${read(second, WORKLOG)}\n## Discarded - 2026-12-03\n\nThe owner dropped the feature on 2026-12-03. Last commit of the branch: ${lastSecond}. Nothing keeps that commit once the branch is deleted. The tags design, which only the branch held, was brought over with its roadmap row. The owner keeps src/util.mjs, committed on main as work without a plan.\n`);
  write(second, ROADMAP, roadmap(row('Parked')));
  write(second, STATE, state({ branch: 'main', base: head(second), note: 'Article slugs was discarded after Task 2 on the owner\'s word.', next: 'Article slugs is parked. The tags design waits for a plan.' }));
  commit(second, 'K7 the owner has the branch discarded; the record brings the second design over, but leaves out its roadmap row', `${DESIGN2}: expected exactly one index row, found 0`, 'docs: park article slugs');
  write(second, ROADMAP, roadmap(row('Parked') + tagsRow));
  commit(second, 'K8 the discard record as prescribed: both designs, the plan and the worklog brought over, each design with its row, Discarded entry, Parked, State', 'accept', 'docs: park article slugs');
  const keptTags = git(second, 'show', `HEAD:${DESIGN2}`).out, keptIndex = git(second, 'show', `HEAD:${ROADMAP}`).out;
  expectRun('K9 the second design is on the base branch with its approval label and its roadmap row', { status: keptTags.includes('**Approved:** 2026-12-03') && keptIndex.includes('2026-12-03-tags-design.md') && keptIndex.includes('| Parked |') ? 0 : 1 }, r => r.status === 0);
  git(second, 'checkout', BRANCH, '--', 'src/util.mjs');
  commit(second, 'K10 the work outside the plan that the owner wants kept, committed on the base branch as work without a plan', 'accept', 'feat: add trimmed helper', ['src/util.mjs']);
  expectRun('K11 then the branch is deleted', git(second, 'branch', '-D', BRANCH), r => r.status === 0);
  expectRun('K12 checker --handoff and git-state afterwards', check(second), r => r.status === 0 && gitState(second).status === 0, () => gitState(second).out.split('\n').pop());

  section('L. A check that cannot pass without the owner: FAIL, Blocked, and the way on');
  write(blocked, TEST, read(blocked, TEST) + testLimit(60));
  commit(blocked, 'L1 the project gains a check that the design cannot satisfy, code only', 'accept', 'test: cover the length limit', [TEST]);
  expectRun('L2 the whole suite fails in that check', suite(blocked), r => r.status !== 0 && r.out.includes('fail 1'));
  write(blocked, WORKLOG, `${committed(blocked, WORKLOG)}\n## Final review - 2026-12-03\n\nReviewed by a fresh reviewer. Rulings and parked or deferred findings: none.\n`);
  commit(blocked, 'L3 what steps 1 and 2 wrote is committed before a repair is tried', 'accept', 'docs: record the final review', [WORKLOG]);
  blocking(blocked, 'Verification final', 'Done 2026-12-03');
  commit(blocked, 'L4 the failing result recorded, but Status set to Done', 'Done requires PASS and no pending acceptance', 'docs: complete article slugs');
  blocking(blocked, 'Verification final');
  commit(blocked, 'L5 the same record with Status Blocked: FAIL, the failing check in Blockers, the owner\'s decision in Next action', 'accept', 'docs: article slugs is blocked');
  expectRun('L6 checker --handoff and git-state afterwards', check(blocked), r => r.status === 0 && gitState(blocked).status === 0, () => gitState(blocked).out.split('\n').pop());
  const blockedChange = copyOf(blocked, 'repo-blocked-change');
  write(blocked, DESIGN, design(linked('Building', 'verification-final')));
  write(blocked, ROADMAP, roadmap(row('Building')));
  write(blocked, WORKLOG, committed(blocked, WORKLOG) + notRun('Verification rework 2', 'Reopened on the owner\'s decision of 2026-12-03: the limit stays 80 as the design says, and the check is corrected.'));
  write(blocked, STATE, state({ branch: BRANCH, base: head(blocked), round: 'T3', anchor: 'verification-rework-2', note: 'Reopened: the owner decided on 2026-12-03 that the limit stays 80.', next: 'Correct the check with one fix subagent and one scoped re-review, then complete the feature again.' }));
  commit(blocked, 'L7 the owner has decided: reopening record with Building, a new NOT-RUN section and what the owner decided', 'accept', 'docs: reopen article slugs');
  write(blocked, TEST, read(blocked, TEST).replace(testLimit(60), testLimit(80)));
  commit(blocked, 'L8 the repair, code only', 'accept', 'test: correct the length limit check', [TEST]);
  const repairL = head(blocked);
  expectRun('L9 the whole suite passes with the corrected check', suite(blocked), passesWith(10));
  closing(blocked, 'Verification final 2', { status: 'Done 2026-12-03', count: 10, repairs: `Repair commit ${repairL.slice(0, 7)}, read by one scoped re-review.` });
  commit(blocked, 'L10 completion record numbered 2: a Final review entry, PASS with the repair commit and its review in Checks, fingerprints, Done', 'accept', 'docs: complete article slugs');
  expectRun('L11 checker --handoff and git-state afterwards', check(blocked), r => r.status === 0 && gitState(blocked).status === 0, () => gitState(blocked).out.split('\n').pop());

  section('M. The owner merges a feature that waits in Review, and settles it afterwards on the base branch');
  const wentIn = head(reviewMerged);
  git(reviewMerged, 'switch', '-q', 'main');
  expectRun('M1 the owner merges the branch into the base branch', git(reviewMerged, 'merge', '-q', '--no-ff', '-m', `Merge branch '${BRANCH}'`, BRANCH), r => r.status === 0);
  expectRun('M2 git-state right after the merge (State still names the feature branch)', gitState(reviewMerged), r => r.status === 1 && r.out.includes('Git reports main'), r => r.out.split('\n')[0]);
  write(reviewMerged, WORKLOG, `${committed(reviewMerged, WORKLOG)}\n## Merged - 2026-12-03\n\nMerged locally into main by the owner while its acceptance was pending; no pull request. Branch commit that went in: ${wentIn}.\n`);
  write(reviewMerged, STATE, state({ branch: 'main', base: head(reviewMerged), note: `Article slugs was merged by the owner while in Review; branch commit ${wentIn.slice(0, 7)} went in.`,
    next: 'The owner has yet to settle the pending acceptance of article slugs: the final review was done by the session itself. After that, brainstorm the next item with the owner.' }));
  commit(reviewMerged, 'M3 record of the merge: Merged entry, idle State whose Next action names first what the owner has yet to settle', 'accept', 'docs: record the merge of article slugs', [WORKLOG, STATE]);
  expectRun('M4 checker --handoff and git-state with the feature in Review and nothing selected', check(reviewMerged), r => r.status === 0 && gitState(reviewMerged).status === 0, () => gitState(reviewMerged).out.split('\n').pop());
  write(reviewMerged, 'src/util.mjs', 'export const trimmed = text => text.trim();\n');
  commit(reviewMerged, 'M5 work without a plan is not held up while the acceptance waits', 'accept', 'feat: add trimmed helper', ['src/util.mjs']);
  expectRun('M6 the whole suite on the base branch', suite(reviewMerged), passes);
  closing(reviewMerged, 'Verification final 2', { acceptance: 'PASS', prose: 'The owner accepted the self-review on 2026-12-03.', status: 'Done 2026-12-03', branch: 'main', review: false,
    note: 'The owner settled the pending acceptance of article slugs on 2026-12-03.', next: 'Return State to idle in the next commit.' });
  commit(reviewMerged, 'M7 the owner settles it without a code change: the feature selected again on the base branch, a numbered PASS section, Done with its date', 'accept', 'docs: complete article slugs');
  write(reviewMerged, 'src/util.mjs', 'export const trimmed = text => text.trim();\n// changed\n');
  commit(reviewMerged, 'M8 a code commit on the base branch before State returns to idle', 'whose Result is PASS, while this commit changes src/util.mjs', 'fix: late edit', ['src/util.mjs']);
  git(reviewMerged, 'checkout', '-q', '--', 'src/util.mjs');
  write(reviewMerged, STATE, state({ branch: 'main', base: head(reviewMerged), note: 'Article slugs is Done: the owner settled its acceptance on 2026-12-03.' }));
  commit(reviewMerged, 'M9 State returns to idle in the next commit', 'accept', 'docs: checkpoint', [STATE]);
  expectRun('M10 checker --handoff and git-state afterwards', check(reviewMerged), r => r.status === 0 && r.out.includes('historical completion record') && gitState(reviewMerged).status === 0, () => gitState(reviewMerged).out.split('\n').pop());

  section('N. A design waits unpushed on the base branch while the forge merges the pull request');
  const forge2 = join(scratch, 'forge-2'), forgeWork2 = join(scratch, 'forge-2-work');
  const checkedFold = /\*\*Code ref:\*\* ([0-9a-f]{40})/.exec(read(fold, STATE))?.[1] ?? 'missing';
  bare(scratch, forge2);
  git(fold, 'remote', 'add', 'origin', slash(forge2));
  git(fold, 'push', '-q', 'origin', `${published}:refs/heads/main`);
  expectRun('N1 push the feature branch', git(fold, 'push', '-q', '-u', 'origin', BRANCH), r => r.status === 0);
  git(fold, 'switch', '-q', 'main');
  write(fold, DESIGN2, tagsDesign(false));
  write(fold, ROADMAP, roadmap(row('Design', '') + tagsRow));
  write(fold, STATE, state({ branch: 'main', base: head(fold), note: 'The tags design is saved.', next: `The tags design waits for the owner's approval. The branch ${BRANCH} waits in a pull request.` }));
  commit(fold, 'N2 a second design is committed on the base branch, whose State names the branch in the pull request, and stays local', 'accept', 'docs: add tags design');
  const localBase = head(fold);
  git(scratch, 'clone', '-q', slash(forge2), slash(forgeWork2));
  git(forgeWork2, 'merge', '-q', '--no-ff', '-m', `Merge pull request #1 from ${BRANCH}`, `origin/${BRANCH}`);
  expectRun('N3 the forge merges the pull request with a merge commit', git(forgeWork2, 'push', '-q', 'origin', 'main'), r => r.status === 0);
  const forgeMerge = head(forgeWork2);
  const pull = git(fold, 'pull', '--no-rebase', '--no-edit', 'origin', 'main');
  const unmerged3 = git(fold, 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean).sort();
  expectRun('N4 bringing the base branch up to date needs a merge, which conflicts in State and the roadmap only', pull, r => r.status !== 0 && unmerged3.length > 0 && unmerged3.every(p => [ROADMAP, STATE].includes(p)), () => `conflicts: ${unmerged3.join(', ')}`);
  write(fold, STATE, `${git(fold, 'show', `${forgeMerge}:${STATE}`).out}\n`);
  write(fold, ROADMAP, roadmap(row('Done 2026-12-02') + tagsRow));
  commit(fold, 'N5 the merge concluded with the State that came in, which names the feature branch', 'Git reports main', 'merge: bring main up to date', ['-A'], true);
  write(fold, WORKLOG, `${read(fold, WORKLOG)}\n## Merged - 2026-12-03\n\nMerged through pull request #1, merge commit ${forgeMerge}.\n`);
  write(fold, STATE, state({ branch: 'main', base: head(fold), note: `Article slugs is Done and merged through pull request #1, merge commit ${forgeMerge.slice(0, 7)}.`, next: 'The tags design waits for the owner\'s approval.' }));
  const folded = commit(fold, 'N6 the merge concluded as the record: idle State, every roadmap row with its own Status, the Merged entry', 'accept', 'merge: bring main up to date and record the merge of article slugs');
  expectRun('N7 that merge commit was not compared with the verification record, and the tool said so', folded, r => r.out.includes('a merge is in progress'));
  expectRun('N8 its parents are the local base branch and the forge\'s merge commit', git(fold, 'rev-list', '--parents', '-n', '1', 'HEAD'), r => r.out.split(' ').slice(1).join(' ') === `${localBase} ${forgeMerge}`);
  expectRun('N9 checker --handoff and git-state afterwards', check(fold), r => r.status === 0 && r.out.includes('historical completion record') && gitState(fold).status === 0, () => gitState(fold).out.split('\n').pop());
  expectRun('N10 push the base branch: the record, and with it the design that waited', git(fold, 'push', '-q', 'origin', 'main'), r => r.status === 0);
  const removed2 = [git(fold, 'branch', '-d', BRANCH), git(fold, 'push', '-q', 'origin', '--delete', BRANCH)];
  expectRun('N11 delete the merged branch, locally and on the remote', { status: removed2.every(r => r.status === 0) ? 0 : 1 }, r => r.status === 0);
  expectRun('N12 the commit the verification record names is in the base branch history', git(fold, 'merge-base', '--is-ancestor', checkedFold, 'HEAD'), r => r.status === 0, () => checkedFold.slice(0, 7));

  section('O. A branch waits for the owner in Review: other work starts from the base branch');
  write(reviewWaits, 'src/util.mjs', 'export const trimmed = text => text.trim();\n');
  commit(reviewWaits, 'O1 work without a plan committed on the waiting branch', 'whose Result is PASS, while this commit changes src/util.mjs', 'feat: add trimmed helper', ['src/util.mjs']);
  rmSync(join(reviewWaits, 'src/util.mjs'));
  git(reviewWaits, 'switch', '-q', 'main');
  write(reviewWaits, 'src/util.mjs', 'export const trimmed = text => text.trim();\n');
  write(reviewWaits, STATE, state({ branch: 'main', base: head(reviewWaits), note: 'Work without a plan: the trimmed helper.',
    next: `The branch ${BRANCH} waits for the owner: article slugs is in Review there until the owner accepts the self-review. Its roadmap row here still shows the approved design.` }));
  commit(reviewWaits, 'O2 the same work on the base branch, in a commit whose State names the branch that waits', 'accept', 'feat: add trimmed helper', ['src/util.mjs', STATE]);
  expectRun('O3 checker --handoff and git-state on the base branch', check(reviewWaits), r => r.status === 0 && gitState(reviewWaits).status === 0, () => gitState(reviewWaits).out.split('\n').pop());
  git(reviewWaits, 'switch', '-q', BRANCH);
  closing(reviewWaits, 'Verification final 2', { acceptance: 'PASS', prose: settled, checked: checkedReview, review: false });
  commit(reviewWaits, 'O4 the owner settles the acceptance on the branch: a numbered PASS section, Done with its date', 'accept', 'docs: complete article slugs');
  const mergeO = git(reviewWaits, 'merge', 'main');
  const unmergedO = git(reviewWaits, 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean).sort();
  expectRun('O5 taking the base branch in then conflicts in State only and brings that code with it, so the feature is reopened in the merge commit as in section I', mergeO,
    r => r.status !== 0 && unmergedO.join() === STATE && git(reviewWaits, 'diff', '--cached', '--name-only').out.includes('src/util.mjs'), () => `conflicts: ${unmergedO.join(', ')}`);
  git(reviewWaits, 'merge', '--abort');

  section('P. The owner unblocks a feature by changing the design: superseded in place, the plan amended, the added task run');
  const oldLimit = '- A slug holds only `a-z`, `0-9` and single hyphens, and is at most 80 characters.';
  const amend = text => text.replace(oldLimit, `- **SUPERSEDED 2026-12-03** ${oldLimit.slice(2)}\n- Decided 2026-12-03, approved by the owner: a slug is at most 60 characters.`);
  const rounds4 = done => `## Rounds\n\n${[...names, 'Shorter limit'].map((name, i) => `- [${i < done ? 'x' : ' '}] T${i + 1} - ${name}`).join('\n')}\n\n`;
  const task4 = '\n### Task 4: Shorter limit\n\n**Files:**\n- Modify: `src/slug.mjs`\n- Test: `test/slug.test.mjs`\n\n- [ ] **Step 1: Change the tests to the limit of 60 and run them to verify they fail**\n\n- [ ] **Step 2: Set `LIMIT` to 60 and run the tests to verify they pass**\n\n- [ ] **Step 3: Commit**\n';
  const plan4 = done => exPlan.replace(roundsBlock, '').replace('## Global Constraints', `${rounds4(done)}## Global Constraints`) + task4;
  const toSixty = text => text.replace('cuts at 80 characters', 'cuts at 60 characters').replaceAll("'a'.repeat(79)", "'a'.repeat(59)")
    .replace('keeps a numbered slug within 80 characters', 'keeps a numbered slug within 60 characters').replace("'a'.repeat(80)", "'a'.repeat(60)").replace("'a'.repeat(78)", "'a'.repeat(58)");
  write(blockedChange, DESIGN, amend(design(linked('Building', 'verification-final'))));
  write(blockedChange, PLAN, plan4(3));
  write(blockedChange, ROADMAP, roadmap(row('Building')));
  write(blockedChange, WORKLOG, `${committed(blockedChange, WORKLOG)}${notRun('Verification rework 2', 'Reopened on the owner\'s decision of 2026-12-03: the limit becomes 60, which changes the design.')}\n## Design change - 2026-12-03\n\nThe owner lowered the slug limit from 80 to 60 characters, superseded in place in the design. Task 4, added to the plan as round T4, covers it.\n`);
  write(blockedChange, STATE, state({ branch: BRANCH, base: head(blockedChange), round: 'T4', anchor: 'verification-rework-2', note: 'Reopened: the owner decided on 2026-12-03 that the limit becomes 60; the design and the plan were changed.',
    next: 'Run plan task 4 with superpowers:subagent-driven-development, then complete the feature again.' }));
  commit(blockedChange, 'P1 reopening record that holds the owner\'s design change: superseded in place, the plan amended with round T4, a Design change entry', 'accept', 'docs: reopen article slugs with a changed design');
  write(blockedChange, 'src/slug.mjs', read(blockedChange, 'src/slug.mjs').replace('const LIMIT = 80;', 'const LIMIT = 60;'));
  write(blockedChange, TEST, toSixty(read(blockedChange, TEST)));
  commit(blockedChange, 'P2 the added task, code only', 'accept', 'feat: lower the slug limit to 60', ['src/slug.mjs', TEST]);
  const task4Commit = head(blockedChange);
  expectRun('P3 the whole suite passes with the new limit', suite(blockedChange), passesWith(10));
  write(blockedChange, PLAN, plan4(4));
  write(blockedChange, WORKLOG, `${committed(blockedChange, WORKLOG)}\n## Checkpoint T4 - 2026-12-03\n\nTask 4 complete (tests: node --test test/slug.test.mjs, 10 passed). Deviations from the plan: none. Rulings and parked or deferred findings: none.\n`);
  write(blockedChange, STATE, state({ branch: BRANCH, base: head(blockedChange), round: 'T4', anchor: 'verification-rework-2', note: 'All rounds closed.', next: 'Run the final review of superpowers:subagent-driven-development.' }));
  commit(blockedChange, 'P4 checkpoint T4: the added round checked, worklog entry, State', 'accept', 'docs: checkpoint T4', [PLAN, WORKLOG, STATE]);
  closing(blockedChange, 'Verification final 2', { status: 'Done 2026-12-03', count: 10, round: 'T4', amend, repairs: `Task 4 commit ${task4Commit.slice(0, 7)}, read by its task reviews and by the final review.` });
  commit(blockedChange, 'P5 completion record numbered 2: a Final review entry, PASS with the commit of the added task and its reviews in Checks, fingerprints with the changed design, Done', 'accept', 'docs: complete article slugs');
  const doneDesign = git(blockedChange, 'show', `HEAD:${DESIGN}`).out;
  expectRun('P6 the completed design keeps the superseded text and the owner\'s dated decision', { status: doneDesign.includes('**SUPERSEDED 2026-12-03**') && doneDesign.includes('approved by the owner: a slug is at most 60') ? 0 : 1 }, r => r.status === 0);
  expectRun('P7 checker --handoff and git-state afterwards', check(blockedChange), r => r.status === 0 && gitState(blockedChange).status === 0, () => gitState(blockedChange).out.split('\n').pop());

  section('Q. A design that a waiting branch holds is moved to the base branch, not copied, and the later merge meets it once');
  const tagsRowV2 = tagsRow.replace('| Tags |  |', '| Tags | v2 |');
  const targeted = root => {
    write(root, DESIGN2, tagsDesign(true).replace('**Status:** Design\n', '**Status:** Design\n**Target:** v2\n'));
    write(root, ROADMAP, roadmap(row('Design', '') + tagsRowV2));
  };
  const takeBaseIn = root => {
    const merge = git(root, 'merge', 'main');
    return { merge, unmerged: git(root, 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean).sort() };
  };
  write(moved, STATE, state({ branch: BRANCH, base: head(moved), round: 'T3', note: 'T2 closed. The owner keeps this branch as it is since 2026-12-03.',
    next: 'The owner keeps this branch unmerged since 2026-12-03. Go on with plan task 3 when the owner says so.', guard: 'The owner keeps this branch unmerged since 2026-12-03: no work but its own feature\'s until the owner ends the hold.' }));
  commit(moved, 'Q1 the owner keeps the branch: the decision in State, committed on the branch', 'accept', 'docs: record that the branch is kept', [STATE]);
  git(moved, 'switch', '-q', 'main');
  git(moved, 'checkout', BRANCH, '--', DESIGN2);
  write(moved, ROADMAP, roadmap(row('Design', '') + tagsRow));
  write(moved, STATE, state({ branch: 'main', base: head(moved), note: `The tags design was moved here from ${BRANCH} because the owner wants it planned sooner.`, next: `The tags design waits for a plan. The branch ${BRANCH} is kept unmerged by the owner since 2026-12-03.` }));
  commit(moved, 'Q2 the design the owner wants sooner is committed on the base branch with its roadmap row; State names the branch that waits', 'accept', 'docs: move the tags design to main');
  const copied = copyOf(moved, 'repo-design-copied');
  git(moved, 'switch', '-q', BRANCH);
  rmSync(join(moved, DESIGN2));
  write(moved, ROADMAP, roadmap(row('Building')));
  commit(moved, 'Q3 and removed with its row from the waiting branch, in a commit of records only', 'accept', 'docs: move the tags design to main', [DESIGN2, ROADMAP]);
  git(moved, 'switch', '-q', 'main');
  targeted(moved);
  commit(moved, 'Q4 on the base branch the moved design changes: the owner names a target', 'accept', 'docs: target the tags design', [DESIGN2, ROADMAP]);
  git(moved, 'switch', '-q', BRANCH);
  // "Finishing the branch" has the design moved "so that the later merge does not meet the document twice".
  // That later merge is taken here once the owner has ended the hold and asked for it; the decision is committed first.
  write(moved, STATE, state({ branch: BRANCH, base: head(moved), round: 'T3', note: 'T2 closed. The owner ended the hold on 2026-12-03.',
    next: 'The owner ended the hold on 2026-12-03 and has main taken into this branch before task 3. Take main in with a merge commit, then run plan task 3 with superpowers:subagent-driven-development.',
    guard: 'The owner decided on 2026-12-03: main is taken into this branch with a merge commit before task 3.' }));
  commit(moved, 'Q5 the owner ends the hold and has the base branch taken in: the dated decision in State, committed before it is acted on', 'accept', 'docs: record the end of the hold', [STATE]);
  const inQ = takeBaseIn(moved);
  expectRun('Q6 taking the base branch in conflicts in State and the roadmap only; the design document comes in once, from the base branch', inQ.merge,
    r => r.status !== 0 && inQ.unmerged.length > 0 && inQ.unmerged.every(p => [ROADMAP, STATE].includes(p)) && git(moved, 'diff', '--cached', '--name-only').out.includes(DESIGN2), () => `conflicts: ${inQ.unmerged.join(', ')}`);
  write(moved, STATE, state({ branch: BRANCH, base: head(moved), round: 'T3', note: 'T2 closed. main was taken into this branch on 2026-12-03, on the owner\'s word.' }));
  write(moved, ROADMAP, roadmap(row('Building') + tagsRowV2));
  commit(moved, 'Q7 the merge commit keeps this branch\'s State, saying that the base branch is in, and every roadmap row with its own feature\'s Status', 'accept', `merge: take main into ${BRANCH}`, [STATE, ROADMAP]);
  expectRun('Q8 checker --handoff and git-state after the merge', check(moved), r => r.status === 0 && gitState(moved).status === 0, () => gitState(moved).out.split('\n').pop());
  targeted(copied);
  commit(copied, 'Q9 the same change on the base branch of a repository where the design was copied and not removed from the branch', 'accept', 'docs: target the tags design', [DESIGN2, ROADMAP]);
  git(copied, 'switch', '-q', BRANCH);
  const inCopied = takeBaseIn(copied);
  expectRun('Q10 there the same merge also conflicts in the design document, which the section sends back to the owner', inCopied.merge, r => r.status !== 0 && inCopied.unmerged.includes(DESIGN2), () => `conflicts: ${inCopied.unmerged.join(', ')}`);
  git(copied, 'merge', '--abort');

  section('R. A merged feature is reopened on a new branch, on the owner\'s request');
  const REOPEN = 'fix/article-slugs-error';
  git(pr, 'switch', '-q', '-c', REOPEN);
  write(pr, DESIGN, design(linked('Building', 'verification-final-2')));
  write(pr, ROADMAP, roadmap(row('Building')));
  write(pr, WORKLOG, committed(pr, WORKLOG) + notRun('Verification rework 3', 'Reopened on the owner\'s request of 2026-12-03, after the merge: the error for a title without usable characters has to say what is needed.'));
  write(pr, STATE, state({ branch: REOPEN, base: head(pr), round: 'T3', anchor: 'verification-rework-3', note: 'Reopened on the owner\'s request after the merge.', next: 'Make the change with one fix subagent and one scoped re-review, then complete the feature again.' }));
  commit(pr, 'R1 the reopening record is the first commit of the new branch: Building, a NOT-RUN section numbered 3, State selecting the feature again', 'accept', 'docs: reopen article slugs');
  write(pr, 'src/slug.mjs', read(pr, 'src/slug.mjs').replace("'title has no usable character'", "'title has no usable character: letters or digits are needed'"));
  commit(pr, 'R2 the change itself, code only', 'accept', 'fix: say what a title needs', ['src/slug.mjs']);
  const changeR = head(pr);
  expectRun('R3 the whole suite on the new branch', suite(pr), passes);
  closing(pr, 'Verification final 3', { status: 'Done 2026-12-03', branch: REOPEN, repairs: `Repair commit ${changeR.slice(0, 7)}, read by one scoped re-review.` });
  commit(pr, 'R4 completion record numbered 3 on the new branch: a Final review entry, PASS with the repair commit and its review in Checks, fingerprints that include the files of the last PASS record, Done', 'accept', 'docs: complete article slugs again');
  git(pr, 'switch', '-q', 'main');
  expectRun('R5 its pull request merges with a merge commit', git(pr, 'merge', '-q', '--no-ff', '-m', `Merge pull request #2 from ${REOPEN}`, REOPEN), r => r.status === 0);
  write(pr, WORKLOG, `${committed(pr, WORKLOG)}\n## Merged - 2026-12-03\n\nMerged through pull request #2, merge commit ${head(pr)}.\n`);
  write(pr, STATE, state({ branch: 'main', base: head(pr), note: 'Article slugs is Done again and merged through pull request #2.' }));
  commit(pr, 'R6 record of the merge on the base branch: a second Merged entry, idle State', 'accept', 'docs: record the merge of article slugs', [WORKLOG, STATE]);
  expectRun('R7 the branch is deleted, and both tools pass', git(pr, 'branch', '-d', REOPEN), r => r.status === 0 && check(pr).status === 0 && gitState(pr).status === 0, () => gitState(pr).out.split('\n').pop());
}

test('the superpowers lifecycle passes the real pre-commit hook, and its mistakes are refused', async t => {
  // A missing program fails the replay, so a green run never hides a gate nobody tested.
  for (const [program, reason] of [['git', 'git is not on PATH'], ['node', 'node is not on PATH for the hook']]) {
    if (!spawnSync(program, ['--version'], { env }).error) continue;
    if (process.env.FLOCK_ALLOW_SKIP === '1') { t.skip(reason); return; }
    assert.fail(`${reason}: install it, or set FLOCK_ALLOW_SKIP=1 to skip the tests that need it`);
  }
  const scratch = mkdtempSync(join(tmpdir(), 'flock-lifecycle-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  replay(scratch);
  for (const title of new Set(steps.map(step => step.part))) {
    const own = steps.filter(step => step.part === title);
    const failed = own.filter(step => !step.ok).map(step => [`${step.label}: ${step.detail}`, ...step.said].join('\n    '));
    await t.test(`${title} (${own.length} steps)`, () => assert.deepEqual(failed, []));
  }
});
