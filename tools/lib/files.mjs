import { createHash } from 'node:crypto';
import { closeSync, lstatSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { basename, resolve, join, posix, toNamespacedPath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathValue, plain, section, tables } from './markdown.mjs';

// Directories that never hold project records, in any letter case: a file
// system that ignores case opens `.GIT` as the Git directory.
const skipped = ['.git', 'node_modules', '.venv'];
const hidden = part => skipped.includes(part.toLowerCase());
// The largest document either tool reads. A larger one makes the result incomplete, never truncated.
export const maxFileBytes = 2097152;

// Node loads the main module by its real path while argv keeps the path as
// typed, so a tool reached through a symlink, a junction or an extended-length
// `\\?\` path must compare real paths in one spelling, or it silently does
// nothing and exits 0.
// The prefix is taken off before the real path is asked for: some Node versions
// cannot resolve a path that still carries it.
const unprefixed = path => path.replace(/^\\\\\?\\UNC\\/i, '\\\\').replace(/^\\\\\?\\(?=[A-Za-z]:)/, '');
export function isMain(moduleUrl) {
  const real = path => toNamespacedPath(realpathSync(unprefixed(path)));
  try { return real(process.argv[1]) === real(fileURLToPath(moduleUrl)); } catch { return false; }
}

/**
 * A repository path from a link written in `from`, with its anchor. A link is
 * decoded once; a `literal` path, written as text rather than as a link, names
 * the file as it is, so `#` and `%` in it are part of the name.
 */
export function localRef(from, raw, { literal = false } = {}) {
  if (typeof raw !== 'string') return undefined;
  let path = raw.replaceAll('\\', '/'), anchor = '';
  if (!literal) {
    const [pathname, ...fragment] = path.split('#');
    try { path = decodeURIComponent(pathname).replaceAll('\\', '/'); anchor = decodeURIComponent(fragment.join('#')); } catch { return undefined; }
  }
  if (!path || /[\x00-\x1f\x7f:]/.test(path) || path.startsWith('/')) return undefined;
  const rel = posix.normalize(posix.join(posix.dirname(from), path));
  if (rel === '..' || rel.startsWith('../') || rel === '.' || rel.split('/').some(hidden)) return undefined;
  return { path: rel.replace(/\/$/, ''), anchor };
}

/**
 * The Docs Map as declared: one entry per table row, with its kind, its Where
 * value and the in-repository reference that value resolves to, or the
 * `problem` that keeps a row from declaring a location. `declared` is false
 * when no table with Type, Where and Answers exists.
 */
export function docsMap(flock) {
  const body = section(flock, 'Docs Map', 2);
  const found = tables(body ?? '').filter(t => ['Type', 'Where', 'Answers'].every(c => t.header.map(plain).includes(c)));
  const rows = [];
  for (const table of found) {
    const h = table.header.map(plain);
    for (const row of table.rows) {
      if (row.length !== h.length) { rows.push({ problem: 'malformed' }); continue; }
      const kind = plain(row[h.indexOf('Type')]).toLowerCase(), where = pathValue(row[h.indexOf('Where')]);
      if (!kind || !where) { rows.push({ problem: 'empty' }); continue; }
      rows.push({ kind, where, ref: localRef('FLOCK.md', where) });
    }
  }
  return { declared: body !== undefined && found.length > 0, rows };
}

function globRegex(glob) {
  if (/[\[\]{}()!]/.test(glob)) throw new Error('unsupported glob syntax; supported: *, ** and ?');
  let pattern = '^';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if ((i && glob[i - 1] !== '/') || (glob[i + 2] && glob[i + 2] !== '/')) throw new Error('** must be a complete path segment');
      if (glob[i + 2] === '/') { pattern += '(?:.*/)?'; i += 2; }
      else { pattern += '.*'; i++; }
    } else if (c === '*') pattern += '[^/]*';
    else if (c === '?') pattern += '[^/]';
    else pattern += c.replace(/[.+^$|\\]/g, '\\$&');
  }
  return new RegExp(`${pattern}$`);
}

/**
 * A test, by path alone, for "this repository path is a Markdown document in
 * that Docs Map location": the files `expand` would list, for a path that need
 * not exist in the working tree. Throws on glob syntax the reader rejects.
 */
export function locationTest(location) {
  const matcher = /[*?\[\]{}]/.test(location) ? globRegex(location) : undefined;
  return path => /\.md$/i.test(path) && !/[\x00-\x1f\x7f:]/.test(path) && !path.split('/').some(hidden)
    && (matcher ? matcher.test(path) : path === location || path.startsWith(`${location}/`));
}

// A repository path as it is on disk. A link is decoded once, by localRef, and
// a name read from a directory was never a link: `#` and `%` are plain letters
// in both. A colon or a backslash is refused on every platform.
function safe(rel) {
  const path = rel.replace(/\/$/, '');
  return path !== '' && !/[\x00-\x1f\x7f:\\]/.test(path) && !path.startsWith('/') && posix.normalize(path) === path
    && !path.split('/').some(part => part === '..' || part === '.' || hidden(part));
}

export function reader(root, errors, limits = {}) {
  const maxFiles = limits.maxFiles ?? 10000, maxBytes = limits.maxBytes ?? maxFileBytes;
  const maxEntries = limits.maxEntries ?? 50000, maxDepth = limits.maxDepth ?? 64;
  let base;
  try {
    base = realpathSync(resolve(root));
    if (!statSync(base).isDirectory()) { base = undefined; errors.push('Repository is not a directory.'); }
  } catch (e) { base = undefined; errors.push(`Repository unavailable: ${e.code ?? e.message}`); }
  const report = msg => { if (!errors.includes(msg)) errors.push(msg); };
  const cache = new Map();
  function stat(rel) {
    if (!base) return undefined;
    if (typeof rel !== 'string' || !safe(rel)) { report(`Unsafe path: ${rel}`); return undefined; }
    let abs = base, s;
    const parts = rel.split('/');
    try {
      for (const [i, part] of parts.entries()) {
        abs = join(abs, part); s = lstatSync(abs);
        if (s.isSymbolicLink()) { report(`Symlink not followed: ${rel}`); return undefined; }
        // A short name such as GIT~1 opens a skipped directory on a volume that keeps 8.3 names.
        const long = part.includes('~') && s.isDirectory() ? basename(realpathSync.native(abs)) : part;
        if (hidden(long)) { report(`Not read: ${parts.slice(0, i + 1).join('/')} is ${long} under another name`); return undefined; }
      }
      return s;
    } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') report(`Cannot inspect ${rel}: ${e.code ?? e.message}`); }
  }
  function bytes(rel) {
    if (cache.has(rel)) return cache.get(rel);
    const s = stat(rel); if (!s) return undefined;
    if (!s.isFile()) { report(`Not a regular file: ${rel}`); return undefined; }
    if (s.size > maxBytes) { report(`File exceeds ${maxBytes} bytes: ${rel}`); return undefined; }
    try { const value = readFileSync(join(base, rel)); cache.set(rel, value); return value; }
    catch (e) { report(`Cannot read ${rel}: ${e.code ?? e.message}`); return undefined; }
  }
  function text(rel) { return bytes(rel)?.toString('utf8'); }
  // The SHA-256 of a file a fingerprint names, read in parts: it is product, not
  // a document, so the document limit does not apply. Undefined when the file is
  // absent, null when it could not be read, which is reported.
  function hash(rel) {
    const before = errors.length, s = stat(rel);
    if (!s) return errors.length > before ? null : undefined;
    if (!s.isFile()) { report(`Not a regular file: ${rel}`); return null; }
    let fd;
    try {
      fd = openSync(join(base, rel), 'r');
      const digest = createHash('sha256'), chunk = Buffer.alloc(1 << 20);
      for (let n; (n = readSync(fd, chunk, 0, chunk.length, null)) > 0;) digest.update(chunk.subarray(0, n));
      return digest.digest('hex');
    } catch (e) { report(`Cannot read ${rel}: ${e.code ?? e.message}`); return null; }
    finally { if (fd !== undefined) closeSync(fd); }
  }
  // A location arrives as the path its link names, already decoded once.
  function expand(location) {
    const ref = localRef('FLOCK.md', location, { literal: true });
    if (!ref) { report(`Unsafe documentation location: ${location}`); return []; }
    const rel = ref.path, hasGlob = /[*?\[\]{}]/.test(rel);
    let matcher;
    try { matcher = hasGlob ? globRegex(rel) : undefined; }
    catch (e) { report(`${location}: ${e.message}`); return []; }
    const prefix = hasGlob ? rel.slice(0, rel.search(/[*?\[\]{}]/)) : rel;
    const start = hasGlob ? posix.dirname(`${prefix}x`) : rel;
    const found = []; let visited = 0, limited = false;
    function walk(p, depth) {
      if (limited) return;
      if (depth > maxDepth || ++visited > maxEntries) { report(`Scan incomplete (depth/entry limit): ${location}`); limited = true; return; }
      const s = p === '.' ? { isDirectory: () => true, isFile: () => false } : stat(p);
      if (!s) return;
      if (s.isFile()) {
        if (/\.md$/i.test(p) && (!matcher || matcher.test(p))) {
          if (found.length >= maxFiles) { report(`Scan incomplete (file limit ${maxFiles}): ${location}`); limited = true; }
          else found.push(p);
        }
        return;
      }
      if (!s.isDirectory()) { report(`Unsupported filesystem entry: ${p}`); return; }
      let entries;
      try { entries = readdirSync(p === '.' ? base : join(base, p)).sort(); }
      catch (e) { report(`Cannot list ${p}: ${e.code ?? e.message}`); return; }
      for (const entry of entries) {
        if (hidden(entry)) continue;
        walk(p === '.' ? entry : `${p}/${entry}`, depth + 1);
      }
    }
    walk(start, 0); return found.sort();
  }
  return { stat, bytes, text, hash, expand };
}
