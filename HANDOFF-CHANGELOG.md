# Handoff extension changes

## v1 draft - 2026-09-10

- Optional document-first handoff: ownership, one current checkpoint, interrupted-
  round resume, actual code identity and evidence-gated completion.
- Preserve base Core/Flow 0.3 and historical CHANGELOG. Add no memory system, database,
  scheduler, agent platform, package dependency or automatic document writer.
- Fix ambiguous blueprint advice: observed code is not authority to change approved
  requirements. Feature acceptance remains distinct from implementation.
- Remove duplicate B1/B2 feature progress; blueprint owns the only round checklist.
- Extend templates with intermediate checkpoints, evidence and thin agent entrypoints.
- Replace ad-hoc parsing with shared readers: validate tables, ignore examples,
  expand documented globs, recurse, match exact status/date, reject symlinks and
  encoded escape paths, report scan limits/errors instead of silent zero counts.
- Correct MUST/SHOULD severity and check Flow backlinks. Preserve old blueprints alias.
- Add --handoff, --json, import-safe API and exit 2 for incomplete checks.
- Separate current verification from historical evidence. Retesting appends evidence;
  later code changes never require rewriting archived completion history.
- Add a complete intentionally unfinished example, automated regressions and a
  manual fresh-agent drill. The automated suite does not run live coding agents.
- Preserve the previous README verbatim as ADOPTION.md at the same directory level.
  Its relative links survive, but upstream prompts predate this optional extension.

Decision (2026-09-10): keep the base standard small and put handoff in an opt-in
versioned extension. Rejected: external memory, implicit status mutation, automatic
hash refresh, reading all history at startup, and state files owned by each agent.

## v1 draft - maintenance 2026-09-12

- Add `.gitattributes` (`* text=auto eol=lf`): recorded SHA-256 fingerprints cover
  raw bytes, so a CRLF checkout (Windows `core.autocrlf`) read honest evidence as
  stale. Rejected: normalizing line endings inside the checker — a byte-exact
  fingerprint is the point; documented in docs/CHECKER.md.
- Add CI running the self-test and example checks on Linux and Windows.
- `Feature:` idle marker `none` is now matched case-insensitively.
- Document that opening labels are read up to the first level-2 heading, and mark
  ADOPTION.md as the archived pre-extension README.
- Warn when the Docs Map declares multiple `index` locations (only the first is
  used) instead of silently dropping the rest.
- An index row linking a directory is a broken-link warning, not an incomplete
  scan; only genuine read failures still produce exit 2.
- spec/templates/AGENTS.md gains a mechanical end-of-task checklist so a missing
  checkpoint is a protocol violation, not an oversight. New pre-commit hook
  template fails commits on broken document checks and warns when the checkpoint
  file is unstaged; docs/ENFORCE.md explains the four enforcement layers.

## v1 draft - maintenance 2026-12-02

- An `http(s)` link in an index Docs cell is no longer reported as a broken or
  unsafe link; it failed `--handoff` on a valid roadmap row that also linked a
  pull request. Other non-local schemes there are still unsafe.
- Round IDs are read without emphasis markers or trailing punctuation, on both
  the blueprint and the State Round label: `B2: title` declared the ID `B2:` and
  could not match `Round: B2`. IDs differing only by punctuation are duplicates.
- New `tools/git-state.mjs` compares the State's Branch, Base commit and Updated
  with the actual repository using read-only Git plumbing commands. The
  pre-commit template now runs it and refuses a commit when they disagree, or
  when the comparison could not be made at all.
- The pre-commit template refuses the commit when Node, the checker or
  git-state cannot be found. It previously printed a notice and exited 0, so a
  gate that checked nothing looked like a pass.
- The pre-commit template names what happened: a failed check, an incomplete
  scan, a mismatch with Git, or a comparison that could not be made.
- `check.mjs` reached through a symlink, a junction or an extended-length
  `\\?\` path did nothing and exited 0, because it compared its typed path with
  the real path Node loaded. Both tools now compare real paths in one spelling;
  a vendored or linked `tools/` runs the checks.

Decision (2026-12-02): keep the checker free of Git and put the comparison in a
separate tool called from the hook. Base commit accepts HEAD or an ancestor so
that several commits can follow one checkpoint. Rejected: a `--git` flag on the
checker, which would break its read-files-only contract; requiring Base commit
to equal HEAD, which would force a State edit between every commit of a split
change; parsing State labels in shell inside the hook, which would duplicate the
Markdown reader and could not be covered by the regression suite; reading the
commit time with `git show` or `git log`, which can start `gpg.program` to
verify a signature; treating every Git failure as "not a repository", which
told the owner of a repository Git refused to read to record `not-a-git-repo`;
letting Git fetch a Base commit missing from a partial clone, which contacts a
remote and starts its configured upload-pack; starting Git by a bare name,
which on Windows runs a `git.exe` found in the inspected directory; treating a
Git error as "not an ancestor", which reported a correct checkpoint in a
shallow clone as a mismatch.

## v1 draft - superpowers pairing 2026-12-02

- New optional label `**Governs:** all` in the FLOCK Handoff section: every
  document in the mapped feature locations is assessed, labelled or not. Without
  it a new feature document that carried no label and was not selected in State
  passed `--handoff` and the commit gate unassessed. A value other than `all` is
  reported, not ignored. The default scope is unchanged.
- The duplicate-round message names what is repeated: the number of Rounds
  headings when there are several, and up to five repeated IDs with their
  counts. `Rounds heading and round IDs must be unique.` alone did not let the
  author of a long list find the cause, typically a step checklist under a
  subheading of Rounds. The message still opens with those words; a consumer
  comparing the whole sentence must compare the opening instead.
- Templates for a project that runs the superpowers skills unmodified:
  `FLOCK_SUPERPOWERS.md` maps the kit's default folders, and
  `AGENTS_SUPERPOWERS.md` is a section for the instruction file. New worked
  example `examples/superpowers` in the document shapes of superpowers 7.0.2,
  regression tests on those shapes, a CI step and docs/SUPERPOWERS.md.
- Base SPEC §3.4 gains an exception for a commit that the instruction file
  authorizes in advance; it is recorded in CHANGELOG.md.
- The pre-commit reminder about an unstaged checkpoint names who acts on it,
  the session that owns the checkpoint. A subagent that commits one task's code
  sees the reminder too and must not read it as an instruction to edit State.

Decision (2026-12-02): pair with the kit by declaration and change nothing in
the kit. The Docs Map points at the folders its skills already use, the
instruction file states owner preferences that the skills already defer to, and
the checker gains one scope option. One plan task is one round, written `T<N>`
in a Rounds section placed before the plan's own sections. Verification stays
NOT-RUN while tasks are committed, and one PASS record is written after the
final review. A code change after that record starts with a reopening record,
`Building` and a new NOT-RUN section: the way out an agent finds on its own,
deselecting the feature, makes the checker read the stale record as history.
Rejected: telling the kit to write elsewhere, since every
redirection is one more instruction an agent can miss and the Docs Map exists to
declare paths; changing the §3.5 counting rule so that step checkboxes under
task headings stop counting, since the rule belongs to the base spec and other
blueprints rely on subsection items counting; a wrapper feature document beside
each design document, which gives one scope two owners; reading the kit's
ledger from the checker or the hook, since it is ignored scratch that the kit
deletes and its format is the kit's to change; a check that every task heading
has a round, which would teach the checker one kit's heading format; a PASS
record per task, since each later task commit changes fingerprinted files and
the gate would then refuse the kit's own code-only commits; a worktree per
plan, where the resume point lives in a second checkout while the first still
says idle.

Decision (2026-12-02, the owner's): after the design document is approved,
nothing needs a manual approval. The instruction section starts the plan
without asking the owner to review it or to choose an execution method, with
subagent-driven-development declared, and authorizes the session that runs the
plan to push a `Done` feature, open its pull request, merge it with a merge
commit once its checks pass, and record the merge on the base branch. The
first draft of the section asked the owner at each of those points. `Review`
remains the state that waits for the owner, and a new worklog starts with
`**Acceptance:** NOT-REQUIRED` unless the design names an acceptance. Rejected:
declaring the kit's cheaper Native method, which leaves no independent review
before the final one when nobody reads the plan; a squash or rebase merge,
after which the commits that the worklog and State name are no longer in the
base branch's history; putting the record of the merge into the pull request,
since State must name the branch Git reports and that changes with the merge;
merging past a check that has not passed, or by a forced push.

## v1 draft - verification record at commit time 2026-12-02

Found by reviewing the superpowers pairing against this contract.

- `tools/git-state.mjs` also compares the staged snapshot with HEAD and refuses
  a commit that changes anything but documents while State still points at a
  committed PASS record; a new PASS record whose Code ref names a commit that
  the staged snapshot differs from in anything but documents; a governed
  feature that becomes Done while State does not select it; and a committed
  PASS section that is changed, removed or renamed. Fingerprints only cover the
  files a record lists, so a new or unlisted file passed under a PASS record,
  code could be committed together with the record that called it checked, a
  feature could be completed in the commit that deselected it, and a committed
  record could be rewritten. This refuses commits that passed before: after a
  verified round, the next code change needs a new verification section that
  State points at. docs/CHECKER.md lists what is not compared.
- Every Git command of that tool overrides `core.fsmonitor` with an empty
  value, since reading the index would start the program it names.
  docs/CHECKER.md said that no command reads the index; that is no longer so.
- Under `--handoff`, a Done label that Status Labels declares with a date
  placeholder must be written with a date on a governed feature. `Done` alone
  passed although the vocabulary makes the date part of the label. The base
  check is unchanged.
- The pre-commit template names the new refusal, and spec/templates/AGENTS.md
  says that a code change after a PASS record starts with a new verification
  section.
- `AGENTS_SUPERPOWERS.md` rewritten. New in it: the approval label on a design
  and the rule that an approved design changes only by the owner's dated
  supersession; one plan per design; a pending acceptance, and so `Review`,
  whenever a Critical or Important finding was not fixed, the session reviewed
  its own work or a ruling departs from the design; the design document among
  the fingerprints; verification headings numbered from 2; the record of a
  merge, of a kept branch and of discarded work; work without a plan; which
  commit is a task's BASE on resume; how an open branch takes the base branch
  in when State and the roadmap conflict.
- `FLOCK_SUPERPOWERS.md` says what the approved scope is and gives each Status
  label its meaning. docs/SUPERPOWERS.md corrects when the State and roadmap
  conflict arises: when the open branch is merged after any commit on the base
  branch that touches them, not when a second branch merges.

Decision (2026-12-02, the owner's): a feature with something left for the owner
stops at `Review` and is not merged by the session; the commit gate gains the
staged comparison although it refuses more than before; **SUPERSEDED
2026-12-03** work that has no plan is committed on the base branch and pushed
without a pull request.

Decision (2026-12-03, the owner's), replacing the superseded clause: no pull
request was ever ruled out. That clause was the wording of a review report,
which the owner accepted with the rest of it, and it said more than the owner
meant. What is meant is that the owner is not asked: the session commits work
that has no plan, and where it goes through a pull request the session opens
it and merges it itself. While a plan runs, such work may be committed on the
feature branch, which is quicker than switching to the base branch.

Decision (2026-12-02): put the staged comparison into git-state, which already
runs Git for the hook, and compare two snapshots without keeping history.
Rejected: comparing the working tree, where an unstaged reopening record would
let staged code through; a hook rule that makes worklogs append-only, since the
worklog template fills a NOT-RUN section in place and SPEC §4 supersedes in
place, so only a committed PASS section is protected; parsing the staged diff
in shell inside the hook, for the reason given for State labels above;
comparing a merge commit, whose staged changes are another branch's history;
refusing a commit that moves State to another record together with code, since
that is how the next round starts and no snapshot tells it from an evasion;
relaxing §5 so that requirements need no fingerprint, when the design document
can be hashed after its last label edit; having the session split a design
document when the planning skill proposes several plans, which rewrites an
approved document without the owner.

## v1 draft - review of the pairing and the commit gate 2026-12-03

Found by two independent reviews of the two sections above: one read the
instruction section against the kit's skills, one read the code of the gate. A
third and a fourth review read the corrected instruction section; what they
found is part of the list below.

- A repeated heading takes the next anchor suffix that no heading owns. Two
  `## Verification` headings beside `## Verification 1` gave two sections the
  anchor `verification-1`, and the gate compared a committed PASS record with
  the wrong one. A link to a repeated heading in such a document changes.
- The gate pairs a moved feature document with the one the same commit
  removes, so that moving a completed document is not read as completing it; a
  rename was refused before. A document added already complete still counts as
  completed in that commit.
- The gate leaves out a file only marked with `git add -N`, as the commit does,
  and every Git command of the tool ignores replace refs.
- A committed or staged document over the 2 MiB file limit ends the comparison
  with exit 2. The tool read such a document whole before.
- The note for a new PASS record whose Code ref is not a full commit SHA says
  that the files were not compared. docs/CHECKER.md named `working-tree` alone;
  an abbreviation and a branch name get the same note.
- The date placeholder of a Done label is `<date>` or `<YYYY-MM-DD>`. A label
  that Status Labels declares both with and without it may be written bare.
- Headings, opening labels and Rounds items are read in time proportional to a
  line's length. One heading holding a run of 2,000 spaces took seconds, and
  the time grew with the cube of the run. Links, round IDs and declared labels
  keep patterns that grow with its square; docs/CHECKER.md names the shapes.
- docs/CHECKER.md and docs/ENFORCE.md name what the hook never sees: a commit
  made by a cherry-pick, a revert, a rebase or a merge without conflicts, and
  an amend that fills in a record naming the commit it replaces. Both
  instruction templates forbid amending or rebasing a commit that a record
  names. spec/HANDOFF.md no longer says that a committed PASS record cannot be
  edited, only that the hook refuses the commit that does.
- `AGENTS_SUPERPOWERS.md`, new or changed: a design saved while State selects a
  feature leaves State alone, and one saved on the base branch while a feature
  branch is not merged is committed with a State that names that branch, and
  the owner is told; the approval label is written only on the owner's approval
  of that design; before a plan is written the session looks for an unmerged
  branch that already holds one; a check that fails at completion is repaired
  once, and one that still fails or cannot pass without the owner is recorded
  as FAIL with `Blocked`; a feature is reopened in place only until its branch
  is merged, afterwards on a new branch; an owner's decision that changes the
  design goes into the reopening record, and the tasks it adds run before
  completion is repeated; a merged `Review` feature that the owner settles
  without a code change is recorded on the base branch, where a failing check
  is reported and not repaired; the record of a merge always returns State to
  idle, and a merge on the base branch that conflicts in State and the roadmap
  only is concluded as that record; the base branch is pushed after such a
  record or after work without a plan, never for a design alone, and only when
  every commit the remote lacks is one the section put there; a pull request
  that cannot be merged is recorded in State; a branch that waits for the owner
  takes no other work and names what else it holds, and a design it holds
  reaches the base branch sooner only by being moved there and removed from the
  branch; a session in a linked worktree leaves the record to the checkout that
  holds the base branch; discarded work keeps its design document and every
  design that only its branch holds, and the owner is asked about all work
  outside the plan on it; uncommitted work found on resume belongs to the round
  State names; a subagent reports a refusal of the hook instead of editing a
  record.
- The superpowers example ignores `.superpowers/`, as the guide tells a project
  to do.
- The regression suite gains `tools/superpowers-lifecycle.test.mjs`: the
  sequence the instruction section prescribes, replayed commit by commit
  through the pre-commit template in scratch Git repositories, with the
  mistakes the hook refuses. `--self-test` runs it beside the checker's tests;
  it is skipped where Git or `node` is not on PATH.

Decision (2026-12-03): what the hook cannot see is documented and forbidden in
the instruction file, not gated. Rejected: a `pre-merge-commit` hook, because
the merge of a feature branch into its base branch carries a State that names
the feature branch until the record of the merge, so the gate would refuse
every such merge; checking on every commit that the Code ref of an unchanged
PASS record is still in history, which would refuse every commit in a shallow
clone and after a rewrite of history that the owner chose to make; reading
FLOCK.md from the index, when the checker that runs first in the same hook
reads it from the working tree; refusing a Done date in the future, since the
checker reads no clock and its result depends on the documents alone.

Decision (2026-12-03): keep the three remaining quadratic patterns and name
them. Rejected: hand-written scanners for links, round IDs and declared labels,
three more places for the reader to differ from the pattern it replaces, for
lines that only a contrived document holds; a timeout, which needs a worker or
a child process in a tool that reads synchronously and has no dependency.

Decision (2026-12-03): the section's answers where the owner's decisions say
nothing, each a sentence or two to change. A design committed on the base
branch is not pushed on its own; it goes out with the next push the section
authorizes. Work without a plan that the remote will not take directly goes
through a pull request of its own. While a plan runs, a new design and work
without a plan are committed on the feature branch, between two tasks; they
share its fate, so a branch that stops for the owner names them and a discard
brings the design over. A merged `Review` feature that the owner settles
without a code change is recorded on the base branch in two commits. A check
that still fails after the single repair the kit allows ends in `Blocked`. Two
of them departed from the sentence of 2026-12-02 on work without a plan, and
the owner ruled on both on 2026-12-03, as recorded at that sentence above: the
commit on the feature branch while a plan runs, and the pull request that the
session merges itself. The owner has not ruled on the other three. Rejected:
pushing every design commit, which
no decision of the owner covers; a branch per design, which opens a second
branch that changes State and the roadmap; switching to the base branch in the
middle of a plan for every design or small fix, which puts the work in
progress at risk and makes State change on two branches each time; asking the
owner before a design is committed on the base branch beside an unmerged
branch, as the section did before this review: a design that is declined and
left in a mapped folder fails the check of every later commit, brainstorming
commits its document in any case, and the owner approves the design, not each
commit.

## v1 draft - review of the whole codebase 2026-12-03

Found by four independent reviews of the working tree: the reader and the
checker, the Git gate and the hook, the regression suites and CI, and the
documents. A fifth review read the corrections; what it found is part of the
list below.

- Indentation is measured from the content of the enclosing list item. A task
  item nested four columns or a tab deep was read as indented code and left
  out, so a feature passed as Done with an unchecked nested round. A fence
  inside a list item is a fence, and code under an item is still code.
- `<!--` inside a backtick code span opens no comment. It hid the rest of the
  document up to the next `-->`, rounds and labels included.
- A file found by scanning a location is read under its name. A name holding
  `#` or `%` was parsed like a link and made the scan incomplete, exit 2. A
  scanned path holding a colon or a backslash is refused.
- A pipe table without outer pipes is a table, as GFM has it; a Docs Map
  written that way failed the base MUST. A heading ends a table.
- A link title after the destination is not part of the path. A titled link
  in a `**Feature:**` label failed the Flow backlink MUST.
- An item of an ordered list under Rounds is a round.
- The checker reads every value it compares without emphasis around it, as it
  read Status and as git-state read State: Handoff, Governs, Workspace, Base
  commit, Updated, Code ref, Snapshot, Result, Acceptance and Checked. Both
  tools share one reader for that. Underscores are emphasis only as the same
  run on both sides, and the content of a single code span is taken as it
  stands, so a branch named `_wip` or `_wip_` can be recorded.
- A backslash that ends a label's line is a line break, not part of the value.
- A file linked from an index Docs cell is checked for existence only. A link
  to a file over the 2 MiB limit made every check incomplete.
- A PROJECT that is a file is exit 2. It was reported as a missing FLOCK.md
  with exit 1.
- git-state finds the committed State through the committed FLOCK.md and the
  staged State through the staged one. Both were read at the path the
  working-tree FLOCK.md declares, so untracking State, moving it, or pointing
  an unstaged FLOCK.md at another file switched the first two refusals off
  without a note. A commit that would no longer hold the committed State is
  refused, and so is one whose staged State neither says `Feature: none` nor
  points at a verification section the staged snapshot holds: an emptied
  State, staged while the working tree kept the real one, passed both tools.
  These are the fifth and sixth row in docs/CHECKER.md. A State path whose
  letter case differs from the name Git tracks ends the comparison with
  exit 2; a file system that ignores case let the checker read it while Git
  found no State and compared nothing.
- `.git`, `node_modules` and `.venv` are skipped in any letter case. On a
  file system that ignores case, a Docs Map location `.GIT/` was read.
- A merge in progress is recognized by Git's marker file. A branch or tag
  named `MERGE_HEAD` was taken for one, and every staged comparison was
  skipped.
- A changed submodule counts as a staged change whatever its `ignore` setting
  says; `ignore = all`, also from an unstaged `.gitmodules`, hid it.
- The hook's reminder compares the checkpoint's name as text, with paths
  unquoted. It matched the name as a pattern anywhere in Git's quoted list of
  staged paths, so another file whose path merely held it kept the reminder
  silent, and a `FLOCK_STATE` starting with a hyphen was read as an option.
  `FLOCK_STATE` is a bare file name, looked for in any folder, or with a slash
  the path from the repository root.
- Tests for rules that no test exercised, each shown to fail when its rule is
  removed: Evidence into the feature's own worklog, Verification into the
  active worklog, readable Blueprint and Worklog links on completed work,
  fingerprints for every PASS record that State points at, a duplicate
  fingerprint row, FLOCK.md as product under a PASS record, the hook's
  reminder.
- The lifecycle replay counts a refusal only when the stage that printed the
  expected text is the stage that refused, and names the document where two
  could be meant. It now writes what the instruction section prescribes and it
  left out: the owner's word of the day committed before a local merge, the end
  of a hold recorded before the base branch is taken into a kept branch, the
  Final review entry, and the repair commits in the Checks of a repeated
  completion. A command that did not run no longer counts as a pass.
- The workflow's job has a time limit of 20 minutes.
- docs/SUPERPOWERS.md covers a project that already holds superpowers plans:
  each needs a Feature link before the first commit under the hook, on the
  owner's word. spec/templates/AGENTS.md names the checker where `tools/` is
  not vendored, and examples/handoff/AGENTS.md is that template again.
  docs/ADOPT.md names the labels an idle State leaves out. docs/CHECKER.md
  documents `options.limits` and says that the remaining quadratic patterns
  mean hours for one line at the file limit.

Decision (2026-12-03): the reader follows CommonMark's rule for indented code
in lists, in a reduced form: content columns of the open list items, a tab to
the next multiple of four, a thematic break that ends the lists. A line
indented deeper than that declares nothing, whether CommonMark would call it
code or the continuation of a paragraph. Rejected: counting every indented
task item as a round, which turns a quoted example under a list item into
progress; keeping a deeper line that continues a paragraph, tried first and
found to turn the wrapped rest of a round's title into a second round; a full
CommonMark block parser, which the base's promise of a small reader without
dependencies does not carry.

Decision (2026-12-03): where State is, for the staged comparison, is read from
Git, one FLOCK.md per snapshot. This narrows the decision of the same day
above to keep reading FLOCK.md from the working tree, on new evidence: a
reproduced commit that passed the gate with code under a PASS record. The rest
of FLOCK.md - Docs Map, Done labels, Governs - is still read from the working
tree, as the checker that runs first reads it. Rejected: refusing every commit
that stages FLOCK.md, since adding a Docs Map row is ordinary work; refusing a
commit whose staged State differs from the working-tree State at all, which
would refuse a code-only commit made while the next checkpoint is being
written.

Decision (2026-12-03): the reminder stays a reminder and stays in shell.
Rejected: moving it into git-state, which would make a code-only commit, the
commit the kit's implementers make all day, a matter for the gate.

## v1 draft - third review 2026-12-03

Found by four independent reviews of the working tree. The review of the tests
changed one line of code at a time: 40 of 48 such changes left both suites
green, so the suites now pin those rules first and the corrections follow.

- A `<!--` that opens no comment hides nothing: in indented code, after text on
  a line that does not close it, and as the complete comments `<!-->` and
  `<!--->`. Each hid the rest of the document, so a feature passed as Done
  with an unchecked round. A comment or fence that never closes is named with
  its line: a warning, and a failure under `--handoff` in the records it
  governs, since the reader cannot tell it from a mistake.
- A thematic break is measured from the enclosing list item. `- - -` under an
  item was read as a nested item, and the line below it as a round.
- A fingerprint File cell written as text or code names the file as it is.
  It was decoded like a link, so a name holding `#` or `%` read as stale.
- A value that is one code span is taken as it stands with any backtick run,
  asterisks included.
- A short 8.3 name such as `GIT~1` no longer reaches the Git directory; the
  scan is incomplete.
- git-state compares the State a commit records with Git when the commit
  changes it. A State staged with another Branch, Base commit or Updated than
  the working tree passed with "agrees with Git".
- A State that neither HEAD nor the staged snapshot holds is exit 2. Every
  staged comparison was off while the tool printed that the staged changes keep
  the record.
- A committed or staged document whose object the repository lacks is exit 2.
  It was read as absent.
- A State path whose letter case only the staged FLOCK.md changes is reported
  as a letter-case problem, exit 2, not as a State left out of the commit.
- A tool that cannot load, such as one copied without `lib/`, is named by the
  hook. A failure of either tool itself is exit 2. Both were reported as failed
  checks.
- `--self-test` runs every `tools/*.test.mjs`, and a test that needs `git`, a
  Git with `git hook run`, or `node` on the hook's PATH fails rather than skips
  unless `FLOCK_ALLOW_SKIP=1`. Without Git the suite was green with the whole
  gate, the hook and the lifecycle skipped. A directory junction test runs
  where file symlinks need a privilege. The partial-clone test accepts the
  message of a Git older than 2.44.
- Tests for rules that no test exercised: twelve Handoff MUSTs, the scan
  bounds and glob rule, the extent and Markdown case of a Docs Map location,
  `--` and the flow profile, the gate's reading without emphasis and its
  keywords in any letter case, the first commit that adopts Flock in a
  repository with history, and five minutes of tolerance ahead of the clock.
- docs: adding `.gitattributes` does not rewrite files already checked out;
  CHECKER.md gives the renormalizing commands. The instruction section no
  longer gives two rules for work without a plan that the remote refuses. The
  Vietnamese guide no longer promises two stops the section does not grant,
  and tells a repository without commits to record its first Base commit.
  README no longer says that only git-state runs Git.

Decision (2026-12-03): the reader shows text it is unsure about rather than
hide it, and reports what it cannot settle. A comment after text counts only
when it closes on its line, and an unclosed comment or fence is reported, not
guessed. Rejected: closing a comment at the next `-->` in the same paragraph as
CommonMark does, which needs the paragraph's extent the reduced reader does not
track; failing the base check on an unclosed comment, which the base standard
does not ask for.

Decision (2026-12-03): the staged State is compared with Git only when the
commit changes it. This keeps the decision of the same day not to refuse a
code-only commit while the next checkpoint is being written.

## v1 draft - fourth review 2026-12-03

- git-state resolves every Docs Map location and the index against the names
  Git tracks. A location written in another letter case, which a file system
  that ignores case reads while no path Git lists matches it, let a committed
  PASS record be edited and a feature be completed while State selected none;
  it is now exit 2, as the State path already was.
- A feature that HEAD governs stays governed in the commit that completes it:
  dropping `**Handoff:** v1` in that commit no longer releases it from the
  selection rule.
- A governed feature that becomes Done is committed as the document check read
  it: the staged feature, its blueprint, State and the worklog State points at
  must equal the working tree, line endings aside. A Done staged over a
  working tree put back to Building passed both tools.
- A Docs Map location is decoded once. The scan decoded it again, so a folder
  whose name holds `#` was silently not read and one holding `%` was refused.
- A file that a fingerprint names is hashed whatever its size; the 2 MiB limit
  is for documents. A file that could not be read is no longer also reported
  as stale evidence.
- docs: ENFORCE.md states the condition of the Code ref comparison, and
  CHECKER.md no longer says the lifecycle replay skips without Git.

Decision (2026-12-03): the working tree is read by git-state only to confirm
that a completion is committed as checked. Rejected: refusing every commit
whose staged documents differ from the working tree, which the earlier decision
not to block code-only commits rules out.

Decision (2026-12-03, owner): a PASS section is compared with its Code ref
whenever State comes to point at it, not only in the commit where it becomes
PASS. A record committed while State pointed elsewhere was otherwise compared
with nothing: written in one commit and selected in the next, it let State
claim PASS for a commit the code had moved away from. This reverses, for PASS
sections only, the earlier rejection of refusing a commit that moves State to
another record: a new NOT-RUN or FAIL section still starts a round with code in
the same commit. Accepted cost: selecting earlier work again after the product
changed, for example returning to a feature after work on another, takes a new
verification section.

## v1 draft - fifth review 2026-12-03

- A new or newly selected PASS claim is refused when a file its fingerprints
  name is not tracked by Git, or differs in the working tree from what is
  staged. The document check hashes the working tree, so a completion commit
  could pass both tools while holding other bytes than the ones hashed, and a
  fresh clone of it then failed `--handoff`.
- The index is one of the documents a completion must be staged as the document
  check read it. A Done committed with the roadmap row left unstaged passed.
- The result line no longer says the staged changes keep the record when the
  Code ref was not a full SHA and nothing was compared with a commit.
- The pre-commit template accepts a tool only when `--help` prints its usage,
  so a tool that exits 0 without starting fails the hook instead of passing it.
- The superpowers instruction section asks for the Code ref as the full SHA
  that `git rev-parse HEAD` printed; it promised a refusal that only a full SHA
  gives. CI also runs Node 26, the version this fork is used with.
- Removed ADOPTION.md, the preserved pre-extension README, and the Core/Flow
  examples `minimal` and `full`: nothing on the superpowers path used them, and
  Git history keeps them. Attribution stays in LICENSE, CHANGELOG.md and the
  README.

Decision (2026-12-03): a Code ref that is not a full SHA keeps getting a note,
not a refusal, as `spec/HANDOFF.md` permits `working-tree`; the instruction
section now asks for the full SHA instead. Rejected for now: treating such a
claim as naming HEAD, until real sessions show agents writing short SHAs anyway.
Rejected: hashing the staged blobs of fingerprinted files, which would refuse
every CRLF checkout that has no `eol=lf` attribute.

## v1 draft - sixth review 2026-12-03

- A path that resolves to the repository root with a closing slash, such as
  `./` or `docs/../`, is refused like `.`: the Docs Map row is warned about and
  not followed. It used to make the scan incomplete, exit 2, with a warning
  that the location did not exist yet.
- git-state finds the index where the checker does: the Index section's link,
  or else the first `index` row of the Docs Map. Without an Index section, a
  Done committed with the roadmap row left unstaged passed.
- The feature that State selects is governed in git-state as in the checker,
  label or not, so its completion is committed as the document check read it.
  An unlabelled selected feature was completed with the roadmap unstaged.
- The Vietnamese guide, docs/vibe-coding-guide.html, catches up with the fifth
  review: the final verification asks for the Code ref as a full SHA, and the
  refusal table lists fingerprinted files that are untracked or differ from what
  is staged, and a completion whose documents are not staged as checked.

## v1 draft - seventh review 2026-12-04

- A new or newly selected PASS claim is committed as the document check read
  it, Done or not: the staged worklog State points at, State, the selected
  feature, its blueprint and the index must equal the working tree, line
  endings aside. A stop at `Review` (PASS with acceptance pending) could commit
  a record with wrong or missing hashes, or a roadmap row nobody checked, and
  the record was then frozen.
- Under a standing PASS, a file the section fingerprints that this commit
  stages, such as the design document, must be staged as the working tree
  holds it.
- The feature that the committed State selects stays governed in the commit
  that completes it and deselects it, label or not.
- The fingerprint comparison asks Git in parts, so a record listing hundreds of
  files no longer exceeds the Windows command line and exits 2. A fingerprint
  in another letter case than Git tracks is named as such, not as untracked.
- The superpowers instruction section has the session confirm, before its
  first commit, that the Flock pre-commit hook is installed: a clone does not
  carry it, and without it nothing refuses a commit.
- docs/ENFORCE.md links the table of refusals in CHECKER.md instead of
  restating it.

Decision (2026-12-04): the working tree is read by git-state to confirm that a
new or newly selected PASS claim, and a completion, is committed as checked.
This widens the fourth-review decision from completions to PASS claims; a
commit that makes no PASS claim and completes nothing, such as a code-only
commit or a FAIL record, is still not compared with the working tree.
Rejected: having the hook export the index and run the checker on the export.
With `core.autocrlf=true` and no `eol=lf` attribute the export is CRLF, so a
commit staged exactly as checked is refused as stale evidence, and the hook
would run the repository's checkout filters.
