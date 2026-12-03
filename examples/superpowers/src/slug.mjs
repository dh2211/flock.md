const LIMIT = 80;

export function slugify(title) {
  const slug = title.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMIT)
    .replace(/-+$/, '');
  if (!slug) throw new RangeError('title has no usable character');
  return slug;
}
