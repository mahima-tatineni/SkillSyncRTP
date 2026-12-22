export function timeAgo(iso) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  const units = [['y', 31536000], ['mo', 2592000], ['d', 86400], ['h', 3600], ['m', 60]];
  for (const [u, n] of units) if (s >= n) return `${Math.floor(s / n)}${u} ago`;
  return 'just now';
}

export function formatDate(d) {
  return d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

/** "react, node.js ,  " -> ['react','node.js'] (trimmed, de-duplicated case-insensitively, max 20). */
export function parseSkills(input) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(input) ? input : String(input || '').split(',')) {
    const s = raw.trim();
    const key = s.toLowerCase();
    if (s && !seen.has(key)) { seen.add(key); out.push(s.slice(0, 40)); }
  }
  return out.slice(0, 20);
}

/** Escape characters that are special in PostgREST `or(...)` / `ilike` filters. */
export function escapeFilter(q) {
  return String(q).replace(/[%_,()*\\]/g, ' ').trim();
}

/** Share of `wanted` skills that appear in `have` (case-insensitive). 0..1 */
export function skillMatch(have = [], wanted = []) {
  if (!wanted.length) return 0;
  const h = new Set(have.map((s) => s.toLowerCase()));
  return wanted.filter((s) => h.has(s.toLowerCase())).length / wanted.length;
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
}
