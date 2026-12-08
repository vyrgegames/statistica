// Builds the frozen question bank + daily schedule from src/content/raw/*.json.
// Run: npx vite-node scripts/build-bank.ts
// - validates every item against the editorial rules
// - drops exact / near-duplicate prompts
// - assigns non-revealing input bounds
// - lays out daily sets: difficulty order A,M,M,C,A,M,C; ~half scale / half stat;
//   no repeated category inside a day where avoidable; no question ever repeats in the schedule.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DRAFT_BANK, STAT_BANK } from '../src/rules/content-core';

type Diff = 'accessible' | 'moderate' | 'challenging';
interface Raw { id: string; kind: 'scale' | 'stat'; category: string; difficulty: Diff; prompt: string; answer: number; unit: string; decimals: number; source: { publisher: string; title: string; url: string }; referenceYear?: number | null; confidence?: string }

const root = join(import.meta.dirname ?? '.', '..', 'src', 'content');
const rawDir = join(root, 'raw');
const issues: string[] = [];
const items: Raw[] = [];

// existing hand-written questions keep their ids (live attempts reference them)
for (const q of [...DRAFT_BANK, ...STAT_BANK]) items.push({ id: q.revisionId.replace(/@\d+$/, ''), kind: q.unitLabel === '%' ? 'stat' : 'scale', category: q.categoryId, difficulty: q.difficulty, prompt: q.prompt, answer: q.canonicalAnswer, unit: q.unitLabel, decimals: q.decimalPlaces, source: q.source, confidence: 'medium' });

for (const f of readdirSync(rawDir).filter(f => f.endsWith('.json'))) {
  let arr: Raw[];
  try { arr = JSON.parse(readFileSync(join(rawDir, f), 'utf8')) } catch (e) { issues.push(`${f}: unparseable (${e})`); continue }
  for (const q of arr) {
    const bad = (m: string) => issues.push(`${f}:${q.id}: ${m}`);
    if (!q.id || !q.prompt || !q.unit || !q.source?.url) { bad('missing field'); continue }
    if (!(q.answer > 0) || !Number.isFinite(q.answer)) { bad('answer not positive'); continue }
    if (q.kind !== 'scale' && q.kind !== 'stat') { bad('bad kind'); continue }
    if (!['accessible', 'moderate', 'challenging'].includes(q.difficulty)) { bad('bad difficulty'); continue }
    if (q.kind === 'stat' && (q.unit !== '%' || q.answer < 1 || q.answer > 95)) { bad('stat must be % between 1 and 95'); continue }
    if (q.kind === 'scale' && q.unit.trim() === '%') { bad('scale item uses %'); continue }
    if (!Number.isInteger(q.decimals) || q.decimals < 0 || q.decimals > 2) { bad('decimals'); continue }
    const f10 = 10 ** q.decimals; if (Math.abs(Math.round(q.answer * f10) - q.answer * f10) > 1e-6) { bad('answer has more precision than decimals'); continue }
    if (/\b(in )?what year\b|\bwhich year\b/i.test(q.prompt)) { bad('asks for a calendar year'); continue }
    if (!/^https:\/\//.test(q.source.url)) { bad('source url'); continue }
    if (!q.prompt.trim().endsWith('?')) q.prompt = q.prompt.trim() + '?';
    items.push(q);
  }
}

// editorial pass: src/content/editorial.json = [{ id, action: 'keep'|'reword'|'cut', prompt? }]
try {
  const ed = JSON.parse(readFileSync(join(root, 'editorial.json'), 'utf8')) as { id: string; action: string; prompt?: string }[];
  const byId = new Map(ed.map(e => [e.id, e]));
  let cut = 0, reworded = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    const e = byId.get(items[i].id); if (!e) continue;
    if (e.action === 'cut') { items.splice(i, 1); cut++ }
    else if (e.action === 'reword' && e.prompt) { items[i] = { ...items[i], prompt: e.prompt.trim().endsWith('?') ? e.prompt.trim() : e.prompt.trim() + '?' }; reworded++ }
  }
  console.log(`editorial: ${cut} cut, ${reworded} reworded`);
} catch { /* no editorial file yet */ }

// whole numbers only: convert units where natural, round small changes, cut the rest
{
  const ig = JSON.parse(readFileSync(join(root, 'integerize.json'), 'utf8')) as { convert: Record<string, { prompt: string; answer: number; unit: string }>; cut: string[] };
  let conv = 0, rounded = 0, dropped = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    const q = items[i], c = ig.convert[q.id];
    if (ig.cut.includes(q.id)) { items.splice(i, 1); dropped++; continue }
    if (c) { items[i] = { ...q, prompt: c.prompt, answer: c.answer, unit: c.unit, decimals: 0 }; conv++; continue }
    if (!Number.isInteger(q.answer)) {
      const r = Math.round(q.answer);
      if (r >= 1 && Math.abs(r - q.answer) / q.answer <= 0.06) { items[i] = { ...q, answer: r, decimals: 0 }; rounded++ }
      else { items.splice(i, 1); dropped++; issues.push(`cut ${q.id}: ${q.answer} can't become a whole number cleanly`); continue }
    }
    items[i].decimals = 0;
  }
  console.log(`whole numbers: ${conv} converted, ${rounded} rounded, ${dropped} cut`);
}

// de-duplicate: exact id, then near-identical prompts (token Jaccard)
const tok = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !['what', 'percentage', 'many', 'much', 'average', 'world', 'about', 'roughly', 'approximately'].includes(w)));
const kept: Raw[] = []; const seen = new Set<string>();
for (const q of items) {
  if (seen.has(q.id)) { issues.push(`dup id ${q.id}`); continue }
  const t = tok(q.prompt);
  const clash = kept.find(k => {
    const u = tok(k.prompt); const inter = [...t].filter(w => u.has(w)).length; const j = inter / (t.size + u.size - inter);
    const sameAnswer = Math.max(k.answer, q.answer) / Math.min(k.answer, q.answer) < 1.1;
    return (j > 0.5 && sameAnswer) || j > 0.85; // same fact asked twice
  });
  if (clash) { issues.push(`near-duplicate ${q.id} ~ ${clash.id}`); continue }
  seen.add(q.id); kept.push(q);
}

// normalise into bank records with non-revealing bounds
const bank = kept.map(q => ({
  questionId: q.id, revisionId: `${q.id}@1`, prompt: q.prompt, categoryId: q.category, difficulty: q.difficulty, kind: q.kind,
  canonicalAnswer: q.answer, unitLabel: q.unit, decimalPlaces: q.decimals,
  inputMin: 1, inputMax: q.kind === 'stat' ? 100 : Math.max(1e6, 10 ** Math.ceil(Math.log10(q.answer) + 3)),
  explanation: '', source: q.source, referenceYear: q.referenceYear ?? null, confidence: q.confidence ?? 'medium', reviewStatus: 'draft' as const,
}));

// topics: questions about the same subject never share a day, even across categories
const TOPICS: [string, RegExp][] = [
  ['alcohol', /alcohol|beer|wine|vodka|whisk|spirit|proof|budweiser|guinness|standard drink/i],
  ['moon', /\bmoon\b|lunar|apollo/i], ['sun', /\bsun'?s?\b|sunlight|solar/i], ['mars', /\bmars\b/i], ['jupiter', /jupiter/i],
  ['iss', /space station|\biss\b/i], ['titanic', /titanic/i], ['eiffel', /eiffel/i], ['pyramid', /pyramid/i],
  ['cards', /\bcards?\b|\bdeck\b|poker|blackjack/i], ['dice', /\bdice\b|\bdie\b|roll/i], ['chess', /chess/i], ['monopoly', /monopoly/i],
  ['cat', /\bcats?\b|kitten/i], ['dog', /\bdogs?\b|puppy|greyhound/i], ['horse', /horse/i], ['cow', /\bcows?\b|dairy/i],
  ['elephant', /elephant/i], ['giraffe', /giraffe/i], ['shark', /shark/i], ['whale', /whale/i],
  ['teeth', /\bteeth\b|tooth/i], ['bones', /\bbones?\b|skeleton|skull/i], ['heart', /\bheart\b|heartbeat/i], ['blood', /\bblood\b/i],
  ['sleep', /\bsleep|asleep/i], ['brain', /\bbrain/i], ['baby', /baby|newborn|pregnan/i],
  ['coffee', /coffee|caffeine/i], ['egg', /\beggs?\b|yolk/i], ['mcdonalds', /mcdonald|big mac/i], ['cola', /coca-cola|\bcola\b|\bcoke\b/i],
  ['ocean', /\bocean|seafloor|sea level/i], ['everest', /everest/i], ['great-wall', /great wall/i], ['moneyus', /\bdollar|\bpenny|\bnickel|\bdime|\bquarter\b/i],
  ['soccer', /soccer|football pitch|fifa/i], ['basketball', /basketball|\bnba\b/i], ['olympic', /olympic/i], ['marathon', /marathon/i],
];
const topicsOf = (p: string) => TOPICS.filter(([, re]) => re.test(p)).map(([t]) => t);

// schedule
let seed = 20261130; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pool = [...bank].sort(() => rnd() - 0.5);
const used = new Set<string>();
const TEMPLATE: Diff[] = ['accessible', 'moderate', 'moderate', 'challenging', 'accessible', 'moderate', 'challenging'];
const days: string[][] = [];
// append-only: days already in schedule.json are frozen (players have seen them); new days only use unused questions
try {
  const prev = JSON.parse(readFileSync(join(root, 'schedule.json'), 'utf8')) as { days: string[][] };
  const ids = new Set(bank.map(q => q.revisionId));
  for (const d of prev.days) {
    const missing = d.filter(id => !ids.has(id));
    if (missing.length) throw new Error(`frozen schedule references missing questions: ${missing.join(', ')}`);
    days.push(d); d.forEach(id => used.add(id.replace(/@\d+$/, '')));
  }
} catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }
for (;;) {
  const day: typeof bank = [];
  for (let slot = 0; slot < 7; slot++) {
    const kind = slot % 2 === 1 ? 'stat' : 'scale'; // 3 statistics + 4 scale every day
    const prev = day[slot - 1]?.categoryId;
    const cats = new Set(day.map(q => q.categoryId));
    const taken = new Set(day.flatMap(q => topicsOf(q.prompt)));
    const fresh = (q: (typeof bank)[0]) => topicsOf(q.prompt).every(t => !taken.has(t));
    const tries: ((q: (typeof bank)[0]) => boolean)[] = [
      q => q.difficulty === TEMPLATE[slot] && q.kind === kind && !cats.has(q.categoryId),
      q => q.difficulty === TEMPLATE[slot] && q.kind === kind && q.categoryId !== prev,
      q => q.kind === kind && q.categoryId !== prev,                       // keep the mix before the difficulty curve
      q => q.difficulty === TEMPLATE[slot] && q.categoryId !== prev,
      q => q.categoryId !== prev,
    ];
    let pick: (typeof bank)[0] | undefined;
    for (const ok of tries) { pick = pool.find(q => !used.has(q.questionId) && !day.includes(q) && fresh(q) && ok(q)); if (pick) break }
    if (!pick) break;
    day.push(pick);
  }
  if (day.length < 7) break;
  const stats = day.filter(q => q.kind === 'stat').length;
  if (stats < 2 || stats > 5) break; // keep every day a real mix; stop when a pool runs dry
  day.forEach(q => used.add(q.questionId));
  days.push(day.map(q => q.revisionId));
}

mkdirSync(root, { recursive: true });
writeFileSync(join(root, 'bank.json'), JSON.stringify(bank, null, 1));
writeFileSync(join(root, 'topics.json'), JSON.stringify(Object.fromEntries(bank.map(q => [q.revisionId, topicsOf(q.prompt)])), null, 1));
writeFileSync(join(root, 'schedule.json'), JSON.stringify({ generatedAt: new Date().toISOString(), note: 'Frozen daily sets. Day N (1-based ordinal, Pacific calendar from 2026-11-30) = days[(N-1) % days.length].', days }, null, 1));
const kinds = bank.reduce((a, q) => ((a[q.kind] = (a[q.kind] ?? 0) + 1), a), {} as Record<string, number>);
console.log(JSON.stringify({ accepted: bank.length, kinds, days: days.length, unused: bank.length - used.size, issues: issues.length }, null, 1));
if (issues.length) console.log(issues.join('\n'));
