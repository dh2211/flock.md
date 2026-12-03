# Article slugs - design

**Status:** Building
**Approved:** 2026-12-02
**Target:** v1
**Blueprint:** [Plan](../plans/2026-12-02-article-slugs.md)
**Worklog:** [Outcomes](../../worklog/2026-12-02-article-slugs.md)

## Intent

Article addresses are typed by hand today. Two editors produce different
addresses for the same kind of title, and Vietnamese titles end up as
percent-encoded letters nobody can read. A title should give one predictable,
readable slug.

## Goals, non-goals, anti-goals

- Goal: the same title always gives the same lowercase ASCII slug.
- Goal: accented Latin titles stay readable: "Quản lý dự án" gives
  `quan-ly-du-an`.
- Goal: two articles never share a slug; the later one gets `-2`, `-3` and so on.
- Non-goal: scripts that are not Latin, redirects for renamed articles, a
  command-line tool.
- Anti-goal: silently returning an empty slug. A title with no usable character
  is an error the editor must see.

## Constraints

- No package dependency: Node built-ins only, ES modules, Node 18.20 or newer.
- A slug holds only `a-z`, `0-9` and single hyphens, and is at most 80 characters.

## Approaches

1. Treat every character outside `a-z0-9` as a separator. Smallest, but
   "Quản lý dự án" becomes `qu-n-l-d-n`, which fails the readability goal.
2. Decompose accented letters and drop the marks, with an explicit rule for the
   letter that does not decompose (`đ`). Chosen 2026-12-02: readable output and
   no dependency.
3. A transliteration package. Rejected 2026-12-02: it breaks the no-dependency
   constraint for a rule that covers one letter.

## Decided

- `slugify(title)` throws `RangeError` when no usable character remains.
- `uniqueSlug(title, taken)` appends the lowest free number, starting at 2.
- Cutting to 80 characters never leaves a trailing hyphen.

## Left to the builder

Helper names inside the module and the order of the normalisation steps.
