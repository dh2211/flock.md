# Checker reference

No install step or package dependencies. Node 18.20+ is the compatibility target;
local execution is verified on Windows with Node 26, and CI runs the self-test
and example checks on Linux and Windows with Node 18.20, 22 and 26.

| Command | Scope |
|---|---|
| `node tools/check.mjs PROJECT` | Base Core/Flow, counts and warnings |
| `node tools/check.mjs PROJECT --handoff` | Also the optional Handoff v1 contract |
| `node tools/check.mjs PROJECT --json` | Structured result without a prose prefix |
| `node tools/check.mjs --self-test` | Regression tests in disposable local fixtures and scratch Git repositories |
| `node tools/git-state.mjs PROJECT` | Separate tool: declared checkpoint and staged changes against the actual Git repository |

Exit 0: selected document checks passed. Exit 1: base MUST or selected handoff
violation. Exit 2: invalid usage, unreadable/unsafe input or incomplete scan; a
PROJECT that is a file, not a directory, is reported as such with exit 2.
Warnings do not become MUST errors. Planned missing directories remain valid for
fresh adoptions. `--` separates flags from a path beginning with `-`.

The import-safe API `check(repo, options)` retains lines/must and adds warnings,
errors, metrics and handoff. `exitCode(result)` applies CLI policy. options.handoff
selects the extension. `options.limits` may hold maxFiles, maxBytes, maxEntries
and maxDepth.

## Coverage

Validate the required Docs Map table. Discover explicitly mapped lifecycle docs,
read recognized labels and Rounds, check Flow backlinks including orphan mapped
documents. Warn about broken links, mirrored Status/Target drift, duplicate labels
and malformed index rows. Do not invent filename fallbacks for broken links.
The legacy `blueprints` kind remains readable as `blueprint` with a note.
An `http(s)` link in an index Docs cell, such as a pull request, is neither
followed nor reported broken; any other non-local link there is still unsafe.
A local file linked there is checked for existence only and never read, so a
large or binary file, such as a PDF, is a valid target.

Handoff verifies the active checkpoint and opted-in features. A feature opts in
with its own `**Handoff:** v1` label; `**Governs:** all` in the FLOCK Handoff
section opts in every mapped feature document at once, labelled or not, and any
other Governs value is reported as unrecognized. Values that a tool compares -
Status, Handoff, Governs, Workspace, Base commit, Updated, Code ref, Snapshot,
Result, Acceptance and Checked - are read without asterisks, backticks or the
same run of underscores on both sides, so a value written in bold or as code is
the bare value. The content of a single code span is taken as it stands.
Active evidence is
checked against listed file hashes. Completed inactive features receive structural
historical checks only, with an explicit note: later code changes do not rewrite
old results. Re-select work in State before closing/retesting it. An honest FAIL or
NOT-RUN can support continuation, not completion. A Done label that Status
Labels declares with a date placeholder, `<date>` or `<YYYY-MM-DD>`, must be
written with a date on a governed feature; the base check still accepts the
bare label, and so does a vocabulary that declares the label both ways. The
checker verifies that the date is a calendar date, not that it is the day the
work was completed.

## Supported syntax and bounds

ATX headings, bold opening labels, simple inline links and pipe tables, with or
without the outer pipes. Machine anchors remain fixed; prose may be Vietnamese
or another language. Fenced examples, HTML comments and indented code are
excluded from declarations, tables and progress. `<!--` inside a backtick code
span or in indented code opens no comment. A comment that begins a line may run
over the lines below it; one that begins after text counts only when it closes
on the same line, and `<!-->` and `<!--->` close themselves. A comment or fence
that never closes hides everything below it, which the reader cannot tell from
a mistake: the checker names its line in a warning, and `--handoff` fails when
it is in FLOCK.md, State, or a governed feature, its blueprint or its worklog.

Indentation is measured from the content of the enclosing list item, a tab
counting to the next multiple of four. A task item nested under another item
is therefore a round at any depth, an item of an ordered list (`1.` or `1)`)
counts like a bulleted one, and a fence may stand inside a list item. A line
four or more columns deeper than that content, or than the margin outside a
list, is code or text that continues a paragraph: it declares nothing, a task
item written there included. A thematic break (`---`, `- - -`, `***`) ends
the lists above it; its indentation is measured from the enclosing item as
well, so `- - -` under an item is a rule, not a nested item.

Opening labels are read from the top of the document up to the first level-2 or
deeper heading, not only the lines directly under the title. A backslash that
ends a label's line is a line break, not part of the value. Pipe cells support
escaped pipes. Angle-wrapped destinations may contain spaces; encode literal
parentheses in a link path. A title after the destination, in double quotes,
single quotes or parentheses, is not part of the path. Reference-style links,
arbitrary raw HTML blocks, setext headings and Markdown plugins are not machine
anchors.

A heading's link anchor is its text in lower case, keeping letters, digits,
underscores and hyphens and turning each whitespace character into a hyphen. A
repeated heading takes the suffix `-1`, `-2` and so on, past any anchor that
another heading already has, so no two headings of a document share one.

A round ID is the first whitespace-delimited token of a Rounds task item, read
without emphasis markers or trailing punctuation: `B2 - title`, `B2: title`,
`**B2** - title` and `__B2__ - title` all declare `B2`; an underscore inside an
ID such as `round_1` is kept. The State Round label is read the same way, so IDs
that differ only by punctuation are duplicates. A duplicate is reported by name
with its count, five names at most, along with the number of Rounds headings
when there is more than one. `repeated round ID Step (15 items)` means fifteen
task items under the Rounds heading begin with `Step`: usually a step checklist
under a subheading of Rounds, where every task item counts as a round.

Directories recurse. Globs support *, ?, and whole-segment **. Brace/class/extglob
patterns are rejected. Paths normalize inside the project; encoded backslashes
cannot escape on Windows. A file found by scanning a location is read under its
name as it is, so a name may hold `#` or `%`. Only a link is decoded: a link to
such a file, a Docs Map location included, writes them as `%23` and `%25`,
while a fingerprint File cell written as text or code names the file as it is.
A path that holds a colon or a backslash is rejected for cross-platform safety.
All symlinks and junctions, including internal ones, are rejected. .git,
node_modules and .venv are not read as project records, in any letter case;
a path that reaches one through a short 8.3 name such as `GIT~1` makes the
scan incomplete. Remote URLs are not followed.

Limits per mapped location: 10,000 matched Markdown files, 50,000 visited entries,
depth 64. Limit per document: 2 MiB; a file that a fingerprint names is product
and is hashed whatever its size. Crossing limits yields incomplete scan, exit 2,
never silent truncation, and a file that could not be read is reported as such,
not as stale evidence. Use a trusted stationary checkout: checks do not sandbox
a malicious process replacing files concurrently.

Headings, opening labels and Rounds items are read in time proportional to the
length of a line. Links, round IDs and declared labels are not. On one line, a
long run of `[` that no `]` closes, of spaces inside a link destination or a
declared label, or of punctuation inside a round's first word costs time that
grows with the square of its length: between one and two seconds for 20,000
characters and half a minute for 100,000 where this was measured. Only the file limit bounds
it: by that growth a single line of 2 MiB would take hours, so check only
documents you trust not to be built for that.

Fingerprints hash raw file bytes exactly as stored on disk. A checkout that
converts line endings — `core.autocrlf=true` on Windows producing CRLF — changes
the bytes and makes recorded SHA-256 evidence read as stale. Pin LF endings in
`.gitattributes` (`* text=auto eol=lf`) for evidence-covered files rather than
normalizing inside the checker: a byte-exact fingerprint is the point. The
attribute changes only the files Git writes from then on: a file already
checked out with CRLF keeps it until Git writes the file again, so a hash
taken in between turns stale at the next checkout of that file. In an
existing checkout, add the attribute from a clean working tree, since the last
two commands discard uncommitted changes, and let Git write every file again:

```sh
git add .gitattributes
git add --renormalize .
git commit -m "chore: pin LF line endings"
git rm -r -q --cached .
git reset -q --hard
```

## Comparing the checkpoint with Git

The checker never runs Git, so a State file naming a branch that does not exist
still passes it. `tools/git-state.mjs` closes that gap as a separate tool. It
reads the State declared in the FLOCK Handoff section and runs read-only Git
plumbing commands; it never writes, stages, switches or resets. None of them
verifies a signature, lazy fetching is switched off, and every command
overrides `core.fsmonitor` with an empty value, because the comparison of
staged changes reads the index and Git would otherwise start the program that
setting names. So a program named by repository configuration
(`core.fsmonitor`, `gpg.program`, a remote's upload-pack) is not started and a
Base commit missing from a partial clone is not downloaded. Switching lazy
fetching off needs Git 2.44 or newer; on an older Git a partial clone is
reported as not compared. Replace refs are ignored, so every object is read as
the repository stores it. Git is started by its absolute path from PATH, never
by a bare name that could resolve to a file in the inspected directory. Git
still reads the repository's configuration itself: run it on a checkout you
trust, as with any Git command.

| Label | Must agree with |
|---|---|
| Branch | The current branch, or `detached` |
| Base commit | HEAD or one of its ancestors; `uncommitted` only while no commit exists |
| Updated | Not in the future, and not before the Base commit was committed |

An ancestor is accepted, not only HEAD, so several commits can follow one
checkpoint; the pre-commit reminder covers a checkpoint that was not refreshed.
The State compared is the one in the working tree, which the checker read.
When the commit changes State and the staged State says something else in
these three labels, the staged State is compared as well and reported as
`<path> as staged`: it is the checkpoint a fresh clone reads. A commit that
leaves State as committed does not compare it again.
Timestamps get five minutes of tolerance because hand-written times are rounded.
A directory that is not the top level of a repository, such as an exported
snapshot, must say `not-a-git-repo` for both Branch and Base commit. Emphasis
around a value - asterisks, backticks or the same run of underscores on both
sides - and the letter case of the three keywords are not mismatches, here as
in the checker; branch names stay case-sensitive. A branch name that begins
and ends with an underscore is written as code, `` `_wip_` ``, whose content
is taken as it stands. The checker's format rules for these labels
still apply: Updated must be the real ISO timestamp with timezone that it
requires. A full SHA has the length of HEAD, and
it must name a commit: an abbreviation or a tag object is a mismatch.

Exit 0: the checkpoint agrees with Git and the staged changes keep the
verification record. Exit 1: a mismatch, or staged changes that contradict the
record. Exit 2: nothing was compared. That covers no declared State, an
unreadable file, Git not found, Git refusing the repository (for example over
its ownership), a broken repository or branch ref, a commit whose time cannot
be read, staged changes or documents Git cannot list or read, a committed or
staged document whose object the repository lacks, a committed or staged
document over the file limit, a shallow or partial clone that lacks the
history to decide ancestry, a State path or a Docs Map location or index path
whose letter case differs from the name Git tracks, which a file system that
ignores case opens and Git does not find, and a State that neither HEAD nor the staged snapshot holds, against
which no staged change can be compared. An answer Git cannot give is never reported as
"not a repository", "no commit yet" or a mismatch. On a mismatch, record what
Git reports; never change Git to match the document. State's Code ref, Working
tree and Snapshot are not compared and still need the receiver's review.

## Comparing staged changes with the verification record

A PASS record stands for the files that were checked. The checker compares its
fingerprints with the working tree, which catches a listed file that changed.
It cannot see a new file, a file nobody listed, code committed together with
the record that calls it checked, or a record edited afterwards.
`tools/git-state.mjs` therefore also compares the commit about to be made, the
staged snapshot, with HEAD. Both versions are read from Git, never from the
working tree, so a correction that is not staged does not count, and a file
only marked with `git add -N` is left out as `git commit` leaves it out.
FLOCK.md itself is read from the working tree, as the checker reads it: an
unstaged change to the Docs Map, the Done labels or Governs decides what counts
here as a document or as governed. Where the State file is, however, is read
from Git: the committed State is the file that the committed FLOCK.md
declares, the staged State the file that the staged FLOCK.md declares. An
unstaged edit that points FLOCK.md at another file therefore moves nothing.
A changed submodule counts as a staged change whatever its `ignore` setting
says.

A document here is a Markdown file in a Docs Map location, the State file, as
committed and as staged, or the index file. Every other path counts as product: code, tests and
configuration, and also FLOCK.md, the instruction file and a README.

| When | The commit is refused if |
|---|---|
| The committed State and the staged State point at the same verification section, and its committed Result is PASS | it changes anything but documents, or it stages a file the section fingerprints otherwise than the working tree holds it |
| The staged State points at a PASS section, and either its Result becomes PASS in this commit or the committed State pointed elsewhere | the staged snapshot does not hold the worklog State points at, State, the selected feature, its blueprint or the index as the document check read them in the working tree; a file its fingerprints name is not tracked by Git, is tracked in another letter case, or differs in the working tree from what is staged, because the document check hashed the working tree; and, when its Code ref is a full SHA, that commit is neither HEAD nor one of its ancestors, or the staged snapshot differs from it in anything but documents |
| The Status of a governed feature becomes a Done label | the staged State does not select that feature, or the staged snapshot does not hold that feature, its blueprint, State, the worklog State points at or the index as the document check read them in the working tree |
| A worklog section's committed Result is PASS | the section is changed, removed or renamed |
| HEAD holds the State that the committed FLOCK.md declares | the staged snapshot holds no State: the file is removed or left out of the commit, a move is staged without the FLOCK.md that declares the new path, or FLOCK.md as staged declares none |
| The staged snapshot holds a State | that State neither says `Feature: none` nor points at a verification section that the staged snapshot holds |

A checkpoint is corrected, or moved together with FLOCK.md; it is never taken
out of a commit, because every other row reads it. FLOCK.md counts as product,
so under a PASS record such a move waits until State points at a new section.
The last row exists because the document check reads the working tree: a
State staged in another shape than the one it read was checked by nothing.

So the next round, or a repair after completion, starts with a new verification
section that State points at; it may be committed together with the first code
change or before it. A NOT-RUN or FAIL section may still be filled in place, as
the worklog template does. From the commit that holds it as PASS it stands, and
a later check appends a new section. A new PASS record whose Code ref is not a
full commit SHA, such as `working-tree`, an abbreviation or a branch name, gets
a note instead of the comparison with a commit, and the result line then does
not say that the staged changes keep the record. Its fingerprinted files are
still compared with what is staged. A governed feature is one that carries
`**Handoff:** v1`, as committed or as staged, any feature under
`**Governs:** all`, and the feature the committed or the staged State selects,
which the document check governs while it is active: a label dropped by the commit that
completes the feature does not release it.

A feature document that Git pairs with a feature document removed by the same
commit was moved: it counts as becoming Done only if the removed one was not
Done. Git pairs by similarity: a document that is moved and largely rewritten
in one commit is not paired, and a new document that resembles a removed one
is. A document that arrives already complete without such a pair counts as
completed in this commit.

Not compared, each with its reason:

- A merge in progress: its staged changes are another branch's history. The
  tool prints a note. A merge is recognized by the marker file Git itself
  keeps while one is open; a branch or tag named `MERGE_HEAD` is not one.
- A commit that `git commit` does not make. A cherry-pick, a revert, a rebase
  and a merge that ends without conflicts create their commits without running
  the pre-commit hook. No `pre-merge-commit` hook is provided: the merge of a
  feature branch into its base branch carries the State of the feature branch,
  which names that branch until the next commit corrects it, so the hook would
  refuse every such merge.
- A repository without a commit: there is no committed record yet.
- A worklog that the commit deletes or moves, and text in a PASS section that
  the reader skips, such as a fenced block or an HTML comment.
- An amended commit is compared with the commit it replaces, not with its
  parent. A record that the amend itself fills in can therefore name the
  replaced commit, which is then no longer in history, and no later commit
  compares it again. Do not amend a commit that a record names.
- The comparison holds two snapshots and no history. A commit that points State
  at another section that is not PASS, or deselects the feature, may change
  code: that is how a round starts, and nothing tells an honest new record from
  one written to get a commit through. A PASS section is compared with its Code
  ref whenever State comes to point at it, so selecting earlier work again
  after the product changed takes a new section.

## What a pass does not prove

This is not a proof of every prose MUST in the standard. Historical supersession,
real approval and permission require review. Normal checks run no product command,
Git command, deployment or recorded command. They write no doc, status or hash.
They cannot prove tests actually ran, coverage is complete, or a snapshot reached
a different machine. Unlisted dependencies/services may change despite matching
hashes. A stateless checker cannot prove that someone checked before clearing State.

Self-tests create and remove temporary fixtures. `--self-test` runs every
`tools/*.test.mjs`. A test that needs a program this machine lacks - `git`, a
Git with `git hook run` (2.36 or newer), or `node` on the hook's PATH - fails
rather than skips, so a green run never hides an untested gate; set
`FLOCK_ALLOW_SKIP=1` to skip those tests instead. A test that the platform
cannot run, such as a file symlink without the privilege to make one, still
skips. A failure of either tool itself is exit 2, never a failed check. The teaching example includes an
intentional product failure; the regression suite asserts that expected failure.
It is not an accidentally broken checker or a completed product. A second
example, in the document shapes of the superpowers skills, stops after its first
task; its product test passes and the suite asserts that as well. Read the
[fresh-agent drill](HANDOFF-DRILL.md) before claiming real-agent portability.

The suite also replays the lifecycle that the
[superpowers instruction section](SUPERPOWERS.md) prescribes, commit by commit,
through the pre-commit template in scratch Git repositories, together with the
mistakes the hook refuses. That replay makes hundreds of Git calls: on Windows,
where this was measured, it took longer than the rest of the suite together.
Where Git, or `node` for the hook, is not on PATH, it fails unless
`FLOCK_ALLOW_SKIP=1` is set, like the other tests that need them.
