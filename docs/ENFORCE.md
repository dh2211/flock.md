# Making agents actually follow the contract

Flock is a document convention plus a read-only checker; nothing in it can *force*
an agent. Reliable adherence comes from four layers stacked together — the first
two reduce how often steps are forgotten, the last two make a forgotten step
visible instead of silent.

## Layer 1 — The instruction file (always loaded)

`AGENTS.md` is the one file an agent reads on every session. Put the operating
rules there — including the mechanical end-of-task checklist in
[`spec/templates/AGENTS.md`](../spec/templates/AGENTS.md) — and keep
tool-specific files (`CLAUDE.md` et al.) as one-line pointers to it. Write rules
as *verifiable behavior* ("STATE.md must contain X"), not intentions
("remember to update docs").

## Layer 2 — Session-start contract

Require the first action to be observable: read `STATE.md`, then restate the
active feature, round, blockers and next action before writing code. An agent
that cannot restate them has not read the checkpoint — the miss shows up in the
first reply, not after the damage.

## Layer 3 — The checker as a gate (the deterministic layer)

This is the only layer that does not depend on the agent remembering anything:

- **Pre-commit hook** — [`spec/templates/pre-commit`](../spec/templates/pre-commit).
  Copy to `.git/hooks/pre-commit`; it fails the commit when document checks fail
  or when the checkpoint's Branch, Base commit or Updated disagrees with the
  actual repository (see [git-state](CHECKER.md#comparing-the-checkpoint-with-git)),
  and warns when the checkpoint file is not among the staged changes. It also
  fails a commit whose staged changes contradict a verification record: code
  under a PASS record the checkpoint still points at, a PASS record that
  becomes PASS, or that the checkpoint comes to point at, in that commit while
  the commit differs from the one its Code ref names by full SHA or does not hold
  its fingerprinted files as they were hashed, a feature marked Done while not selected or staged otherwise
  than the document check read it, an edit to a committed PASS record, or a
  commit that would no longer hold the committed checkpoint (see
  [staged changes](CHECKER.md#comparing-staged-changes-with-the-verification-record)).
  After a verified round, the next code change therefore starts with a new
  verification section that the checkpoint points at.
  `FLOCK_CHECKER` points at the checker if `tools/` is not vendored;
  `FLOCK_STATE` names the checkpoint file for the reminder, compared as text
  and not as a pattern: a bare file name is looked for in any folder, a value
  with a slash is the path from the repository root. If Node or either
  tool cannot be found or cannot run (for example `tools/` copied without its
  `lib/` folder), the document scan is incomplete, or the comparison with
  Git could not be made, the commit is refused with a message naming which of
  those happened: a gate that checked nothing must not look like a pass.
- **CI** — run `node tools/check.mjs <repo> --handoff` (and the base check) in a
  pipeline step. A missing checkpoint section, stale evidence hash or index
  drift fails the build.

## Layer 4 — Runtime hooks

Where the agent runtime supports event hooks (stop/pre-commit reminders), have
one run the same checker and print a reminder when the checkpoint has not moved.
A hook *executes*; a written rule is only *read*.

## Honest limits

The checker verifies shape, not truth — an agent can write a checkpoint that is
formally complete and factually wrong. The Git comparison in the hook removes
three such falsehoods (branch, base commit, time). Its comparison of staged
changes keeps a PASS record from standing over files that changed after the
check, and keeps a committed record from being edited; it cannot tell whether
the checks a record names really ran, and a commit that moves the checkpoint to
another record that is not PASS passes it. The hook runs for `git commit` only: a cherry-pick, a
revert, a rebase and a merge without conflicts create commits it never sees.
Neither tool can prove a checkpoint was written *at the right time*, only that
one exists and is not contradicted by Git when checked. Layers 1–2 reduce
omission frequency; layer 3 catches it. For evidence
that a specific agent actually follows the contract, run the
[fresh-agent drill](HANDOFF-DRILL.md)
— do not infer it from a checker pass.
