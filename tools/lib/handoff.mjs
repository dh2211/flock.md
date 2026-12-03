import { anchorSection, datedVocabulary, labels, links, pathValue, plain, roundId, rounds, section, sectionCount, statusLabel, tables, unclosed, validDate, vocabulary } from './markdown.mjs';
import { localRef } from './files.mjs';

/** The checkpoint FLOCK.md declares in its Handoff section, with both label blocks. */
export function declaredState(fs, flock) {
  const config = labels(section(flock, 'Handoff', 2) ?? '');
  const ref = localRef('FLOCK.md', links(config.values.State)[0]);
  const text = ref && fs.text(ref.path);
  return { config, ref, text, labels: labels(text ?? '') };
}

// The reader cannot tell an unclosed comment or fence from a mistake, so a tool says so.
export function hidesRest(text) {
  const line = unclosed(text ?? '');
  return line ? `line ${line} opens an HTML comment or a code fence that never closes, so nothing below it is read.` : undefined;
}

/**
 * The repository path a fingerprint File cell names, from the worklog at
 * `from`. A cell written as a link is decoded; one written as text or code is
 * the name as it is.
 */
export function fingerprintFile(from, cell) {
  const link = links(cell)[0];
  return link === undefined ? localRef(from, pathValue(cell), { literal: true }) : localRef(from, link);
}

/** The File/SHA256 tables of a verification section. */
export const fingerprintTables = body => tables(body).filter(t => t.header.join('|') === 'File|SHA256');

const present = value => Boolean(value?.trim() && !/^(?:<[^>]+>|[-\u2014]|todo|tbd)$/i.test(value.trim()));

// Names what is repeated, so the author of a long list can find it. The usual
// cause is a checklist under a subheading of Rounds that was meant as steps.
function roundProblems(headings, repeated) {
  const parts = [];
  if (headings > 1) parts.push(`${headings} Rounds headings`);
  if (repeated.length) {
    const named = repeated.slice(0, 5).map(([id, count]) => `${id || '(empty)'} (${count} items)`).join(', ');
    const more = repeated.length > 5 ? `, and ${repeated.length - 5} more` : '';
    parts.push(`repeated round ID${repeated.length > 1 ? 's' : ''} ${named}${more}`);
  }
  return `${parts.join('; ')}.${repeated.length ? ' Every task item under the Rounds heading is a round, including items under its subheadings.' : ''}`;
}
export const timestamp = s =>/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(s ?? '') && validDate(s.slice(0, 10)) && !Number.isNaN(Date.parse(s));

/** Optional Handoff v1 checks. No Git, product commands, models or network. */
export function checkHandoff(context) {
  const { fs, flock, docs, indexRows, vocab, inconsistencies, stateLocations = [], indexTableCount = 0 } = context;
  const issues = [], notes = [], scoped = new Set();
  const fail = (file, message) => issues.push(`${file}: ${message}`);
  // A record whose end the reader cannot see is not checked as if it were whole.
  const whole = (file, text) => { const problem = hidesRest(text); if (problem) fail(file, problem); };
  const { config: configLabels, ref: stateRef, text: stateText, labels: stateLabels } = declaredState(fs, flock);
  whole('FLOCK.md', flock);
  if (stateText) whole(stateRef.path, stateText);
  const settings = configLabels.values;
  for (const name of configLabels.duplicates) fail('FLOCK.md', `duplicate Handoff label ${name}.`);
  const doneLabels = vocabulary(settings['Done labels'] ?? '');
  const dated = datedVocabulary(section(flock, 'Status Labels', 2));
  if (sectionCount(flock, 'Handoff', 2) !== 1) fail('FLOCK.md', 'declare exactly one Handoff section before using --handoff.');
  if (indexTableCount !== 1) fail('FLOCK.md', 'handoff requires exactly one machine-writable index table, even when idle.');
  if (!doneLabels.length || doneLabels.some(l => !vocab.includes(l))) fail('FLOCK.md', 'Done labels must explicitly name declared Status Labels.');
  if (stateRef && (stateLocations.length !== 1 || !stateLocations.includes(stateRef.path))) fail('FLOCK.md', 'State must match exactly one state row in Docs Map.');
  if (!stateText) fail('FLOCK.md', 'State must link to one readable in-repository file.');
  for (const name of stateLabels.duplicates) fail(stateRef?.path ?? 'STATE', `duplicate label ${name}.`);
  // Machine values are read without emphasis around them, as the Status is.
  const state = stateLabels.values, workspace = plain(state.Workspace);
  const idle = /^none$/i.test(plain(state.Feature));
  const activeRef = idle ? undefined : localRef(stateRef?.path ?? 'STATE.md', links(state.Feature)[0]);
  if (activeRef) scoped.add(activeRef.path);
  // Governs: all brings every mapped feature into scope, so a document without
  // the per-feature label cannot slip past the gate. A mistyped value is
  // reported: ignoring it would silently fall back to the narrower default.
  const governs = plain(settings.Governs);
  const governsAll = /^all$/i.test(governs);
  if (governs && !governsAll) fail('FLOCK.md', 'unrecognized Governs value; only all is defined, so no additional feature is governed.');
  for (const [path, doc] of docs.feature) {
    const version = plain(doc.labels.Handoff);
    if (version && version !== 'v1') fail(path, 'unrecognized Handoff version; not assessed or rewritten as v1.');
    else if (governsAll || version === 'v1') scoped.add(path);
  }
  const stateFile = stateRef?.path ?? 'STATE';
  if (stateText) {
    for (const name of ['Updated', 'Branch', 'Base commit', 'Code ref', 'Workspace']) if (!present(state[name])) fail(stateFile, `missing ${name}.`);
    if (!/^(?:[0-9a-f]{40}(?:[0-9a-f]{24})?|uncommitted|not-a-git-repo)$/i.test(plain(state['Base commit']))) fail(stateFile, 'Base commit must be an observed full SHA, uncommitted or not-a-git-repo.');
    if (!timestamp(plain(state.Updated))) fail(stateFile, 'Updated must be a real ISO timestamp including timezone.');
    if (!['same-worktree', 'shared-snapshot'].includes(workspace)) fail(stateFile, 'Workspace must be same-worktree or shared-snapshot.');
    for (const name of ['Checkpoint', 'Next action', 'Working tree', 'Blockers', 'Guardrails']) {
      if (sectionCount(stateText, name, 2) !== 1 || !present(section(stateText, name, 2))) fail(stateFile, `missing, duplicate or empty ${name} section.`);
    }
    if (workspace === 'shared-snapshot') {
      const snapshot = localRef(stateFile, links(state.Snapshot)[0]);
      const cleanCommit = /^commit:[0-9a-f]{40}(?:[0-9a-f]{24})?$/i.test(plain(state.Snapshot));
      if (!cleanCommit && (!snapshot || !fs.stat(snapshot.path)?.isFile())) fail(stateFile, 'shared-snapshot needs an existing Snapshot link or commit:<full SHA>.');
      notes.push('Shared snapshot availability and Git identity still require receiver verification.');
    }
    if (!activeRef && !idle) fail(stateFile, 'Feature must link to current implementation work, or explicitly be none.');
    if (activeRef) {
      const feature = docs.feature.get(activeRef.path);
      if (!feature) fail(stateFile, 'active Feature is not readable through the Docs Map.');
      else {
        for (const kind of ['Blueprint', 'Worklog']) {
          const actual = localRef(stateFile, links(state[kind])[0]);
          const expected = localRef(activeRef.path, links(feature.labels[kind])[0]);
          if (!actual || !expected || actual.path !== expected.path || !docs[kind.toLowerCase()].has(actual.path)) fail(stateFile, `${kind} must match the active feature's readable link.`);
        }
        const bp = localRef(activeRef.path, links(feature.labels.Blueprint)[0]);
        const tasks = rounds(docs.blueprint.get(bp?.path)?.text ?? '');
        const round = roundId(state.Round);
        if (!present(state.Round) || !tasks.some(t => t.id === round)) fail(stateFile, 'Round must identify a task in the active blueprint Rounds.');
        if (tasks.find(t => t.id === round)?.done) notes.push(`${stateFile}: current round is closed; Next action must explain review or selection of the next round.`);
        const evidence = verifyEvidence(stateFile, state.Verification, false, true);
        if (evidence && plain(evidence.values['Code ref']) !== plain(state['Code ref'])) fail(stateFile, 'Verification Code ref differs from STATE Code ref.');
        const wl = localRef(activeRef.path, links(feature.labels.Worklog)[0]);
        if (evidence && evidence.path !== wl?.path) fail(stateFile, 'Verification must point into the active worklog.');
      }
    }
  }
  for (const path of scoped) {
    const feature = docs.feature.get(path);
    if (!feature) continue;
    whole(path, feature.text);
    for (const name of feature.duplicates) fail(path, `duplicate label ${name}.`);
    const status = statusLabel(feature.labels.Status, vocab);
    if (!status) fail(path, 'Status must match a declared label, optionally followed by a real date.');
    for (const item of inconsistencies.filter(i => i.feature === path || i.feature === '*')) fail(item.file, item.message);
    const rows = indexRows.filter(row => row.features.includes(path));
    if (rows.length !== 1) fail(path, `expected exactly one index row, found ${rows.length}.`);
    const bp = localRef(path, links(feature.labels.Blueprint)[0]);
    const wl = localRef(path, links(feature.labels.Worklog)[0]);
    for (const [kind, ref] of [['blueprint', bp], ['worklog', wl]]) {
      const target = ref && docs[kind].get(ref.path);
      if (!target) continue;
      whole(ref.path, target.text);
      for (const name of target.duplicates) fail(ref.path, `duplicate label ${name}.`);
      if (localRef(ref.path, links(target.labels.Feature)[0])?.path !== path) fail(ref.path, 'Feature label must identify its canonical parent feature.');
      if (kind === 'blueprint') {
        const headings = sectionCount(target.text, 'Rounds'), uses = new Map();
        for (const task of rounds(target.text)) uses.set(task.id, (uses.get(task.id) ?? 0) + 1);
        const repeated = [...uses].filter(([, count]) => count > 1);
        if (headings > 1 || repeated.length) fail(ref.path, `Rounds heading and round IDs must be unique: ${roundProblems(headings, repeated)}`);
      }
    }
    const complete = status && doneLabels.includes(status);
    if (complete) {
      // `Done <date>` makes the date part of the label; the bare label says when nothing.
      const written = plain(feature.labels.Status);
      if (dated.includes(status) && written.toLowerCase() === status.toLowerCase()) fail(path, `Status ${status} is declared with a date; write the day the work was completed, as ${status} <YYYY-MM-DD>.`);
      if (!bp || !docs.blueprint.has(bp.path) || !wl || !docs.worklog.has(wl.path)) fail(path, 'completed work needs readable Blueprint and Worklog links.');
      const tasks = rounds(docs.blueprint.get(bp?.path)?.text ?? '');
      if (!tasks.length || tasks.some(t => !t.done)) fail(path, 'completed work needs a nonempty, fully checked Rounds list.');
      const current = path === activeRef?.path;
      const evidence = verifyEvidence(path, feature.labels.Evidence, true, current);
      if (evidence && evidence.path !== wl?.path) fail(path, 'Evidence must point into this feature\'s worklog.');
      const latest = localRef(stateFile, links(state.Verification)[0]);
      if (current && evidence && (evidence.path !== latest?.path || evidence.anchor !== latest?.anchor)) fail(path, 'Active Done must use the same evidence as the latest State Verification.');
      if (!current) notes.push(`${path}: historical completion record checked structurally only; select this feature in State to revalidate current files. Do not rewrite history to match later code.`);
    }
  }
  return { issues: [...new Set(issues)], notes: [...new Set(notes)], scoped: [...scoped] };

  function verifyEvidence(from, value, complete, current) {
    const ref = localRef(from, links(value)[0]);
    const text = ref && fs.text(ref.path);
    const body = text && ref.anchor && anchorSection(text, ref.anchor);
    if (!body) { fail(from, 'verification needs a readable worklog link with an existing, explicit heading anchor.'); return undefined; }
    const parsed = labels(body), v = parsed.values;
    for (const key of parsed.duplicates) fail(ref.path, `duplicate verification label ${key}.`);
    for (const key of ['Result', 'Checks', 'Checked', 'Code ref', 'Acceptance']) if (!present(v[key])) fail(ref.path, `verification missing ${key}.`);
    const result = plain(v.Result), acceptance = plain(v.Acceptance);
    if (!['PASS', 'FAIL', 'NOT-RUN'].includes(result)) fail(ref.path, 'Result must be PASS, FAIL or NOT-RUN.');
    if (!timestamp(plain(v.Checked))) fail(ref.path, 'Checked must be a real ISO timestamp including timezone.');
    if (!['PASS', 'PENDING', 'NOT-REQUIRED'].includes(acceptance)) fail(ref.path, 'Acceptance must be PASS, PENDING or NOT-REQUIRED.');
    if (complete && (result !== 'PASS' || !['PASS', 'NOT-REQUIRED'].includes(acceptance))) fail(from, 'Done requires PASS and no pending acceptance.');
    const fingerprints = fingerprintTables(body);
    if (fingerprints.length > 1) fail(ref.path, 'ambiguous fingerprint tables.');
    const rows = fingerprints[0]?.rows ?? [];
    if ((complete || result === 'PASS') && !rows.length) fail(ref.path, 'PASS needs File/SHA256 fingerprints of the relevant verified files.');
    const seen = new Set();
    for (const row of rows) {
      const file = fingerprintFile(ref.path, row[0]);
      const expected = row[1]?.replace(/`/g, '').trim();
      if (row.length !== 2 || !file || !/^[0-9a-f]{64}$/i.test(expected ?? '')) { fail(ref.path, 'invalid File/SHA256 row.'); continue; }
      if (seen.has(file.path)) fail(ref.path, `duplicate fingerprint: ${file.path}.`);
      seen.add(file.path);
      if (file.path === ref.path) { fail(ref.path, 'evidence must not fingerprint itself.'); continue; }
      if (!current) continue;
      const actual = fs.hash(file.path);
      // A file that could not be read is reported as an incomplete check, not as stale evidence.
      if (actual === null) continue;
      if (actual !== expected.toLowerCase()) fail(ref.path, `stale or missing evidence file: ${file.path}; rerun relevant checks, never just refresh the hash.`);
    }
    return { path: ref.path, anchor: ref.anchor, values: v };
  }
}
