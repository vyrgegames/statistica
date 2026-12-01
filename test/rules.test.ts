import { describe, expect, it } from 'vitest';
import { accuracyLabel, destinationFor, parseGuess, scoreGuess } from '../src/rules/scoring';
import { Authority, RuleError, Storage, challengeFor } from '../src/rules/authority';
import { BANK } from '../src/rules/content';

describe('percentage scoring', () => {
  it('scores on absolute points, stricter than ratio', () => {
    expect(scoreGuess(75, 75, 0, '%')).toBe(100);
    expect(scoreGuess(74, 75, 0, '%')).toBe(95);
    expect(scoreGuess(65, 75, 0, '%')).toBe(61);
    expect(scoreGuess(50, 75, 0, '%')).toBeLessThan(40);
    expect(scoreGuess(50, 75, 0, '%')).toBeLessThan(scoreGuess(50, 75));
    expect(scoreGuess(40, 50, 0, '%')).toBe(scoreGuess(60, 50, 0, '%'));
  });
});

describe('T01 scoring', () => {
  it.each([[100, 18], [250, 35], [500, 59], [800, 85], [900, 92], [1000, 100], [1100, 93], [1500, 74], [2000, 59]])(
    'guess %i vs 1000 -> %i', (g, p) => expect(scoreGuess(g, 1000)).toBe(p));
  it('half/double agree, scale invariant, bounded, monotonic', () => {
    expect(scoreGuess(50, 100)).toBe(scoreGuess(200, 100));
    expect(scoreGuess(3, 7)).toBe(scoreGuess(3000, 7000));
    let last = -1;
    for (let g = 1; g <= 1000; g++) { const p = scoreGuess(g, 1000); expect(p).toBeGreaterThanOrEqual(last); expect(p).toBeLessThanOrEqual(100); last = p }
  });
  it('invalid guesses score zero, never NaN', () => {
    for (const g of [0, -5, NaN, Infinity]) expect(scoreGuess(g, 10)).toBe(0);
    expect(() => scoreGuess(1, 0)).toThrow();
  });
  it('labels and destinations', () => {
    expect([100, 97, 90, 70, 50, 10].map(accuracyLabel)).toEqual(['Bullseye', 'Dead On', 'Sharp', 'Close', 'Ballpark', 'Way Off']);
    expect(destinationFor(99).name).toBe('Liftoff');
    expect(destinationFor(100).name).toBe('Moonshot');
    expect(destinationFor(699).name).toBe('Event Horizon');
    expect(destinationFor(700).name).toBe('Infinity');
  });
});

describe('input parsing', () => {
  const q = { decimalPlaces: 0, inputMin: 1, inputMax: 1e6 };
  it('accepts plain and grouped', () => {
    expect(parseGuess(' 1,234 ', q)).toEqual({ ok: true, value: 1234 });
    expect(parseGuess('42', q)).toEqual({ ok: true, value: 42 });
  });
  it.each(['', '0', '-3', '1e3', '1/2', '12 km', '1,23', '1.5', '9999999', '1,2345'])('rejects %j', s => expect(parseGuess(s, q).ok).toBe(false));
});

function memStore(): Storage & { keys(): string[]; m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: k => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: k => void m.delete(k), keys: () => [...m.keys()] };
}

describe('T02/T03 timing and recovery', () => {
  const t0 = Date.UTC(2026, 11, 5, 12);
  it('accepts at deadline, times out 1ms after, using last valid draft', () => {
    let now = t0; const s = memStore(); const auth = new Authority(s, () => now);
    const a = auth.startOrResume();
    const { deadlineAt } = auth.beginRound(a);
    auth.saveDraft(a, 1, '500');
    now = deadlineAt; // exact deadline accepted
    expect(auth.lockAnswer(a, 'op1', '590').outcome).toBe('submitted');
    auth.next(a);
    const r2 = auth.beginRound(a);
    auth.saveDraft(a, 1, '90');
    now = r2.deadlineAt + 1;
    const rc = auth.lockAnswer(a, 'op2', '93');
    expect(rc.outcome).toBe('timeout');
    expect(rc.normalizedGuess).toBe(90);
  });
  it('invalid later draft clears earlier valid one', () => {
    let now = t0; const auth = new Authority(memStore(), () => now);
    const a = auth.startOrResume(); const { deadlineAt } = auth.beginRound(a);
    auth.saveDraft(a, 1, '500'); auth.saveDraft(a, 2, 'abc');
    now = deadlineAt + 1;
    expect(auth.resolveTimeout(a).outcome).toBe('no_answer');
  });
  it('duplicate lock returns one receipt; restart keeps deadline and does not burn unseen rounds', () => {
    let now = t0; const s = memStore(); const auth = new Authority(s, () => now);
    const a = auth.startOrResume(); const { deadlineAt } = auth.beginRound(a);
    const r1 = auth.lockAnswer(a, 'same', '600');
    expect(auth.lockAnswer(a, 'same', '600')).toEqual(r1);
    expect(a.totalPoints).toBe(r1.points);
    auth.next(a); auth.beginRound(a);
    const d2 = a.rounds[1].deadlineAt!;
    now += 5000;
    const reopened = new Authority(s, () => now).startOrResume();
    expect(new Authority(s, () => now).beginRound(reopened).deadlineAt).toBe(d2);
    now = d2 + 3_600_000; // away for an hour
    const back = new Authority(s, () => now).startOrResume();
    expect(back.rounds[1].receipt?.outcome).toBe('no_answer');
    expect(back.rounds[2].startedAt).toBeNull();
    expect(a.rounds[0].deadlineAt).toBe(deadlineAt);
  });
  it('corrupt record does not grant a fresh official attempt', () => {
    const s = memStore(); const auth = new Authority(s, () => t0);
    const a = auth.startOrResume();
    s.set(`statistica:attempt:${a.challengeId}`, '{broken');
    expect(() => auth.startOrResume()).toThrow(RuleError);
  });
  it('seven perfect answers total 700 and complete', () => {
    const now = t0; const auth = new Authority(memStore(), () => now);
    const a = auth.startOrResume();
    const answers = a.rounds.map(r => r.revisionId);
    for (let i = 0; i < 7; i++) {
      auth.beginRound(a);
      const ans = BANK.find(q => q.revisionId === answers[i])!.canonicalAnswer;
      auth.lockAnswer(a, `op${i}`, String(ans)); auth.next(a);
    }
    expect(a.state).toBe('completed');
    expect(a.totalPoints).toBe(700);
  });
});

describe('T04 daily rollover at midnight Pacific', () => {
  it('rolls over exactly at 00:00 PT in winter (PST, UTC-8)', () => {
    const mid = Date.UTC(2026, 11, 2, 8); // 2 Dec 00:00 PST
    expect(challengeFor(mid - 1).challengeId).toBe('2026-12-01');
    expect(challengeFor(mid).challengeId).toBe('2026-12-02');
    expect(challengeFor(mid).releaseAt).toBe(mid);
    expect(challengeFor(mid).nextResetAt).toBe(mid + 86_400_000);
  });
  it('first challenge is #001 on 30 Nov 2026 PT', () => {
    expect(challengeFor(Date.UTC(2026, 10, 30, 20)).ordinal).toBe(1);
    expect(challengeFor(Date.UTC(2026, 11, 1, 7, 59)).ordinal).toBe(1); // still 30 Nov 23:59 PT
  });
  it('handles DST: summer midnight is 07:00 UTC, and the spring-forward day is 23h', () => {
    const summer = challengeFor(Date.UTC(2027, 6, 4, 12));
    expect(summer.releaseAt).toBe(Date.UTC(2027, 6, 4, 7));
    const spring = challengeFor(Date.UTC(2027, 2, 14, 12)); // DST starts 14 Mar 2027
    expect(spring.nextResetAt - spring.releaseAt).toBe(23 * 3_600_000);
  });
});

import { SCHEDULE, BANK as FULL, dailySet } from '../src/rules/content';
describe('T05 content schedule', () => {
  it('has many unique 7-question days with no repeats across the schedule', () => {
    expect(SCHEDULE.length).toBeGreaterThanOrEqual(50);
    const all = SCHEDULE.flat();
    expect(new Set(all).size).toBe(all.length);
    for (const d of SCHEDULE) expect(d).toHaveLength(7);
  });
  it('every scheduled id resolves and each day mixes scale and statistic questions', () => {
    const ids = new Set(FULL.map(q => q.revisionId));
    for (let n = 1; n <= SCHEDULE.length; n++) {
      const set = dailySet(n);
      set.forEach(q => expect(ids.has(q.revisionId)).toBe(true));
      const pct = set.filter(q => q.unitLabel === '%').length;
      expect(pct).toBeGreaterThanOrEqual(2); expect(pct).toBeLessThanOrEqual(5);
      set.forEach(q => { expect(q.canonicalAnswer).toBeGreaterThan(0); expect(q.canonicalAnswer).toBeGreaterThanOrEqual(q.inputMin); expect(q.canonicalAnswer).toBeLessThanOrEqual(q.inputMax) });
    }
  });
});

import topics from '../src/content/topics.json';
describe('T05b no repeated topic within a day', () => {
  it('never puts two questions on the same subject (e.g. alcohol) in one day', () => {
    const t = topics as Record<string, string[]>;
    SCHEDULE.forEach((day, n) => {
      const seen = new Map<string, string>();
      for (const id of day) for (const topic of t[id] ?? []) {
        expect(seen.has(topic), `day ${n + 1}: "${topic}" in both ${seen.get(topic)} and ${id}`).toBe(false);
        seen.set(topic, id);
      }
    });
  });
});

describe('T05c whole numbers only', () => {
  it('every scheduled answer is a whole number with no decimal input', () => {
    for (let n = 1; n <= SCHEDULE.length; n++) for (const q of dailySet(n)) {
      expect(Number.isInteger(q.canonicalAnswer), `${q.revisionId} = ${q.canonicalAnswer}`).toBe(true);
      expect(q.decimalPlaces).toBe(0);
    }
  });
});

describe('audit regressions', () => {
  const day1 = Date.UTC(2026, 11, 5, 20); // 12:00 PT on 5 Dec
  it('a stale "View Results" after midnight never starts a different day', () => {
    let now = day1; const s = memStore(); const auth = new Authority(s, () => now);
    const a = auth.startOrResume();
    for (let i = 0; i < 7; i++) { auth.beginRound(a); auth.lockAnswer(a, `o${i}`, '50'); auth.next(a) }
    expect(a.state).toBe('completed');
    now = day1 + 86_400_000; // next day
    const back = auth.startOrResume(a.challengeId);
    expect(back.challengeId).toBe(a.challengeId);
    expect(back.state).toBe('completed');
    expect(s.keys().length).toBe(1); // no new attempt was created
  });
  it('an attempt past its 48h window expires instead of scoring or advancing', () => {
    let now = day1; const auth = new Authority(memStore(), () => now);
    const a = auth.startOrResume(); auth.beginRound(a); auth.saveDraft(a, 1, '50');
    now = a.expiresAt + 1;
    expect(() => auth.resolveTimeout(a)).toThrow(RuleError);
    expect(a.state).toBe('expired');
    expect(a.rounds[0].receipt).toBeNull();
  });
  it('a stale tab cannot overwrite newer progress', () => {
    const now = day1; const s = memStore();
    const tabA = new Authority(s, () => now), tabB = new Authority(s, () => now);
    const a = tabA.startOrResume();
    const b = tabB.startOrResume();          // same attempt, loaded in a second tab
    tabB.beginRound(b); tabB.lockAnswer(b, 'x', '50'); // tab B moves ahead
    expect(() => tabA.beginRound(a)).toThrow(RuleError); // tab A's copy is stale
  });
});
