import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, symlinkSync, existsSync, chmodSync, rmdirSync, unlinkSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { check, exitCode, selfTestFiles } from './check.mjs';
import { compare } from './git-state.mjs';
import { heading, section, labels, links, plain, tables, rounds, statusLabel, vocabulary, datedVocabulary, anchorSection, unclosed } from './lib/markdown.mjs';
import { localRef, locationTest } from './lib/files.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const map = '| Type | Where | Answers |\n|---|---|---|\n| feature | docs/feature/ | What? |\n| blueprint | docs/blueprint/ | How? |\n| worklog | docs/worklog/ | History? |\n| index | docs/ROADMAP.md | Where? |\n| state | docs/STATE.md | Resume? |';
const flock = `# FLOCK.md\n\n> flock: 0.3 | profile: flow\n\n## Docs Map\n\n${map}\n\n## Index\n\n[Roadmap](docs/ROADMAP.md)\n\n## Status Labels\n\n\`Design\` | \`Building\` | \`Review\` | \`Blocked\` | \`Done <date>\` | \`Parked\`\n\n## Handoff\n\n**State:** [State](docs/STATE.md)\n**Done labels:** \`Done\`\n`;
const code = 'export const parse = value => value.trim();\n';
const digest = createHash('sha256').update(code).digest('hex');
function fixture(t, initial = true) {
  const root = mkdtempSync(join(tmpdir(), 'flock-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (p, value) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), value); };
  const edit = (p, a, b) => write(p, readFileSync(join(root, p), 'utf8').replace(a, b));
  if (initial) write('FLOCK.md', flock);
  return { root, write, edit, run: opts => check(root, opts) };
}
function active(t) {
  const f = fixture(t);
  f.write('src/import.mjs', code);
  f.write('docs/feature/IMPORT.md', '# Import\n\n**Handoff:** v1\n**Status:** Building\n**Target:** v1\n**Blueprint:** [Plan](../blueprint/IMPORT.md)\n**Worklog:** [Log](../worklog/IMPORT.md)\n\n## Goal\nReject duplicate rows.\n');
  f.write('docs/blueprint/IMPORT.md', '# Plan\n\n**Feature:** [Import](../feature/IMPORT.md)\n\n## Rounds\n- [x] B1 - parser\n- [ ] B2 - validation\n\n## Definition of Done\n- [ ] unrelated checklist\n');
  f.write('docs/worklog/IMPORT.md', `# Log\n\n**Feature:** [Import](../feature/IMPORT.md)\n\n## Verification B2\n\n**Result:** FAIL\n**Checks:** node --test import.test.mjs; duplicate rows still accepted.\n**Checked:** 2026-09-10T01:00:00Z\n**Code ref:** working-tree\n**Acceptance:** PENDING\n\n| File | SHA256 |\n|---|---|\n| [Parser](../../src/import.mjs) | ${digest} |\n`);
  f.write('docs/ROADMAP.md', '# Roadmap\n\n| Item | Target | Status | Docs |\n|---|---|---|---|\n| Import | v1 | Building | [Import](feature/IMPORT.md) |\n');
  f.write('docs/STATE.md', '# Current work\n\n**Feature:** [Import](feature/IMPORT.md)\n**Blueprint:** [Plan](blueprint/IMPORT.md)\n**Worklog:** [Log](worklog/IMPORT.md)\n**Round:** B2\n**Updated:** 2026-09-10T01:05:00Z\n**Branch:** main\n**Base commit:** not-a-git-repo\n**Code ref:** working-tree\n**Workspace:** same-worktree\n**Verification:** [Latest](worklog/IMPORT.md#verification-b2)\n\n## Checkpoint\nB1 closed; B2 duplicate validation remains broken.\n\n## Next action\nReject duplicates in src/import.mjs, then rerun the import test.\n\n## Working tree\nsrc/import.mjs has the unfinished B2 change.\n\n## Blockers\nKnown duplicate validation failure; no external blockers.\n\n## Guardrails\nNever silently drop duplicate rows; preserve existing edits.\n');
  return f;
}
function done(t) {
  const f = active(t);
  f.edit('docs/feature/IMPORT.md', '**Status:** Building', '**Status:** Done 2026-09-10\n**Evidence:** [Checked](../worklog/IMPORT.md#verification-b2)');
  f.edit('docs/ROADMAP.md', '| Building |', '| Done 2026-09-10 |');
  f.edit('docs/blueprint/IMPORT.md', '[ ] B2', '[x] B2');
  f.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  f.edit('docs/worklog/IMPORT.md', '**Acceptance:** PENDING', '**Acceptance:** PASS');
  return f;
}
// A disposable copy of a worked example, so a test can change its documents.
function exampleCopy(t, name) {
  const f = fixture(t, false), from = resolve(here, '../examples', name);
  const copy = dir => {
    for (const entry of readdirSync(join(from, dir), { withFileTypes: true })) {
      const path = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) copy(path); else f.write(path, readFileSync(join(from, path)));
    }
  };
  copy('');
  return { ...f, read: p => readFileSync(join(f.root, p), 'utf8') };
}
const governsAll = f => f.edit('FLOCK.md', '**Done labels:** `Done`', '**Done labels:** `Done`\n**Governs:** all');
const includes = (list, word) => list.some(s => s.includes(word));
// A test that needs a program this machine lacks fails, so a green run never
// hides a gate nobody tested. FLOCK_ALLOW_SKIP=1 skips such tests instead.
const unavailable = (t, reason) => {
  if (process.env.FLOCK_ALLOW_SKIP === '1') t.skip(reason);
  else assert.fail(`${reason}: install it, or set FLOCK_ALLOW_SKIP=1 to skip the tests that need it`);
};
const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
const cli = args => spawnSync(process.execPath, [join(here, 'check.mjs'), ...args], { encoding: 'utf8', env });

test('missing FLOCK is a MUST violation', t => { const f = fixture(t, false); assert.equal(exitCode(f.run()), 1); });
test('prose-only Docs Map fails the required table', t => { const f = fixture(t); f.write('FLOCK.md', '# FLOCK.md\n## Docs Map\nNothing here.'); assert.equal(f.run().must.length, 1); });
test('two-column map does not conform', t => { const f = fixture(t); f.write('FLOCK.md', '# FLOCK.md\n## Docs Map\n| Type | Where |\n|---|---|\n| feature | docs/feature |'); assert.equal(exitCode(f.run()), 1); });
test('map in a fence is not a map', t => { const f = fixture(t); f.write('FLOCK.md', `# Example\n\`\`\`md\n## Docs Map\n${map}\n\`\`\``); assert.equal(exitCode(f.run()), 1); });
test('fresh flow adoption with planned directories remains valid', t => { const f = fixture(t); assert.equal(exitCode(f.run()), 0); assert(includes(f.run().warnings, 'does not exist yet')); });
test('fresh minimal core remains valid without index', t => { const f = fixture(t); f.write('FLOCK.md', '# FLOCK.md\n> flock: 0.1 | profile: core\n## Docs Map\n| Type | Where | Answers |\n|---|---|---|\n| notes | docs/ | Why? |'); assert.equal(exitCode(f.run()), 0); });
test('annotated missing Where is SHOULD warning, not MUST', t => { const f = fixture(t); f.edit('FLOCK.md', 'docs/feature/', 'docs/feature/ (20 files)'); assert.equal(f.run().must.length, 0); assert(includes(f.run().warnings, 'does not exist yet')); });
test('missing legitimate path with spaces is not a MUST', t => { const f = fixture(t); f.edit('FLOCK.md', 'docs/feature/', 'docs/design notes/'); assert.equal(exitCode(f.run()), 0); });
test('unknown spec version is readable', t => { const f = fixture(t); f.edit('FLOCK.md', 'flock: 0.3', 'flock: 9.7'); assert.equal(exitCode(f.run()), 0); assert(includes(f.run().warnings, 'Unknown spec version')); });
test('unknown labels are preserved and ignored', t => { const f = active(t); f.edit('docs/feature/IMPORT.md', '**Target:** v1', '**Target:** v1\n**Owner nickname:** custom'); assert.equal(exitCode(f.run()), 0); });
test('one-round progress excludes DoD checklist', t => { const r = active(t).run(); assert.equal(r.metrics.roundsDone, 1); assert.equal(r.metrics.roundsTotal, 2); });
test('backlink MUST is enforced even with passing document counts', t => { const f = active(t); f.edit('docs/blueprint/IMPORT.md', '[Import](../feature/IMPORT.md)', 'absent'); assert(includes(f.run().must, 'must link')); });
test('prose backlink satisfies base spec, label is only SHOULD', t => { const f = active(t); f.edit('docs/blueprint/IMPORT.md', '**Feature:**', 'Related feature:'); assert.equal(f.run().must.length, 0); });
test('unreachable mapped worklog still needs a feature backlink', t => { const f = active(t); f.write('docs/worklog/ORPHAN.md', '# Orphan\nNo links.'); assert(includes(f.run().must, 'ORPHAN')); });
test('house blueprint label is not inferred from filename', t => { const f = active(t); f.edit('docs/feature/IMPORT.md', '**Blueprint:**', '**Implementation plan:**'); assert.equal(f.run().metrics.blueprintLinks, 0); });
test('out-of-repo index is not replaced with a default', t => { const f = fixture(t); f.edit('FLOCK.md', '[Roadmap](docs/ROADMAP.md)', '[Roadmap](../elsewhere/ROADMAP.md)'); const r = f.run(); assert.equal(exitCode(r), 0); assert(includes(r.warnings, 'outside the repository')); assert(includes(r.lines, 'Index: undeclared')); });
test('multiple index locations warn rather than silently dropping one', t => { const f = fixture(t); f.edit('FLOCK.md', '| index | docs/ROADMAP.md | Where? |', '| index | docs/ROADMAP.md | Where? |\n| index | docs/OTHER.md | Other |'); f.write('docs/OTHER.md', '# Other\n'); assert(includes(f.run().warnings, 'multiple index')); });
test('index row linking a directory is a warning, not an incomplete scan', t => { const f = active(t); f.edit('docs/ROADMAP.md', '[Import](feature/IMPORT.md)', '[Folder](feature/)'); const r = f.run(); assert.equal(r.errors.length, 0); assert(includes(r.warnings, 'broken or unsafe Docs link')); });
test('remote link in an index Docs cell is neither followed nor broken', t => { const f = active(t); f.edit('docs/ROADMAP.md', '[Import](feature/IMPORT.md)', '[Import](feature/IMPORT.md) [PR](https://example.com/pull/1)'); const r = f.run({ handoff: true }); assert.equal(exitCode(r), 0); assert.equal(includes(r.warnings, 'broken or unsafe'), false); });
test('non-http scheme in an index Docs cell is still an unsafe link', t => { const f = active(t); f.edit('docs/ROADMAP.md', '[Import](feature/IMPORT.md)', '[Import](feature/IMPORT.md) [Local](file:///etc/passwd)'); assert(includes(f.run().warnings, 'broken or unsafe Docs link')); });
test('glob * discovers files rather than a fake directory', t => { const f = active(t); f.edit('FLOCK.md', 'docs/feature/', 'docs/feature/*.md'); assert.equal(f.run().metrics.features, 1); });
test('glob ** includes root and nested docs', t => { const f = active(t); f.edit('FLOCK.md', 'docs/feature/', 'docs/feature/**/*.md'); f.write('docs/feature/nested/OTHER.md', '# Other\n**Status:** Design'); assert.equal(f.run().metrics.features, 2); });
test('directory scans recurse and resolve links from each file', t => { const f = active(t); f.write('docs/feature/nested/OTHER.md', '# Other\n**Blueprint:** [Plan](../../blueprint/IMPORT.md)'); assert.equal(f.run().metrics.blueprintLinks, 2); });
test('unsupported glob is explicit incomplete error', t => { const f = fixture(t); f.edit('FLOCK.md', 'docs/feature/', 'docs/feature/{a,b}/*.md'); assert.equal(exitCode(f.run()), 2); });
test('500 is no longer a silent ceiling', t => { const f = fixture(t); for (let i = 0; i < 501; i++) f.write(`docs/feature/${i}.md`, '# Small'); assert.equal(f.run().metrics.features, 501); });
test('scan limit produces incomplete exit, never silent truncation', t => { const f = active(t); f.write('docs/feature/TWO.md', '# Two'); assert.equal(exitCode(f.run({ limits: { maxFiles: 1 } })), 2); });
test('oversize document produces incomplete exit', t => { assert.equal(exitCode(active(t).run({ limits: { maxBytes: 20 } })), 2); });
test('symlink outside repo is never read', t => { const f = fixture(t); const outside = fixture(t, false); outside.write('secret.md', '# Secret\n**Status:** Done'); mkdirSync(join(f.root, 'docs/feature'), { recursive: true }); try { symlinkSync(join(outside.root, 'secret.md'), join(f.root, 'docs/feature/secret.md')); } catch (e) { if (['EPERM', 'EACCES'].includes(e.code)) { t.skip('symlink permission unavailable'); return; } throw e; } const r = f.run(); assert.equal(exitCode(r), 2); assert.equal(r.metrics.features, 0); assert(includes(r.errors, 'Symlink not followed')); });
test('a directory link outside the repository is never followed, found by a scan or named in a path', t => {
  // A junction needs no privilege on Windows; elsewhere the same call makes a directory symlink.
  const f = fixture(t), outside = fixture(t, false); outside.write('inner/secret.md', '# Secret\n**Status:** Done');
  mkdirSync(join(f.root, 'docs/feature'), { recursive: true }); symlinkSync(outside.root, join(f.root, 'docs/feature/linked'), 'junction');
  const scanned = f.run(); assert.equal(exitCode(scanned), 2); assert.equal(scanned.metrics.features, 0); assert(includes(scanned.errors, 'Symlink not followed: docs/feature/linked'), JSON.stringify(scanned.errors));
  f.edit('FLOCK.md', '| feature | docs/feature/ |', '| feature | docs/feature/linked/inner/ |');
  const named = f.run(); assert.equal(exitCode(named), 2); assert.equal(named.metrics.features, 0); assert(includes(named.errors, 'Symlink not followed: docs/feature/linked/inner'), JSON.stringify(named.errors));
});
test('the Git directory is not read through its short name either', t => {
  const f = active(t); f.write('docs/feature/.git/planted.md', '# Planted\n\n**Status:** Bogus\n');
  if (!existsSync(join(f.root, 'docs/feature/GIT~1'))) { t.skip('this volume keeps no short names'); return; }
  f.edit('FLOCK.md', '| feature | docs/feature/ | What? |', '| feature | docs/feature/ | What? |\n| feature | docs/feature/GIT~1/ | What? |');
  const r = f.run(); assert.equal(exitCode(r), 2); assert(includes(r.errors, 'docs/feature/GIT~1 is .git under another name'), JSON.stringify(r.errors));
  assert.equal(includes([...r.warnings, ...r.must], 'planted.md'), false);
});
test('scan bounds and glob rules are enforced, never silently relaxed', t => {
  const f = active(t);
  for (const limits of [{ maxDepth: 0 }, { maxEntries: 1 }]) { const r = f.run({ limits }); assert.equal(exitCode(r), 2, JSON.stringify(limits)); assert(includes(r.errors, 'Scan incomplete (depth/entry limit): docs/feature'), JSON.stringify(r.errors)); }
  f.edit('FLOCK.md', '| feature | docs/feature/ |', '| feature | docs/feat**/*.md |');
  const r = f.run(); assert.equal(exitCode(r), 2); assert(includes(r.errors, '** must be a complete path segment'), JSON.stringify(r.errors));
});
test('a Docs Map location covers its own folder only, and Markdown in any letter case', () => {
  const folder = locationTest('docs/feature');
  assert.deepEqual(['docs/feature/A.md', 'docs/feature/deep/B.MD', 'docs/feature', 'docs/feature-flags.md', 'docs/featureX/A.md', 'docs/feature/run.sh', 'docs/feature/.git/A.md'].map(folder), [true, true, false, false, false, false, false]);
  assert.deepEqual(['docs/worklog/A.md', 'docs/worklog/deep/A.md', 'docs/work.md'].map(locationTest('docs/work*/*.md')), [true, false, false]);
});
test('a fingerprint written as text names the file as it is, and only a link is decoded', t => {
  const source = 'class A {}\n', hash = createHash('sha256').update(source).digest('hex');
  for (const [file, cell] of [['src/c#/a.cs', '../../src/c#/a.cs'], ['src/c#/a.cs', '`../../src/c#/a.cs`'], ['src/100%/a.cs', '../../src/100%/a.cs'], ['src/c#/a.cs', '[a.cs](../../src/c%23/a.cs)'], ['src/c%23/a.cs', '../../src/c%23/a.cs']]) {
    const f = active(t); f.write(file, source);
    f.edit('docs/worklog/IMPORT.md', `| [Parser](../../src/import.mjs) | ${digest} |`, `| ${cell} | ${hash} |`); f.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
    assert.deepEqual(f.run({ handoff: true }).handoff.issues, [], cell);
  }
});
test('symlink FLOCK is rejected before reading', t => { const f = fixture(t, false); const o = fixture(t); try { symlinkSync(join(o.root, 'FLOCK.md'), join(f.root, 'FLOCK.md')); } catch (e) { if (['EPERM', 'EACCES'].includes(e.code)) { t.skip('symlink permission unavailable'); return; } throw e; } assert.equal(exitCode(f.run()), 2); });
test('unsafe and percent-encoded paths are rejected', () => { for (const p of ['../../outside.md', '%2Fetc/passwd', '%2e%2e/%2e%2e/secret', 'C:/secret', 'https://host/file', '%00bad', '..%5c..%5csecret', 'file:stream']) assert.equal(localRef('docs/A.md', p), undefined); });
test('the repository root is no location, with or without a closing slash', t => {
  for (const p of ['.', './', 'docs/../']) assert.equal(localRef('FLOCK.md', p), undefined, p);
  const f = fixture(t);
  f.edit('FLOCK.md', '| index | docs/ROADMAP.md |', '| notes | ./ | Why? |\n| index | docs/ROADMAP.md |');
  const r = f.run();
  assert.deepEqual(r.errors, []);
  assert(includes(r.warnings, 'outside the repository or invalid path; not followed: ./'));
});
test('legitimate parent-relative link stays within repo', () => { assert.equal(localRef('docs/feature/A.md', '../blueprint/A.md').path, 'docs/blueprint/A.md'); });
test('code fence and comment labels never count', () => { assert.deepEqual(labels('# Title\n```md\n**Status:** Done\n```\n<!--\n**Status:** Done\n-->\n**Status:** Building').values, { Status: 'Building' }); });
test('malformed fence close does not expose example metadata', () => { assert.deepEqual(labels('# Title\n```md\n```not-a-close\n**Status:** Done\n```').values, {}); });
test('indented example labels never count', () => { assert.deepEqual(labels('# Title\n    **Status:** Done').values, {}); });
test('a task item nested four columns or a tab deep is a round, and code under a list item is not', t => {
  assert.deepEqual(rounds('## Rounds\n- [x] B1 a\n    - [ ] B2 b\n\t- [ ] B3 c\n- Phase\n    1. [x] B4 d').map(r => r.id), ['B1', 'B2', 'B3', 'B4']);
  // A blank line between the items changes nothing: the nested item still belongs to the item above it.
  assert.deepEqual(rounds('## Rounds\n- [x] B1 a\n\n    - [ ] B2 b\n\n\t- [ ] B3 c\n\n- Phase\n\n    1. [x] B4 d').map(r => r.id), ['B1', 'B2', 'B3', 'B4']);
  // A line deeper than an item's content only continues its text; unindented text leaves the list open; a rule ends it.
  assert.deepEqual(rounds('## Rounds\n- [x] B1 a wrapped title\n      - [ ] X continues the title\nSteps:\n    - [ ] B2 nested under B1\n- - -\n    - [ ] Y example').map(r => r.id), ['B1', 'B2']);
  assert.deepEqual(rounds('## Rounds\n\nSteps:\n    - [ ] X continues the paragraph\n- [x] B1 a\n---\n    - [ ] Y example\n\n-\n      - [ ] Z example').map(r => r.id), ['B1']);
  // Outside a list, and eight columns deep under an item after a blank line, the same text is an example.
  assert.deepEqual(rounds('## Rounds\n\n    - [ ] X example\n\n- [x] B1 a\n\n        - [ ] Y example'), [{ done: true, title: 'B1 a', id: 'B1' }]);
  assert.deepEqual(rounds('## Rounds\n- [x] B1 a\n    ```md\n    - [ ] X example\n    ```\n- [x] B2 b').map(r => r.id), ['B1', 'B2']);
  for (const indent of ['    ', '\t', '  ']) {
    const f = done(t); f.edit('docs/blueprint/IMPORT.md', '- [x] B2 - validation', `- [x] B2 - validation\n${indent}- [ ] B3 - reporting`);
    assert(includes(f.run({ handoff: true }).handoff.issues, 'fully checked Rounds'), JSON.stringify(indent));
  }
});
test('the reader follows the documented block rules line by line', () => {
  const ids = text => rounds(text).map(r => r.id);
  // A blank line, a heading or a rule ends the lists above a shallower line; a tab reaches the next multiple of four.
  assert.deepEqual(ids('## Rounds\n- [x] B1 a\n\nNotes for the reader:\n\n    - [ ] X indented example\n'), ['B1']);
  assert.deepEqual(ids('# Plan\n- item\n## Rounds\n    - [ ] X indented example\n- [x] B1 a\n'), ['B1']);
  assert.deepEqual(ids('## Rounds\n- [x] B1 a\n  \t- [ ] B2 nested a tab deep\n'), ['B1', 'B2']);
  // Five spaces after a marker make the item's content start one column after it, and the rest code.
  assert.deepEqual(ids('## Rounds\n-     code after five spaces\n      - [ ] B1 nested\n'), []);
  // A comment line is neither text nor a blank line: it changes nothing around it.
  assert.deepEqual(ids('## Rounds\n- [x] B1 a\n<!-- note -->\nSteps:\n    - [ ] B2 nested\n'), ['B1', 'B2']);
  // A thematic break inside a list item is measured from the item's content, so it starts no item.
  assert.deepEqual(ids('## Rounds\n- [x] T1 - a\n- [x] T2 - b\n    - - -\n      - [ ] T9 - code under T2\n- [x] T3 - c\n'), ['T1', 'T2', 'T3']);
  // Four columns past the item's content it is no break: it continues the text and leaves the nested item open.
  assert.deepEqual(ids('## Rounds\n- [x] T1 - a\n  -    notes\n      ***\n       - [ ] T3 - c\n'), ['T1', 'T3']);
  // Backticks in an info string make no fence; a fence closes only on its own character, at least as long.
  assert.deepEqual(labels('# T\n```js `x` ```\n**Status:** Building\n').values, { Status: 'Building' });
  assert.deepEqual(labels('# T\n````md\n```\n**Status:** Done\n````\n**Status:** Building\n').values, { Status: 'Building' });
  assert.deepEqual(labels('# T\n```md\n~~~\n**Status:** Done\n```\n**Status:** Building\n').values, { Status: 'Building' });
  // A code span closes on a run of the same length only, so a comment marker inside it stays text.
  assert.deepEqual(labels('**A:** `a``` <!-- b` tail -->\n**B:** shown').values, { A: '`a``` <!-- b` tail -->', B: 'shown' });
});
test('a comment marker that opens no comment hides nothing, and an unclosed comment or fence is reported', t => {
  const ids = text => rounds(text).map(r => r.id);
  const open = ['- [x] T1 - a', '- [x] T2 - b', ''];
  // In indented code, after text on a line that does not close it, and as the empty comment `<!-->`.
  for (const line of ['A note is written like this:\n\n    <!-- note', 'Notes use the <!-- marker in HTML.', '<!-->', '<!--->']) {
    assert.deepEqual(ids(`## Rounds\n${open.join('\n')}\n${line}\n\n- [ ] T3 - c\n`), ['T1', 'T2', 'T3'], line);
  }
  assert.equal(labels('**A:** a <!-- b --> c <!-- d\n**B:** shown').values.A, 'a  c <!-- d');
  assert.deepEqual(unclosed('# T\n<!-- a\n-->\n```md\nx\n```\nText <!-- d\n'), 0);
  assert.equal(unclosed('# T\n\n<!-- a note\n- [ ] B3 hidden\n'), 3);
  assert.equal(unclosed('# T\n- [ ] B1\n  ```md\n  - [ ] B2\n'), 3);
  const f = done(t); f.edit('docs/blueprint/IMPORT.md', '- [x] B2 - validation', '- [x] B2 - validation\n\n<!-- later\n- [ ] B3 - reporting');
  const r = f.run({ handoff: true });
  assert(includes(r.warnings, 'docs/blueprint/IMPORT.md: line 9 opens an HTML comment or a code fence that never closes'), JSON.stringify(r.warnings));
  assert(includes(r.handoff.issues, 'docs/blueprint/IMPORT.md: line 9 opens'), JSON.stringify(r.handoff.issues));
  assert.equal(exitCode(f.run()), 0);
});
test('plain takes a whole code span as it stands and removes emphasis around anything else', () => {
  const cases = [['`Done` 2026-09-10', 'Done 2026-09-10'], ['__', '__'], ['_ wip _', 'wip'], ['`a*b`', 'a*b'], ['`` `x` ``', '`x`'], ['`` _wip_ ``', '_wip_'], ['**`_wip_`**', '_wip_'], ['*2026-09-10T01:05:00Z*', '2026-09-10T01:05:00Z'], ['**Done**', 'Done'], ['_wip_', 'wip']];
  assert.deepEqual(cases.map(([value]) => plain(value)), cases.map(([, expected]) => expected));
});
test('a comment marker inside a code span hides nothing', t => {
  assert.deepEqual(labels('**A:** strip `<!--` markers\n**B:** shown\n<!-- hidden\n**C:** no -->').values, { A: 'strip `<!--` markers', B: 'shown' });
  assert.equal(labels('**A:** `` `<!-- `` and <!-- gone --> kept').values.A, '`` `<!-- `` and  kept');
  const f = done(t); f.edit('docs/blueprint/IMPORT.md', '- [x] B2 - validation', '- [x] B2 - strip `<!--` markers\n- [ ] B3 - reporting');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'fully checked Rounds'));
});
test('file names with # or % are read like any other, and only a link decodes them', t => {
  const f = active(t);
  f.write('docs/worklog/C#-notes.md', '# Notes\n\n**Feature:** [Import](../feature/IMPORT.md)\n'); f.write('docs/worklog/100%.md', '# Notes\n\n**Feature:** [Import](../feature/IMPORT.md)\n'); f.write('docs/feature/diagram#1.png', 'x');
  f.edit('docs/ROADMAP.md', '[Import](feature/IMPORT.md)', '[Import](feature/IMPORT.md) [Notes](worklog/100%25.md) [More](worklog/C%23-notes.md)');
  const r = f.run({ handoff: true }); assert.deepEqual(r.errors, []); assert.deepEqual(r.handoff.issues, []); assert.equal(exitCode(r), 0);
  // A Docs Map location is a link as well: its encoded form names the folder on disk.
  f.write('docs/100%/A.md', '# A\n'); f.edit('FLOCK.md', '| index | docs/ROADMAP.md | Where? |', '| index | docs/ROADMAP.md | Where? |\n| notes | docs/100%25/ | Notes? |');
  const mapped = f.run(); assert.deepEqual(mapped.errors, []); assert.equal(includes(mapped.warnings, 'does not exist yet'), false);
  // A location of a kind that is scanned is decoded once as well, so its folder is read: a worklog there that links no feature is reported.
  f.write('notes/a#/W.md', '# W\n'); f.write('notes/100%/W.md', '# W\n');
  f.edit('FLOCK.md', '| worklog | docs/worklog/ | History? |', '| worklog | docs/worklog/ | History? |\n| worklog | notes/a%23/ | History? |\n| worklog | notes/100%25/ | History? |');
  const scanned = f.run(); assert.deepEqual(scanned.errors, []);
  for (const path of ['notes/a#/W.md', 'notes/100%/W.md']) assert(includes(scanned.must, `${path}: must link`), `${path}: ${scanned.must.join(' | ')}`);
});
test('a fingerprinted file larger than a document is hashed, and a stale one is still reported', t => {
  const f = done(t), big = Buffer.alloc(2097153, 1);
  f.write('src/big.bin', big);
  f.edit('docs/worklog/IMPORT.md', `| [Parser](../../src/import.mjs) | ${digest} |`, `| [Parser](../../src/import.mjs) | ${digest} |\n| [Data](../../src/big.bin) | ${createHash('sha256').update(big).digest('hex')} |`);
  const r = f.run({ handoff: true }); assert.deepEqual(r.errors, []); assert.deepEqual(r.handoff.issues, []); assert.equal(exitCode(r), 0);
  f.write('src/big.bin', Buffer.alloc(2097153, 2));
  assert(includes(f.run({ handoff: true }).handoff.issues, 'stale or missing evidence file: src/big.bin'));
  // A fingerprint that names something no hash can be read from is an incomplete check, not stale evidence.
  f.write('src/big.bin', big); f.edit('docs/worklog/IMPORT.md', '[Data](../../src/big.bin)', '[Data](../../src)');
  const unread = f.run({ handoff: true });
  assert.deepEqual(unread.errors, ['Not a regular file: src']); assert.equal(includes(unread.handoff.issues, 'stale'), false); assert.equal(exitCode(unread), 2);
});
test('a table without outer pipes is a table, and a heading ends it', t => {
  assert.deepEqual(tables('Type | Where | Answers\n---|---|---\nfeature | docs/feature/ | What?\n## Next | part'), [{ header: ['Type', 'Where', 'Answers'], rows: [['feature', 'docs/feature/', 'What?']] }]);
  const f = active(t); f.edit('FLOCK.md', map, map.split('\n').map(row => row.replace(/^\| | \|$/g, '')).join('\n'));
  const r = f.run({ handoff: true }); assert.deepEqual(r.must, []); assert.equal(r.metrics.kinds, 5); assert.equal(exitCode(r), 0);
});
test('an index link to a file larger than the checker reads is checked for existence only', t => {
  const f = active(t); f.write('assets/spec.pdf', Buffer.alloc(2097153));
  f.edit('docs/ROADMAP.md', '[Import](feature/IMPORT.md)', '[Import](feature/IMPORT.md) [Spec](../assets/spec.pdf)');
  const r = f.run({ handoff: true }); assert.deepEqual(r.errors, []); assert.deepEqual(r.handoff.issues, []);
  f.edit('docs/ROADMAP.md', 'spec.pdf', 'absent.pdf'); assert(includes(f.run().warnings, 'broken or unsafe Docs link'));
});
test('a link title is not part of the path', t => {
  assert.deepEqual(links('[a](x.md "title") [b](<y z.md> \'title\') [c](w.md (title)) [d]( v.md )'), ['x.md', 'y z.md', 'w.md', 'v.md']);
  const f = active(t); f.edit('docs/worklog/IMPORT.md', '[Import](../feature/IMPORT.md)', '[Import](../feature/IMPORT.md "the feature")');
  assert.deepEqual(f.run({ handoff: true }).must, []);
});
test('an ordered task list under Rounds is counted', () => {
  assert.deepEqual(rounds('## Rounds\n1. [x] B1 parse\n2) [ ] B2 reject').map(r => [r.id, r.done]), [['B1', true], ['B2', false]]);
});
test('machine values are read without emphasis around them, like the Status', t => {
  const f = active(t);
  f.edit('docs/STATE.md', '**Workspace:** same-worktree', '**Workspace:** `same-worktree`'); f.edit('docs/STATE.md', '**Base commit:** not-a-git-repo', '**Base commit:** `not-a-git-repo`');
  f.edit('docs/STATE.md', '**Updated:** 2026-09-10T01:05:00Z', '**Updated:** *2026-09-10T01:05:00Z*'); f.edit('docs/STATE.md', '**Code ref:** working-tree', '**Code ref:** `working-tree`');
  f.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** `FAIL`'); f.edit('docs/worklog/IMPORT.md', '**Acceptance:** PENDING', '**Acceptance:** **PENDING**');
  f.edit('docs/feature/IMPORT.md', '**Status:** Building', '**Status:** _Building_'); f.edit('docs/feature/IMPORT.md', '**Handoff:** v1', '**Handoff:** `v1`');
  const r = f.run({ handoff: true }); assert.deepEqual(r.handoff.issues, []); assert.deepEqual(r.warnings, active(t).run({ handoff: true }).warnings);
  assert.equal(statusLabel('__in_progress__', ['in_progress']), 'in_progress');
});
test('a closing backslash after a label value is a line break, not part of the value', () => {
  assert.deepEqual(labels('**Status:** Building\\\n**Target:** v1  \n**Path:** a\\\\').values, { Status: 'Building', Target: 'v1', Path: 'a\\\\' });
});
test('the folders that hold no project records are skipped in any letter case', t => {
  for (const p of ['.GIT/notes.md', 'Node_Modules/pkg/README.md', 'docs/.Venv/x.md']) assert.equal(localRef('FLOCK.md', p), undefined, p);
  const f = active(t); f.write('docs/feature/.GIT/planted.md', '# Planted\n\n**Status:** Bogus\n');
  const r = f.run({ handoff: true }); assert.equal(includes([...r.warnings, ...r.must, ...r.handoff.issues], 'planted.md'), false); assert.equal(exitCode(r), 0);
});
test('a file given as the repository is invalid usage, not a missing FLOCK.md', t => {
  const r = cli([join(active(t).root, 'FLOCK.md')]); assert.equal(r.status, 2); assert.match(r.stdout + r.stderr, /Repository is not a directory/);
});
test('CRLF and BOM work', t => { const f = active(t); f.write('FLOCK.md', '\uFEFF' + flock.replaceAll('\n', '\r\n')); assert.equal(exitCode(f.run()), 0); });
test('escaped table pipes do not split cells', () => { assert.equal(tables('| Type | Where | Answers |\n|---|---|---|\n| notes | docs/ | A \\| B |')[0].rows[0].length, 3); });
test('fake index header in fenced example is ignored', t => { const f = active(t); f.write('docs/ROADMAP.md', '```md\n| Item | Status | Docs |\n|---|---|---|\n```'); assert(includes(f.run().lines, 'absent (opt-in)')); });
test('vocabulary comes only from first table column', () => { assert.deepEqual(vocabulary('| Label | Meaning |\n|---|---|\n| `Shipped <date>` | Contains `not a label` |\n\n`also not a label`'), ['Shipped']); });
test('status requires exact label or actual date', () => { assert.equal(statusLabel('DoneWrong', ['Done']), undefined); assert.equal(statusLabel('Done 2026-02-30', ['Done']), undefined); assert.equal(statusLabel('Done 2026-09-10', ['Done']), 'Done'); });
test('custom non-English and underscore status labels work', () => { assert.equal(statusLabel('\u0110ang_lam', ['\u0110ang_lam']), '\u0110ang_lam'); });
test('rounds ignores fenced tasks and ends at same-level heading', () => { const s = '# Rounds\n- [x] B1 done\n## Sub\n- [ ] B2 next\n```md\n- [ ] X\n```\n# Other\n- [ ] Y'; assert.equal(rounds(s).length, 2); });
test('round ID ignores emphasis and trailing punctuation', () => { assert.deepEqual(rounds('## Rounds\n- [ ] B2: reject\n- [x] **B1** - parse\n- [ ] `B3`. more\n- [ ] B4 — last\n- [ ] __B5__ - under\n- [ ] round_6: kept').map(r => r.id), ['B2', 'B1', 'B3', 'B4', 'B5', 'round_6']); });
test('punctuated round title still matches the State Round', t => { const f = active(t); f.edit('docs/blueprint/IMPORT.md', 'B2 - validation', 'B2: validation'); assert.equal(exitCode(f.run({ handoff: true })), 0); });
test('the State Round label is read like a blueprint round ID', t => { const f = active(t); f.edit('docs/STATE.md', '**Round:** B2', '**Round:** **B2**:'); assert.equal(exitCode(f.run({ handoff: true })), 0); f.edit('docs/STATE.md', '**Round:** **B2**:', '**Round:** B9:'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Round must identify')); });
test('round IDs differing only by punctuation are duplicates', t => { const f = active(t); f.edit('docs/blueprint/IMPORT.md', 'B1 - parser', 'B2: parser'); assert(includes(f.run({ handoff: true }).handoff.issues, 'must be unique')); });
test('duplicate headings have deterministic evidence anchors', () => { assert.equal(anchorSection('# Evidence\nold\n# Evidence\nnew', 'evidence-1'), 'new'); });
test('a repeated heading never takes an anchor that another heading owns', () => {
  const log = '## Verification\nfirst\n## Verification 1\nnumbered\n## Verification\nrepeated';
  assert.equal(anchorSection(log, 'verification-1'), 'numbered');
  assert.equal(anchorSection(log, 'verification-2'), 'repeated');
  const late = '## Check\nfirst\n## Check\nrepeated\n## Check 1\nnumbered';
  assert.equal(anchorSection(late, 'check-1'), 'repeated');
  assert.equal(anchorSection(late, 'check-1-1'), 'numbered');
});
test('a heading is read the same at any length, in time that grows with it', () => {
  const name = line => heading(line)?.name;
  assert.equal(name('## Title ##'), 'Title');
  assert.equal(name('   ### Three spaces in'), 'Three spaces in');
  assert.equal(name('# a # #'), 'a #');
  assert.equal(name('# C#'), 'C');
  assert.equal(name('# ###'), '#');
  assert.equal(name('#  '), '');
  for (const line of ['# ', '#', '####### seven', '    # indented code', '#no space', '# two\rlines']) assert.equal(heading(line), null, line);
  const started = Date.now(), gap = ' '.repeat(200000);
  assert.equal(name(`# a${gap}b ##${gap}`), `a${gap}b`);
  assert.equal(labels(`**Checks:** a${gap}b${gap}`).values.Checks, `a${gap}b`);
  assert.equal(rounds(`## Rounds\n${'\n'.repeat(200000)}- [x] B1 - done`).length, 1);
  assert.ok(Date.now() - started < 5000, 'a long line must not take seconds to read');
});
test('scope ends at higher heading', () => { assert.equal(section('## Docs Map\nyes\n# Other\nno', 'Docs Map', 2), 'yes'); });

test('mid-round FAIL can be handed off honestly', t => { const r = active(t).run({ handoff: true }); assert.deepEqual(r.handoff.issues, []); assert.equal(exitCode(r), 0); });
test('handoff does not execute recorded commands', t => { const f = active(t); f.edit('docs/worklog/IMPORT.md', 'node --test import.test.mjs', `touch ${join(f.root, 'MUST_NOT_EXIST')}`); f.run({ handoff: true }); assert.equal(existsSync(join(f.root, 'MUST_NOT_EXIST')), false); });
test('core never requires a STATE file', t => { const f = fixture(t); assert.equal(exitCode(f.run()), 0); assert.equal(exitCode(f.run({ handoff: true })), 1); });
test('idle STATE explicitly allows no active feature', t => { const f = active(t); f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none'); assert.equal(exitCode(f.run({ handoff: true })), 0); });
test('idle marker is case-insensitive', t => { const f = active(t); f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** None'); assert.equal(exitCode(f.run({ handoff: true })), 0); });
test('missing next action blocks handoff', t => { const f = active(t); f.edit('docs/STATE.md', '## Next action', '## Not next action'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Next action')); });
test('missing workspace notes block handoff', t => { const f = active(t); f.edit('docs/STATE.md', '## Working tree', '## Elsewhere'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Working tree')); });
test('wrong active feature is not guessed from roadmap', t => { const f = active(t); f.edit('docs/STATE.md', '(feature/IMPORT.md)', '(feature/MISSING.md)'); assert(includes(f.run({ handoff: true }).handoff.issues, 'not readable through')); });
test('wrong round blocks handoff', t => { const f = active(t); f.edit('docs/STATE.md', '**Round:** B2', '**Round:** B999'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Round')); });
test('index status drift warns normally and fails handoff', t => { const f = active(t); f.edit('docs/ROADMAP.md', '| Building |', '| Done |'); assert.equal(exitCode(f.run()), 0); assert.equal(exitCode(f.run({ handoff: true })), 1); });
test('index target drift is detected', t => { const f = active(t); f.edit('docs/ROADMAP.md', '| v1 |', '| v2 |'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Target differs')); });
test('duplicate index rows block handoff', t => { const f = active(t); f.edit('docs/ROADMAP.md', '| Import | v1 | Building | [Import](feature/IMPORT.md) |', '| Import | v1 | Building | [Import](feature/IMPORT.md) |\n| Again | v1 | Building | [Import](feature/IMPORT.md) |'); assert(includes(f.run({ handoff: true }).handoff.issues, 'exactly one')); });
test('shared machine without snapshot is explicitly incomplete', t => { const f = active(t); f.edit('docs/STATE.md', 'same-worktree', 'shared-snapshot'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Snapshot')); });
test('shared snapshot declaration is accepted, not claimed proven', t => { const f = active(t); f.edit('docs/STATE.md', '**Workspace:** same-worktree', `**Workspace:** shared-snapshot\n**Snapshot:** commit:${'a'.repeat(40)}`); const r = f.run({ handoff: true }); assert.equal(exitCode(r), 0); assert(includes(r.handoff.notes, 'receiver verification')); });
test('Done requires scoped PASS evidence and closed rounds', t => { assert.equal(exitCode(done(t).run({ handoff: true })), 0); });
test('Done cannot retain a failing test', t => { const f = done(t); f.edit('docs/worklog/IMPORT.md', '**Result:** PASS', '**Result:** FAIL'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Done requires PASS')); });
test('Done cannot retain pending human acceptance', t => { const f = done(t); f.edit('docs/worklog/IMPORT.md', '**Acceptance:** PASS', '**Acceptance:** PENDING'); assert(includes(f.run({ handoff: true }).handoff.issues, 'pending acceptance')); });
test('a Done label declared with a date must be written with one under handoff', t => {
  const f = done(t);
  f.edit('docs/feature/IMPORT.md', '**Status:** Done 2026-09-10', '**Status:** Done'); f.edit('docs/ROADMAP.md', '| Done 2026-09-10 |', '| Done |');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'IMPORT.md: Status Done is declared with a date'));
  assert.equal(exitCode(f.run()), 0);
  // The placeholder may be spelled as the message spells it.
  f.edit('FLOCK.md', '`Done <date>`', '`Done <YYYY-MM-DD>`');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'IMPORT.md: Status Done is declared with a date'));
  // A vocabulary that also declares the bare label allows it.
  f.edit('FLOCK.md', '`Done <YYYY-MM-DD>`', '`Done` | `Done <date>`');
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
  f.edit('FLOCK.md', '`Done` | `Done <date>`', '`Done`');
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
});
test('a Done label without its date passes on a feature the Handoff contract does not govern', t => {
  const f = done(t);
  f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none');
  f.edit('docs/feature/IMPORT.md', '**Handoff:** v1\n', ''); f.edit('docs/feature/IMPORT.md', '**Status:** Done 2026-09-10', '**Status:** Done'); f.edit('docs/ROADMAP.md', '| Done 2026-09-10 |', '| Done |');
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
  governsAll(f);
  assert(includes(f.run({ handoff: true }).handoff.issues, 'IMPORT.md: Status Done is declared with a date'));
});
test('a date placeholder marks the labels whose date is part of the label', () => {
  assert.deepEqual(datedVocabulary('`Design` | `Done <date>` | `Blocked <reason>`'), ['Done']);
  assert.deepEqual(datedVocabulary('| Label | Meaning |\n|---|---|\n| `Shipped <date>` | Not `Other <date>` |'), ['Shipped']);
  assert.deepEqual(datedVocabulary('`Done <YYYY-MM-DD>` | `Shipped <Date>` | `Xong <ngày>`'), ['Done', 'Shipped']);
  assert.deepEqual(datedVocabulary('`Done` | `Done <date>` | `Shipped <date>`'), ['Shipped']);
  assert.deepEqual(datedVocabulary(), []);
});
test('Done with an open round fails', t => { const f = done(t); f.edit('docs/blueprint/IMPORT.md', '[x] B2', '[ ] B2'); assert(includes(f.run({ handoff: true }).handoff.issues, 'fully checked')); });
test('Done without evidence link fails', t => { const f = done(t); f.edit('docs/feature/IMPORT.md', '**Evidence:**', '**Old evidence:**'); assert(includes(f.run({ handoff: true }).handoff.issues, 'verification needs')); });
test('code edited after PASS makes active evidence stale', t => { const f = done(t); f.write('src/import.mjs', code + '// changed\n'); assert(includes(f.run({ handoff: true }).handoff.issues, 'stale or missing evidence')); });
test('missing active evidence file is not treated as verified', t => { const f = done(t); rmSync(join(f.root, 'src/import.mjs')); assert(includes(f.run({ handoff: true }).handoff.issues, 'stale or missing')); });
test('invalid verification timestamp fails', t => { const f = active(t); f.edit('docs/worklog/IMPORT.md', '2026-09-10T01:00:00Z', '2026-02-30T01:00:00Z'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Checked')); });
test('state and evidence code refs must match', t => { const f = active(t); f.edit('docs/STATE.md', '**Code ref:** working-tree', '**Code ref:** different'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Code ref differs')); });
// A second worklog of the same feature, holding the same records.
const otherWorklog = f => f.write('docs/worklog/OTHER.md', readFileSync(join(f.root, 'docs/worklog/IMPORT.md'), 'utf8'));
test('Evidence points into the worklog the feature links, not into another one', t => {
  const f = done(t); otherWorklog(f);
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
  f.edit('docs/feature/IMPORT.md', '../worklog/IMPORT.md#verification-b2', '../worklog/OTHER.md#verification-b2');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'Evidence must point into this feature\'s worklog'));
});
test('the State Verification points into the active worklog, not into another one', t => {
  const f = active(t); otherWorklog(f);
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
  f.edit('docs/STATE.md', 'worklog/IMPORT.md#verification-b2', 'worklog/OTHER.md#verification-b2');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'Verification must point into the active worklog'));
});
test('completed work needs both its Blueprint and its Worklog link', t => {
  for (const label of ['Blueprint', 'Worklog']) {
    const f = done(t); f.edit('docs/feature/IMPORT.md', `**${label}:**`, `**Former ${label.toLowerCase()}:**`);
    assert(includes(f.run({ handoff: true }).handoff.issues, 'completed work needs readable Blueprint and Worklog links'), label);
  }
});
test('a PASS record needs fingerprints while the feature is still being built', t => {
  const f = active(t); f.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
  f.edit('docs/worklog/IMPORT.md', /\| File \| SHA256 \|[^]*$/, '');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'PASS needs File/SHA256 fingerprints'));
  f.edit('docs/worklog/IMPORT.md', '**Result:** PASS', '**Result:** NOT-RUN');
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
});
test('a file fingerprinted twice in one record is reported', t => {
  const f = done(t); f.edit('docs/worklog/IMPORT.md', /(\| \[Parser\][^\n]*\n)/, '$1$1');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'duplicate fingerprint: src/import.mjs'));
});
test('legacy completed work is not backfilled implicitly', t => { const f = done(t); f.edit('docs/feature/IMPORT.md', '**Handoff:** v1\n', ''); f.edit('docs/feature/IMPORT.md', '**Evidence:**', '**Historical evidence:**'); f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none'); assert.equal(exitCode(f.run({ handoff: true })), 0); });
test('duplicate metadata blocks handoff rather than choosing silently', t => { const f = active(t); f.edit('docs/feature/IMPORT.md', '**Status:** Building', '**Status:** Building\n**Status:** Done'); assert(includes(f.run({ handoff: true }).handoff.issues, 'duplicate label Status')); });
test('checker is read-only for code and documentation', t => { const f = active(t); const before = readFileSync(join(f.root, 'docs/STATE.md')); f.run({ handoff: true }); assert.deepEqual(readFileSync(join(f.root, 'docs/STATE.md')), before); assert.equal(readFileSync(join(f.root, 'src/import.mjs'), 'utf8'), code); });

test('every Handoff MUST on the checkpoint and the verification record is enforced', t => {
  const otherPlan = f => f.write('docs/blueprint/OTHER.md', '# Other plan\n\n**Feature:** [Import](../feature/IMPORT.md)\n\n## Rounds\n- [ ] B2 - validation\n');
  const probes = [
    ['FLOCK.md', /$/, '\n## Handoff\n\nSecond.\n', 'declare exactly one Handoff section'],
    ['FLOCK.md', '**Done labels:** `Done`', '**Done labels:** `Finished`', 'Done labels must explicitly name declared Status Labels'],
    ['docs/STATE.md', '**Branch:** main\n', '', 'missing Branch.'],
    ['docs/STATE.md', '**Workspace:** same-worktree', '**Workspace:** my-laptop', 'Workspace must be same-worktree or shared-snapshot.'],
    ['docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** Import', 'Feature must link to current implementation work, or explicitly be none.'],
    ['docs/STATE.md', '(blueprint/IMPORT.md)', '(blueprint/OTHER.md)', 'Blueprint must match the active feature\'s readable link.'],
    ['docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** FAIL\n**Result:** FAIL', 'duplicate verification label Result.'],
    ['docs/worklog/IMPORT.md', /^\*\*Checks:\*\*.*\n/m, '', 'verification missing Checks.'],
    ['docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASSED', 'Result must be PASS, FAIL or NOT-RUN.'],
    ['docs/worklog/IMPORT.md', '**Acceptance:** PENDING', '**Acceptance:** MAYBE', 'Acceptance must be PASS, PENDING or NOT-REQUIRED.'],
    ['docs/worklog/IMPORT.md', /$/, '\nSecond table:\n\n| File | SHA256 |\n|---|---|\n| [Parser](../../src/import.mjs) | ' + digest + ' |\n', 'ambiguous fingerprint tables.'],
    ['docs/worklog/IMPORT.md', ` ${digest} |`, ` ${digest} | extra |`, 'invalid File/SHA256 row.'],
  ];
  assert.deepEqual((() => { const f = active(t); otherPlan(f); return f.run({ handoff: true }).handoff.issues; })(), []);
  for (const [file, from, to, message] of probes) {
    const f = active(t); otherPlan(f); f.edit(file, from, to);
    const issues = f.run({ handoff: true }).handoff.issues;
    assert(includes(issues, message), `${message}\n${JSON.stringify(issues)}`);
  }
});
test('-- ends the options, and Handoff needs the flow profile', t => {
  const f = active(t);
  assert.equal(cli(['--', f.root]).status, 0); assert.match(cli(['--', '--handoff']).stdout + cli(['--', '--handoff']).stderr, /Repository unavailable/);
  f.edit('FLOCK.md', 'profile: flow', 'profile: core');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'Handoff v1 requires an explicitly declared flow profile.'));
});
test('the self-test runs every test file beside the checker', () => {
  const expected = readdirSync(here).filter(name => name.endsWith('.test.mjs')).sort();
  assert(expected.includes('check.test.mjs') && expected.includes('superpowers-lifecycle.test.mjs'));
  assert.deepEqual(selfTestFiles().map(path => slashes(path).split('/').pop()), expected);
});
test('CLI help and invalid arguments have distinct exit codes', () => { assert.equal(cli(['--help']).status, 0); assert.equal(cli([]).status, 2); assert.equal(cli(['--unknown']).status, 2); });
test('CLI JSON is parseable and contains no prose prefix', t => { const r = cli([active(t).root, '--handoff', '--json']); assert.equal(r.status, 0); assert.equal(JSON.parse(r.stdout).metrics.features, 1); });
test('CLI exposes incomplete scan as exit 2', t => { const f = fixture(t); f.edit('FLOCK.md', 'docs/feature/', 'docs/feature/{a,b}/*.md'); assert.equal(cli([f.root]).status, 2); });
test('CLI exposes handoff failure as exit 1', t => { assert.equal(cli([fixture(t).root, '--handoff']).status, 1); });
test('module import has no CLI side effects', () => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import ${JSON.stringify(new URL('./check.mjs', import.meta.url).href)}`], { encoding: 'utf8', env }); assert.equal(r.status, 0); assert.equal(r.stdout + r.stderr, ''); });
test('state must have an explicit Docs Map location', t => { const f = active(t); f.edit('FLOCK.md', '| state | docs/STATE.md | Resume? |', ''); assert(includes(f.run({ handoff: true }).handoff.issues, 'state row')); });
test('canonical parent label cannot be substituted by a stray backlink', t => { const f = active(t); f.edit('docs/blueprint/IMPORT.md', '**Feature:** [Import](../feature/IMPORT.md)', '**Feature:** [Other](../feature/OTHER.md)\nRelated: [Import](../feature/IMPORT.md)'); f.write('docs/feature/OTHER.md', '# Other'); assert(includes(f.run({ handoff: true }).handoff.issues, 'canonical parent')); });
test('invalid base commit is not invented from a short hash', t => { const f = active(t); f.edit('docs/STATE.md', 'not-a-git-repo', 'abcdef'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Base commit')); });
test('duplicate Handoff state declarations fail explicitly', t => { const f = active(t); f.edit('FLOCK.md', '**State:** [State](docs/STATE.md)', '**State:** [State](docs/STATE.md)\n**State:** [Other](docs/OTHER.md)'); assert(includes(f.run({ handoff: true }).handoff.issues, 'duplicate Handoff')); });

test('historical completion is not rewritten to match later code', t => { const f = done(t); f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none'); f.write('src/import.mjs', '// later version\n'); const r = f.run({ handoff: true }); assert.equal(exitCode(r), 0); assert(includes(r.handoff.notes, 'historical completion record')); });
test('selecting historical work again revalidates its evidence', t => { const f = done(t); f.write('src/import.mjs', '// later version\n'); assert.equal(exitCode(f.run({ handoff: true })), 1); });
test('unknown handoff extension is not silently treated as v1', t => { const f = active(t); f.edit('docs/feature/IMPORT.md', '**Handoff:** v1', '**Handoff:** v99'); assert(includes(f.run({ handoff: true }).handoff.issues, 'unrecognized Handoff')); });
test('duplicate Rounds sections cannot hide unfinished work', t => { const f = done(t); f.edit('docs/blueprint/IMPORT.md', '## Definition of Done', '## Rounds\n- [ ] B3 hidden\n\n## Definition of Done'); assert(includes(f.run({ handoff: true }).handoff.issues, 'must be unique')); });
test('duplicate round IDs cannot select an ambiguous checkpoint', t => { const f = active(t); f.edit('docs/blueprint/IMPORT.md', 'B1 - parser', 'B2 - parser'); assert(includes(f.run({ handoff: true }).handoff.issues, 'must be unique')); });
test('duplicate State sections are rejected', t => { const f = active(t); f.edit('docs/STATE.md', '## Blockers', '## Next action\nConflicting action.\n\n## Blockers'); assert(includes(f.run({ handoff: true }).handoff.issues, 'duplicate or empty Next action')); });
test('Target grouping is case-sensitive', t => { const f = active(t); f.edit('docs/ROADMAP.md', '| v1 |', '| V1 |'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Target differs')); });
test('single-hyphen GFM table separators work', () => { assert.equal(tables('| A | B |\n|-|-|\n| 1 | 2 |').length, 1); });
test('metadata keys do not alter object prototypes', () => { const obj = labels('**__proto__:** user data').values; assert.equal(Object.getPrototypeOf(obj), Object.prototype); assert.equal(obj.__proto__, 'user data'); });
test('legacy blueprints alias remains readable', t => { const f = active(t); f.edit('FLOCK.md', '| blueprint |', '| blueprints |'); assert.equal(f.run().metrics.blueprintLinks, 1); });
test('idle handoff still needs one index table', t => { const f = active(t); f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none'); f.write('docs/ROADMAP.md', '# Missing'); assert(includes(f.run({ handoff: true }).handoff.issues, 'one machine-writable index')); });
test('NOT-RUN can be an honest handoff without invented hashes', t => { const f = active(t); f.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** NOT-RUN'); f.edit('docs/worklog/IMPORT.md', `| [Parser](../../src/import.mjs) | ${digest} |`, ''); assert.equal(exitCode(f.run({ handoff: true })), 0); });
test('24-hour overflow timestamp is not accepted as next day', t => { const f = active(t); f.edit('docs/STATE.md', '2026-09-10T01:05:00Z', '2026-09-10T24:00:00Z'); assert(includes(f.run({ handoff: true }).handoff.issues, 'Updated')); });
test('SHA256 evidence cannot fingerprint its own worklog', t => { const f = done(t); f.edit('docs/worklog/IMPORT.md', '../../src/import.mjs', 'IMPORT.md'); assert(includes(f.run({ handoff: true }).handoff.issues, 'must not fingerprint itself')); });
test('active Done cannot ignore a newer failing verification', t => {
  const f = done(t);
  const log = readFileSync(join(f.root, 'docs/worklog/IMPORT.md'), 'utf8');
  f.write('docs/worklog/IMPORT.md', log + '\n## Verification newer\n\n**Result:** FAIL\n**Checks:** environment regression observed\n**Checked:** 2026-09-10T02:00:00Z\n**Code ref:** working-tree\n**Acceptance:** PENDING\n');
  f.edit('docs/STATE.md', '#verification-b2', '#verification-newer');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'latest State Verification'));
});

test('Governs all brings a feature without the Handoff label into scope', t => {
  const f = active(t);
  f.write('docs/feature/DRAFT.md', '# Draft design\n\n## Intent\nNo label block yet.\n');
  assert.equal(exitCode(f.run({ handoff: true })), 0);
  governsAll(f);
  const issues = f.run({ handoff: true }).handoff.issues;
  assert(includes(issues, 'DRAFT.md: Status must match')); assert(includes(issues, 'DRAFT.md: expected exactly one index row, found 0'));
  f.write('docs/feature/DRAFT.md', '# Draft design\n\n**Status:** Design\n\n## Intent\nLabelled now.\n');
  f.edit('docs/ROADMAP.md', /$/, '| Draft |  | Design | [Draft](feature/DRAFT.md) |\n');
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
});
test('Governs all also assesses completed work that carries no label', t => {
  const f = done(t);
  f.edit('docs/feature/IMPORT.md', '**Handoff:** v1\n', ''); f.edit('docs/feature/IMPORT.md', '**Evidence:**', '**Historical evidence:**');
  f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none');
  assert.equal(exitCode(f.run({ handoff: true })), 0);
  governsAll(f);
  assert(includes(f.run({ handoff: true }).handoff.issues, 'verification needs'));
});
test('Governs is read without emphasis or letter case, and a mistyped value is reported', t => {
  const f = active(t); f.write('docs/feature/DRAFT.md', '# Draft design\n');
  f.edit('FLOCK.md', '**Done labels:** `Done`', '**Done labels:** `Done`\n**Governs:** `All`');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'DRAFT.md: Status must match'));
  f.edit('FLOCK.md', '**Governs:** `All`', '**Governs:** al');
  const r = f.run({ handoff: true });
  assert(includes(r.handoff.issues, 'unrecognized Governs value')); assert.equal(includes(r.handoff.issues, 'DRAFT.md'), false);
});
test('an unrecognized Handoff version stays unassessed under Governs all', t => {
  const f = active(t); governsAll(f);
  f.edit('docs/feature/IMPORT.md', '**Handoff:** v1', '**Handoff:** v99'); f.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none');
  const r = f.run({ handoff: true });
  assert(includes(r.handoff.issues, 'unrecognized Handoff')); assert.deepEqual(r.handoff.scoped, []);
});
test('a repeated round ID is named with its count', t => {
  const f = active(t); f.edit('docs/blueprint/IMPORT.md', 'B1 - parser', 'B2 - parser');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'must be unique: repeated round ID B2 (2 items). Every task item under the Rounds heading is a round'));
});
test('a step checklist under a Rounds subheading is named as the repeated ID', t => {
  const f = active(t);
  f.edit('docs/blueprint/IMPORT.md', '\n## Definition of Done', '\n### B1 - parser\n- [x] **Step 1: test**\n- [x] **Step 2: code**\n\n## Definition of Done');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'repeated round ID Step (2 items)'));
});
test('a second Rounds heading is counted, and a long list of repeated IDs is capped', t => {
  const f = done(t); f.edit('docs/blueprint/IMPORT.md', '## Definition of Done', '## Rounds\n- [ ] B3 hidden\n\n## Definition of Done');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'must be unique: 2 Rounds headings.'));
  const g = active(t), twice = 'ABCDEF'.split('').map(id => `- [x] ${id} first\n- [x] ${id} again`).join('\n');
  g.edit('docs/blueprint/IMPORT.md', '- [x] B1 - parser', `- [x] B1 - parser\n${twice}`);
  assert(includes(g.run({ handoff: true }).handoff.issues, 'repeated round IDs A (2 items), B (2 items), C (2 items), D (2 items), E (2 items), and 1 more.'));
});

test('worked example hands over a known product failure honestly', () => {
  const example = resolve(here, '../examples/handoff');
  const handoff = cli([example, '--handoff', '--json']);
  assert.equal(handoff.status, 0, handoff.stdout + handoff.stderr);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const product = spawnSync(process.execPath, ['--test', 'import.demo.test.mjs'], { cwd: example, encoding: 'utf8', env });
  assert.equal(product.status, 1);
  assert.match(product.stdout, /Missing expected exception/);
  assert.match(product.stdout, /[ℹ#] pass 1/);
  assert.match(product.stdout, /[ℹ#] fail 1/);
});

// Documents in the shapes the superpowers skills write: a design document in
// docs/superpowers/specs/ and a plan in docs/superpowers/plans/.
const sp = { design: 'docs/superpowers/specs/2026-12-02-article-slugs-design.md', plan: 'docs/superpowers/plans/2026-12-02-article-slugs.md', worklog: 'docs/worklog/2026-12-02-article-slugs.md' };
const spTemplate = resolve(here, '../spec/templates/FLOCK_SUPERPOWERS.md');
test('superpowers example passes mid-plan, with task steps outside the round count', () => {
  const example = resolve(here, '../examples/superpowers');
  const handoff = cli([example, '--handoff', '--json']);
  assert.equal(handoff.status, 0, handoff.stdout + handoff.stderr);
  const { metrics } = JSON.parse(handoff.stdout);
  assert.deepEqual([metrics.roundsDone, metrics.roundsTotal], [1, 3]);
  assert.equal(readFileSync(join(example, 'FLOCK.md'), 'utf8'), readFileSync(spTemplate, 'utf8'));
  const product = spawnSync(process.execPath, ['--test', 'test/slug.test.mjs'], { cwd: example, encoding: 'utf8', env });
  assert.equal(product.status, 0, product.stdout + product.stderr);
  assert.match(product.stdout, /[ℹ#] pass 4/);
});
test('the superpowers template gates a design document until it has a Status and a roadmap row', t => {
  const f = fixture(t, false), design = 'docs/superpowers/specs/2026-12-02-export-design.md', plan = 'docs/superpowers/plans/2026-12-02-export.md';
  f.write('FLOCK.md', readFileSync(spTemplate));
  f.write('docs/ROADMAP.md', '# Work index\n\n| Item | Target | Status | Docs |\n|---|---|---|---|\n');
  f.write('docs/STATE.md', '# Current work\n\n**Feature:** none\n**Updated:** 2026-12-02T09:00:00+07:00\n**Branch:** main\n**Base commit:** uncommitted\n**Code ref:** working-tree\n**Workspace:** same-worktree\n\n## Checkpoint\nNothing is in progress.\n\n## Next action\nBrainstorm the next item with the owner.\n\n## Working tree\nClean.\n\n## Blockers\nNone.\n\n## Guardrails\nNone recorded yet.\n');
  assert.equal(exitCode(f.run({ handoff: true })), 0);
  f.write(design, '# Export design\n\n## Intent\nSaved without a label block or a roadmap row.\n');
  const issues = f.run({ handoff: true }).handoff.issues;
  assert(includes(issues, 'Status must match')); assert(includes(issues, 'expected exactly one index row, found 0'));
  f.edit('FLOCK.md', /^\*\*Governs:\*\* all\r?\n/m, '');
  assert.equal(exitCode(f.run({ handoff: true })), 0);
  f.write('FLOCK.md', readFileSync(spTemplate));
  f.write(design, '# Export design\n\n**Status:** Design\n\n## Intent\nLabelled, with a roadmap row.\n');
  f.edit('docs/ROADMAP.md', /$/, '| Export |  | Design | [Design](superpowers/specs/2026-12-02-export-design.md) |\n');
  assert.equal(exitCode(f.run({ handoff: true })), 0);
  f.write(plan, '# Export Implementation Plan\n\n**Goal:** Export rows.\n\n**Spec:** docs/superpowers/specs/2026-12-02-export-design.md\n\n## Global Constraints\n\n- None.\n\n---\n\n### Task 1: Writer\n\n- [ ] **Step 1: Write the failing test**\n');
  assert(includes(f.run().must, 'must link to a readable mapped feature'));
  f.edit(plan, '**Spec:** docs/superpowers/specs/2026-12-02-export-design.md', '**Spec:** docs/superpowers/specs/2026-12-02-export-design.md\n\n**Feature:** [Export](../specs/2026-12-02-export-design.md)');
  assert.equal(exitCode(f.run({ handoff: true })), 0);
});
test('Rounds placed directly above the task sections, or round IDs spelled Task N, are named', t => {
  const f = exampleCopy(t, 'superpowers'), original = f.read(sp.plan);
  const list = /## Rounds[\s\S]*?(?=## Global Constraints)/.exec(original)[0];
  f.write(sp.plan, original.replace(list, '').replace(/^---$/m, rule => `${rule}\n\n${list}`));
  const moved = f.run({ handoff: true });
  assert.equal(moved.metrics.roundsTotal, 18);
  assert(includes(moved.handoff.issues, 'repeated round ID Step (15 items)'));
  f.write(sp.plan, original.replace(/^(- \[[ x]\]) T(\d) - /gm, '$1 Task $2 - '));
  const spelled = f.run({ handoff: true }).handoff.issues;
  assert(includes(spelled, 'repeated round ID Task (3 items)')); assert(includes(spelled, 'Round must identify'));
});
// The example taken to its completion record: every round checked, one PASS
// record with fingerprints, Evidence and Done, the feature still selected.
function closedSuperpowersPlan(t) {
  const f = exampleCopy(t, 'superpowers'), commit = 'a'.repeat(40);
  const sha = p => createHash('sha256').update(readFileSync(join(f.root, p))).digest('hex');
  f.edit(sp.plan, /^- \[ \] T/gm, '- [x] T');
  f.edit(sp.worklog, /$/, `\n## Verification final\n\n**Result:** PASS\n**Checks:** node --test test/slug.test.mjs; every test passed.\n**Checked:** 2026-12-02T11:00:00+07:00\n**Code ref:** ${commit}\n**Acceptance:** NOT-REQUIRED\n\n| File | SHA256 |\n|---|---|\n| [Source](../../src/slug.mjs) | ${sha('src/slug.mjs')} |\n| [Test](../../test/slug.test.mjs) | ${sha('test/slug.test.mjs')} |\n`);
  f.edit(sp.design, '**Status:** Building', '**Status:** Done 2026-12-02\n**Evidence:** [Final](../../worklog/2026-12-02-article-slugs.md#verification-final)');
  f.edit('docs/ROADMAP.md', '| Building |', '| Done 2026-12-02 |');
  f.edit('docs/STATE.md', '**Round:** T2', '**Round:** T3'); f.edit('docs/STATE.md', '#verification-start', '#verification-final'); f.edit('docs/STATE.md', '**Code ref:** working-tree', `**Code ref:** ${commit}`);
  return { f, commit };
}
test('a superpowers plan closes on one final PASS record, then State goes idle', t => {
  const { f } = closedSuperpowersPlan(t);
  const closed = f.run({ handoff: true });
  assert.deepEqual(closed.handoff.issues, []); assert.deepEqual([closed.metrics.roundsDone, closed.metrics.roundsTotal], [3, 3]);
  f.edit('docs/STATE.md', /^\*\*Feature:\*\*.*$/m, '**Feature:** none'); f.edit('docs/STATE.md', /^\*\*(?:Blueprint|Worklog|Round|Verification):\*\*.*\r?\n/gm, '');
  f.write('src/slug.mjs', '// changed after the feature was closed\n');
  const idle = f.run({ handoff: true });
  assert.equal(exitCode(idle), 0); assert(includes(idle.handoff.notes, 'historical completion record'));
});
test('a code change after the final PASS record passes only once the feature is reopened', t => {
  const { f, commit } = closedSuperpowersPlan(t);
  f.edit('src/slug.mjs', /$/, '// changed after the final record\n');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'stale or missing evidence file: src/slug.mjs'));
  f.edit(sp.worklog, /$/, '\n## Verification rework 2\n\n**Result:** NOT-RUN\n**Checks:** Reopened for a change after the final record; whole-feature checks have not run again.\n**Checked:** 2026-12-03T09:00:00+07:00\n**Code ref:** working-tree\n**Acceptance:** NOT-REQUIRED\n');
  f.edit('docs/STATE.md', '#verification-final', '#verification-rework-2'); f.edit('docs/STATE.md', `**Code ref:** ${commit}`, '**Code ref:** working-tree');
  assert(includes(f.run({ handoff: true }).handoff.issues, 'Active Done must use the same evidence'));
  f.edit(sp.design, '**Status:** Done 2026-12-02', '**Status:** Building'); f.edit('docs/ROADMAP.md', '| Done 2026-12-02 |', '| Building |');
  assert.deepEqual(f.run({ handoff: true }).handoff.issues, []);
});

const sha = 'a'.repeat(40), checkedAt = Date.parse('2026-09-10T02:00:00Z');
const observed = { repo: true, branch: 'main', head: sha, baseInHistory: true, baseTime: Date.parse('2026-09-10T00:00:00Z') };
const declared = { Branch: 'main', 'Base commit': sha, Updated: '2026-09-10T01:05:00Z' };
test('checkpoint agreeing with Git has no mismatch', () => { assert.deepEqual(compare(declared, observed, checkedAt), []); });
test('declared branch must be the branch Git reports', () => {
  assert(includes(compare({ ...declared, Branch: 'feature' }, observed, checkedAt), 'Git reports main'));
  assert(includes(compare(declared, { ...observed, branch: '' }, checkedAt), 'Git reports detached'));
  assert.deepEqual(compare({ ...declared, Branch: 'detached' }, { ...observed, branch: '' }, checkedAt), []);
});
test('base commit must be HEAD or one of its ancestors', () => {
  assert(includes(compare(declared, { ...observed, baseInHistory: false }, checkedAt), 'neither HEAD'));
  assert(includes(compare({ ...declared, 'Base commit': 'uncommitted' }, observed, checkedAt), `HEAD is ${sha}`));
  assert(includes(compare({ ...declared, 'Base commit': 'abcdef' }, observed, checkedAt), `HEAD is ${sha}`));
});
test('a repository without commits must say uncommitted', () => {
  const unborn = { repo: true, branch: 'main', head: '' };
  assert.deepEqual(compare({ ...declared, 'Base commit': 'uncommitted' }, unborn, checkedAt), []);
  assert(includes(compare(declared, unborn, checkedAt), 'no commit yet'));
});
test('checkpoint time is neither in the future nor before its base commit', () => {
  assert(includes(compare({ ...declared, Updated: '2099-01-01T00:00:00Z' }, observed, checkedAt), 'in the future'));
  assert(includes(compare({ ...declared, Updated: '2026-09-09T00:00:00Z' }, observed, checkedAt), 'predates'));
  assert(includes(compare({ ...declared, Updated: 'yesterday' }, observed, checkedAt), 'not a real ISO timestamp'));
  assert(includes(compare({ ...declared, Updated: '2026-09-10' }, observed, checkedAt), 'not a real ISO timestamp'));
  assert.deepEqual(compare({ ...declared, Updated: '2026-09-09T23:58:00Z' }, observed, checkedAt), []);
  // Five minutes of tolerance ahead of the clock as well, and not more.
  assert.deepEqual(compare({ ...declared, Updated: '2026-09-10T02:04:00Z' }, observed, checkedAt), []);
  assert(includes(compare({ ...declared, Updated: '2026-09-10T02:06:00Z' }, observed, checkedAt), 'in the future'));
});
test('a snapshot outside Git must say not-a-git-repo', () => {
  assert.deepEqual(compare({ ...declared, Branch: 'not-a-git-repo', 'Base commit': 'not-a-git-repo' }, { repo: false }, checkedAt), []);
  assert.equal(compare(declared, { repo: false }, checkedAt).length, 2);
});
test('emphasis and keyword case in State labels are not mismatches', () => {
  assert.deepEqual(compare({ ...declared, Branch: '`main`', 'Base commit': `\`${sha}\`` }, observed, checkedAt), []);
  assert.deepEqual(compare({ ...declared, 'Base commit': 'Uncommitted' }, { repo: true, branch: 'main', head: '' }, checkedAt), []);
  assert.deepEqual(compare({ ...declared, Branch: 'Detached' }, { ...observed, branch: '' }, checkedAt), []);
  assert.deepEqual(compare({ ...declared, Branch: 'Not-A-Git-Repo', 'Base commit': 'NOT-A-GIT-REPO' }, { repo: false }, checkedAt), []);
  assert(includes(compare({ ...declared, Branch: 'Main' }, observed, checkedAt), 'Git reports main'));
});
test('a full SHA has the length of HEAD, so a SHA-256 prefix is an abbreviation', () => {
  const long = { ...observed, head: 'a'.repeat(64) };
  assert(includes(compare(declared, long, checkedAt), `HEAD is ${long.head}`));
  assert.deepEqual(compare({ ...declared, 'Base commit': long.head }, long, checkedAt), []);
});

const gitEnv = { ...env, GIT_AUTHOR_NAME: 'Flock Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Flock Test', GIT_COMMITTER_EMAIL: 'test@example.invalid', GIT_CONFIG_NOSYSTEM: '1' };
for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete gitEnv[name];
const gitState = (dir, runEnv = gitEnv) => spawnSync(process.execPath, [join(here, 'git-state.mjs'), dir], { encoding: 'utf8', env: runEnv });
const slashes = path => path.replaceAll('\\', '/');
// A real repository around the active fixture. Setup uses plumbing and an empty
// user configuration, so no hook, signing, template or identity of the machine
// running the tests takes part, and a setup step that fails fails the test.
function repository(t, f = active(t)) {
  f.write('empty.gitconfig', '');
  const ownEnv = { ...gitEnv, GIT_CONFIG_GLOBAL: join(f.root, 'empty.gitconfig') };
  const run = (args, options = {}) => spawnSync('git', args, { cwd: f.root, encoding: 'utf8', env: ownEnv, ...options });
  if (run(['--version']).error) { unavailable(t, 'git is not on PATH'); return undefined; }
  const git = (...args) => { const r = run(args); assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  git('init', '-q'); git('symbolic-ref', 'HEAD', 'refs/heads/main');
  const set = (label, value) => f.edit('docs/STATE.md', new RegExp(`^\\*\\*${label}:\\*\\* .*$`, 'm'), () => `**${label}:** ${value}`);
  const commit = (...parents) => { const made = git('commit-tree', git('write-tree'), ...parents.flatMap(p => ['-p', p]), '-m', 'checkpoint'); git('update-ref', 'HEAD', made); return made; };
  const object = (type, raw) => { const r = run(['hash-object', '-t', type, '-w', '--stdin'], { input: raw }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  const expect = (status, pattern, runEnv = ownEnv) => { const r = gitState(f.root, runEnv); assert.equal(r.status, status, r.stdout + r.stderr); assert.match(r.stdout + r.stderr, pattern); };
  // A program that only records that it was started, for proving that something did or did not run it.
  const tripwire = name => {
    const marker = slashes(join(f.root, `${name}.ran`)), program = slashes(join(f.root, `${name}.sh`));
    writeFileSync(program, `#!/bin/sh\necho ran > "${marker}"\nexit 1\n`); chmodSync(program, 0o755);
    return { program, tripped: () => existsSync(marker), reset: () => rmSync(marker, { force: true }) };
  };
  set('Updated', new Date().toISOString());
  return { ...f, env: ownEnv, run, git, set, commit, object, expect, tripwire };
}
const who = () => `Flock Test <test@example.invalid> ${Math.floor(Date.now() / 1000)} +0000`;

test('git-state follows a real repository from no commit to an ancestor base', t => {
  const r = repository(t); if (!r) return;
  r.expect(1, /no commit yet/);
  r.set('Base commit', 'uncommitted'); r.expect(0, /Git state: OK/);
  const first = r.commit(); r.expect(1, /HEAD is/);
  r.set('Base commit', first); r.expect(0, /Git state: OK/);
  const second = r.commit(first); r.expect(0, /Git state: OK/);
  r.set('Base commit', 'b'.repeat(40)); r.expect(1, /neither HEAD/);
  r.set('Base commit', second); r.set('Branch', 'other'); r.expect(1, /Git reports main/);
  assert.equal(r.git('rev-parse', 'HEAD'), second);
  assert.equal(r.git('symbolic-ref', 'HEAD'), 'refs/heads/main');
});
test('a detached HEAD must be declared as detached', t => {
  const r = repository(t); if (!r) return;
  const first = r.commit(); r.set('Base commit', first);
  r.git('update-ref', '--no-deref', 'HEAD', first);
  r.expect(1, /Git reports detached/);
  r.set('Branch', 'detached'); r.expect(0, /Git state: OK/);
});
test('a checkpoint older than its base commit is reported against real Git', t => {
  const r = repository(t); if (!r) return;
  r.set('Base commit', r.commit()); r.expect(0, /Git state: OK/);
  r.set('Updated', new Date(Date.now() - 3600000).toISOString()); r.expect(1, /predates its own Base commit/);
});
test('a tag named like the branch is not a branch mismatch', t => {
  const r = repository(t); if (!r) return;
  const first = r.commit(); r.set('Base commit', first);
  r.git('update-ref', 'refs/tags/main', first);
  assert.equal(r.git('rev-parse', '--abbrev-ref', 'HEAD'), 'heads/main');
  r.expect(0, /Git state: OK/);
});
test('a tag object or an abbreviated SHA is not a Base commit', t => {
  const r = repository(t); if (!r) return;
  const first = r.commit();
  r.set('Base commit', r.object('tag', `object ${first}\ntype commit\ntag annotated\ntagger ${who()}\n\nannotated\n`)); r.expect(1, /neither HEAD/);
  r.set('Base commit', first.slice(0, 12)); r.expect(1, /HEAD is/);
});
test('a commit whose time cannot be read is unassessed, not silently passed', t => {
  const r = repository(t); if (!r) return;
  const raw = `tree ${r.git('write-tree')}\nauthor ${who()}\ncommitter Flock Test <test@example.invalid> sometime\n\nodd\n`;
  const made = r.run(['hash-object', '-t', 'commit', '--literally', '-w', '--stdin'], { input: raw });
  if (made.status !== 0) { t.skip('a commit without a readable time could not be written here'); return; }
  r.git('update-ref', 'HEAD', made.stdout.trim()); r.set('Base commit', made.stdout.trim());
  r.expect(2, /Cannot compare/);
});
test('a repository Git refuses to read is unassessed, not "not a repository"', t => {
  const r = repository(t); if (!r) return;
  r.set('Base commit', r.commit());
  const refused = { ...r.env, GIT_TEST_ASSUME_DIFFERENT_OWNER: '1' };
  if (r.run(['rev-parse', '--is-inside-work-tree'], { env: refused }).status === 0) { t.skip('ownership refusal could not be simulated'); return; }
  r.expect(2, /Cannot compare/, refused);
});
test('a broken repository is unassessed, not "not a repository" or "no commit yet"', t => {
  const r = repository(t); if (!r) return;
  r.set('Base commit', r.commit());
  r.expect(2, /Cannot compare/, { ...r.env, GIT_DIR: join(r.root, 'no-such-git-dir') });
  writeFileSync(join(r.root, '.git', 'refs', 'heads', 'main'), 'not an object name\n');
  r.expect(2, /Cannot compare: HEAD cannot be resolved/);
  writeFileSync(join(r.root, '.git', 'refs', 'heads', 'main'), `${'1234567890'.repeat(4)}\n`);
  r.expect(2, /Cannot compare: HEAD cannot be resolved/);
});
test('a shallow history that cannot decide ancestry is unassessed, not a mismatch', t => {
  const source = repository(t); if (!source) return;
  const parent = source.commit(), tip = source.commit(parent);
  const r = repository(t);
  r.git('fetch', '-q', '--depth', '1', pathToFileURL(source.root).href, 'main');
  r.git('update-ref', 'HEAD', tip);
  assert.equal(r.git('rev-parse', '--is-shallow-repository'), 'true');
  r.set('Base commit', parent); r.expect(2, /shallow or partial clone lacks the history/);
  r.set('Base commit', tip); r.expect(0, /Git state: OK/);
});
test('git-state does not run a program named by repository configuration', t => {
  const r = repository(t); if (!r) return;
  const signed = r.object('commit', `tree ${r.git('write-tree')}\nauthor ${who()}\ncommitter ${who()}\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n fake\n -----END PGP SIGNATURE-----\n\nsigned\n`);
  r.git('update-ref', 'HEAD', signed); r.set('Base commit', signed);
  const gpg = r.tripwire('fake-gpg');
  r.git('config', 'log.showSignature', 'true'); r.git('config', 'gpg.program', gpg.program);
  r.run(['show', '-s', '--format=%ct', signed]);
  if (!gpg.tripped()) { t.skip('signature verification could not be triggered here'); return; }
  gpg.reset();
  r.expect(0, /Git state: OK/);
  assert.equal(gpg.tripped(), false);
});
test('git-state does not fetch a Base commit that is missing from a partial clone', t => {
  const r = repository(t); if (!r) return;
  r.commit();
  const fetcher = r.tripwire('fake-upload-pack'), missing = 'c'.repeat(40);
  r.git('remote', 'add', 'origin', pathToFileURL(join(r.root, 'elsewhere')).href);
  r.git('config', 'remote.origin.promisor', 'true'); r.git('config', 'remote.origin.partialclonefilter', 'blob:none');
  r.git('config', 'remote.origin.uploadpack', fetcher.program);
  r.set('Base commit', missing);
  r.run(['cat-file', '-e', missing]);
  if (!fetcher.tripped()) { t.skip('a lazy fetch could not be triggered here'); return; }
  fetcher.reset();
  // Git older than 2.44 cannot switch lazy fetching off, so it reports the clone as not compared.
  r.expect(2, /shallow or partial clone lacks the history|a partial clone needs Git 2\.44 or newer/);
  assert.equal(fetcher.tripped(), false);
});
test('git-state never runs a git program planted in the inspected directory', t => {
  const r = repository(t); if (!r) return;
  r.set('Base commit', 'uncommitted');
  const exposed = { ...r.env };
  try {
    if (process.platform === 'win32') {
      // Windows searches the working directory first unless this variable is set.
      for (const name of Object.keys(exposed)) if (name.toLowerCase() === 'nodefaultcurrentdirectoryinexepath') delete exposed[name];
      copyFileSync(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe'), join(r.root, 'git.exe'));
    } else {
      // An empty PATH entry means the working directory.
      writeFileSync(join(r.root, 'git'), '#!/bin/sh\nexit 97\n'); chmodSync(join(r.root, 'git'), 0o755);
      exposed.PATH = `:${exposed.PATH ?? ''}`;
    }
  } catch { t.skip('a stand-in program could not be planted here'); return; }
  // The lookup follows the environment of the process that spawns, so the control spawns from a child as git-state does.
  const bareGit = "process.stdout.write(require('node:child_process').spawnSync('git', ['--version'], { cwd: process.argv[1], encoding: 'utf8' }).stdout || '')";
  if (/git version/.test(spawnSync(process.execPath, ['-e', bareGit, r.root], { encoding: 'utf8', env: exposed }).stdout ?? '')) { t.skip('a planted git is not picked up here'); return; }
  r.expect(0, /Git state: OK/, exposed);
});
test('a directory outside or nested inside a repository is not that repository', t => {
  const r = repository(t); if (!r) return;
  assert.match(gitState(active(t).root, r.env).stdout, /Branch says main; this directory is not the top level/);
  const nested = branch => r.write('nested/docs/STATE.md', `# State\n\n**Branch:** ${branch}\n**Base commit:** not-a-git-repo\n**Updated:** ${new Date().toISOString()}\n`);
  r.write('nested/FLOCK.md', flock); nested('main');
  const wrong = gitState(join(r.root, 'nested'), r.env);
  assert.equal(wrong.status, 1); assert.match(wrong.stdout, /Branch says main; this directory is not the top level/);
  nested('not-a-git-repo');
  assert.equal(gitState(join(r.root, 'nested'), r.env).status, 0);
  for (const example of ['handoff', 'superpowers']) assert.equal(gitState(resolve(here, '../examples', example), r.env).status, 0);
});
// The staged snapshot against the committed verification record. Everything the
// active fixture tracks is committed first, so later commits hold only what a test stages.
const tracked = ['FLOCK.md', 'docs', 'src'];
const passRecord = (name, ref) => `\n## ${name}\n\n**Result:** PASS\n**Checks:** node --test import.test.mjs; every test passed.\n**Checked:** 2026-09-10T03:00:00Z\n**Code ref:** ${ref}\n**Acceptance:** NOT-REQUIRED\n\n| File | SHA256 |\n|---|---|\n| [Parser](../../src/import.mjs) | ${digest} |\n`;
const notRunRecord = name => `\n## ${name}\n\n**Result:** NOT-RUN\n**Checks:** Reopened for a change after the final record; whole-feature checks have not run again.\n**Checked:** 2026-09-11T03:00:00Z\n**Code ref:** working-tree\n**Acceptance:** NOT-REQUIRED\n`;
test('under an unchanged PASS record a commit changes documents only', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit();
  r.edit('docs/worklog/IMPORT.md', /$/, passRecord('Verification final', first));
  r.set('Verification', '[Latest](worklog/IMPORT.md#verification-final)'); r.set('Code ref', first); r.set('Base commit', first);
  r.git('add', 'docs'); r.expect(0, /the staged changes keep the verification record/);
  r.set('Base commit', r.commit(first)); r.edit('docs/ROADMAP.md', '# Roadmap', '# Work index'); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
  // A file in a document folder that is not Markdown is not a document.
  r.write('src/import.mjs', code + '// repaired after the record\n'); r.write('package.json', '{}\n'); r.write('docs/worklog/run.sh', 'node --test\n'); r.git('add', 'src', 'package.json', 'docs');
  r.expect(1, /docs\/STATE\.md still points at docs\/worklog\/IMPORT\.md#verification-final, whose Result is PASS, while this commit changes docs\/worklog\/run\.sh, package\.json, src\/import\.mjs\./);
  r.edit('docs/worklog/IMPORT.md', /$/, notRunRecord('Verification rework 2'));
  r.set('Verification', '[Latest](worklog/IMPORT.md#verification-rework-2)'); r.set('Code ref', 'working-tree'); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
});
test('a new PASS record names a commit that holds the files being committed', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit(); r.set('Base commit', first);
  r.write('src/import.mjs', code + '// finished\n');
  r.edit('docs/worklog/IMPORT.md', /$/, passRecord('Verification final', first));
  r.set('Verification', '[Latest](worklog/IMPORT.md#verification-final)'); r.set('Code ref', first); r.git('add', 'docs', 'src');
  r.expect(1, /#verification-final records PASS for commit [0-9a-f]{40}, but this commit differs from it in src\/import\.mjs\./);
  const recordFor = ref => { r.edit('docs/worklog/IMPORT.md', /^\*\*Code ref:\*\* (?!working-tree).*$/m, `**Code ref:** ${ref}`); r.set('Code ref', ref); r.git('add', 'docs'); };
  recordFor('b'.repeat(40)); r.expect(1, /records PASS for commit b{40}, which is neither HEAD \([0-9a-f]{40}\) nor one of its ancestors\./);
  // The code is committed on its own; the record then has to name that commit, not an earlier one.
  r.git('read-tree', 'HEAD'); r.git('add', 'src'); const second = r.commit(first); r.set('Base commit', second);
  recordFor(first); r.expect(1, /records PASS for commit [0-9a-f]{40}, but this commit differs from it in src\/import\.mjs\./);
  recordFor(second); r.expect(0, /Git state: OK/);
});
test('a PASS record that State points at only in a later commit is compared with its Code ref then', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit(); r.set('Base commit', first);
  // The code and a record that names the commit before it, while State still points at the open section.
  r.write('src/import.mjs', code + '// finished\n');
  r.edit('docs/worklog/IMPORT.md', /$/, passRecord('Verification final', first)); r.git('add', 'docs', 'src');
  r.expect(0, /Git state: OK/);
  const second = r.commit(first); r.set('Base commit', second);
  const point = (anchor, ref) => { r.set('Verification', `[Latest](worklog/IMPORT.md#${anchor})`); r.set('Code ref', ref); r.git('add', 'docs'); };
  point('verification-final', first);
  r.expect(1, /#verification-final records PASS for commit [0-9a-f]{40}, but this commit differs from it in src\/import\.mjs\. .*To start a round, point State at a new verification section instead\./);
  // A record that names the commit holding the files is selected the same way without a refusal.
  point('verification-b2', 'working-tree'); r.edit('docs/worklog/IMPORT.md', /$/, passRecord('Verification second', second)); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
  r.set('Base commit', r.commit(second));
  point('verification-second', second); r.expect(0, /Git state: OK/);
  // Pointing back at the earlier record is the same claim, compared the same way.
  point('verification-final', first); r.expect(1, /#verification-final records PASS for commit [0-9a-f]{40}, but this commit differs from it in src\/import\.mjs\./);
});
test('a record moved to PASS in place is a new claim, and one that names no commit is only noted', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit(); r.set('Base commit', first);
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS'); r.edit('docs/worklog/IMPORT.md', '**Code ref:** working-tree', `**Code ref:** ${first}`); r.set('Code ref', first);
  r.write('src/import.mjs', code + '// fixed\n'); r.git('add', 'docs', 'src');
  r.expect(1, /#verification-b2 records PASS for commit [0-9a-f]{40}, but this commit differs from it in src\/import\.mjs\./);
  r.edit('docs/worklog/IMPORT.md', `**Code ref:** ${first}`, '**Code ref:** working-tree'); r.set('Code ref', 'working-tree'); r.git('add', 'docs');
  r.expect(0, /Note: docs\/worklog\/IMPORT\.md#verification-b2 records PASS for working-tree, which is not a full commit SHA/);
  // An abbreviation or a ref name is not compared either, and the note says so.
  r.edit('docs/worklog/IMPORT.md', '**Code ref:** working-tree', `**Code ref:** ${first.slice(0, 12)}`); r.set('Code ref', first.slice(0, 12)); r.git('add', 'docs');
  r.expect(0, /records PASS for [0-9a-f]{12}, which is not a full commit SHA, so the files in this commit were not compared/);
  // Nothing was compared, so the result line does not say the record was kept.
  r.expect(0, /^(?![\s\S]*the staged changes keep the verification record)/);
});
test('a new PASS claim is committed with its fingerprinted files as they were hashed', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit(); r.set('Base commit', first);
  // The fingerprint was taken from the working tree, which holds a change that is not staged.
  r.write('src/import.mjs', code + '// not staged\n');
  r.edit('docs/worklog/IMPORT.md', /$/, passRecord('Verification final', first));
  r.set('Verification', '[Latest](worklog/IMPORT.md#verification-final)'); r.set('Code ref', first); r.git('add', 'docs');
  r.expect(1, /#verification-final records PASS for files this commit would not hold as they were hashed: src\/import\.mjs differs from the staged one\./);
  // A fingerprinted file Git does not track is not in the commit at all, whatever the Code ref names.
  r.write('src/import.mjs', code);
  r.edit('docs/worklog/IMPORT.md', /(\| \[Parser\]\(\.\.\/\.\.\/src\/import\.mjs\) \| [0-9a-f]{64} \|\n)$/, `$1| [Helper](../../src/helper.mjs) | ${digest} |\n`);
  r.write('src/helper.mjs', code); r.set('Code ref', 'working-tree'); r.edit('docs/worklog/IMPORT.md', `**Code ref:** ${first}`, '**Code ref:** working-tree'); r.git('add', 'docs');
  r.expect(1, /records PASS for files this commit would not hold as they were hashed: src\/helper\.mjs is not tracked by Git\./);
  r.git('add', 'src/helper.mjs'); r.expect(0, /Note: .*not a full commit SHA/);
  // A record that stands unchanged is not compared again: only a new or newly selected claim is.
  r.set('Base commit', r.commit(first)); r.write('src/import.mjs', code + '// later, not staged\n'); r.edit('docs/ROADMAP.md', '# Roadmap', '# Work index'); r.git('add', 'docs');
  r.expect(0, /the staged changes keep the verification record/);
});
test('a new PASS claim that completes nothing is committed as the document check read it', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit(); r.set('Base commit', first);
  // A stop for the owner: PASS with acceptance pending, so the feature does not become Done.
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS'); r.edit('docs/ROADMAP.md', '| Building |', '| Review |');
  r.git('add', 'docs'); r.expect(0, /Git state: OK/);
  // Staged, and then the working tree the document check reads was put back.
  r.edit('docs/ROADMAP.md', '| Review |', '| Building |');
  r.expect(1, /#verification-b2 records PASS, but the staged snapshot does not hold docs\/ROADMAP\.md as the document check read it\./);
  r.edit('docs/ROADMAP.md', '| Building |', '| Review |');
  r.edit('docs/worklog/IMPORT.md', '**Result:** PASS', '**Result:** FAIL');
  r.expect(1, /records PASS, but the staged snapshot does not hold docs\/worklog\/IMPORT\.md as the document check read it\./);
});
test('under a standing PASS a fingerprinted document is committed as it was hashed', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.edit('docs/worklog/IMPORT.md', /(\| \[Parser\][^\n]*\n)$/, `$1| [Design](../feature/IMPORT.md) | ${digest} |\n`);
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.edit('docs/feature/IMPORT.md', 'Reject duplicate rows.', 'Reject duplicate and empty rows.'); r.git('add', 'docs');
  r.edit('docs/feature/IMPORT.md', 'Reject duplicate and empty rows.', 'Reject duplicate rows.');
  r.expect(1, /#verification-b2 records PASS for files this commit would not hold as they were hashed: docs\/feature\/IMPORT\.md differs from the staged one\./);
  // A document change staged as the working tree holds it is the document check's to judge.
  r.git('add', 'docs'); r.edit('docs/ROADMAP.md', '# Roadmap', '# Work index'); r.git('add', 'docs');
  r.expect(0, /the staged changes keep the verification record/);
});
test('fingerprints are compared however many files they name, and in the letter case Git tracks', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  // Hundreds of long names exceed what one Windows command line holds.
  const rows = Array.from({ length: 600 }, (_, i) => `| [Part](../../src/generated/a-rather-long-folder-name/component-${String(i).padStart(4, '0')}.mjs) | ${digest} |\n`).join('');
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS'); r.edit('docs/worklog/IMPORT.md', /$/, rows); r.git('add', 'docs');
  r.expect(1, /src\/generated\/a-rather-long-folder-name\/component-0000\.mjs is not tracked by Git, .* and 595 more\./);
  r.git('checkout', 'HEAD', '--', 'docs/worklog/IMPORT.md');
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS'); r.edit('docs/worklog/IMPORT.md', '../../src/import.mjs', '../../src/Import.mjs'); r.git('add', 'docs');
  r.expect(1, /records PASS for files this commit would not hold as they were hashed: src\/Import\.mjs is tracked as src\/import\.mjs: write the path in the letter case Git tracks\./);
});
test('a record may name an earlier commit when only documents changed since', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit();
  r.edit('docs/ROADMAP.md', '# Roadmap', '# Work index'); r.git('add', 'docs'); r.set('Base commit', r.commit(first));
  r.edit('docs/worklog/IMPORT.md', /$/, passRecord('Verification final', first));
  r.set('Verification', '[Latest](worklog/IMPORT.md#verification-final)'); r.set('Code ref', first); r.git('add', 'docs');
  r.expect(0, /the staged changes keep the verification record/);
});
test('State, the index and a location named by a glob count as documents', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  // Neither State nor the index has a Docs Map row here, and the worklog location is a pattern.
  r.edit('FLOCK.md', '\n| index | docs/ROADMAP.md | Where? |\n| state | docs/STATE.md | Resume? |', ''); r.edit('FLOCK.md', '| docs/worklog/ |', '| docs/work*/*.md |');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.edit('docs/ROADMAP.md', '# Roadmap', '# Work index'); r.edit('docs/worklog/IMPORT.md', /$/, '\n## Note\n\nA later remark.\n'); r.git('add', 'docs');
  r.expect(0, /the staged changes keep the verification record/);
  r.write('docs/worklog/deeper/NOTE.md', '# Note\n'); r.write('docs/NOTES.md', '# Notes\n'); r.git('add', 'docs');
  r.expect(1, /whose Result is PASS, while this commit changes docs\/NOTES\.md, docs\/worklog\/deeper\/NOTE\.md\./);
});
test('a file only marked with intent to add is not part of the commit', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.write('src/later.mjs', 'export const later = true;\n'); r.git('add', '-N', 'src/later.mjs');
  r.expect(0, /Git state: OK/);
  r.git('add', 'src'); r.expect(1, /while this commit changes src\/later\.mjs\./);
});
test('a document larger than the checker reads is unassessed, not passed', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.edit('docs/worklog/IMPORT.md', /$/, `\n${'x'.repeat(2097152)}\n`); r.git('add', 'docs');
  r.expect(2, /Cannot compare: the staged docs\/worklog\/IMPORT\.md exceeds 2097152 bytes/);
});
test('selecting completed work again is compared with the commit its record names', t => {
  const r = repository(t); if (!r) return;
  const select = on => r.edit('docs/STATE.md', on ? '**Feature:** none' : '**Feature:** [Import](feature/IMPORT.md)', on ? '**Feature:** [Import](feature/IMPORT.md)' : '**Feature:** none');
  r.git('add', ...tracked); const first = r.commit();
  r.edit('docs/worklog/IMPORT.md', /$/, passRecord('Verification final', first));
  r.set('Verification', '[Latest](worklog/IMPORT.md#verification-final)'); r.set('Code ref', first); r.git('add', 'docs');
  const second = r.commit(first);
  // The checkpoint goes idle and other work changes the product.
  select(false); r.write('package.json', '{}\n'); r.git('add', 'docs', 'package.json');
  r.set('Base commit', r.commit(second));
  select(true); r.git('add', 'docs');
  r.expect(1, /#verification-final records PASS for commit [0-9a-f]{40}, but this commit differs from it in package\.json\. .*To start a round, point State at a new verification section instead\./);
  // Selected again with a new section, the work makes no claim until that section is filled.
  r.edit('docs/worklog/IMPORT.md', /$/, notRunRecord('Verification reopened'));
  r.set('Verification', '[Latest](worklog/IMPORT.md#verification-reopened)'); r.set('Code ref', 'working-tree'); r.git('add', 'docs');
  r.expect(0, /the staged changes keep the verification record/);
});
test('a feature becomes Done only in a commit whose State selects it', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.edit('docs/feature/IMPORT.md', '**Status:** Building', '**Status:** Done 2026-09-10\n**Evidence:** [Checked](../worklog/IMPORT.md#verification-b2)');
  r.edit('docs/ROADMAP.md', '| Building |', '| Done 2026-09-10 |');
  r.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none'); r.git('add', 'docs');
  r.expect(1, /docs\/feature\/IMPORT\.md: Status becomes Done 2026-09-10 in this commit while docs\/STATE\.md selects no feature\./);
  r.edit('docs/STATE.md', '**Feature:** none', '**Feature:** [Import](feature/IMPORT.md)'); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
  // A label dropped by the commit that completes the feature still governs it: HEAD carries the label.
  r.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none'); r.edit('docs/feature/IMPORT.md', '**Handoff:** v1\n', ''); r.git('add', 'docs');
  r.expect(1, /docs\/feature\/IMPORT\.md: Status becomes Done 2026-09-10 in this commit while docs\/STATE\.md selects no feature\./);
  // A feature the Handoff contract never governed is not assessed here.
  r.edit('docs/feature/IMPORT.md', '**Status:** Done 2026-09-10', '**Status:** Building'); r.git('add', 'docs'); r.set('Base commit', r.commit());
  r.edit('docs/feature/IMPORT.md', '**Status:** Building', '**Status:** Done 2026-09-10'); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
  // The label and Governs are read without emphasis, Governs in any letter case.
  r.edit('docs/feature/IMPORT.md', '**Status:**', '**Handoff:** `v1`\n**Status:**'); r.git('add', 'docs');
  r.expect(1, /Status becomes Done 2026-09-10/);
  r.edit('docs/feature/IMPORT.md', '**Handoff:** `v1`\n', ''); r.git('add', 'docs'); r.expect(0, /Git state: OK/);
  r.edit('FLOCK.md', '**Done labels:** `Done`', '**Done labels:** `Done`\n**Governs:** All'); r.expect(1, /Status becomes Done 2026-09-10/);
});
test('a completion holds the index that only the Docs Map declares', t => {
  const r = repository(t); if (!r) return;
  r.edit('FLOCK.md', '## Index\n\n[Roadmap](docs/ROADMAP.md)\n\n', '');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  const completed = done(t), copy = p => r.write(p, readFileSync(join(completed.root, p)));
  ['docs/feature/IMPORT.md', 'docs/ROADMAP.md', 'docs/blueprint/IMPORT.md', 'docs/worklog/IMPORT.md'].forEach(copy); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
  // The roadmap is staged at Building while the working tree, which the document check passed, says Done.
  r.edit('docs/ROADMAP.md', '| Done 2026-09-10 |', '| Building |'); r.git('add', 'docs/ROADMAP.md'); r.edit('docs/ROADMAP.md', '| Building |', '| Done 2026-09-10 |');
  assert.equal(exitCode(check(r.root, { handoff: true })), 0);
  r.expect(1, /does not hold docs\/ROADMAP\.md as the document check read it\./);
});
test('the feature State selects is governed while active, labelled or not', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/feature/IMPORT.md', '**Handoff:** v1\n', '');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  const completed = done(t), copy = p => r.write(p, readFileSync(join(completed.root, p)));
  ['docs/feature/IMPORT.md', 'docs/ROADMAP.md', 'docs/blueprint/IMPORT.md', 'docs/worklog/IMPORT.md'].forEach(copy);
  r.edit('docs/feature/IMPORT.md', '**Handoff:** v1\n', ''); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
  // The roadmap is staged at Building while the working tree, which the document check passed, says Done.
  r.edit('docs/ROADMAP.md', '| Done 2026-09-10 |', '| Building |'); r.git('add', 'docs/ROADMAP.md'); r.edit('docs/ROADMAP.md', '| Building |', '| Done 2026-09-10 |');
  assert.equal(exitCode(check(r.root, { handoff: true })), 0);
  r.expect(1, /does not hold docs\/ROADMAP\.md as the document check read it\./);
  // Selected in HEAD, it stays governed in the commit that completes it and deselects it.
  r.git('add', 'docs'); r.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none'); r.git('add', 'docs');
  r.expect(1, /docs\/feature\/IMPORT\.md: Status becomes Done 2026-09-10 in this commit while docs\/STATE\.md selects no feature\./);
});
test('a completion is committed as the document check read it', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  const completed = done(t), copy = p => r.write(p, readFileSync(join(completed.root, p)));
  const documents = ['docs/feature/IMPORT.md', 'docs/ROADMAP.md', 'docs/blueprint/IMPORT.md', 'docs/worklog/IMPORT.md'];
  documents.forEach(copy); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
  // The index the document check compared with the feature is one of the documents it read.
  r.edit('docs/ROADMAP.md', '| Done 2026-09-10 |', '| Building |');
  r.expect(1, /docs\/feature\/IMPORT\.md: Status becomes Done 2026-09-10 in this commit, but the staged snapshot does not hold docs\/ROADMAP\.md as the document check read it\./);
  r.edit('docs/ROADMAP.md', '| Building |', '| Done 2026-09-10 |');
  // Staged as Done while the working tree, which the document check read, is back at Building.
  const feature = readFileSync(join(r.root, 'docs/feature/IMPORT.md'), 'utf8');
  r.edit('docs/feature/IMPORT.md', /\*\*Status:\*\* Done 2026-09-10\n\*\*Evidence:\*\* .*\n/, '**Status:** Building\n');
  r.expect(1, /docs\/feature\/IMPORT\.md: Status becomes Done 2026-09-10 in this commit, but the staged snapshot does not hold docs\/feature\/IMPORT\.md as the document check read it\./);
  // The evidence and the rounds count the same way, and line endings do not.
  r.write('docs/feature/IMPORT.md', feature.replace(/\n/g, '\r\n'));
  r.edit('docs/worklog/IMPORT.md', '**Result:** PASS', '**Result:** FAIL'); r.edit('docs/blueprint/IMPORT.md', '[x] B2', '[ ] B2');
  r.expect(1, /does not hold docs\/blueprint\/IMPORT\.md, docs\/worklog\/IMPORT\.md as the document check read them\./);
});
test('moving a completed feature document completes nothing', t => {
  const r = repository(t, done(t)); if (!r) return;
  r.edit('docs/STATE.md', '**Feature:** [Import](feature/IMPORT.md)', '**Feature:** none');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  const feature = readFileSync(join(r.root, 'docs/feature/IMPORT.md'), 'utf8');
  rmSync(join(r.root, 'docs/feature/IMPORT.md')); r.write('docs/feature/IMPORT-ROWS.md', feature.replace('# Import', '# Import rows'));
  for (const doc of ['docs/blueprint/IMPORT.md', 'docs/worklog/IMPORT.md', 'docs/ROADMAP.md']) r.edit(doc, /feature\/IMPORT\.md/g, 'feature/IMPORT-ROWS.md');
  r.git('add', '-A', 'docs');
  r.expect(0, /the staged changes keep the verification record/);
  // A document that arrives already complete is a completion all the same.
  r.write('docs/feature/EXPORT.md', '# Export\n\n**Handoff:** v1\n**Status:** Done 2026-09-12\n**Target:** v2\n\n## Goal\nWrite every accepted row to a file the next system reads.\n');
  r.git('add', 'docs');
  r.expect(1, /docs\/feature\/EXPORT\.md: Status becomes Done 2026-09-12 in this commit while docs\/STATE\.md selects no feature\./);
});
test('a committed PASS record cannot be edited, removed or renamed, only followed', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  const log = readFileSync(join(r.root, 'docs/worklog/IMPORT.md'), 'utf8');
  const staged = text => { r.write('docs/worklog/IMPORT.md', text); r.git('add', 'docs'); };
  staged(log.replace(digest, 'f'.repeat(64)));
  r.expect(1, /docs\/worklog\/IMPORT\.md#verification-b2: a committed PASS record was changed\./);
  staged(log.replace('**Acceptance:** PENDING', '**Acceptance:** PASS'));
  r.expect(1, /a committed PASS record was changed\./);
  staged(log.replace('## Verification B2', '## Verification old'));
  r.expect(1, /#verification-b2: a committed PASS record was removed or renamed\./);
  staged(`${log}\n## Merged - 2026-09-11\n\nPull request 7; the merge commit is named in State.\n${notRunRecord('Verification rework 2')}`);
  r.expect(0, /Git state: OK/);
  // A replace ref that makes Git answer with the committed text does not hide an edit.
  staged(log.replace(digest, 'f'.repeat(64)));
  r.git('replace', r.git('rev-parse', ':0:docs/worklog/IMPORT.md'), r.git('rev-parse', 'HEAD:docs/worklog/IMPORT.md'));
  r.expect(1, /a committed PASS record was changed\./);
});
test('a repeated heading cannot stand in for a committed record', t => {
  const r = repository(t); if (!r) return;
  // `Verification` and `Verification 1`: numbered alone, a second `Verification` would be `-1` as well.
  r.edit('docs/worklog/IMPORT.md', '## Verification B2', '## Verification\n\nSuperseded by the next section.\n\n## Verification 1');
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS'); r.set('Verification', '[Latest](worklog/IMPORT.md#verification-1)');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  const log = readFileSync(join(r.root, 'docs/worklog/IMPORT.md'), 'utf8'), record = log.slice(log.indexOf('## Verification 1') + '## Verification 1'.length);
  r.write('docs/worklog/IMPORT.md', `${log.replace(digest, 'f'.repeat(64))}\n## Verification${record}`); r.git('add', 'docs');
  r.expect(1, /#verification-1: a committed PASS record was changed\./);
  r.write('docs/worklog/IMPORT.md', `${log}\n## Verification\n\nA later remark.\n`); r.git('add', 'docs');
  r.expect(0, /Git state: OK/);
});
test('a merge in progress is reported as not compared', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); const first = r.commit(); r.set('Base commit', first);
  r.write('package.json', '{}\n'); r.git('add', 'package.json');
  r.expect(1, /still points at/);
  writeFileSync(join(r.root, '.git', 'MERGE_HEAD'), `${first}\n`);
  r.expect(0, /Note: a merge is in progress, so its staged changes were not compared with the verification record\.\r?\nGit state: OK \(docs\/STATE\.md agrees with Git on branch, base commit and time\)\./);
});
// A repository whose committed State points at a PASS record, with a product change staged.
function underPass(t) {
  const r = repository(t); if (!r) return undefined;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); const first = r.commit(); r.set('Base commit', first);
  r.write('package.json', '{}\n'); r.git('add', 'package.json');
  r.expect(1, /still points at/);
  return { ...r, first };
}
test('a tag or a branch named MERGE_HEAD is not a merge in progress', t => {
  const r = underPass(t); if (!r) return;
  r.git('tag', 'MERGE_HEAD'); r.expect(1, /still points at/);
  r.git('tag', '-d', 'MERGE_HEAD'); r.git('branch', 'MERGE_HEAD'); r.expect(1, /still points at/);
});
test('a checkpoint that is untracked, redirected or moved is still compared', t => {
  const r = underPass(t); if (!r) return;
  r.git('update-index', '--force-remove', 'docs/STATE.md');
  r.expect(1, /docs\/STATE\.md is the committed State, and this commit would hold no State at docs\/STATE\.md\./);
  r.git('add', 'docs/STATE.md');
  // FLOCK.md names another file in the working tree only: the committed State is still the one compared.
  const declaration = readFileSync(join(r.root, 'FLOCK.md'), 'utf8');
  r.write('docs/CHECKPOINT.md', readFileSync(join(r.root, 'docs/STATE.md'), 'utf8')); r.write('FLOCK.md', declaration.replaceAll('docs/STATE.md', 'docs/CHECKPOINT.md'));
  r.expect(1, /docs\/STATE\.md still points at docs\/worklog\/IMPORT\.md#verification-b2, whose Result is PASS, while this commit changes package\.json\./);
  // The move is staged with FLOCK.md: the moved State points at the same record, and FLOCK.md is product.
  r.git('add', 'FLOCK.md', 'docs/CHECKPOINT.md'); r.git('update-index', '--force-remove', 'docs/STATE.md');
  r.expect(1, /still points at docs\/worklog\/IMPORT\.md#verification-b2, whose Result is PASS, while this commit changes FLOCK\.md, package\.json\./);
  // A staged FLOCK.md that declares no State at all leaves nothing to compare, so it is refused as well.
  r.write('FLOCK.md', declaration.replace('**State:** [State](docs/STATE.md)\n', '')); r.git('add', 'FLOCK.md'); r.write('FLOCK.md', declaration);
  r.expect(1, /docs\/STATE\.md is the committed State, and this commit would hold no State, because FLOCK\.md as staged declares none\./);
});
test('FLOCK.md counts as product under a PASS record', t => {
  const r = underPass(t); if (!r) return;
  r.git('update-index', '--force-remove', 'package.json'); r.expect(0, /Git state: OK/);
  r.edit('FLOCK.md', /$/, '\nA remark for readers.\n'); r.git('add', 'FLOCK.md');
  r.expect(1, /whose Result is PASS, while this commit changes FLOCK\.md\./);
});
test('a staged State that is no checkpoint is refused, whatever the working tree holds', t => {
  const r = underPass(t); if (!r) return;
  const state = readFileSync(join(r.root, 'docs/STATE.md'), 'utf8');
  // The document check reads the working tree, so the State is put back there after each staging.
  const stageAs = text => { r.write('docs/STATE.md', text); r.git('add', 'docs/STATE.md'); r.write('docs/STATE.md', state); };
  stageAs('');
  r.expect(1, /docs\/STATE\.md as staged neither says Feature none nor links a Verification section\./);
  stageAs(state.replace(/^\*\*Verification:\*\*.*\r?\n/m, ''));
  r.expect(1, /docs\/STATE\.md as staged neither says Feature none nor links a Verification section\./);
  stageAs(state.replace('#verification-b2', '#Verification-B2'));
  r.expect(1, /docs\/STATE\.md as staged points at docs\/worklog\/IMPORT\.md#Verification-B2, which the staged snapshot does not hold\./);
  // The honest neighbours: the State as the document check read it, and a State that says it is idle.
  stageAs(state); const honest = gitState(r.root, r.env); assert.equal(honest.status, 1); assert.doesNotMatch(honest.stdout, /as staged/);
  stageAs(state.replace(/^\*\*Feature:\*\*.*$/m, '**Feature:** none')); r.expect(0, /Git state: OK/);
});
test('a State path in another letter case than Git tracks is reported, not read as no State', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.write('FLOCK.md', readFileSync(join(r.root, 'FLOCK.md'), 'utf8').replaceAll('docs/STATE.md', 'docs/state.md'));
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.write('package.json', '{}\n'); r.git('add', 'package.json');
  // Where the file system tells the two names apart, there is no State to read at all.
  r.expect(2, existsSync(join(r.root, 'docs/state.md')) ? /FLOCK\.md declares the State as docs\/state\.md, and Git tracks docs\/STATE\.md/ : /Cannot compare/);
});
test('a Docs Map location in another letter case than Git tracks is reported, not read as product', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.edit('docs/worklog/IMPORT.md', digest, 'f'.repeat(64)); r.git('add', 'docs');
  r.expect(1, /a committed PASS record was changed/);
  const declaration = readFileSync(join(r.root, 'FLOCK.md'), 'utf8');
  r.write('FLOCK.md', declaration.replace('| worklog | docs/worklog/ |', '| worklog | docs/Worklog/ |'));
  r.expect(2, /FLOCK\.md maps worklog to docs\/Worklog, and Git tracks docs\/worklog\/IMPORT\.md: write the location in the letter case Git tracks/);
  // A glob is resolved up to its first pattern, the index as the file it names.
  r.write('FLOCK.md', declaration.replace('| feature | docs/feature/ |', '| feature | Docs/feature/*.md |'));
  r.expect(2, /FLOCK\.md maps feature to Docs\/feature, and Git tracks docs\/feature\/IMPORT\.md/);
  r.write('FLOCK.md', declaration.replace('| index | docs/ROADMAP.md |', '| index | docs/roadmap.md |'));
  r.expect(2, /FLOCK\.md maps index to docs\/roadmap\.md, and Git tracks docs\/ROADMAP\.md/);
  r.write('FLOCK.md', declaration.replace('[Roadmap](docs/ROADMAP.md)', '[Roadmap](docs/roadmap.md)'));
  r.expect(2, /FLOCK\.md maps index to docs\/roadmap\.md, and Git tracks docs\/ROADMAP\.md/);
});
test('a State path whose letter case only the staged FLOCK.md changes is reported as such', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.write('FLOCK.md', readFileSync(join(r.root, 'FLOCK.md'), 'utf8').replaceAll('docs/STATE.md', 'docs/state.md')); r.git('add', 'FLOCK.md');
  r.expect(2, existsSync(join(r.root, 'docs/state.md')) ? /FLOCK\.md declares the State as docs\/state\.md, and Git tracks docs\/STATE\.md/ : /Cannot compare/);
});
test('the commit gate reads Result and Feature without emphasis, and none in any letter case', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** `PASS`');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.write('package.json', '{}\n'); r.git('add', 'package.json');
  r.expect(1, /whose Result is PASS, while this commit changes package\.json\./);
  r.git('update-index', '--force-remove', 'package.json');
  r.edit('docs/STATE.md', /^\*\*Feature:\*\*.*$/m, '**Feature:** None'); r.git('add', 'docs/STATE.md');
  r.expect(0, /Git state: OK/);
});
test('the commit that adopts Flock in a repository with history is compared, not refused', t => {
  const r = repository(t); if (!r) return;
  r.git('add', 'src'); r.set('Base commit', r.commit());
  r.git('add', ...tracked); r.expect(0, /the staged changes keep the verification record/);
});
test('a State that Git does not track is reported as not compared', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); r.git('update-index', '--force-remove', 'docs/STATE.md'); r.set('Base commit', r.commit());
  r.write('package.json', '{}\n'); r.git('add', 'package.json');
  r.expect(2, /Cannot compare: Git tracks no State: neither HEAD nor the staged snapshot holds docs\/STATE\.md/);
});
test('a State that this commit changes is compared with Git as staged', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit();
  r.set('Branch', 'no-such-branch'); r.set('Base commit', 'b'.repeat(40)); r.set('Updated', '2099-01-01T00:00:00Z'); r.git('add', 'docs/STATE.md');
  r.set('Branch', 'main'); r.set('Base commit', first); r.set('Updated', new Date().toISOString());
  const run = gitState(r.root, r.env); assert.equal(run.status, 1, run.stdout + run.stderr);
  for (const said of [/docs\/STATE\.md as staged: Branch says no-such-branch; Git reports main\./, /docs\/STATE\.md as staged: Base commit b{40} is neither HEAD/, /docs\/STATE\.md as staged: Updated 2099-01-01T00:00:00Z is in the future\./]) assert.match(run.stdout, said);
  assert.doesNotMatch(run.stdout, /Git state: docs\/STATE\.md: /);
  // Staged as the working tree holds it, it is compared once; left out of a code-only commit, it is not compared.
  r.git('add', 'docs/STATE.md'); r.expect(0, /Git state: OK/);
  r.git('read-tree', 'HEAD'); r.write('src/import.mjs', code + '// next\n'); r.git('add', 'src'); r.expect(0, /Git state: OK/);
});
test('a committed document whose object is missing is not compared, not read as absent', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); const first = r.commit();
  r.git('update-index', '--cacheinfo', `100644,${'1'.repeat(40)},docs/STATE.md`);
  const damaged = r.git('commit-tree', r.git('write-tree', '--missing-ok'), '-p', first, '-m', 'damaged'); r.git('update-ref', 'HEAD', damaged);
  r.set('Base commit', damaged); r.git('add', 'docs/STATE.md');
  r.write('package.json', '{}\n'); r.git('add', 'package.json');
  r.expect(2, /Cannot compare: the committed docs\/STATE\.md names an object the repository lacks/);
});
test('a branch name that begins or ends with an underscore can be recorded', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  for (const written of ['main', '__main__', '`main`', '**main**']) { r.set('Branch', written); r.expect(0, /Git state: OK/); }
  r.git('checkout', '-q', '-b', '_wip_');
  for (const written of ['`_wip_`', '**`_wip_`**']) { r.set('Branch', written); r.expect(0, /Git state: OK/); }
  r.set('Branch', '_wip_'); r.expect(1, /Branch says wip; Git reports _wip_\./);
  r.git('checkout', '-q', '-b', 'release_');
  for (const written of ['release_', '`release_`']) { r.set('Branch', written); r.expect(0, /Git state: OK/); }
  assert.deepEqual(['_wip', 'wip_', '__in_progress__', '_a_', '` _x `'].map(plain), ['_wip', 'wip_', 'in_progress', 'a', '_x']);
});
test('a submodule entry is compared whatever its ignore setting says', t => {
  const r = repository(t); if (!r) return;
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); r.git('update-index', '--add', '--cacheinfo', `160000,${'b'.repeat(40)},lib`);
  r.set('Base commit', r.commit());
  r.git('update-index', '--cacheinfo', `160000,${'c'.repeat(40)},lib`);
  r.expect(1, /while this commit changes lib\./);
  r.write('.gitmodules', '[submodule "lib"]\n\tpath = lib\n\turl = ./lib\n\tignore = all\n');
  r.expect(1, /while this commit changes lib\./);
  r.git('config', 'submodule.lib.ignore', 'all'); r.expect(1, /while this commit changes lib\./);
});
test('git-state reads the index without starting the configured file-system monitor', t => {
  const r = repository(t); if (!r) return;
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.write('src/import.mjs', code + '// staged\n'); r.git('add', 'src');
  const monitor = r.tripwire('fake-fsmonitor');
  r.git('config', 'core.fsmonitor', monitor.program);
  r.run(['diff-index', '--cached', '--name-only', 'HEAD']);
  if (!monitor.tripped()) { t.skip('the file-system monitor could not be triggered here'); return; }
  monitor.reset();
  r.expect(0, /the staged changes keep the verification record/);
  assert.equal(monitor.tripped(), false);
  // The same setting handed over in the environment is overridden as well.
  r.git('config', '--unset', 'core.fsmonitor');
  r.expect(0, /the staged changes keep the verification record/, { ...r.env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.fsmonitor', GIT_CONFIG_VALUE_0: monitor.program });
  assert.equal(monitor.tripped(), false);
});
test('a superpowers completion commit carries documents only, and code after it waits for the reopening record', t => {
  const r = repository(t, exampleCopy(t, 'superpowers')); if (!r) return;
  const files = [...tracked, 'test'], sha = p => createHash('sha256').update(readFileSync(join(r.root, p))).digest('hex');
  r.set('Branch', 'main'); r.git('add', ...files); const start = r.commit();
  r.edit(sp.plan, /^- \[ \] T/gm, '- [x] T');
  r.edit(sp.design, '**Status:** Building', '**Status:** Done 2026-12-02\n**Evidence:** [Final](../../worklog/2026-12-02-article-slugs.md#verification-final)');
  r.edit('docs/ROADMAP.md', '| Building |', '| Done 2026-12-02 |');
  r.edit(sp.worklog, /$/, `\n## Verification final\n\n**Result:** PASS\n**Checks:** node --test test/slug.test.mjs; every test passed. No goal or decided behavior is left without a test.\n**Checked:** 2026-12-02T11:00:00+07:00\n**Code ref:** ${start}\n**Acceptance:** NOT-REQUIRED\n\n| File | SHA256 |\n|---|---|\n| [Source](../../src/slug.mjs) | ${sha('src/slug.mjs')} |\n| [Test](../../test/slug.test.mjs) | ${sha('test/slug.test.mjs')} |\n| [Design](../superpowers/specs/2026-12-02-article-slugs-design.md) | ${sha(sp.design)} |\n`);
  r.set('Round', 'T3'); r.set('Verification', '[Final](worklog/2026-12-02-article-slugs.md#verification-final)'); r.set('Code ref', start); r.set('Base commit', start);
  // A file that no fingerprint covers passes the document checks, so only the commit gate can refuse it.
  r.write('package.json', '{ "type": "module" }\n'); r.git('add', ...files, 'package.json');
  assert.deepEqual(check(r.root, { handoff: true }).handoff.issues, []);
  r.expect(1, /#verification-final records PASS for commit [0-9a-f]{40}, but this commit differs from it in package\.json\./);
  r.git('update-index', '--force-remove', 'package.json'); r.expect(0, /Git state: OK/);
  const done = r.commit(start); r.set('Base commit', done); r.git('add', 'docs', 'package.json');
  r.expect(1, /still points at docs\/worklog\/2026-12-02-article-slugs\.md#verification-final, whose Result is PASS, while this commit changes package\.json\./);
  r.edit(sp.design, '**Status:** Done 2026-12-02', '**Status:** Building'); r.edit('docs/ROADMAP.md', '| Done 2026-12-02 |', '| Building |');
  r.edit(sp.worklog, /$/, '\n## Verification rework 2\n\n**Result:** NOT-RUN\n**Checks:** Reopened for a change after the final record; whole-feature checks have not run again.\n**Checked:** 2026-12-03T09:00:00+07:00\n**Code ref:** working-tree\n**Acceptance:** NOT-REQUIRED\n');
  r.set('Verification', '[Rework](worklog/2026-12-02-article-slugs.md#verification-rework-2)'); r.set('Code ref', 'working-tree');
  r.git('update-index', '--force-remove', 'package.json'); r.git('add', 'docs');
  assert.deepEqual(check(r.root, { handoff: true }).handoff.issues, []);
  r.expect(0, /Git state: OK/);
  r.set('Base commit', r.commit(done)); r.git('add', 'docs', 'package.json');
  r.expect(0, /Git state: OK/);
});
test('tools reached through a symlink or junction still run', t => {
  const dir = mkdtempSync(join(tmpdir(), 'flock-link-')), link = join(dir, 'tools');
  // Remove the link itself, never recursively: it points at the real tools directory.
  t.after(() => { try { unlinkSync(link); } catch { try { rmdirSync(link); } catch {} } try { rmdirSync(dir); } catch {} });
  try { symlinkSync(here, link, 'junction'); } catch (e) { if (['EPERM', 'EACCES'].includes(e.code)) { t.skip('link permission unavailable'); return; } throw e; }
  const viaLink = (tool, ...args) => spawnSync(process.execPath, [join(link, tool), ...args], { encoding: 'utf8', env: gitEnv });
  assert.match(viaLink('check.mjs', '--help').stdout, /Usage/);
  assert.match(viaLink('git-state.mjs', '--help').stdout, /Usage/);
  assert.equal(viaLink('check.mjs', join(dir, 'missing'), '--handoff').status, 2);
  assert.equal(viaLink('git-state.mjs', join(dir, 'missing')).status, 2);
});
test('tools reached through an extended-length Windows path still run', t => {
  if (process.platform !== 'win32') { t.skip('Windows path form'); return; }
  for (const tool of ['check.mjs', 'git-state.mjs']) {
    const run = spawnSync(process.execPath, [`\\\\?\\${join(here, tool)}`, '--help'], { encoding: 'utf8', env: gitEnv });
    // Some Node versions, such as 22, refuse to start a script by this path: that is a failure, not a silent pass.
    if (run.status !== 0 && /run_main/.test(run.stderr)) { t.diagnostic(`${tool}: this Node cannot start a script by an extended-length path`); continue; }
    assert.match(run.stdout, /Usage/, `${tool}: exit ${run.status}, stderr: ${run.stderr}`);
  }
});
test('the pre-commit template refuses with the reason and passes a truthful checkpoint', t => {
  const r = repository(t); if (!r) return;
  r.write('hooks/pre-commit', readFileSync(resolve(here, '../spec/templates/pre-commit'), 'utf8')); chmodSync(join(r.root, 'hooks/pre-commit'), 0o755);
  const tools = { ...r.env, FLOCK_CHECKER: slashes(join(here, 'check.mjs')) };
  const hook = (runEnv = tools) => r.run(['-c', `core.hooksPath=${slashes(join(r.root, 'hooks'))}`, 'hook', 'run', 'pre-commit'], { env: runEnv });
  const refused = (pattern, runEnv) => { const run = hook(runEnv); assert.equal(run.status, 1, run.stdout + run.stderr); assert.match(run.stderr, pattern); };
  if (/is not a git command/.test(hook().stderr)) { unavailable(t, 'this Git has no "hook run" (Git 2.36 or newer has it)'); return; }
  if (spawnSync('node', ['--version'], { env: tools }).error) { unavailable(t, 'node is not on PATH for the hook'); return; }
  refused(/checkpoint disagrees with Git/);
  r.set('Base commit', 'uncommitted');
  const passed = hook(); assert.equal(passed.status, 0, passed.stdout + passed.stderr);
  // The reminder names the checkpoint by its file name in any folder, or by its whole path, read as text.
  const reminded = (runEnv = tools) => { const run = hook(runEnv); assert.equal(run.status, 0, run.stdout + run.stderr); return /checkpoint file not staged/.test(run.stderr); };
  assert.equal(reminded(), false, 'nothing is staged');
  r.write('docs/ghi chú.md', '# Notes\n'); r.write('archive/STATE.md', '# An old checkpoint\n'); r.write('docs/STATE.md.bak', 'x\n'); r.git('add', 'docs/ROADMAP.md', 'docs/ghi chú.md', 'docs/STATE.md.bak');
  assert.equal(reminded(), true, 'a file whose name only holds the checkpoint name is not the checkpoint'); assert.match(hook().stderr, /updates STATE\.md/);
  assert.equal(reminded({ ...tools, FLOCK_STATE: 'docs/ghi chú.md' }), false, 'a path Git would quote');
  for (const pattern of ['ghi ch..md', 'ghi ch?.md', 'ghi*']) assert.equal(reminded({ ...tools, FLOCK_STATE: pattern }), true, `the name is not a pattern: ${pattern}`);
  r.git('add', 'archive/STATE.md');
  assert.equal(reminded(), false, 'a bare name is any file of that name');
  assert.equal(reminded({ ...tools, FLOCK_STATE: 'docs/STATE.md' }), true, 'a path is that file alone');
  r.git('add', 'docs/STATE.md'); assert.equal(reminded({ ...tools, FLOCK_STATE: 'docs/STATE.md' }), false);
  r.git('rm', '-q', '-r', '--cached', '.'); rmSync(join(r.root, 'archive'), { recursive: true }); rmSync(join(r.root, 'docs/ghi chú.md')); rmSync(join(r.root, 'docs/STATE.md.bak'));
  refused(/not found — commit refused because nothing was checked/, { ...tools, FLOCK_CHECKER: slashes(join(r.root, 'absent/check.mjs')) });
  // The two tools copied without tools/lib/ cannot load: that is named, not reported as failed checks.
  for (const tool of ['check.mjs', 'git-state.mjs']) copyFileSync(join(here, tool), join(r.root, 'hooks', tool));
  refused(/hooks\/check\.mjs cannot run — commit refused because nothing was checked/, { ...tools, FLOCK_CHECKER: slashes(join(r.root, 'hooks/check.mjs')) });
  // A tool that exits 0 without doing anything, as one that does not see itself as the main module does, has not checked anything either.
  for (const tool of ['check.mjs', 'git-state.mjs']) r.write(`hooks/${tool}`, 'process.exitCode = 0;\n');
  refused(/hooks\/check\.mjs cannot run — commit refused because nothing was checked/, { ...tools, FLOCK_CHECKER: slashes(join(r.root, 'hooks/check.mjs')) });
  rmSync(join(r.root, 'hooks/check.mjs')); rmSync(join(r.root, 'hooks/git-state.mjs'));
  // A file no fingerprint covers passes the document checks; the comparison with the staged changes refuses it.
  r.edit('docs/worklog/IMPORT.md', '**Result:** FAIL', '**Result:** PASS');
  r.git('add', ...tracked); r.set('Base commit', r.commit());
  r.write('package.json', '{}\n'); r.git('add', 'package.json');
  refused(/the staged changes contradict a verification record/);
  r.git('update-index', '--force-remove', 'package.json');
  const documents = hook(); assert.equal(documents.status, 0, documents.stdout + documents.stderr);
  // A failed document check refuses by itself, though Git agrees with the checkpoint.
  r.edit('docs/blueprint/IMPORT.md', '[Import](../feature/IMPORT.md)', 'absent');
  refused(/document checks failed — reconcile/);
  r.edit('docs/blueprint/IMPORT.md', 'absent', '[Import](../feature/IMPORT.md)');
  // A real commit: Git hands the hook the index of that commit, which -a and a path argument build apart from the staged one.
  r.git('add', 'package.json'); r.set('Base commit', r.commit());
  const commitWith = (...args) => r.run(['-c', `core.hooksPath=${slashes(join(r.root, 'hooks'))}`, 'commit', '-q', '-m', 'checkpoint', ...args], { env: tools });
  r.write('package.json', '{ "type": "module" }\n');
  const all = commitWith('-a'); assert.equal(all.status, 1, all.stdout + all.stderr); assert.match(all.stderr, /the staged changes contradict a verification record/);
  r.git('add', 'package.json'); r.edit('docs/ROADMAP.md', '# Roadmap', '# Work index');
  const only = commitWith('--', 'docs/ROADMAP.md'); assert.equal(only.status, 0, only.stdout + only.stderr);
  r.git('update-index', '--force-remove', 'package.json');
  r.commit();
  r.git('remote', 'add', 'origin', pathToFileURL(join(r.root, 'elsewhere')).href); r.git('config', 'remote.origin.promisor', 'true');
  r.set('Base commit', 'c'.repeat(40));
  refused(/checkpoint could not be compared with Git/);
  r.edit('FLOCK.md', 'docs/feature/', 'docs/feature/{a,b}/*.md');
  refused(/document checks could not complete/);
});
test('git-state reports an undeclared checkpoint as unassessed, not as a pass', t => { const f = fixture(t); f.write('FLOCK.md', '# FLOCK.md\n## Docs Map\n'); assert.equal(gitState(f.root).status, 2); });

