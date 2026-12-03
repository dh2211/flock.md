## Flock records under superpowers

superpowers runs the process and stays exactly as published; Flock holds the
record. These rules are the owner's standing preferences. Where one differs from
a skill's default, follow the rule and leave the rest of the skill as it is.
Every link below is a relative Markdown link from the document that holds it.

The owner approves the design document. From there to the merged pull request
the session works without asking. The pushes and the merge authorized below are
the owner's answer, given in advance: they are not among the side effects an
execution skill stops to ask about. What still goes back to the owner is what
this section names, and the skill's other stops: a destructive or irreversible
operation, a security-sensitive action, and a plan so broken that every way
forward is a guess.

The owner authorizes these commits: the design document, its approval label and
its dated supersessions; the plan with its opening records; checkpoints; the
completion record; a reopening record and the commits of the repair after it;
the records made when a branch is merged, kept or discarded, when its pull
request cannot be merged, or when a merged feature is settled; work without a
plan; and, on the feature branch, the commits that the plan's steps and the
execution skill make. For a feature that has reached `Done` the owner also
authorizes, without being asked again: pushing its branch, opening its pull
request, merging that pull request and deleting the merged branch, all as
"Finishing the branch" below sets out. That part also says when the base branch
is pushed, which the owner authorizes in the same way. Nothing here authorizes
a forced push, a merge past a check that has not passed, a comment on a pull
request, a deployment or discarding work: each needs the owner's answer at the
time. Never commit with `--no-verify`: when the commit hook refuses, correct
the record it names. A clone does not carry the hook, so before the first
commit of a session confirm that the file `git rev-parse --git-path
hooks/pre-commit` names is the Flock pre-commit hook (that command follows
`core.hooksPath`). If it is missing or another file, commit nothing and tell
the owner: without it nothing refuses a commit that contradicts the record.

A subagent dispatched for one task - implementer, reviewer or fixer - works from
the brief it is given. The reading and checkpoint rules above are not its job,
and it never edits the design document, the Rounds list, the worklog, STATE or
the roadmap, not even when the commit hook names one of them: it reports the
refusal, like everything else, to the session that dispatched it.

The session that runs the plan writes every record below. Its checkpoint commit
is the answer to the hook's reminder about an unstaged checkpoint. A review
finding about one of these records is that session's to settle and is not passed
to a fixer. While a subagent is at work the session neither edits nor stages a
record, because the subagent's commit takes whatever is staged.

### Design document

The design document that brainstorming saves in `docs/superpowers/specs/` is the
feature. Its goals, anti-goals, constraints and decided parts are the approved
scope and the acceptance criteria. Directly under its title write
`**Status:** Design`; add `**Target:** <version>` only when the owner names one.
Add one row to docs/ROADMAP.md with the same Status and Target and a link to the
document. STATE stays idle until the plan starts: refresh its Updated and Base
commit, and let Next action say that this design waits for the owner's approval.
Commit the document, the row and STATE together. While no feature is selected,
the worklog and Rounds lines of the checklist above do not apply.

A design saved while STATE selects a feature leaves STATE as it is. Commit only
the document and its row, between a checkpoint commit and the next task; the
roadmap row is what shows the design as waiting. The same holds for its
approval label. Such a design reaches the base branch with the branch it was
committed on, and no plan starts from it before then. A branch that waits for
the owner takes no design: "Finishing the branch" says where it goes.

Before a design is committed on the base branch, look for feature branches that
are not merged into it. If there is one, let Next action also name that branch
and what it waits for, and tell the owner that STATE and the roadmap now change
on two branches; "Finishing the branch" says how they are brought together.

When the owner approves the design, add `**Approved:** <date>` below Status, let
Next action say that the design waits for a plan, and commit both. Write that
label only on the owner's approval of this design in the conversation: a
request for the work is not that approval. An approval already given when the
document is saved goes into that first commit, whose Next action then says that
the design waits for a plan. No plan starts from a design without the label.

### Changing an approved design

After the approval the session changes only the label block of a design
document. Its goals, anti-goals, constraints and decided parts change only on
the owner's decision, written in place: mark the old text
`**SUPERSEDED <date>**`, keep it, and state the new decision next to it with its
date and the words "approved by the owner". Never edit a design to match what
was built. When the code and the design disagree, change the code, or record the
difference in the worklog and bring it to the owner through a pending
acceptance, as "Completing the feature" sets out.

When the owner changes the design while its plan runs, amend that plan. Add the
tasks the change needs after the last task, with their rounds at the end of the
Rounds list. Rewrite an open task that the change makes wrong; leave closed
rounds and their task sections as they are. Append a
`## Design change - <date>` entry to the worklog naming what changed and which
tasks cover it. Commit the design, the plan and the entry together. A change
that the remaining tasks cannot carry gets a new plan, as "Plan" sets out.

### Plan

The plan that writing-plans saves in `docs/superpowers/plans/` is the blueprint,
and every plan links to a feature. When a plan is written without a design
document, first save a short one - the request and what was decided - with the
labels and the roadmap row above, and have the owner approve it like any other
design. Keep the plan's header and its `### Task N: <name>` sections exactly as
the skill writes them, with two additions:

- below the `**Spec:**` line, `**Feature:** [<title>](../specs/<design file>)`;
- immediately before `## Global Constraints`, a `## Rounds` section holding one
  line per task, in order: `- [ ] T<N> - <task name>`.

Step checkboxes stay under their task headings; they are not rounds. Write
nothing after the last task, because the brief superpowers cuts for the final
task runs to the end of the file. A plan's Review Focus and its tests add no
approved scope: where they ask for more than the design decides, the design
stands.

One design document has one plan, the one its `**Blueprint:**` label links.
Before a plan is written, look for a feature branch that is not merged: when
one already holds a plan for this design, the work goes on from that branch's
STATE. When writing-plans proposes several plans for one design, stop and take
that to the owner: splitting the work changes the approved design. A plan that
replaces another is a new file and starts as "Starting the plan" sets out, with
a worklog of its own. Before that, write `**SUPERSEDED <date>**` and a link to
the new plan under the old plan's title, and append a
`## Plan replaced - <date>` entry to the old worklog saying why and what it
leaves finished. The design's `**Blueprint:**` and `**Worklog:**` labels then
link the new pair.

### Starting the plan

A plan needs no approval of its own: the owner's approval of the design
document covers it. When writing-plans has saved the plan and finished its
self-review, do not ask the owner to review the plan or to choose an execution
method, and do not wait. Declared execution method:
superpowers:subagent-driven-development, or superpowers:executing-plans where
the harness has no subagent tool. Declared workspace preference: no new
worktree. Work in the checkout the session is in, on a branch of its own, never
on the base branch. Before Task 1:

1. Create the branch and switch to it, unless the session is already on a
   branch made for this work.
2. Create `docs/worklog/<plan file name>` with `**Feature:**` and
   `**Blueprint:**` links, one line naming the base branch and the commit this
   branch starts from, and a `## Verification start` section holding
   `**Result:** NOT-RUN`, `**Checks:**` saying that whole-feature checks have
   not run, `**Checked:**` with the current time and its zone,
   `**Code ref:** working-tree`, and `**Acceptance:** NOT-REQUIRED`, or
   `PENDING` when the design names an acceptance the owner has to give.
3. In the design document set `**Status:** Building` and add `**Blueprint:**`
   and `**Worklog:**` links. Mirror the Status in the roadmap row.
4. Select the feature in docs/STATE.md, keeping the labels and sections not
   named here: its three links, `**Round:** T1`, the current time, the observed
   Branch and Base commit, `**Code ref:** working-tree`, `**Verification:**`
   linking the section from step 2 by its `#verification-start` anchor,
   rewritten Checkpoint and Working tree sections, a Next action naming the
   execution skill in use, Guardrails linking the design's constraints and
   decided parts, and Blockers saying what is missing, or None. Later
   checkpoints keep naming the skill.
5. Run the handoff check, then commit the plan together with these records.

### After each task

When the task's completion line is in the superpowers ledger, and before the
next task's BASE is recorded, make one commit holding these changes, then
continue without pausing:

- `T<N>` checked in the plan's Rounds; step checkboxes the skill ticked in the
  plan may ride along;
- a `## Checkpoint T<N> - <date>` entry appended to the worklog: the commit
  range from the ledger line, the task's test command with the counts it
  reported, every deviation from the plan, and every ruling and every parked
  or deferred finding the ledger gained since the previous checkpoint, those of
  the pre-flight scan included, each with its date and a finding with its
  severity;
- STATE moved to the next open round, with the current time, HEAD as Base commit
  and rewritten Checkpoint, Next action and Working tree sections, and Blockers
  when that changed. After the last task the Round stays on it and Next action
  names the final review.

Tasks the skill completes as one batch share one such commit, with each of their
rounds checked. A task the skill splits is still one round. A checkpoint made
inside a task, before a planned stop, closes no round: it updates the worklog
and STATE only.

Resume from docs/STATE.md and the checked rounds, with the execution skill that
Next action names. The ledger under `.superpowers/` is scratch that does not
travel with the repository. If it is missing, the checked rounds and `git log`
say which tasks are done: enter each of them in the new ledger as complete, with
the commit range from its worklog checkpoint, before running any task. If it
records a finished task whose round is unchecked, write that checkpoint first.
Commits after the commit that closed the previous round belong to the round
STATE names. When that task is taken up again, that commit is its BASE, or for
the first task the commit that started the plan; the Base commit label is not,
because it names the parent of the last checkpoint commit. Keep uncommitted work
found on resume and describe it in Working tree. Unless that description says
otherwise it belongs to the round STATE names: tell that task's implementer it
is there to continue from. Discarding it needs the owner's word.

### Completing the feature

After the final review and its fix pass, before the plan's workspace is deleted:

1. Append a `## Final review - <date>` entry to the worklog: every ruling and
   every parked or deferred finding that the ledger holds and the worklog does
   not, each finding with its severity, and whether a fresh reviewer or the
   session itself did the review.
2. Compare the design document with its version at the commit the worklog names
   as the start of the branch. Outside the label block it may differ only by
   dated supersessions the owner approved. Restore anything else.
3. Run the project's full checks on the committed branch. When one fails,
   commit what steps 1 and 2 wrote, then repair it the way the execution skill
   fixes a finding of its final review: under subagent-driven-development one
   fix subagent and one scoped re-review of its commits; under executing-plans
   a test that fails first, then the fix. Then run all checks again.
   `**Result:**` is `PASS` when they pass. It is `FAIL` when a check still
   fails after that one repair, or cannot be repaired without the owner: its
   repair would depart from the design, or needs something only the owner can
   give. `**Acceptance:**` is `PENDING`, with each open point named below the
   labels, while any of these waits for the owner:
   - an acceptance the design names;
   - a Critical or Important finding of any review that was parked, deferred or
     ruled on instead of fixed;
   - a final review that the session did itself;
   - a ruling that departs from the approved design, or an edit that step 2
     restored.

   It is `PASS`, saying what the owner decided and when, once the owner has
   settled every such point, and `NOT-REQUIRED` when there was none.
4. Set Status in the design document and the roadmap row: `Done <date>` when the
   Result is PASS and the Acceptance is not PENDING; `Review` when the Result
   is PASS and the Acceptance is PENDING; `Blocked` when the Result is FAIL.
   Let the design's `**Evidence:**` label link the section that step 5 writes.
5. Append `## Verification final` to the worklog with the five labels.
   `**Checks:**` names each command, what it reported, the commits of a repair
   made in step 3 with the review that read them, and every goal or decided
   behavior of the design that no check exercises. `**Code ref:**` is the
   commit that was checked, written as the full SHA that `git rev-parse HEAD`
   printed then: never an abbreviation, `HEAD` or `working-tree`, which the
   hook cannot compare. For PASS add a `| File | SHA256 |` table with paths
   relative to the worklog: every code, test and configuration file the branch
   added or changed and that still exists, and the design document, hashed
   last, after step 4. Never list the plan, the worklog, STATE or the roadmap:
   they keep changing.
6. In STATE point `**Verification:**` at that section, set `**Code ref:**` to
   the same commit, and rewrite Updated, Base commit, Checkpoint and Next
   action. For `Done`, Next action says: open the pull request for this branch
   and merge it when its checks pass; if the branch is already merged, record
   the merge on the base branch. For `Review` it names what the owner has to
   settle. For `Blocked`, Blockers names the check that fails and Next action
   what the owner has to decide.
7. Run the handoff check while the feature is still selected, then commit. The
   commit holds these records and nothing else: the hook refuses a completion
   commit that differs from the checked commit (a full SHA) in any other file,
   or whose fingerprinted files are untracked or differ from what is staged.

### Reopening a completed feature

Until its branch is merged a completed feature stays selected on that branch,
and a change to code, tests or configuration reopens it there: the hook refuses
such a commit while STATE still points at a PASS record. First commit a
reopening record: Status `Building` in the design document and the roadmap row,
a new worklog section `## Verification rework <n>` filled like
`## Verification start` and saying why the feature is reopened, and STATE's
`**Verification:**` and `**Code ref:**` matching it. Then make the change the
way step 3 of "Completing the feature" repairs a failed check. Then repeat
steps 1 to 7 with a new section `## Verification final <n>`, whose Checks also
name the repair commits and the review that read them. A `Blocked` feature goes
on the same way once the owner has decided, and its reopening record says what
the owner decided and when. A decision that changes the design is written into
the design in that record, as "Changing an approved design" sets out, and the
tasks it adds to the plan run before the completion steps are repeated.

`<n>` numbers the feature's verification passes and starts at 2, so each heading
is used once: `## Verification rework 2`, then `## Verification final 2`. When
the owner settles a pending acceptance and no code changes, there is no rework
section: repeat steps 3 to 7 with `## Verification final <n>`. A check that
fails in that repetition is not repaired under the PASS record: the feature is
reopened first, as above.

Once the branch is merged, the merge is recorded first, as "Finishing the
branch" sets out. From then on a feature is reopened only when the owner asks
for it, or when settling its pending acceptance needs a change to code; other
work on the same files is new work. It is reopened on a new branch from the
base branch, and the reopening record, which selects the feature again, is that
branch's first commit. The fingerprint table of the final verification that
follows also lists the files of the feature's last PASS record that still
exist.

A pending acceptance of a merged feature that the owner settles without a
change to code is recorded on the base branch instead: select the feature again
in STATE, repeat steps 3 to 7 there, and return STATE to idle in the next
commit, as the record of a merge does and under its rule for pushing. The
fingerprint table there lists the design document and the files of the
feature's last PASS record that still exist, and Next action says that STATE
returns to idle. A check that fails there is reported to the owner and not
repaired on the base branch, and nothing is recorded as settled. A repair that
belongs to this feature reopens it on a new branch, as above, without waiting.
Any other failure leaves the settlement waiting, and STATE's Next action says
so.

Never rewrite a committed verification section or refresh its hashes: the hook
refuses an edit to a committed PASS record. Never unstage a record or deselect
the feature to get a commit through. Never amend, rebase or squash a commit
that a record names: the record would name a commit that history no longer
holds, and the hook does not notice.

### Finishing the branch

The owner has made the integration decision in advance: a pull request that the
session merges itself. Run finishing-a-development-branch without presenting its
menu or waiting for an answer. What the owner says at the time overrides this.
Write such a decision, with its date, into STATE's Next action and Guardrails
and commit it before acting on it, so that the next session does not fall back
on the standing rule.

For a `Done` feature, once the skill's test step has passed:

1. Take the skill's pull-request option: push the branch and open the pull
   request against the base branch that the worklog names.
2. When every check the pull request reports has passed, merge it with a merge
   commit. Never squash or rebase, because the worklog and STATE name this
   branch's commits. A check that fails is repaired on the branch as a reopened
   feature. A pull request that cannot be merged as it stands, through a
   required review or a refused merge method, stays open and is reported to the
   owner; STATE's Next action and Blockers say so, committed and pushed with
   the branch.
3. When the pull request conflicts with the base branch in docs/STATE.md and
   docs/ROADMAP.md only, take the base branch into the feature branch with a
   merge commit: keep this branch's STATE, and every roadmap row with its own
   feature's Status. If that merge brings in code, tests or configuration, the
   feature is reopened: the merge commit carries the reopening record, and
   steps 2 to 7 of "Completing the feature" follow for the merged commit, with
   a section `## Verification final <n>`. Then push and go on with step 2. Any
   other conflict is reported to the owner.

Once the branch is merged, by this route or another, switch to the base branch
and bring it up to date: a fast-forward, or a merge when the base branch has
commits of its own, never a rebase. Commit there the record of the merge: a
`## Merged - <date>` entry appended to the worklog, naming the pull request and
its merge commit, or for a merge made locally the branch commit that went in;
and STATE with the observed Branch and Base commit, the current time, a
Checkpoint saying the same as the entry, a rewritten Working tree,
`**Feature:** none` without the Blueprint, Worklog, Round and Verification
labels, and a Next action naming what the roadmap shows as waiting. For a
feature merged in `Review` or `Blocked`, Next action names first what the owner
has yet to settle.

A merge on the base branch that conflicts in docs/STATE.md and docs/ROADMAP.md
only, because the base branch gained a commit of its own while the feature
branch was open, is concluded as that record: STATE as just described, every
roadmap row with its own feature's Status, and the worklog entry, all in the
merge commit. Any other conflict there is reported to the owner.

Then push the base branch, provided that every commit the remote lacks is one
these rules put there: the merge that brought it up to date, the record of a
merge, of a settlement or of discarded work, a design with its approval label
and its supersessions, work without a plan. A commit of another origin is
reported instead of pushed. If the remote refuses the direct push, the commits
travel with the next branch, and the report says so. Then delete the merged
branch. The same rule governs the push after the record of a settlement and
after the record of discarded work. Work without a plan that the remote refuses
goes through a pull request of its own, as its section says. A design is not
pushed on its own: it goes out with the next of these pushes.

A session in a linked worktree cannot switch to the base branch while another
checkout holds it, and Git deletes no branch that a worktree stands on. It
reports the merge to the owner and says what is left for a session in the
checkout that holds the base branch: bring the base branch up to date, record
the merge, and delete the branch once this worktree is removed or has left it.
Until the base branch is brought up to date, STATE there shows nothing of the
merge.

A `Review` or `Blocked` feature is neither pushed nor merged under this
section. It stays selected on its branch, and the session reports to the owner
the points named under its pending acceptance, or the check that fails. When
the owner has settled them, go on as "Reopening a completed feature" sets out;
the feature then goes on from `Done`.

When the owner keeps a branch as it is, record that on the branch and commit
it: STATE's Next action and Guardrails say that the owner keeps the branch
unmerged, since when, and what would end the hold.

A branch that waits for the owner - in `Review` or `Blocked`, kept, or in a
pull request that cannot be merged - takes no work but its own feature's. The
report names every other design and all work outside the plan that the branch
already holds: they reach the base branch only with it. A design among them
that the owner wants on the base branch sooner is moved, not copied: commit it
there with its roadmap row, then remove both from the waiting branch in a
commit of records only, pushed where the branch already is, so that the later
merge does not meet the document twice. For a new design or for work without a
plan the session switches to the base branch, and the first commit it makes
there lets STATE's Next action name the branch that waits.

When the owner has the work discarded, record it before the branch is deleted.
First name to the owner all work outside the plan that the branch holds,
whether a checkpoint lists it yet or not: it is lost with the branch, and what
the owner wants kept is committed on the base branch as work without a plan. On
the base branch: bring the design document, the plan and the worklog over from
the branch, so that the owner's dated decisions in the design are kept, and
with them every design that only the branch holds, each with its roadmap row;
append a `## Discarded - <date>` entry to the worklog with the owner's reason
and the branch's last commit, saying that nothing keeps that commit once the
branch is deleted; set Status `Parked` in the design document and the roadmap
row - `Design` when the owner will have it planned again - and let STATE's Next
action say what was decided. Commit, then delete the branch.

### Work without a plan

Work that gets neither a design document nor a plan needs no feature and no
worklog, and the owner is not asked before it is committed, pushed or merged.
Commit it where the session stands. On the base branch the owner authorizes
pushing it, under the rule that "Finishing the branch" gives for pushing the
base branch; refresh STATE in the same commit when its Checkpoint, Next action
or Working tree would otherwise be untrue. If the remote refuses the direct
push, push the commit to a branch of its own, open a pull request from it and
merge it yourself when its checks pass; that pull request has no worklog, and
its merge needs no record. On a feature branch whose plan is
running, make such a commit between a checkpoint commit and the next task and
name it in the next checkpoint entry as work outside the plan; the final
verification fingerprints its files with the rest. After the completion record
a branch takes records only: a change that belongs to the feature reopens it,
and other work waits for the merge or, when the branch waits for the owner,
starts from the base branch.
