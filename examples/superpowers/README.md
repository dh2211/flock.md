# Worked example: a superpowers plan stopped after Task 1

A standalone teaching snapshot of a project that runs its process with the
[superpowers](https://github.com/obra/superpowers) skills and keeps its record
in Flock. The documents have the shapes the skills of superpowers 7.0.2
prescribe. They were written by hand for this example: no superpowers session,
model or network produced them. The feature itself is fictional.

| superpowers writes | Here | Flock reads it as |
|---|---|---|
| Design document (brainstorming) | docs/superpowers/specs/ | feature: scope, Status, Target |
| Plan (writing-plans) | docs/superpowers/plans/ | blueprint: one round per task |
| Ledger under `.superpowers/` | absent: ignored scratch | nothing; it is not a record |
| - | docs/worklog/, docs/STATE.md, docs/ROADMAP.md | outcomes, resume point, index |

What Flock adds to the two superpowers documents is small. The design document
opens with a label block. The plan gains a `**Feature:**` link below `**Spec:**`
and a `## Rounds` section before `## Global Constraints`, with one `T<N>` line
per task. Step checkboxes stay under their task headings and are not rounds.

Treat this directory as the project root. Task 1 of three is closed: its round
is checked, the worklog holds its checkpoint and docs/STATE.md names Task 2 as
the next action. From here run `node --test test/slug.test.mjs`: expect exit 0
and four passing tests. From the standard repository root, run:

```sh
node tools/check.mjs examples/superpowers --handoff
```

Expect exit 0. Verification stays NOT-RUN until the last task and the final
review are done; one PASS record with file hashes is written then, so task
commits in between do not turn earlier evidence stale. The branch and base
fields say not-a-git-repo because this is an exported snapshot.

FLOCK.md is a copy of the [superpowers template](../../spec/templates/FLOCK_SUPERPOWERS.md);
its `**Governs:** all` line makes the checker assess every design document. The
instruction file such a project needs is the [common instructions](../../spec/templates/AGENTS.md)
followed by the [superpowers section](../../spec/templates/AGENTS_SUPERPOWERS.md).
It is deliberately not copied here: an agent working on this standard must not
load those rules as its own. See the [guide](../../docs/SUPERPOWERS.md) for
setup and limits.
