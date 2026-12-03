#!/usr/bin/env node
// Compares the declared Handoff checkpoint with the actual Git repository, and
// the staged changes with the verification record they would be committed
// under. Unlike check.mjs this runs Git, with read-only plumbing commands only:
// it never writes, stages, switches or resets. No command verifies a signature,
// and lazy fetching and the file-system monitor are switched off, so repository
// configuration such as core.fsmonitor, gpg.program or a remote's upload-pack
// is not executed. Replace refs are ignored, so every object is read as it is
// stored. See docs/CHECKER.md.
import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, statSync } from 'node:fs';
import { delimiter, isAbsolute, join, resolve } from 'node:path';
import { docsMap, isMain, localRef, locationTest, maxFileBytes, reader } from './lib/files.mjs';
import { declaredState, fingerprintFile, fingerprintTables, timestamp } from './lib/handoff.mjs';
import { anchorSection, anchoredSections, labels, links, plain, section, statusLabel, vocabulary } from './lib/markdown.mjs';

// Hand-written timestamps are often rounded; allow that, not a different day.
const toleranceMs = 5 * 60 * 1000;
// Emphasis around a value and the letter case of the three keywords are not
// mismatches, here as in the checker.
const value = (state, name) => plain(state[name]);
const is = (text, keyword) => text.toLowerCase() === keyword;
// A full object name has HEAD's length, so a 40-character prefix of a SHA-256
// name is an abbreviation and not a full SHA.
const fullSha = (text, head) => /^[0-9a-f]+$/i.test(text) && text.length === head.length;

/** Pure comparison of State labels with observed Git facts; returns mismatches. */
export function compare(state, git, now = Date.now()) {
  const issues = [];
  const said = name => value(state, name) || 'nothing';
  const updated = timestamp(value(state, 'Updated')) ? Date.parse(value(state, 'Updated')) : NaN;
  if (Number.isNaN(updated)) issues.push('Updated is not a real ISO timestamp including timezone.');
  else if (updated > now + toleranceMs) issues.push(`Updated ${said('Updated')} is in the future.`);
  if (!git.repo) {
    for (const name of ['Branch', 'Base commit']) {
      if (!is(said(name), 'not-a-git-repo')) issues.push(`${name} says ${said(name)}; this directory is not the top level of a Git repository.`);
    }
    return issues;
  }
  const branch = said('Branch');
  if (git.branch ? branch !== git.branch : !is(branch, 'detached')) issues.push(`Branch says ${branch}; Git reports ${git.branch || 'detached'}.`);
  const base = said('Base commit');
  if (!git.head) {
    if (!is(base, 'uncommitted')) issues.push(`Base commit says ${base}; Git has no commit yet, so it is uncommitted.`);
  } else if (!fullSha(base, git.head)) issues.push(`Base commit says ${base}; HEAD is ${git.head}.`);
  else if (!git.baseInHistory) issues.push(`Base commit ${base} is neither HEAD (${git.head}) nor one of its ancestors.`);
  else if (updated + toleranceMs < git.baseTime) issues.push(`Updated ${said('Updated')} predates its own Base commit, committed ${new Date(git.baseTime).toISOString()}.`);
  return issues;
}

// An absolute program path taken from PATH alone. A bare `git` would let Windows,
// or a PATH with an empty entry, run a file planted in the inspected directory.
function findGit() {
  const names = process.platform === 'win32' ? ['git.exe', 'git.com'] : ['git'];
  for (const entry of (process.env.PATH ?? '').split(delimiter)) {
    const dir = entry.replace(/^"(.*)"$/, '$1');
    if (!isAbsolute(dir)) continue;
    for (const name of names) {
      const candidate = join(dir, name);
      try { if (statSync(candidate).isFile()) { accessSync(candidate, constants.X_OK); return candidate; } } catch { /* keep looking */ }
    }
  }
  return undefined;
}

/**
 * Git for the project root, or `undefined` when no program is found. Messages
 * are English, so the one "no repository here" answer can be recognized.
 * Nothing is fetched, so an object missing from a partial clone is not
 * downloaded. core.fsmonitor is overridden with an empty value, which every
 * Git version reads as "off": reading the index would otherwise start the
 * program that setting names. Replace refs are switched off: with one, Git
 * would answer with another object than the commit is going to store.
 */
function gitIn(root) {
  const program = findGit();
  if (!program) return undefined;
  const env = { ...process.env, LC_ALL: 'C', LANGUAGE: 'C', GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1' };
  const raw = (args, input) => spawnSync(program, ['-c', 'core.fsmonitor=', ...args], { cwd: root, env, input, maxBuffer: 64 * 1024 * 1024 });
  const answered = run => !run.error && run.status === 0;
  const git = (...args) => {
    const run = raw(args);
    return { ok: answered(run), status: run.status, out: (run.stdout ?? '').toString().trim(), err: run.error?.message ?? (run.stderr ?? '').toString().trim() };
  };
  // Whether a merge waits to be concluded: the marker file of this worktree.
  // The name is not resolved as a ref, which a tag or a branch called
  // MERGE_HEAD would answer as well.
  git.merging = () => {
    const marker = git('rev-parse', '--git-path', 'MERGE_HEAD');
    return marker.ok && marker.out ? existsSync(resolve(root, marker.out)) : undefined;
  };
  // What `git commit` would record against a commit: the index, without the
  // working tree and without entries only marked with `git add -N`. A
  // submodule entry is listed whatever `submodule.<name>.ignore` says: the
  // commit records it either way.
  const staged = (commit, ...options) => raw(['diff-index', '--cached', '--ita-invisible-in-index', '--ignore-submodules=none', '-z', ...options, commit, '--']);
  // The name under which the index holds a path, compared without letter case:
  // a file system that ignores case opens a file that Git does not find.
  git.tracked = path => {
    const run = raw(['ls-files', '--cached', '-z', '--', `:(top,icase,literal)${path}`]);
    return answered(run) ? run.stdout.toString().split('\0').filter(Boolean) : undefined;
  };
  // Of the given paths, the ones the index holds under exactly that name with
  // `['--cached']`, or with `['--modified', '--deleted']` the ones whose
  // working-tree file differs from the index.
  // A Windows command line holds about 32 000 characters, so a long list is asked in parts.
  // With `icase` the names are matched without letter case.
  git.listed = (paths, options, { icase = false } = {}) => {
    const found = new Set(), parts = [];
    for (const path of paths) {
      const spec = `:(top,${icase ? 'icase,' : ''}literal)${path}`, last = parts.at(-1);
      if (last && last.size + spec.length < 16000) { last.specs.push(spec); last.size += spec.length + 1; } else parts.push({ specs: [spec], size: spec.length + 1 });
    }
    for (const { specs } of parts) {
      const run = raw(['ls-files', '-z', ...options, '--', ...specs]);
      if (!answered(run)) return undefined;
      for (const name of run.stdout.toString().split('\0')) if (name) found.add(name);
    }
    return [...found];
  };
  // Paths that differ between a commit and the index.
  git.staged = commit => {
    const run = staged(commit, '--name-only', '--no-renames');
    return answered(run) ? run.stdout.toString().split('\0').filter(Boolean) : undefined;
  };
  // Staged paths that Git pairs with a path the same commit removes, new to old.
  git.moved = commit => {
    const run = staged(commit, '--name-status', '--find-renames', '--diff-filter=R');
    if (!answered(run)) return undefined;
    const fields = run.stdout.toString().split('\0'), pairs = new Map();
    for (let i = 0; i + 2 < fields.length; i += 3) pairs.set(fields[i + 2], fields[i + 1]);
    return pairs;
  };
  // Blob contents by name, `HEAD:<path>` or `:0:<path>` for the index. A path
  // that neither holds is absent from the result. Instead of a partial result,
  // the reason nothing can be concluded is returned as text.
  git.blobs = names => {
    const found = new Map(), failed = 'Git could not read the committed and staged documents';
    const shown = name => name.replace(/^HEAD:/, 'the committed ').replace(/^:0:/, 'the staged ');
    if (!names.length) return found;
    const run = raw(['cat-file', '--batch'], names.map(name => `${name}\n`).join(''));
    if (!answered(run)) return failed;
    let at = 0;
    for (const name of names) {
      const end = run.stdout.indexOf(10, at);
      if (end < 0) return failed;
      const header = /^[0-9a-f]+ (\w+) (\d+)$/.exec(run.stdout.toString('utf8', at, end));
      at = end + 1;
      if (!header) {
        // Git answers "missing" for an absent path and for an object the
        // repository lacks alike; only the second still names an object.
        const named = raw(['rev-parse', '--verify', '-q', name]);
        if (answered(named)) return `${shown(name)} names an object the repository lacks`;
        if (named.error || named.status !== 1) return failed;
        continue;
      }
      const size = Number(header[2]);
      if (header[1] === 'blob' && size > maxFileBytes) return `${shown(name)} exceeds ${maxFileBytes} bytes`;
      if (header[1] === 'blob') found.set(name, run.stdout.toString('utf8', at, at + size));
      at += size + 1;
    }
    return found;
  };
  return git;
}

const unreadable = (what, run) => ({ unreadable: run?.err ? `${what}: ${run.err.split('\n')[0]}` : what });

// Whether a full SHA names a commit that is HEAD or one of its ancestors. In a
// shallow or partial clone an absent object or ancestry is undecidable, not false.
function ancestry(git, commit, what) {
  const partial = git('config', '--get-regexp', '^(remote\\..*\\.promisor|extensions\\.partialclone)$').out
    .split('\n').some(line => line && !/ (false|no|off|0)$/i.test(line));
  const version = /(\d+)\.(\d+)/.exec(git('version').out);
  if (partial && !(version && (Number(version[1]) > 2 || (Number(version[1]) === 2 && Number(version[2]) >= 44)))) {
    return unreadable('a partial clone needs Git 2.44 or newer to be compared without fetching');
  }
  const incomplete = partial || git('rev-parse', '--is-shallow-repository').out === 'true';
  const undecidable = unreadable(`this shallow or partial clone lacks the history to decide whether ${commit} is an ancestor of HEAD`);
  const type = git('cat-file', '-t', commit);
  if (!type.ok || type.out !== 'commit') return !type.ok && incomplete ? undecidable : { inHistory: false };
  const ancestor = git('merge-base', '--is-ancestor', commit, 'HEAD');
  if (ancestor.status === 0) return { inHistory: true };
  if (incomplete) return undecidable;
  return ancestor.status === 1 ? { inHistory: false } : unreadable(`Git could not compare ${what} with HEAD`, ancestor);
}

/**
 * Observed Git facts for the project root: `{ repo: false }` when it is not the
 * top level of a repository, `{ unreadable }` when Git cannot give an answer.
 * An answer Git cannot give is never turned into a mismatch.
 */
export function observe(root, base = '', git = gitIn(root)) {
  if (!git) return { unreadable: 'git was not found in an absolute PATH entry' };
  const inside = git('rev-parse', '--is-inside-work-tree');
  // Only discovery finding nothing means "no repository"; a refusal or a broken
  // repository named by GIT_DIR or a worktree link is not evidence of that.
  if (!inside.ok) return /not a git repository \(or any/i.test(inside.err) ? { repo: false } : unreadable('Git cannot read this repository', inside);
  // A directory nested inside another repository is an exported snapshot, not that repository.
  if (inside.out !== 'true' || git('rev-parse', '--show-prefix').out !== '') return { repo: false };

  // The full ref name: --short would answer heads/main when a tag is also named main.
  const ref = git('symbolic-ref', '-q', 'HEAD').out;
  const facts = { repo: true, branch: ref.replace(/^refs\/heads\//, ''), head: '' };
  const head = git('rev-parse', '--verify', '-q', 'HEAD^{commit}');
  if (!head.ok) {
    // "No commit yet" is only true while the branch ref does not exist at all.
    const listed = ref ? git('for-each-ref', '--format=%(objectname)', ref) : undefined;
    return !listed || listed.out || listed.err.includes(ref) ? unreadable('HEAD cannot be resolved to a commit', listed?.err ? listed : head) : facts;
  }
  facts.head = head.out;
  if (!fullSha(base, facts.head)) return facts;

  const known = ancestry(git, base, 'the Base commit');
  if (known.unreadable) return known;
  facts.baseInHistory = known.inHistory;
  if (!known.inHistory) return facts;
  // Raw commit header: `git show` and `git log` can run gpg.program to verify a signature.
  const committer = /^committer .* (\d+) [+-]\d{4}$/m.exec(git('cat-file', 'commit', base).out.split('\n\n')[0]);
  if (!committer) return unreadable(`the commit time of ${base} cannot be read`);
  facts.baseTime = Number(committer[1]) * 1000;
  return facts;
}

const named = paths => `${paths.slice(0, 5).join(', ')}${paths.length > 5 ? ` and ${paths.length - 5} more` : ''}`;

/**
 * What the commit being made would do to the verification record: the staged
 * snapshot against HEAD. The working tree is read only to confirm that a
 * completion is committed as the document check read it. A PASS record stands for the
 * files that were checked, so nothing but documents may change under it, it
 * may not be edited once committed, and a feature is completed only while
 * State selects it. Returns `{ issues, notes }`, or `{ unreadable }`. A merge
 * is not compared: its staged changes are another branch's history.
 */
function stagedRecord(git, { flock, config, head, fs }) {
  const issues = [], notes = [];
  const merging = git.merging();
  if (merging === undefined) return unreadable('Git could not say whether a merge is in progress');
  if (merging) {
    notes.push('a merge is in progress, so its staged changes were not compared with the verification record.');
    return { issues, notes, skipped: true };
  }
  const changed = git.staged('HEAD');
  if (!changed) return unreadable('Git could not list the staged changes');
  if (!changed.length) return { issues, notes };

  // The committed State is the one the committed FLOCK.md declares, and the
  // staged State the one the staged FLOCK.md declares: a checkpoint that is
  // moved, untracked or redirected in the working tree is still compared.
  const declarations = git.blobs(['HEAD:FLOCK.md', ':0:FLOCK.md']);
  if (typeof declarations === 'string') return unreadable(declarations);
  const stateIn = text => text === undefined ? undefined : localRef('FLOCK.md', links(labels(section(text, 'Handoff', 2) ?? '').values.State)[0])?.path;
  const committedPath = stateIn(declarations.get('HEAD:FLOCK.md')), stagedPath = stateIn(declarations.get(':0:FLOCK.md'));

  // A document is a Markdown file in a Docs Map location, the index or State.
  let located;
  const mapped = docsMap(flock).rows.filter(row => row.ref);
  try { located = mapped.map(row => ({ kind: row.kind, covers: locationTest(row.ref.path) })); }
  catch (e) { return unreadable(`Docs Map: ${e.message}`); }
  const ofKind = kind => path => located.some(row => row.kind === kind && row.covers(path));
  // The index the checker reads: the Index section's link, or else the Docs Map's first index row.
  const indexLink = links(section(flock, 'Index', 2))[0];
  const index = indexLink ? localRef('FLOCK.md', indexLink)?.path : mapped.find(row => row.kind === 'index')?.ref.path;
  // A location in another letter case than Git tracks is read by a file system
  // that ignores case, while no path Git lists matches it: its documents would
  // count as product, and the rows below would never see them. A glob is
  // resolved up to the folder that holds its first pattern.
  const literalPart = path => { const glob = path.search(/[*?\[\]{}]/); return glob < 0 ? path : path.slice(0, Math.max(path.lastIndexOf('/', glob), 0)); };
  for (const [kind, path] of [...mapped.map(row => [row.kind, row.ref.path]), ['index', index]]) {
    // The State is resolved below, where the message names it as the State.
    const fixed = path && literalPart(path);
    if (!fixed || fixed === committedPath || fixed === stagedPath) continue;
    const names = git.tracked(fixed);
    if (!names) return unreadable(`Git could not list the tracked names of ${fixed}`);
    if (names.length && !names.some(name => name === fixed || name.startsWith(`${fixed}/`))) return unreadable(`FLOCK.md maps ${kind} to ${fixed}, and Git tracks ${named(names)}: write the location in the letter case Git tracks`);
  }
  const product = paths => paths.filter(path => path !== committedPath && path !== stagedPath && path !== index && !located.some(row => row.covers(path)));

  const both = path => [`HEAD:${path}`, `:0:${path}`];
  const texts = git.blobs([...new Set([committedPath, stagedPath].filter(Boolean)), ...changed.filter(ofKind('feature')), ...changed.filter(ofKind('worklog'))].flatMap(both));
  if (typeof texts === 'string') return unreadable(texts);
  // What State selects in one version: the feature, and the verification section it points at.
  const selection = (text, path) => {
    const state = labels(text ?? '').values;
    if (text === undefined || /^none$/i.test(plain(state.Feature))) return {};
    const evidence = localRef(path, links(state.Verification)[0]);
    return { feature: localRef(path, links(state.Feature)[0])?.path, evidence: evidence?.anchor ? evidence : undefined };
  };
  const committedState = committedPath && texts.get(`HEAD:${committedPath}`), stagedState = stagedPath && texts.get(`:0:${stagedPath}`);
  // A State that only a file system without letter case finds is not the file Git commits.
  if (stagedPath && stagedState === undefined) {
    const names = git.tracked(stagedPath);
    if (!names) return unreadable('Git could not list the tracked name of the State');
    if (names.length) return unreadable(`FLOCK.md declares the State as ${stagedPath}, and Git tracks ${named(names)}: write the path in the letter case Git tracks`);
  }
  // A committed checkpoint does not leave the record: without it nothing below could be compared.
  if (committedState !== undefined && stagedState === undefined) issues.push(`${committedPath} is the committed State, and this commit would hold no State${stagedPath ? ` at ${stagedPath}` : ', because FLOCK.md as staged declares none'}. A checkpoint is corrected or moved, with FLOCK.md, never removed or left out of the commit.`);
  // Without a State in either snapshot no row below can be compared.
  if (committedState === undefined && stagedState === undefined) {
    return unreadable(`Git tracks no State: neither HEAD nor the staged snapshot holds ${stagedPath ?? committedPath ?? 'a State that FLOCK.md declares'}. Commit the State together with the FLOCK.md that declares it`);
  }
  const was = selection(committedState, committedPath), now = selection(stagedState, stagedPath);
  const pointed = git.blobs([was.evidence?.path, now.evidence?.path].filter(Boolean).flatMap(both));
  if (typeof pointed === 'string') return unreadable(pointed);
  for (const [name, text] of pointed) texts.set(name, text);

  const where = ref => `${ref.path}#${ref.anchor}`;
  const verification = (version, ref) => {
    const body = anchorSection(texts.get(`${version}:${ref.path}`) ?? '', ref.anchor);
    return body === undefined ? undefined : labels(body).values;
  };
  const passed = record => plain(record?.Result) === 'PASS';

  // The State a commit holds reads as a checkpoint: idle, or pointing at a
  // verification section the same snapshot holds. The document check read the
  // working tree, so a State staged in another shape was checked by nothing.
  if (stagedState !== undefined && !/^none$/i.test(plain(labels(stagedState).values.Feature)) && !(now.evidence && verification(':0', now.evidence))) {
    issues.push(`${stagedPath} as staged ${now.evidence ? `points at ${where(now.evidence)}, which the staged snapshot does not hold` : 'neither says Feature none nor links a Verification section'}. Stage the State that the document check read, together with the worklog section it points at.`);
  }

  // The document check read the working tree, and hashed it for the fingerprints:
  // what a PASS claim stands on is committed as the check read it.
  const same = (a, b) => a !== undefined && b !== undefined && a.replace(/\r\n/g, '\n') === b.replace(/\r\n/g, '\n');
  // Of the documents the check read for the selected feature, the ones staged otherwise than the working tree holds them.
  const unread = (path, text) => {
    const read = [...new Set([path, path && localRef(path, links(labels(text ?? '').values.Blueprint)[0])?.path, now.evidence?.path, stagedPath, index].filter(Boolean))];
    const staged = git.blobs(read.map(p => `:0:${p}`));
    return typeof staged === 'string' ? staged : read.filter(p => !same(staged.get(`:0:${p}`), fs.text(p)));
  };
  const claim = now.evidence && verification(':0', now.evidence);
  const files = !passed(claim) ? [] : [...new Set((fingerprintTables(anchorSection(texts.get(`:0:${now.evidence.path}`) ?? '', now.evidence.anchor) ?? '')[0]?.rows ?? [])
    .map(row => fingerprintFile(now.evidence.path, row[0])?.path).filter(Boolean))];
  const hashed = (paths, round) => {
    if (!paths.length) return undefined;
    const held = git.listed(paths, ['--cached']), differing = git.listed(paths, ['--modified', '--deleted']);
    const absent = held && paths.filter(path => !held.includes(path));
    const anyCase = absent && git.listed(absent, ['--cached'], { icase: true });
    if (!differing || !anyCase) return unreadable('Git could not compare the fingerprinted files with the working tree');
    const parts = differing.map(path => `${path} differs from the staged one`);
    for (const path of absent) {
      const name = anyCase.find(other => other.toLowerCase() === path.toLowerCase());
      parts.push(name ? `${path} is tracked as ${name}: write the path in the letter case Git tracks` : `${path} is not tracked by Git`);
    }
    if (parts.length) issues.push(`${where(now.evidence)} records PASS for files this commit would not hold as they were hashed: ${named(parts)}. Stage the files that were checked, or check the ones that are staged.${round}`);
  };

  // An unchanged PASS claim covers documents only, and a fingerprinted one is staged as it was hashed.
  if (was.evidence && now.evidence && where(was.evidence) === where(now.evidence) && passed(verification('HEAD', was.evidence))) {
    const other = product(changed);
    if (other.length) issues.push(`${committedPath} still points at ${where(was.evidence)}, whose Result is PASS, while this commit changes ${named(other)}. A PASS record stands for the files that were checked: record the reopening, a new verification section that State points at, before changing anything else.`);
    const failed = hashed(files.filter(path => changed.includes(path)), '');
    if (failed) return failed;
  }

  // A PASS claim that this commit makes, or that State points at from this
  // commit on, names the commit that was checked. A record committed while
  // State pointed elsewhere was compared with nothing until it is selected.
  const standing = now.evidence !== undefined && passed(verification('HEAD', now.evidence));
  const selected = now.evidence !== undefined && (!was.evidence || where(was.evidence) !== where(now.evidence));
  const round = standing ? ' To start a round, point State at a new verification section instead.' : '';
  let uncompared = false, claimUnread;
  if (passed(claim) && (!standing || selected)) {
    const chosen = now.feature ? git.blobs([`:0:${now.feature}`]) : new Map();
    const unseen = typeof chosen === 'string' ? chosen : unread(now.feature, chosen.get(`:0:${now.feature}`));
    if (typeof unseen === 'string') return unreadable(unseen);
    // Reported below unless the feature's completion reports the same documents.
    if (unseen.length) claimUnread = `${where(now.evidence)} records PASS, but the staged snapshot does not hold ${named(unseen)} as the document check read ${unseen.length > 1 ? 'them' : 'it'}. Stage the documents that were checked, or check the ones that are staged.${round}`;
    const failed = hashed(files, round);
    if (failed) return failed;
    const checked = plain(claim['Code ref']);
    uncompared = !fullSha(checked, head);
    if (uncompared) notes.push(`${where(now.evidence)} records PASS for ${checked || 'no Code ref'}, which is not a full commit SHA, so the files in this commit were not compared with a checked commit.`);
    else {
      const known = ancestry(git, checked, 'the Code ref');
      if (known.unreadable) return known;
      const since = known.inHistory && (checked.toLowerCase() === head ? changed : git.staged(checked));
      if (!known.inHistory) issues.push(`${where(now.evidence)} records PASS for commit ${checked}, which is neither HEAD (${head}) nor one of its ancestors.${round}`);
      else if (!since) return unreadable(`Git could not compare the staged changes with ${checked}`);
      else if (product(since).length) issues.push(`${where(now.evidence)} records PASS for commit ${checked}, but this commit differs from it in ${named(product(since))}. A Code ref names a commit only when the checks ran on exactly that commit: run them on a commit that holds these files, then record that commit.${round}`);
    }
  }

  // A feature is completed while State selects it, so that its evidence is compared with the current files.
  const vocab = vocabulary(section(flock, 'Status Labels', 2)), doneLabels = vocabulary(config['Done labels'] ?? '');
  const governsAll = /^all$/i.test(plain(config.Governs));
  const complete = text => doneLabels.includes(statusLabel(labels(text ?? '').values.Status, vocab));
  const features = changed.filter(ofKind('feature'));
  // A completed document that Git pairs with one this commit removes was moved, not completed.
  const arrives = features.some(path => !texts.has(`HEAD:${path}`) && complete(texts.get(`:0:${path}`)));
  const movedFrom = arrives ? git.moved('HEAD') : new Map();
  if (!movedFrom) return unreadable('Git could not pair the staged documents with the ones this commit removes');
  // A feature HEAD governs stays governed in the commit that completes it, and the one State selects is governed while active.
  const governed = text => governsAll || plain(labels(text ?? '').values.Handoff) === 'v1';
  for (const path of features) {
    const text = texts.get(`:0:${path}`), before = texts.get(`HEAD:${movedFrom.get(path) ?? path}`);
    if (text === undefined || !complete(text) || complete(before)) continue;
    if (now.feature !== path && was.feature !== path && !governed(text) && !governed(before)) continue;
    const feature = labels(text).values;
    if (now.feature !== path) { issues.push(`${path}: Status becomes ${plain(feature.Status)} in this commit while ${stagedPath ?? "the staged snapshot"} selects ${now.feature ?? 'no feature'}. A feature is completed while State selects it, so that its evidence is compared with the current files.`); continue; }
    // The document check read the working tree: the completion it passed is the one committed.
    const differ = unread(path, text);
    if (typeof differ === 'string') return unreadable(differ);
    if (differ.length) { claimUnread = undefined; issues.push(`${path}: Status becomes ${plain(feature.Status)} in this commit, but the staged snapshot does not hold ${named(differ)} as the document check read ${differ.length > 1 ? 'them' : 'it'}. Stage the documents that were checked, or check the ones that are staged.`); }
  }
  if (claimUnread) issues.push(claimUnread);

  // Evidence stands as recorded.
  for (const path of changed.filter(ofKind('worklog'))) {
    const before = texts.get(`HEAD:${path}`), after = texts.get(`:0:${path}`);
    if (before === undefined || after === undefined) continue;
    const kept = new Map(anchoredSections(after).map(part => [part.anchor, part.body.trimEnd()]));
    for (const part of anchoredSections(before)) {
      if (!passed(labels(part.body).values) || kept.get(part.anchor) === part.body.trimEnd()) continue;
      issues.push(`${path}#${part.anchor}: a committed PASS record was ${kept.has(part.anchor) ? 'changed' : 'removed or renamed'}. Evidence stands as recorded: append a new verification section instead.`);
    }
  }
  // The State this commit records, when the commit changes it, for the comparison with Git.
  const recorded = stagedState !== undefined && stagedState !== committedState ? { path: stagedPath, labels: labels(stagedState).values } : undefined;
  return { issues, notes, recorded, uncompared };
}

function main(args) {
  const usage = 'Usage: node tools/git-state.mjs <repo> | --help';
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) { console.log(usage); return 0; }
  if (args.length !== 1 || args[0].startsWith('-')) { console.error(usage); return 2; }
  const errors = [];
  const fs = reader(args[0], errors);
  const flock = fs.text('FLOCK.md');
  const declared = flock === undefined ? undefined : declaredState(fs, flock);
  if (!declared?.text) {
    console.error(`Cannot compare: ${errors[0] ?? 'FLOCK.md declares no readable Handoff State.'}`);
    return 2;
  }
  const state = declared.labels.values, statePath = declared.ref.path, root = resolve(args[0]), git = gitIn(root);
  const facts = observe(root, value(state, 'Base commit'), git);
  if (facts.unreadable) { console.error(`Cannot compare: ${facts.unreadable}`); return 2; }
  // Without a commit there is no committed record for staged changes to contradict.
  const record = facts.repo && facts.head ? stagedRecord(git, { flock, config: declared.config.values, head: facts.head, fs }) : { issues: [], notes: [], skipped: true };
  if (record.unreadable) { console.error(`Cannot compare: ${record.unreadable}`); return 2; }
  const mismatches = compare(state, facts).map(issue => `${statePath}: ${issue}`);
  // The State a commit records is the checkpoint a fresh clone reads: when it
  // says something else than the one compared above, it is compared as well.
  const checkpoint = labels => ['Branch', 'Base commit', 'Updated'].map(name => value(labels, name)).join('\n');
  if (record.recorded && checkpoint(record.recorded.labels) !== checkpoint(state)) {
    const seen = observe(root, value(record.recorded.labels, 'Base commit'), git);
    if (seen.unreadable) { console.error(`Cannot compare: ${seen.unreadable}`); return 2; }
    mismatches.push(...compare(record.recorded.labels, seen).map(issue => `${record.recorded.path} as staged: ${issue}`));
  }
  mismatches.forEach(issue => console.log(`Git state: ${issue}`));
  record.issues.forEach(issue => console.log(`Git state: ${issue}`));
  record.notes.forEach(note => console.log(`Note: ${note}`));
  if (mismatches.length) console.log('Git state: FAILED. Record what Git reports in the checkpoint; never switch, reset or rewrite Git to match the document.');
  if (record.issues.length) console.log('Git state: FAILED. A verification record stands as committed; never edit it, unstage a record or deselect the feature to get a commit through.');
  if (!mismatches.length && !record.issues.length) console.log(`Git state: OK (${statePath} agrees with Git on branch, base commit and time${record.skipped || record.uncompared ? '' : '; the staged changes keep the verification record'}).`);
  return mismatches.length || record.issues.length ? 1 : 0;
}

// A failure of the tool itself is a comparison that could not be made, never a mismatch.
if (isMain(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`Cannot compare: git-state failed: ${e?.stack ?? e}`); process.exitCode = 2; }
}
