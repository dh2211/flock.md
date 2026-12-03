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
