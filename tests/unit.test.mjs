import { describe, expect, it } from 'vitest';
import { escapeFilter, initials, parseSkills, skillMatch, timeAgo } from '@/lib/format';

describe('format helpers', () => {
  it('parseSkills trims, de-duplicates (case-insensitive) and caps', () => {
    expect(parseSkills(' React, react ,Node.js,, ')).toEqual(['React', 'Node.js']);
    expect(parseSkills(Array.from({ length: 30 }, (_, i) => `s${i}`).join(','))).toHaveLength(20);
    expect(parseSkills('')).toEqual([]);
  });
  it('escapeFilter strips PostgREST filter metacharacters', () => {
    expect(escapeFilter('a,b)%_*(c')).toBe('a b     c');
    expect(escapeFilter('x),title.eq.y')).not.toMatch(/[,()]/);
  });
  it('skillMatch is the case-insensitive share of wanted skills', () => {
    expect(skillMatch(['react', 'Python'], ['React', 'Go'])).toBe(0.5);
    expect(skillMatch([], ['x'])).toBe(0);
    expect(skillMatch(['x'], [])).toBe(0);
  });
  it('initials / timeAgo', () => {
    expect(initials('Aarav Sharma Rao')).toBe('AS');
    expect(initials('')).toBe('?');
    expect(timeAgo(new Date(Date.now() - 3 * 3600 * 1000).toISOString())).toBe('3h ago');
    expect(timeAgo(new Date().toISOString())).toBe('just now');
  });
});
