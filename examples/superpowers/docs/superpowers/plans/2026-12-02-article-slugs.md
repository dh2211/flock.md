# Article Slugs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn an article title into one predictable, readable and unique ASCII slug.

**Architecture:** One module, `src/slug.mjs`, exporting two pure functions. `slugify` normalises a single title; `uniqueSlug` builds on it to avoid a set of slugs already taken. No state and no I/O.

**Tech Stack:** Node.js 18.20+ ES modules, `node:test`, `node:assert/strict`. No packages.

**Spec:** docs/superpowers/specs/2026-12-02-article-slugs-design.md

**Feature:** [Article slugs](../specs/2026-12-02-article-slugs-design.md)

## Rounds

- [x] T1 - Basic slug
- [ ] T2 - Accented letters
- [ ] T3 - Unique slugs

## Global Constraints

- No package dependency: Node built-ins only, ES modules, Node 18.20 or newer.
- A slug holds only `a-z`, `0-9` and single hyphens, and is at most 80 characters.
- A title with no usable character throws `RangeError`; an empty slug is never returned.

## Review Focus

- A title of only punctuation or spaces: expect `RangeError`, not `""`.
- `Đ` and `đ`, which do not decompose under NFD: expect `d`.
- A title longer than 80 characters that is cut inside a run of hyphens: expect no trailing hyphen.
- `taken` already holding `name-2`: expect `name-3`, never a duplicate.
- A title that is already a valid slug: expect it unchanged.

---

### Task 1: Basic slug

**Files:**
- Create: `src/slug.mjs`
- Test: `test/slug.test.mjs`

**Interfaces:**
- Consumes: nothing.
- Produces: `slugify(title: string): string`; throws `RangeError` when no usable character remains.

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../src/slug.mjs';

test('lowercases and joins words with single hyphens', () => {
  assert.equal(slugify('  Hello,   World!  '), 'hello-world');
});
test('keeps a valid slug unchanged', () => {
  assert.equal(slugify('release-notes-2026'), 'release-notes-2026');
});
test('rejects a title with no usable character', () => {
  assert.throws(() => slugify(' ?! '), RangeError);
});
test('cuts at 80 characters without a trailing hyphen', () => {
  assert.equal(slugify(`${'a'.repeat(79)} b`), 'a'.repeat(79));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/slug.test.mjs`
Expected: FAIL with "Cannot find module" for `src/slug.mjs`

- [ ] **Step 3: Implement `slugify(title: string): string` in `src/slug.mjs`**

Lowercase, replace each run of characters outside `a-z0-9` with one hyphen, trim hyphens at both ends, cut to 80 characters, trim a trailing hyphen again, and throw `RangeError` when nothing is left.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/slug.test.mjs`
Expected: PASS, 4 tests

- [ ] **Step 5: Commit**

```bash
git add src/slug.mjs test/slug.test.mjs
git commit -m "feat: add basic slugify"
```

### Task 2: Accented letters

**Files:**
- Modify: `src/slug.mjs`
- Test: `test/slug.test.mjs`

**Interfaces:**
- Consumes: `slugify(title: string): string` from Task 1.
- Produces: the same signature; accented Latin letters now map to their base letter.

- [ ] **Step 1: Write the failing tests**

```js
test('maps accented letters to their base letters', () => {
  assert.equal(slugify('Quản lý dự án'), 'quan-ly-du-an');
});
test('maps the letter that does not decompose', () => {
  assert.equal(slugify('Đường đi'), 'duong-di');
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/slug.test.mjs`
Expected: FAIL, `'qu-n-l-d-n' !== 'quan-ly-du-an'` and `'ng-i' !== 'duong-di'`

- [ ] **Step 3: Transliterate before the character filter in `slugify`**

After lowercasing, replace `đ` with `d`, apply `normalize('NFD')` and remove the combining marks U+0300 to U+036F.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/slug.test.mjs`
Expected: PASS, 6 tests

- [ ] **Step 5: Commit**

```bash
git add src/slug.mjs test/slug.test.mjs
git commit -m "feat: transliterate accented letters in slugs"
```

### Task 3: Unique slugs

**Files:**
- Modify: `src/slug.mjs`
- Test: `test/slug.test.mjs`

**Interfaces:**
- Consumes: `slugify(title: string): string` from Tasks 1 and 2.
- Produces: `uniqueSlug(title: string, taken: Set<string>): string`.

- [ ] **Step 1: Write the failing tests**

```js
import { uniqueSlug } from '../src/slug.mjs';

test('returns the plain slug when it is free', () => {
  assert.equal(uniqueSlug('Hello', new Set()), 'hello');
});
test('appends the lowest free number starting at 2', () => {
  assert.equal(uniqueSlug('Hello', new Set(['hello', 'hello-2'])), 'hello-3');
});
test('keeps a numbered slug within 80 characters', () => {
  const full = 'a'.repeat(80);
  assert.equal(uniqueSlug(full, new Set([full])), `${'a'.repeat(78)}-2`);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/slug.test.mjs`
Expected: FAIL with "does not provide an export named 'uniqueSlug'"

- [ ] **Step 3: Implement `uniqueSlug(title: string, taken: Set<string>): string` in `src/slug.mjs`**

Try `slugify(title)`, then the same slug with `-2`, `-3` and so on until one is not in `taken`. The suffix counts toward the 80-character limit: shorten the base, never the number.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/slug.test.mjs`
Expected: PASS, 9 tests

- [ ] **Step 5: Commit**

```bash
git add src/slug.mjs test/slug.test.mjs
git commit -m "feat: add uniqueSlug"
```
