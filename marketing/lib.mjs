// Shared data for the marketing scripts: config, questions by day, day/date math, formatting.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CONFIG = JSON.parse(readFileSync(join(ROOT, 'marketing/config.json'), 'utf8'));
const BANK = JSON.parse(readFileSync(join(ROOT, 'src/content/bank.json'), 'utf8'));
const SCHEDULE = JSON.parse(readFileSync(join(ROOT, 'src/content/schedule.json'), 'utf8')).days;
const byId = new Map(BANK.map(q => [q.revisionId, q]));
const DAY = 86400000;
const EPOCH = Date.parse(CONFIG.epoch + 'T00:00:00Z');

/** Today's calendar date (YYYY-MM-DD) in the game's time zone, or the date of an override. */
export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.timezone }).format(now);
}
export const ordinalFor = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - EPOCH) / DAY) + 1;
export const dateFor = n => new Date(EPOCH + (n - 1) * DAY).toISOString().slice(0, 10);
export const weekday = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

/** The 7 questions of day N, same cycling rule as the game (src/rules/content.ts). */
export function questions(n) {
  return SCHEDULE[(Math.max(1, n) - 1) % SCHEDULE.length].map(id => byId.get(id));
}
export const scheduleLength = SCHEDULE.length;

/** "8,000,000,000 people" style answer text. */
export function answerText(q) {
  const v = Number(q.canonicalAnswer).toLocaleString('en-US', { maximumFractionDigits: q.decimalPlaces ?? 0 });
  if (!q.unitLabel) return v;
  return q.unitLabel === '%' ? v + '%' : `${v} ${q.unitLabel}`;
}
/** A tracked link: /go/<channel>/ shows up as its own page in Cloudflare, then lands on the game. */
export const link = (channel, path = '') => `${CONFIG.site}/go/${channel}/${path}`;
export const pad = n => String(n).padStart(3, '0');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Days whose answers are safe to publish on day `today`: at least 2 days old (yesterday can still be resumed in-game),
 *  and only while the schedule hasn't wrapped, because after that every old day's questions come back. */
export function safeAnswerDays(today) {
  if (today > SCHEDULE.length) return [];
  const out = [];
  for (let n = today - 2; n >= 1; n--) out.push(n);
  return out;
}
