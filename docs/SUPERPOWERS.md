# Using the superpowers skills with Flock

[superpowers](https://github.com/obra/superpowers) is a process kit: its skills
brainstorm a design, write a plan, execute it task by task and review the
result. Flock is the record. This guide pairs the two without changing one file
of the kit, so the kit keeps updating from upstream. Everything is declared on
the Flock side: the Docs Map, the instruction file, one checker option and the
commit hook.

Written against superpowers 7.0.2 on 2026-12-02. The pairing was checked by
reading that version's skills, their reference files and helper scripts, and by
running the Flock tools on documents in the shapes those skills prescribe. No
superpowers session was run and no agent has worked under these instructions
yet; see [Limits](#limits).

## What maps to what

| superpowers | Flock | Owns |
|---|---|---|
| Design document in `docs/superpowers/specs/` | feature | Approved scope and acceptance criteria, Status, Target |
| Plan in `docs/superpowers/plans/` | blueprint | The round list: one `T<N>` round per task |
| Ledger in `.superpowers/sdd/<plan>/progress.md` | nothing | Nothing durable: scratch the kit ignores and removes after a clean final review |
| - | worklog in `docs/worklog/` | Outcomes, rulings, evidence |
| - | State, `docs/STATE.md` | The one resume point |
| - | roadmap, `docs/ROADMAP.md` | Index mirroring each feature's Status |

## superpowers-plus

[superpowers-plus](https://github.com/dh2211/superpowers-plus) is superpowers
7.0.2 with added skills and additions to seven of the original skill files. It
installs in place of superpowers, under the same plugin name; install one of
the two, never both.

Its additions were read against this guide on 2026-12-05. They leave alone
everything the pairing rests on: where designs and plans are saved, the plan
header and its `### Task N: <name>` sections, the ledger and its lines, the
helper scripts, the stop rules, the final review and the choices that finish a
branch. Two of them meet a rule here:

- The design document gains a part on how the owner will know the work is
  done. That is the acceptance criteria the feature already owns.
- The added skills that keep notes each defer to the project's record rules.
  Under this guide they write to the worklog, the design document and State,
  and create no handoff, ticket or journal file.

Its checksum test fails when any other original file differs from 7.0.2. The
changed files and the reason for each are listed in its
`docs/plus/ORIGINAL-SKILLS-REVIEW.md`. No session has run under this pairing
either.

## Hermes: planner, generator, evaluator

[hermes-workspace](https://github.com/dh2211/hermes-workspace) deploys this
pairing on Hermes Agent as three profiles joined by a Hermes Kanban board. Its
[three-repository page](https://github.com/dh2211/hermes-workspace/blob/main/docs/THREE-REPOS.md)
says which repository owns what. The rules of this guide hold there as follows:

| Rule here | On Hermes |
|---|---|
| The session that runs the plan writes every record | Only the `generator` profile writes the plan, the worklog, State and the roadmap Status. The `planner` writes the design document and its roadmap row; the `evaluator` writes nothing in the repository |
| The owner approves the design document and nothing after it | Unchanged. The `planner` holds the design conversation; a business brief is input, not approved scope |
| One round per plan task, verification `NOT-RUN` until the end | Unchanged. The `evaluator` accepts the plan's acceptance criteria before any code is written, on the `Plan:` card |
| One PASS entry after the final review and full verification | The `evaluator` uses the running application and reports on the `Build:` card. The `generator` records that report as evidence in the worklog on the `Ship:` card, commits and pushes it, then opens the pull request |
| A finding left unfixed stops the feature at `Review` | A build the `evaluator` returned three times is blocked for the owner; the feature stays `Building` or `Review`, never `Done` |
| A fresh session resumes from State | Every card starts a fresh Hermes session that reads `AGENTS.md`, `FLOCK.md` and `docs/STATE.md` first. Hermes runs no superpowers session-start hook, so the profile instructions name each skill to load |
| One process kit per project | The `planner` and `generator` load superpowers-plus only; the `evaluator` loads none of it and grades with its own two skills |

The Kanban card carries hand-offs and verdicts between profiles. It is not a
Flock record: what must survive is copied into the worklog by the `generator`.

`flock-init` in hermes-workspace applies [Set up a project](#set-up-a-project)
from a checkout of this repository pinned in its `workspace.json`.

No feature has been run through this arrangement with a model. hermes-workspace
lists what was and was not run in its `docs/VERIFIED.md`.

## Set up a project

1. Install superpowers as published, or
   [superpowers-plus](#superpowers-plus) in its place. Do not edit the
   installed skills, scripts or hooks.
2. Copy [FLOCK_SUPERPOWERS.md](../spec/templates/FLOCK_SUPERPOWERS.md) to
   `FLOCK.md`. Seed the roadmap and an idle State as the
   [adoption guide](ADOPT.md#fresh-project) describes.
3. Build `AGENTS.md` from the [common instructions](../spec/templates/AGENTS.md)
   followed by the [superpowers section](../spec/templates/AGENTS_SUPERPOWERS.md),
   and point tool-specific files such as `CLAUDE.md` at it. Under the section
   the owner approves the design document and nothing after it: the session
   starts the plan with the declared execution skill, commits and, for a
   feature that reached `Done`, pushes its branch, opens the pull request and
   merges it. A feature in which something waits for the owner - a Critical or
   Important finding left unfixed, a review the session did itself, a departure
   from the design - stops at `Review` instead. Read the section before adopting
   it, and narrow it where a project needs the owner's answer.
4. Add `.gitattributes` with `* text=auto eol=lf` before any evidence is
   recorded: fingerprints hash raw bytes, and a checkout or merge that converts
   line endings turns them stale ([checker reference](CHECKER.md#supported-syntax-and-bounds)).
   The attribute changes only the files Git writes from then on. In a checkout
   that already holds CRLF files, such as one made with `core.autocrlf=true`
   on Windows, renormalize once with a clean working tree, as the checker
   reference shows.
5. Add `.superpowers/` to `.gitignore`. The kit ignores its own plan workspaces
   under `.superpowers/sdd/`, but the visual companion of brainstorming also
   keeps mockups and session files, a session token among them, under
   `.superpowers/brainstorm/`, and nothing ignores those.
6. Install the [commit hook](ENFORCE.md). It runs for every commit, including
   those of the kit's implementer subagents, so the tools must be reachable from
   any shell: vendor `tools/` into the project, or set `FLOCK_CHECKER` in the
   user environment rather than in one terminal.
7. Run one process kit per project. A second kit that writes its own plans,
   handoffs or journals creates a second record of the same work.
8. Where the forge offers it, mark the pull request checks as required on the
   base branch. The section forbids a merge past a check that has not passed; a
   required check makes that merge impossible. The forge may then also refuse
   the direct push of the record that follows a merge, and the section lets
   that commit travel with the next branch.

A project that already has design documents in `docs/superpowers/specs/` has a
choice, and it is the owner's: a session does not label old documents on its
own. It has to be made before the first commit under the hook, which refuses
every commit while an old document has no Status and no roadmap row. Either
give each one a Status and a roadmap row. For work that was finished before
evidence was kept, add a label of its own to Status Labels, such as `Legacy`,
and leave it out of Done labels: a Done label would demand evidence that does
not exist, and writing it now would be backfilling. Or leave `**Governs:** all`
out, together with the template's sentence that no document needs its own
Handoff label, and mark new features `**Handoff:** v1` one by one, accepting
that an unmarked document then passes unassessed.

Old plans in `docs/superpowers/plans/` need the owner's word as well, under
either choice: the template maps that folder as `blueprint`, and the base
check, which the hook runs first, refuses every commit while a plan there has
no `**Feature:**` link to a mapped design document. Leaving `**Governs:** all`
out does not change that. So each old plan gets the link below its `**Spec:**`
line, a label edit that the owner authorizes once, like the Status labels, and
no backfilled evidence. A plan that was written without a design document gets
a short one that states what the plan was for, labelled `Legacy` or with the
label the owner chose, with its roadmap row. An old plan needs no Rounds
section: that is asked only of the plan of a feature that State selects.

## What happens when

| Moment in superpowers | What the session running the skill does |
|---|---|
| brainstorming saves the design document | On the base branch, first a look for feature branches that are not merged; with one, State names it and the owner is told. Label block with `Status: Design`, one roadmap row, idle State naming the design that waits for approval; committed together. While State selects a feature, only the document and its row. A branch that waits for the owner takes none: the session switches to the base branch |
| The owner approves the design | `Approved: <date>` in the label block; State says the design waits for a plan; one commit. While State selects a feature, the label alone |
| writing-plans saves the plan | Before it runs, a look for an unmerged branch that already holds this design's plan; the work goes on there. `Feature` link and `Rounds` section added to the plan. Several plans for one design go back to the owner |
| The plan has passed the skill's self-review | No review or choice is asked of the owner. Branch in the same checkout; worklog naming the base branch, with a NOT-RUN verification; feature `Building`; State selects the feature at `T1`, names the execution skill and links the design's decided parts as guardrails; one commit. Then the declared execution skill runs the plan |
| A task's completion line reaches the ledger | Before the next task starts: round checked; worklog checkpoint with deviations, rulings and findings; State moved on; one commit |
| The owner changes the design | The old text marked superseded in place, with the date and the owner's approval; the running plan amended; a `Design change` entry in the worklog |
| The final review and its fix pass are done | Remaining rulings and findings copied to the worklog; the design compared with the start of the branch; the full checks, a failing one repaired first; final verification with fingerprints, the design document among them; `Evidence`; `Done <date>`, `Review` while anything waits for the owner, or `Blocked` when a check still fails after one repair or cannot pass without the owner; one commit of records only |
| Code has to change before the branch is merged | A reopening record first: `Building` and a new NOT-RUN verification. The change is made the way the execution skill fixes a final-review finding. A decision of the owner that changes the design is written into that record, and the tasks it adds to the plan run first. Then the completion steps again, under a numbered heading |
| finishing-a-development-branch runs, without its menu | `Done`: push the branch, open the pull request and, once its checks pass, merge it with a merge commit; a pull request that cannot be merged is recorded in State. `Review` or `Blocked`: nothing is pushed; report to the owner what is open and what else the branch holds |
| The branch is merged | On the base branch, brought up to date: a `Merged` entry in the worklog, observed Branch and Base commit and an idle State, in one commit, or in the merge commit itself when the two branches conflict in State and the roadmap only. Then pushed, when the remote lacks nothing but commits the section made, and the merged branch is deleted |
| The owner settles a feature that was merged in `Review` | Without a code change: on the base branch the feature is selected again for a numbered final verification and `Done <date>`, and State returns to idle in the next commit; a check that fails there is reported, not repaired there, and nothing is recorded as settled. With one: a new branch whose first commit is the reopening record |
| The owner keeps the branch | The decision and its date in State, committed on the branch. Other work then starts from the base branch. A design the branch already holds is moved there only when the owner wants it sooner, and then leaves the branch |
| The owner has the work discarded | All work outside the plan on the branch is named to the owner first, listed in a checkpoint or not. Design document, plan and worklog, and any design that only the branch holds, brought to the base branch with a `Discarded` entry; `Parked`; then the branch is deleted |
| Work that has no plan | Committed where the session stands. On the base branch pushed, with a pull request only when the remote refuses the direct push. On a running feature branch between two tasks, named in the next checkpoint. After the completion record a branch takes records only |

The instruction section holds the exact rules; this table is only the overview.
The [worked example](../examples/superpowers/README.md) shows the documents
after the first of three tasks.

## What the tools enforce

- With `**Governs:** all`, a design document without a Status and a roadmap row
  fails `--handoff`, so the hook refuses the commit that would add it.
- A plan without a link to its design document fails the base check.
- A `Rounds` section with no other level-two heading between it and the first
  task takes the task sections in, and every step checkbox becomes a round. The
  check fails and names the repeated ID, `Step`.
- A commit is refused while State names another branch than the one Git
  reports, so State has to name the new branch before the first commit on it.
- While verification is NOT-RUN there are no fingerprints, so the kit's
  code-only task commits pass; the hook only reminds that State is not staged.
- The completion commit is compared with the commit its PASS record names, when
  that Code ref is a full SHA. If it differs from that commit in anything but
  documents, it is refused: code cannot ride in with the record that says it
  was checked. It is refused as well when a file the record fingerprints is
  untracked, or differs in the working tree from what is staged, because the
  hashes were taken from the working tree.
- While State keeps pointing at a committed PASS record, a commit that changes
  anything but documents is refused, whether or not a fingerprint covers the
  file. That is why a later code change starts with a reopening record, which
  points State at a new section.
- A feature becomes `Done` only in a commit whose State selects it, so
  completion cannot skip the comparison of its evidence with the current files.
- An edit to a committed PASS record is refused, and so is removing or renaming
  its section. An acceptance given later and a repeated check each get a new
  section.
- A pending acceptance fails `Done`, and so does `Done` without its date. The
  first is how an unfixed finding or a self-review stops a feature at `Review`.

Nothing checks that each task has a round, that a checkpoint follows each task,
that subagents leave the records alone, that the final verification really ran,
that an unfixed finding was recorded as a pending acceptance, that a design
changed only by the owner's dated decision before the completion record, that
it carries the approval label, that it has one plan, that a branch waiting for
the owner takes no other design, and no other code where its record is not
PASS, or that a pull request is merged only after its checks pass. Those rest
on the instruction file, on review and, for the last one, on checks the forge
marks as required. A commit
that deselects a completed feature is not refused either; the checker then
reads the old record as history and says so. The hook sees only commits made by
`git commit`; the [checker reference](CHECKER.md#comparing-staged-changes-with-the-verification-record)
lists what it does not compare.

The first two steps of the hook read the files in the working tree, not the
staged snapshot: a corrected record that is left unstaged passes them with only
the reminder, and that commit carries the old version. The comparison with the
verification record reads the staged snapshot, so there an unstaged reopening
record does not count.

## Why it is arranged this way

The decisions and the rejected alternatives are dated in
[HANDOFF-CHANGELOG.md](../HANDOFF-CHANGELOG.md). The reasons in short:

- The kit's default folders are declared in the Docs Map instead of redirecting
  the kit, because every redirection is one more instruction an agent can miss.
- A round is written `T<N>` because a round ID is the first word of its line:
  `Task 1` and `Task 2` would both read as `Task`.
- The Rounds section sits before `## Global Constraints` so that no step
  checkbox falls inside it. Nothing follows the last task, because the kit cuts
  each task's brief from its `Task N` heading to the next one, and the last
  brief therefore runs to the end of the file.
- Verification stays NOT-RUN until the end because a PASS record fingerprints
  files that the next task changes; the gate would then refuse the kit's own
  commits. One PASS record is written after the final review and its fixes. A
  change after that, such as pull request feedback, reopens the feature the
  same way before any code is touched.
- The checkpoint commit comes before the next task's BASE is recorded, so the
  range the kit hands a task reviewer does not hold the previous task's
  records. A checkpoint made inside a task, or work outside the plan, still
  falls inside that task's range.
- The work stays in one checkout on a branch. In a second worktree the resume
  point would live in a copy of State while the first checkout still said idle.
- One session writes the records. Subagents implement and review; they do not
  checkpoint.
- The owner approves the design document and decides everything after it once,
  in the instruction file, instead of at each prompt of the kit: the plan
  starts without a review, and the session pushes a `Done` feature, opens its
  pull request and merges it. `Review` is the state that still waits for the
  owner.
- A feature stops at `Review` whenever something waits for the owner: an
  acceptance the design names, a Critical or Important finding that was parked
  or ruled on instead of fixed, a final review the session did itself, a
  departure from the design. The session records that as a pending acceptance,
  and the checker then refuses `Done` by itself. The kit carries such findings
  to the end of the run as rulings for its human partner to read; with nobody
  reading, the merge has to wait for them.
- A check that fails at completion is repaired before any record names a
  result. One that still fails after the single repair the kit allows, or that
  needs the owner, is recorded as FAIL with `Blocked`: `Review` means that the
  work passed and a decision is open.
- A design or work without a plan that comes up while a plan runs is committed
  on the feature branch, because switching branches in the middle of a plan
  puts the work in progress at risk and changes State on two branches. It then
  shares the fate of that branch: a branch that stops for the owner names it in
  its report and takes nothing more, and a discard brings the design over and
  asks the owner about the rest. A design the owner wants sooner is moved to
  the base branch and removed from the waiting one: a copy on both would
  conflict in the later merge as soon as one of them changed.
- The record of a merge always returns State to idle, also for a feature the
  owner merged in `Review`. A State that kept pointing at a PASS record on the
  base branch would make the hook refuse every other commit there.
- A design committed on the base branch is not pushed on its own; it goes out
  with the next push the section authorizes: after the record of a merge, of a
  settlement or of discarded work, or after work without a plan. When a feature
  branch was merged meanwhile, the base branch needs a merge to come up to
  date, and that merge is concluded as the record, because State there has to
  name the base branch.
- After the approval a design changes only by the owner's decision, superseded
  in place with its date. The design document is fingerprinted with the code,
  hashed after its last label edit, because it holds the requirements the
  checks ran against. The plan, the worklog, State and the roadmap are not:
  they keep changing.
- Later verification sections are numbered from 2. A repeated heading gets the
  anchor suffix `-1`, so a heading that ends in 1 reads like a repeat of the
  first one.
- What the owner says at the time - keep this branch, discard that one - is
  written into State or the worklog and committed, because otherwise it exists
  only in a conversation and the next session falls back on the standing rule.
- Subagent-driven execution is the declared method because its review of every
  task is the check that remains when nobody reads the plan or the result. It
  costs a fresh context for each task and each review; a project that prefers
  the kit's cheaper method changes that one line of the section.
- The pull request is merged with a merge commit because the worklog and State
  name commits of the branch. After a squash or a rebase those names would
  point at nothing in the base branch's history.
- The record of the merge is a commit on the base branch, not part of the pull
  request: State has to name the branch Git reports, and until the merge that
  is the feature branch.

## Limits

- This was verified on documents and scratch repositories, not in a live
  superpowers session. The replay is `tools/superpowers-lifecycle.test.mjs`,
  which `--self-test` runs; it writes the sequence out by hand, so a change to
  the instruction section has to be made there as well. The pull request route
  was replayed with a bare repository standing in for the forge, so opening a
  pull request, waiting for its checks and the forge's own merge were not
  exercised. Before relying on it, run one small feature end to end and note
  where an agent departs from the instruction section.
- The design document is the owner's last look. What a plan adds to it or
  leaves out is caught only by the kit's reviews, so whatever must not be
  decided without the owner belongs in the design. Between a wrong change and
  the base branch stand those reviews, the verification record and the pull
  request's checks; a project whose pull requests have no checks merges on the
  session's word alone.
- The kit's final whole-branch review reads the entire branch diff, so it also
  sees the record commits. A finding about a record goes to the session that
  runs the plan, not to a fixer.
- State travels with its branch. While a feature branch is kept, waits for the
  owner or waits in a pull request, the base branch still shows the idle State
  and the `Design` row from before the plan started. Flock keeps one resume
  point: finish or park a feature before the base branch gets another commit
  that touches State or the roadmap. The section does not ask before such a
  commit: it has State there name the branch that waits, and tells the owner
  when a new design is committed there. The two branches then disagree in
  those two files. If the commit was pushed, the pull request conflicts and the
  feature branch takes the base branch in. If it stayed local, as a design
  does, the conflict appears when the base branch is brought up to date after
  the merge, and the record of the merge resolves it. A session that starts on
  the base branch before any such commit reads the old State, which is why the
  section has it look for an unmerged branch before it writes a plan.
- The comparison of staged changes covers commits made by `git commit`. A
  merge commit is not compared, and the tool says so. A cherry-pick, a revert,
  a rebase and a merge without conflicts create commits without running the
  hook at all. An amended commit is compared with the commit it replaces, which
  is why the instruction file forbids amending a commit that a record names. A
  PASS record whose Code ref is not a full commit SHA, `working-tree` for one,
  is only noted.
- On a harness without a subagent tool the final review is the session's own,
  so every feature stops at `Review` and none is merged without the owner.
- A session in a linked worktree cannot switch to the base branch while another
  checkout holds it, nor delete the branch it stands on. It reports the merge
  to the owner and leaves the record to a session in the other checkout, which
  can delete the branch only once the worktree is removed or has left it. Until
  that session brings the base branch up to date, State there says nothing
  about the merge, and nothing but the owner prompts it to do so.
- A `git merge` that ends without conflicts creates its merge commit without
  running the pre-commit hook, and the commit that concludes a conflicted merge
  runs it without the comparison of staged changes. A fast-forward, or a pull
  that brings in the forge's merge commit, makes no commit at all. Where the
  session made no merge commit of its own, State still names the feature branch
  afterwards, and the commit that records the merge corrects it.
- The ledger does not travel between machines or clones. The checked rounds and
  `git log` do.
- When superpowers is upgraded, read again: where brainstorming saves the design
  document, the plan header and task headings in writing-plans and the
  execution handoff that ends it, how the kit's `task-brief` script cuts a
  task, the ledger path and line format in the two execution skills, their
  stop rules and their reference files on the final review, the fix loop,
  batching, resuming and the pre-flight scan, what the kit writes under
  `.superpowers/` and what it ignores there, the order of final review and
  workspace deletion, and the options of finishing-a-development-branch. The
  example only proves Flock's side.
