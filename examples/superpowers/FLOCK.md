# FLOCK.md

> flock: 0.3 | profile: flow

## Docs Map

| Type | Where | Answers |
|---|---|---|
| feature | docs/superpowers/specs/ | What is approved and its canonical Status? |
| blueprint | docs/superpowers/plans/ | How, and which rounds are complete? |
| worklog | docs/worklog/ | What happened and what was verified? |
| state | docs/STATE.md | Where do I resume now? |
| index | docs/ROADMAP.md | What work exists? |

## Lifecycle

Why -> What -> How -> What happened. The superpowers skills write the first
documents where they write them by default, and this map declares what each one
is. A design document from brainstorming is the feature: it owns Status/Target,
and the roadmap mirrors them. Its goals, anti-goals, constraints and decided
parts are the approved scope and the acceptance criteria; a plan's Review Focus
and tests add none. A plan from writing-plans is the blueprint: its Rounds list
is the only implementation progress list, one round per plan task. Worklogs
record outcomes and evidence; State holds one current resume point.

Both documents keep the shapes the skills write. A plan's `**Feature:**` label
follows the skill's header instead of standing directly under the title, and a
design document carries `**Blueprint:**` and `**Worklog:**` only once those
files exist.

The `.superpowers/` directory is the kit's scratch space: a ledger and briefs
for each plan, removed once that plan's final review is clean, and mockups from
brainstorming, which stay. `.gitignore` lists the directory; nothing in it is a
project record.

## Index

[docs/ROADMAP.md](docs/ROADMAP.md)

## Status Labels

| Label | Meaning |
|---|---|
| `Design` | Being specified; waits for the owner's approval or for a plan |
| `Building` | A plan is running on its branch, or completed work was reopened |
| `Review` | Implemented and checked; waits for the owner to settle what the worklog names |
| `Blocked` | Cannot continue; State says what is missing |
| `Done <date>` | Verified with evidence on that date; the worklog says when it was merged |
| `Parked` | Deliberately not being worked on; the reason is recorded |

## Handoff

**State:** [docs/STATE.md](docs/STATE.md)
**Done labels:** `Done`
**Governs:** all

Handoff v1 governs every document in the feature location; none needs its own
Handoff label. Checkpoint after each plan task. Verify evidence before Done
while work is still selected. A committed PASS record is never edited: a later
check appends a new section. Old completion evidence stays historical; reselect
work to verify current code.

## Conventions

- Keep dated decisions and rejected alternatives; supersede reversals in place.
- Reconcile actual code with approved requirements; never edit scope to hide a bug.
- Read relevant records. Preserve existing edits; one writer at a time.
- Keep credentials/customer data out of worklogs. No private memory is required.
