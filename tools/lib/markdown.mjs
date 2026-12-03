// Small shared reader for Flock's documented Markdown surface, not full GFM.
// Fenced examples, HTML comments and indented code never declare project state.

// The content of a value that is one code span, delimited by backtick runs of
// the same length with no run of that length inside, or undefined.
function codeSpan(value) {
  const run = /^`+/.exec(value)?.[0];
  if (!run || value.length <= 2 * run.length || !value.endsWith(run) || value[value.length - run.length - 1] === '`') return undefined;
  const inner = value.slice(run.length, -run.length);
  return inner.match(/`+/g)?.some(found => found.length === run.length) ? undefined : inner.trim();
}

/**
 * A value as written, without emphasis around it: asterisks, backticks, or the
 * same run of underscores on both sides. The content of one code span is taken
 * as it stands, so a name that begins or ends with an underscore can be written.
 */
export function plain(text) {
  const trimmed = (text ?? '').trim(), outer = trimmed.replace(/^\*+|\*+$/g, '').trim();
  const span = codeSpan(outer);
  if (span !== undefined) return span;
  const bare = trimmed.replace(/\*/g, '').trim();
  const value = bare.replace(/`/g, '').trim();
  let pair = 0;
  while (value[pair] === '_' && value[value.length - 1 - pair] === '_' && 2 * pair + 2 < value.length) pair++;
  return value.slice(pair, value.length - pair).trim();
}

// Columns of leading whitespace; a tab reaches the next multiple of four.
function indentOf(line) {
  let n = 0;
  for (const c of /^[ \t]*/.exec(line)[0]) n = c === '\t' ? n + 4 - n % 4 : n + 1;
  return n;
}
const listItem = /^[ \t]*([-*+]|\d{1,9}[.)])(?:([ \t]+)\S|[ \t]*$)/;
// `- - -`, `***` and `___` draw a line and end the lists above it; they start no
// item. Its indentation is measured like any other, from the enclosing item.
const thematicBreak = /^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/;

// Where `<!--` stands in a line outside a code span, where `<!--` is shown as text.
function commentStart(line, from = 0) {
  for (let i = from; i < line.length; i++) {
    if (line.startsWith('<!--', i)) return i;
    if (line[i] !== '`') continue;
    let run = 1; while (line[i + run] === '`') run++;
    let close = -1;
    for (let j = line.indexOf('`', i + run); j >= 0 && close < 0; j = line.indexOf('`', j)) {
      let length = 1; while (line[j + length] === '`') length++;
      if (length === run) close = j;
      j += length;
    }
    i = (close < 0 ? i : close) + run - 1;
  }
  return -1;
}

// Reads a document line by line into the text it shows, with fenced code,
// indented code and HTML comments blanked, and the line number of a comment or
// fence that is still open at the end, which hides everything below it.
function scan(text) {
  // open: content columns of the list items a line can still belong to.
  // gap: a blank line came since. openedAt: where the open comment or fence began.
  let fence, comment = false, gap = false, openedAt = 0;
  const open = [];
  // Whether a line is code, and the list items it leaves open, decided from the
  // line as written: in code a comment marker is text. Four columns of
  // indentation are code only where the line cannot belong to a list item
  // above it, so a nested task item is a round however deep its list is
  // indented. A deeper line is code, or text that continues the paragraph
  // above it; neither declares anything.
  const place = line => {
    const n = indentOf(line);
    let within = 0;
    for (const column of open) if (column <= n) within = column;
    const rule = n - within <= 3 && thematicBreak.test(line), item = rule ? null : listItem.exec(line);
    let kept = open.length;
    if (gap || item || rule || heading(line)) while (kept && n < open[kept - 1]) kept--;
    return { n, item, kept, code: n > (kept ? open[kept - 1] + 3 : 3) };
  };
  // The text a line shows outside comments. A comment that begins the line may
  // run over the lines below it; one that begins after text counts only when
  // it closes on the same line, and `<!-->` and `<!--->` close themselves.
  const shown = raw => {
    const last = raw.lastIndexOf('-->');
    let line = '', at = 0;
    while (at < raw.length) {
      if (comment) {
        const end = raw.indexOf('-->', at);
        if (end < 0) break;
        at = end + 3; comment = false; continue;
      }
      const start = commentStart(raw, at);
      if (start < 0) { line += raw.slice(at); break; }
      line += raw.slice(at, start);
      const empty = /^-?>/.exec(raw.slice(start + 4, start + 6));
      if (empty) { at = start + 4 + empty[0].length; continue; }
      const begins = at === 0 && !raw.slice(0, start).trim();
      if (!begins && last < start + 4) { line += '<!--'; at = start + 4; continue; }
      at = start + 4; comment = true;
    }
    return line;
  };
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((raw, index) => {
    if (fence) {
      const end = (fence.deep ? /^[ \t]*(`{3,}|~{3,})\s*$/ : /^ {0,3}(`{3,}|~{3,})\s*$/).exec(raw);
      if (end && end[1][0] === fence.mark[0] && end[1].length >= fence.mark.length) fence = undefined;
      return '';
    }
    let line, at;
    if (comment) {
      line = shown(raw);
      if (!comment) openedAt = 0;
      if (!line.trim()) return '';
      at = place(line);
    } else {
      if (!raw.trim()) { gap = true; return ''; }
      at = place(raw);
      if (!at.code) {
        line = shown(raw);
        if (comment) openedAt = index + 1;
        // A line that holds only a comment is neither text nor a blank line: it changes nothing.
        if (!line.trim()) return '';
      }
    }
    open.length = at.kept; gap = false;
    if (at.code) return '';
    const n = line === raw ? at.n : indentOf(line);
    const start = (n > 3 ? /^[ \t]*(`{3,}|~{3,})(.*)$/ : /^ {0,3}(`{3,}|~{3,})(.*)$/).exec(line);
    if (start && !(start[1][0] === '`' && start[2].includes('`'))) { fence = { mark: start[1], deep: n > 3 }; openedAt = index + 1; return ''; }
    const item = line === raw ? at.item : place(line).item;
    if (item) {
      const pad = item[2] ? item[2].replace(/\t/g, '    ').length : 1;
      open.push(n + item[1].length + (pad > 4 ? 1 : pad));
    }
    return line;
  });
  return { lines, openedAt: fence || comment ? openedAt : 0 };
}

export function visibleLines(text) {
  return scan(text).lines;
}

/**
 * The line number of an HTML comment or a code fence that never closes, so
 * that nothing below it is read, or 0. The reader cannot tell such a line from
 * a mistake, so a tool reports it rather than guess.
 */
export function unclosed(text) {
  return scan(text).openedAt;
}

// A character `.` does not match: text that holds one is not a single line.
const lineBreak = /[\n\r\p{Zl}\p{Zp}]/u;

export function heading(line) {
  // Read in one pass. A single pattern for the whole line backtracks on a long
  // run of spaces inside a heading, in time that grows with the cube of its length.
  const open = /^ {0,3}(#{1,6})(?=\s)/.exec(line);
  if (!open) return null;
  const level = open[1].length, after = line.slice(open[0].length), text = after.trimStart();
  // Whitespace alone after the marker is an empty heading from two characters on.
  if (!text) return /[^\n\r\p{Zl}\p{Zp}]/u.test(after.slice(1)) ? { level, name: '' } : null;
  // A closing run of `#` and the whitespace around it are not part of the name.
  let end = text.trimEnd().length;
  while (end && text[end - 1] === '#') end--;
  const name = text.slice(0, Math.max(1, text.slice(0, end).trimEnd().length));
  return lineBreak.test(name) ? null : { level, name };
}

export function section(text, name, level) {
  const lines = visibleLines(text);
  let start = -1, depth;
  for (let i = 0; i < lines.length; i++) {
    const h = heading(lines[i]);
    if (!h) continue;
    if (start >= 0 && h.level <= depth) return lines.slice(start, i).join('\n');
    if (start < 0 && h.name.toLowerCase() === name.toLowerCase() && (!level || h.level === level)) {
      start = i + 1; depth = h.level;
    }
  }
  return start < 0 ? undefined : lines.slice(start).join('\n');
}

export function sectionCount(text, name, level) {
  return visibleLines(text).filter(line => {
    const h = heading(line);
    return h && h.name.toLowerCase() === name.toLowerCase() && (!level || h.level === level);
  }).length;
}

// A table row: GFM asks for one unescaped pipe, not for a pipe at either end.
function cells(line) {
  if (!/(?<!\\)\|/.test(line)) return undefined;
  const s = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|\s*$/, '');
  const out = []; let cell = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cell += '|'; i++; }
    else if (s[i] === '|') { out.push(cell.trim()); cell = ''; }
    else cell += s[i];
  }
  out.push(cell.trim()); return out;
}

export function tables(text) {
  const lines = visibleLines(text), result = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    const header = cells(lines[i]), divider = cells(lines[i + 1]);
    if (!header || !divider || header.length !== divider.length || !divider.every(c => /^:?-+:?$/.test(c))) continue;
    const rows = []; i += 2;
    for (; i < lines.length; i++) {
      const row = heading(lines[i]) ? undefined : cells(lines[i]); if (!row) break; rows.push(row);
    }
    result.push({ header, rows }); i--;
  }
  return result;
}

export function labels(text) {
  const out = {}, duplicates = [];
  for (const line of visibleLines(text)) {
    const h = heading(line);
    if (h && h.level >= 2) break;
    // The value is trimmed here, not by the pattern, which would backtrack over a long run of spaces.
    // A closing backslash is a hard line break between two labels, not part of the value.
    const m = /^\s*\*\*([^*]+):\*\*([^]*)$/.exec(line), value = m?.[2].trim().replace(/(?<!\\)\\$/, '').trimEnd();
    if (!m || lineBreak.test(value)) continue;
    if (Object.hasOwn(out, m[1])) duplicates.push(m[1]);
    else Object.defineProperty(out, m[1], { value, enumerable: true });
  }
  return { values: out, duplicates };
}

export function links(text = '') {
  // Simple inline links, including angle-wrapped paths with spaces and a title
  // after the destination, which is not part of the path. No fetching.
  return [...text.matchAll(/\[[^\]\n]*\]\(\s*(?:<([^>\n]+)>|([^()\n]+?))(?:\s+(?:"[^"\n]*"|'[^'\n]*'|\([^()\n]*\)))?\s*\)/g)]
    .map(m => m[1] ?? m[2]);
}

export function pathValue(text = '') {
  return links(text)[0] ?? text.trim().replace(/^`(.*)`$/, '$1');
}

// Labels as written in backticks, placeholders included: the first column of a
// table when the section has one, every backticked span otherwise.
function declaredLabels(text) {
  const t = tables(text)[0];
  const src = t ? t.rows.map(r => r[0]).join('\n') : visibleLines(text).join('\n');
  return [...src.matchAll(/`([^`\n]+)`/g)].map(m => m[1]);
}
const withoutPlaceholders = label => label.replace(/\s*<[^>]+>/g, '').trim();

export function vocabulary(text = '') {
  return [...new Set(declaredLabels(text).map(withoutPlaceholders).filter(Boolean))];
}

/**
 * The labels whose date is part of the label: declared with a date placeholder,
 * as in `Done <date>` or `Done <YYYY-MM-DD>`, and nowhere without a placeholder.
 */
export function datedVocabulary(text = '') {
  const declared = declaredLabels(text), bare = new Set(declared.filter(label => !label.includes('<')).map(label => label.trim()));
  return [...new Set(declared.filter(label => /<(?:date|yyyy-mm-dd)>/i.test(label)).map(withoutPlaceholders).filter(label => label && !bare.has(label)))];
}

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value); return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === value;
}

export function statusLabel(value, vocab) {
  const normalized = plain(value).toLowerCase();
  return [...vocab].sort((a, b) => b.length - a.length).find(label => {
    const v = label.toLowerCase();
    return normalized === v || (normalized.startsWith(`${v} `) && validDate(normalized.slice(v.length + 1)));
  });
}

// A round ID is the first token of a title, read without emphasis markers or
// trailing punctuation: `B2: title`, `**B2** - title`, `__B2__ - title` and
// `B2 - title` declare B2. An underscore inside an ID, as in round_1, is kept.
export function roundId(text = '') {
  return text.trim().split(/\s/)[0].replace(/[*`]/g, '').replace(/[:.,;)\]–—-]+$/, '').replace(/^_+|_+$/g, '');
}

export function rounds(text) {
  const body = section(text, 'Rounds');
  if (body === undefined) return [];
  // Leading whitespace stays on the item's own line: across lines it would be rescanned from every blank line above.
  return [...body.matchAll(/^[^\S\n]*(?:[-*+]|\d{1,9}[.)])\s+\[([ xX])\]\s+([^\n]+)$/gm)]
    .map(m => ({ done: m[1] !== ' ', title: m[2], id: roundId(m[2]) }));
}

/**
 * Every heading as an anchor with the body below it, up to the next heading of
 * the same or a higher level. A repeated heading is numbered -1, -2 and so on,
 * past any number that another heading already owns, so no two share an anchor.
 */
export function anchoredSections(text) {
  // Prefer simple, explicitly named ASCII headings for stable evidence links.
  const lines = visibleLines(text), used = new Map(), found = [];
  for (let i = 0; i < lines.length; i++) {
    const h = heading(lines[i]); if (!h) continue;
    const base = h.name.toLowerCase().replace(/[^\p{L}\p{N}_\s-]/gu, '').replace(/\s/g, '-');
    let anchor = base;
    while (used.has(anchor)) { used.set(base, used.get(base) + 1); anchor = `${base}-${used.get(base)}`; }
    used.set(anchor, 0);
    let end = i + 1;
    while (end < lines.length && !(heading(lines[end])?.level <= h.level)) end++;
    found.push({ anchor, body: lines.slice(i + 1, end).join('\n') });
  }
  return found;
}

export function anchorSection(text, anchor) {
  return anchoredSections(text).find(part => part.anchor === anchor)?.body;
}
