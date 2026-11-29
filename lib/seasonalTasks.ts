// lib/seasonalTasks.ts
//
// Helpers for the "What To Do This Month" page. Seasons are the Australian
// calendar seasons (Dec to Feb summer, and so on). They are temperate-climate
// seasons: the tropical north and the cold highlands do not follow them.

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** month is 1 to 12 */
export function seasonForMonth(month: number): Season {
  if (month === 12 || month <= 2) return 'summer';
  if (month <= 5) return 'autumn';
  if (month <= 8) return 'winter';
  return 'spring';
}

const NAMES = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const TOK = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)';
const MONTH_RE = new RegExp(`\\b(${TOK})\\b\\.?`, 'g');
const RANGE_RE = new RegExp(`\\b(${TOK})\\b\\.?\\s*(?:to|–|—|-|through|until)\\s*(${TOK})\\b`, 'g');

const toMonth = (t: string) => NAMES.indexOf(t.slice(0, 3).toLowerCase()) + 1;

// "May" is also a verb, so it only counts when it is capitalised and follows
// a month-style lead word or sits in a range / list of months.
function mayIsMonth(text: string, idx: number): boolean {
  const before = text.slice(Math.max(0, idx - 14), idx);
  const after = text.slice(idx + 3, idx + 20);
  if (/\b(?:early|mid|late|in|from|until|through|during|by|of|and|to)[\s-]+$/i.test(before)) return true;
  if (/^[\s]*(?:,|–|—|-|to\b|and\b|through\b)\s*(?:early |mid |late )?[A-Z][a-z]+/.test(after) && new RegExp(TOK).test(after)) return true;
  if (/(?:January|February|March|April|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)[\s,]*(?:and|to|–|-)?\s*$/.test(before)) return true;
  return false;
}

function inRange(m: number, from: number, to: number): boolean {
  return from <= to ? m >= from && m <= to : m >= from || m <= to; // wraps the year end
}

/** Does the text name this month, directly or inside a range such as "September to November"? */
export function mentionsMonth(text: string, month: number): boolean {
  if (!text) return false;
  let r: RegExpExecArray | null;
  RANGE_RE.lastIndex = 0;
  while ((r = RANGE_RE.exec(text)) !== null) {
    const mayA = r[1].toLowerCase() === 'may' && r.index !== undefined && !mayIsMonth(text, r.index);
    const mayB = r[2].toLowerCase() === 'may' && !mayIsMonth(text, r.index + r[0].length - 3);
    if (mayA && mayB) continue;
    if (inRange(month, toMonth(r[1]), toMonth(r[2]))) return true;
  }
  let m: RegExpExecArray | null;
  MONTH_RE.lastIndex = 0;
  while ((m = MONTH_RE.exec(text)) !== null) {
    const tok = m[1];
    if (toMonth(tok) !== month) continue;
    if (tok.toLowerCase() === 'may') {
      if (tok === 'May' && mayIsMonth(text, m.index)) return true;
      continue;
    }
    if (tok.length <= 4 && tok !== tok[0].toUpperCase() + tok.slice(1).toLowerCase()) continue;
    return true;
  }
  return false;
}

export type Match = 'month' | 'season' | null;

/** How well a timing note lines up with the chosen month. */
export function matchForMonth(text: string | null | undefined, month: number): Match {
  if (!text) return null;
  if (mentionsMonth(text, month)) return 'month';
  const season = seasonForMonth(month);
  if (new RegExp(`\\b${season}\\b`, 'i').test(text)) return 'season';
  return null;
}

export type StatusKind = 'researched' | 'genus' | 'none';

/**
 * How much to trust a row from its research_status. Rows that were never
 * researched can still hold generic filler text, so the page does not show it.
 */
export function statusKind(status: string | null | undefined): StatusKind {
  if (!status) return 'none';
  const s = status.toLowerCase();
  if (s.startsWith('not started') || s.startsWith('researched - no data') || s.startsWith('not applicable') || s.startsWith('deprecated'))
    return 'none';
  if (s.includes('genus')) return 'genus';
  return 'researched';
}
