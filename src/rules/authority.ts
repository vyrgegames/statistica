// Local stand-in for the authoritative service (handoff §14-16). Same operation
// shapes a real server would expose; swap the implementation, keep the contract.
// Clock and storage are injected so timing and recovery are testable.
import { BANK, dailySet, QuestionPrompt, QuestionRevision, toPrompt } from './content';
import { accuracyLabel, AccuracyLabel, destinationFor, parseGuess, QUESTIONS_PER_DAY, SCORING_VERSION, scoreGuess } from './scoring';

export const TIMER_SECONDS = 30;
const DAY = 86_400_000;
const SCHEMA = 1;
const EPOCH_DATE = Date.UTC(2026, 10, 30); // Daily Challenge #001 = 30 Nov 2026 (Pacific calendar date)
/** Daily challenges roll over at midnight in this zone (DST-aware). */
export const RESET_TZ = 'America/Los_Angeles';
const ptFmt = new Intl.DateTimeFormat('en-US', { timeZone: RESET_TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
function zoneParts(ms: number) {
  const p = Object.fromEntries(ptFmt.formatToParts(ms).filter(x => x.type !== 'literal').map(x => [x.type, Number(x.value)]));
  return { y: p.year, m: p.month, d: p.day, h: p.hour, mi: p.minute, s: p.second };
}
/** UTC instant of 00:00 Pacific on the given calendar date (month 1-12; day may overflow). */
function zoneMidnight(y: number, m: number, d: number) {
  const date = new Date(Date.UTC(y, m - 1, d));
  let t = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 8); // PST guess
  for (let i = 0; i < 2; i++) { const p = zoneParts(t); const off = (p.h >= 12 ? p.h - 24 : p.h) * 3600_000 + p.mi * 60_000 + p.s * 1000; if (!off) break; t -= off }
  return t;
}

export interface Storage { get(key: string): string | null; set(key: string, v: string): void; remove(key: string): void }
export type Clock = () => number;

export type Outcome = 'submitted' | 'timeout' | 'no_answer';
export interface AnswerReceipt {
  outcome: Outcome; normalizedGuess: number | null; receivedAt: number;
  actualAnswer: number; unitLabel: string; points: number; exactMatch: boolean; accuracyLabel: AccuracyLabel;
  cumulativeTotal: number; destinationId: string; explanation: string; source: QuestionRevision['source'];
}
interface Round { revisionId: string; startedAt: number | null; deadlineAt: number | null; draft: { rev: number; raw: string; valid: boolean } | null; receipt: AnswerReceipt | null }
export interface Attempt {
  schema: number; attemptId: string; challengeId: string; ordinal: number; mode: 'official' | 'practice';
  scoringVersion: string; timerSeconds: number;
  state: 'active' | 'completed' | 'expired'; currentIndex: number; revision: number;
  rounds: Round[]; totalPoints: number; startedAt: number; completedAt: number | null; expiresAt: number;
  ops: Record<string, number>; // operationId -> round position (idempotency)
}

export type ErrorCode = 'INVALID_INPUT' | 'DEADLINE_PASSED' | 'STALE_REVISION' | 'ALREADY_FINALIZED' | 'ATTEMPT_EXPIRED' | 'NOT_READY';
export class RuleError extends Error { constructor(public code: ErrorCode, message: string) { super(message) } }

export function challengeFor(now: number) {
  const { y, m, d } = zoneParts(now);
  const dateUTC = Date.UTC(y, m - 1, d);
  const ordinal = Math.round((dateUTC - EPOCH_DATE) / DAY) + 1;
  return {
    challengeId: new Date(dateUTC).toISOString().slice(0, 10), ordinal,
    releaseAt: zoneMidnight(y, m, d), nextResetAt: zoneMidnight(y, m, d + 1), completionCutoffAt: zoneMidnight(y, m, d + 2),
  };
}

function questionsFor(ordinal: number): QuestionRevision[] { return dailySet(ordinal) }
/** Calendar date (YYYY-MM-DD) of a daily challenge ordinal. */
export function dateForOrdinal(ordinal: number): string { return new Date(EPOCH_DATE + (ordinal - 1) * DAY).toISOString().slice(0, 10) }
const byRevision = new Map(BANK.map(q => [q.revisionId, q]));

export class Authority {
  constructor(private store: Storage, private clock: Clock = Date.now) {}

  private key(id: string, mode: Attempt['mode'] = 'official') { return mode === 'practice' ? `statistica:practice:${id}` : `statistica:attempt:${id}` }
  private load(challengeId: string): Attempt | null {
    const raw = this.store.get(this.key(challengeId));
    if (!raw) return null;
    try {
      const a = JSON.parse(raw) as Attempt;
      if (a.schema !== SCHEMA || !Array.isArray(a.rounds) || a.rounds.length !== QUESTIONS_PER_DAY) throw new Error('bad schema');
      return a;
    } catch {
      // Corrupt record must not silently grant a fresh official attempt.
      throw new RuleError('ATTEMPT_EXPIRED', 'Saved progress for this challenge is damaged and cannot be replayed officially.');
    }
  }
  /** Optimistic concurrency: refuse to overwrite a newer copy written by another tab. */
  private save(a: Attempt) {
    const raw = this.store.get(this.key(a.challengeId, a.mode));
    if (raw) { try { const cur = JSON.parse(raw) as Attempt; if (cur.attemptId === a.attemptId && cur.revision > a.revision) throw new RuleError('STALE_REVISION', 'This game was updated in another tab.') } catch (e) { if (e instanceof RuleError) throw e } }
    a.revision++; this.store.set(this.key(a.challengeId, a.mode), JSON.stringify(a));
  }
  private expireIfClosed(a: Attempt) {
    if (a.state === 'active' && this.clock() >= a.expiresAt) { a.state = 'expired'; this.save(a); throw new RuleError('ATTEMPT_EXPIRED', 'This challenge has closed.') }
  }

  getDaily() {
    const c = challengeFor(this.clock());
    const prev = challengeFor(c.releaseAt - 1);
    let resumable: Attempt | null = null;
    try { const p = this.load(prev.challengeId); if (p && p.state === 'active' && this.clock() < p.expiresAt) resumable = p } catch { /* ignore */ }
    let today: Attempt | null = null, damaged = false;
    try { today = this.load(c.challengeId) } catch { damaged = true }
    return { ...c, today, resumable, damaged };
  }

  startOrResume(challengeId?: string, timerSeconds: number = TIMER_SECONDS): Attempt {
    const now = this.clock();
    const daily = this.getDaily();
    if (challengeId && daily.resumable?.challengeId === challengeId) return this.settle(daily.resumable);
    // asked for a specific challenge that is no longer today's (e.g. a tab left open past midnight):
    // never silently start a different one — return it if it exists (completed/expired), else refuse
    if (challengeId && challengeId !== daily.challengeId) {
      const old = (() => { try { return this.load(challengeId) } catch { return null } })();
      if (old) return this.settle(old);
      throw new RuleError('ATTEMPT_EXPIRED', 'That challenge has closed.');
    }
    if (daily.damaged) throw new RuleError('ATTEMPT_EXPIRED', 'Saved progress is damaged.');
    if (daily.today) return this.settle(daily.today);
    const qs = questionsFor(daily.ordinal);
    const a: Attempt = {
      schema: SCHEMA, attemptId: `att-${daily.challengeId}-${now.toString(36)}`, challengeId: daily.challengeId, ordinal: daily.ordinal,
      mode: 'official', scoringVersion: SCORING_VERSION, timerSeconds, state: 'active', currentIndex: 0, revision: 0,
      rounds: qs.map(q => ({ revisionId: q.revisionId, startedAt: null, deadlineAt: null, draft: null, receipt: null })),
      totalPoints: 0, startedAt: now, completedAt: null, expiresAt: daily.completionCutoffAt, ops: {},
    };
    this.save(a);
    return a;
  }

  /** Unscored practice run of a past day's questions. Stored under a separate `practice:` key; never counts toward stats or streak. */
  startPractice(ordinal: number, timerSeconds: number = TIMER_SECONDS): Attempt {
    const now = this.clock();
    if (!Number.isInteger(ordinal) || ordinal < 1 || ordinal >= challengeFor(now).ordinal) throw new RuleError('INVALID_INPUT', 'Only past days can be practiced.');
    const id = dateForOrdinal(ordinal);
    const a: Attempt = {
      schema: SCHEMA, attemptId: `prac-${id}-${now.toString(36)}`, challengeId: id, ordinal, mode: 'practice',
      scoringVersion: SCORING_VERSION, timerSeconds, state: 'active', currentIndex: 0, revision: 0,
      rounds: questionsFor(ordinal).map(q => ({ revisionId: q.revisionId, startedAt: null, deadlineAt: null, draft: null, receipt: null })),
      totalPoints: 0, startedAt: now, completedAt: null, expiresAt: Number.MAX_SAFE_INTEGER, ops: {},
    };
    this.save(a);
    return a;
  }

  /** Resolve the active round if its deadline passed while away; expire stale attempts. Never touches unseen rounds. */
  private settle(a: Attempt): Attempt {
    if (a.state !== 'active') return a;
    if (this.clock() >= a.expiresAt) { a.state = 'expired'; this.save(a); return a }
    const r = a.rounds[a.currentIndex];
    if (r.startedAt !== null && !r.receipt && this.clock() > (r.deadlineAt as number)) this.resolveTimeout(a);
    return a;
  }

  prompt(a: Attempt): QuestionPrompt {
    return toPrompt(byRevision.get(a.rounds[a.currentIndex].revisionId)!, a.currentIndex + 1, QUESTIONS_PER_DAY);
  }

  /** Called once the prompt and input are actually on screen. Repeat calls return the same deadline. */
  beginRound(a: Attempt): { prompt: QuestionPrompt; startedAt: number; deadlineAt: number } {
    this.assertActive(a);
    const r = a.rounds[a.currentIndex];
    if (a.currentIndex > 0 && !a.rounds[a.currentIndex - 1].receipt) throw new RuleError('NOT_READY', 'Previous round not finished.');
    if (r.startedAt === null) {
      r.startedAt = this.clock();
      r.deadlineAt = r.startedAt + a.timerSeconds * 1000;
      this.save(a);
    }
    return { prompt: this.prompt(a), startedAt: r.startedAt, deadlineAt: r.deadlineAt as number };
  }

  saveDraft(a: Attempt, rev: number, raw: string) {
    const r = this.activeRound(a);
    if (this.clock() > (r.deadlineAt as number)) throw new RuleError('DEADLINE_PASSED', 'Time is up.');
    if (r.draft && rev <= r.draft.rev) throw new RuleError('STALE_REVISION', 'Stale draft.');
    const q = byRevision.get(r.revisionId)!;
    r.draft = { rev, raw, valid: parseGuess(raw, q).ok };
    this.save(a);
  }

  lockAnswer(a: Attempt, operationId: string, raw: string): AnswerReceipt {
    if (operationId in a.ops) return a.rounds[a.ops[operationId]].receipt!;
    const r = a.rounds[a.currentIndex];
    if (r.receipt) throw new RuleError('ALREADY_FINALIZED', 'Already answered.');
    this.activeRound(a);
    if (this.clock() > (r.deadlineAt as number)) return this.resolveTimeout(a);
    const parsed = parseGuess(raw, byRevision.get(r.revisionId)!);
    if (!parsed.ok) throw new RuleError('INVALID_INPUT', parsed.error);
    a.ops[operationId] = a.currentIndex;
    return this.finalize(a, a.currentIndex, parsed.value);
  }

  /** Exactly one receipt per round: returns existing, else submits the last valid draft, else No answer. */
  resolveTimeout(a: Attempt): AnswerReceipt {
    const r = a.rounds[a.currentIndex];
    if (r.receipt) return r.receipt;
    this.expireIfClosed(a);
    const q = byRevision.get(r.revisionId)!;
    const p = r.draft?.valid ? parseGuess(r.draft.raw, q) : null;
    return this.finalize(a, a.currentIndex, p && p.ok ? p.value : null, true);
  }

  /** Advance after the reveal. Completes the attempt after round seven. */
  next(a: Attempt): Attempt {
    if (!a.rounds[a.currentIndex].receipt) throw new RuleError('NOT_READY', 'Round still open.');
    if (a.state === 'active') this.expireIfClosed(a);
    if (a.currentIndex < QUESTIONS_PER_DAY - 1) a.currentIndex++;
    this.save(a);
    return a;
  }

  private finalize(a: Attempt, i: number, guess: number | null, timedOut = false): AnswerReceipt {
    const r = a.rounds[i];
    const q = byRevision.get(r.revisionId)!;
    const points = guess === null ? 0 : scoreGuess(guess, q.canonicalAnswer, q.decimalPlaces, q.unitLabel);
    a.totalPoints += points;
    r.receipt = {
      outcome: guess === null ? 'no_answer' : timedOut ? 'timeout' : 'submitted',
      normalizedGuess: guess, receivedAt: this.clock(), actualAnswer: q.canonicalAnswer, unitLabel: q.unitLabel,
      points, exactMatch: guess === q.canonicalAnswer, accuracyLabel: accuracyLabel(points),
      cumulativeTotal: a.totalPoints, destinationId: destinationFor(a.totalPoints).id,
      explanation: q.explanation, source: q.source,
    };
    if (a.rounds.every(x => x.receipt)) { a.state = 'completed'; a.completedAt = this.clock() }
    this.save(a);
    return r.receipt;
  }

  private assertActive(a: Attempt) {
    if (a.state === 'expired' || this.clock() >= a.expiresAt) throw new RuleError('ATTEMPT_EXPIRED', 'This challenge has closed.');
    if (a.state === 'completed') throw new RuleError('ALREADY_FINALIZED', 'Challenge complete.');
  }
  private activeRound(a: Attempt): Round {
    this.assertActive(a);
    const r = a.rounds[a.currentIndex];
    if (r.startedAt === null) throw new RuleError('NOT_READY', 'Round not started.');
    if (r.receipt) throw new RuleError('ALREADY_FINALIZED', 'Already answered.');
    return r;
  }

  /** Completed official games only (handoff §14). */
  stats() {
    const done: Attempt[] = [];
    for (const k of this.allKeys()) { try { const a = JSON.parse(this.store.get(k)!) as Attempt; if (a.state === 'completed' && a.mode === 'official') done.push(a) } catch { /* skip */ } }
    done.sort((x, y) => x.challengeId.localeCompare(y.challengeId));
    const totals = done.map(a => a.totalPoints);
    let streak = 0, best = 0, run = 0, prev = -1;
    for (const a of done) { run = a.ordinal === prev + 1 ? run + 1 : 1; prev = a.ordinal; best = Math.max(best, run) }
    const today = challengeFor(this.clock()).ordinal;
    streak = prev >= today - 1 ? run : 0;
    return { played: done.length, mean: totals.length ? Math.round(totals.reduce((s, t) => s + t, 0) / totals.length) : 0, best: Math.max(0, ...totals), streak, bestStreak: best };
  }
  private allKeys(): string[] { return (this.store as Storage & { keys?(): string[] }).keys?.() ?? [] }
}

export function browserStorage(): Storage & { keys(): string[] } {
  return {
    get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v), remove: k => localStorage.removeItem(k),
    keys: () => Object.keys(localStorage).filter(k => k.startsWith('statistica:attempt:')),
  };
}
