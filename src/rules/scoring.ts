// Pure scoring rules. Handoff §05. No I/O, no UI.
export const SCORING_VERSION = 'v2-ratio0.75-pctabs20';
/** Percentage questions live on a bounded 0-100 scale, so they score on absolute error in points, not ratio. */
export const PCT_SCALE = 20;
export const EXPONENT = 0.75;
export const QUESTIONS_PER_DAY = 7;
export const MAX_TOTAL = 100 * QUESTIONS_PER_DAY;

/** Round a value to the question's declared precision (half away from zero; values are positive). */
export function normalize(value: number, decimalPlaces: number): number {
  const f = 10 ** decimalPlaces;
  return Math.round(value * f) / f;
}

/** Integer 0-100 award for a positive guess against a positive canonical answer. */
export function scoreGuess(guess: number, answer: number, decimalPlaces = 0, unit = ''): number {
  if (!(answer > 0) || !Number.isFinite(answer)) throw new Error('Invalid canonical answer');
  if (!(guess > 0) || !Number.isFinite(guess)) return 0;
  const g = normalize(guess, decimalPlaces);
  const a = normalize(answer, decimalPlaces);
  if (unit === '%') {
    // off by 1 -> 95, 3 -> 86, 5 -> 78, 10 -> 61, 20 -> 37, 40 -> 14. Only exact scores 100.
    const d = Math.abs(g - a);
    if (d === 0) return 100;
    return Math.min(99, Math.max(0, Math.round(100 * Math.exp(-d / PCT_SCALE))));
  }
  if (!(g > 0)) return 0;
  const r = Math.min(g, a) / Math.max(g, a);
  const raw = 100 * r ** EXPONENT;
  return Math.min(100, Math.max(0, Math.floor(raw + 0.5)));
}

export type AccuracyLabel = 'Bullseye' | 'Dead On' | 'Sharp' | 'Close' | 'Ballpark' | 'Way Off';

export function accuracyLabel(points: number): AccuracyLabel {
  if (points >= 100) return 'Bullseye';
  if (points >= 95) return 'Dead On';
  if (points >= 85) return 'Sharp';
  if (points >= 65) return 'Close';
  if (points >= 40) return 'Ballpark';
  return 'Way Off';
}

export interface Destination { id: string; name: string; min: number; composition: string }

export const DESTINATIONS: Destination[] = [
  { id: 'liftoff', name: 'Liftoff', min: 0, composition: 'Earth curvature, sunrise rim, satellites' },
  { id: 'moonshot', name: 'Moonshot', min: 100, composition: 'Lunar craters, shrinking Earth' },
  { id: 'ring-runner', name: 'Ring Runner', min: 200, composition: 'Ringed giant, asteroid drifts' },
  { id: 'starborn', name: 'Starborn', min: 300, composition: 'Nebula clouds, forming stars' },
  { id: 'far-beyond', name: 'Far Beyond', min: 400, composition: 'Alien systems, binary stars' },
  { id: 'cosmic-odyssey', name: 'Cosmic Odyssey', min: 500, composition: 'Giant spiral galaxy' },
  { id: 'event-horizon', name: 'Event Horizon', min: 600, composition: 'Black hole, accretion disk' },
  { id: 'infinity', name: 'Infinity', min: 700, composition: 'Prismatic structures' },
];

export function destinationFor(total: number): Destination {
  let d = DESTINATIONS[0];
  for (const x of DESTINATIONS) if (total >= x.min) d = x;
  return d;
}

export type ParseResult = { ok: true; value: number } | { ok: false; error: string };

/**
 * Parse a raw estimate. Accepts ordinary positive decimals with optional comma
 * thousands grouping ("1,234.5"). Rejects anything ambiguous rather than guessing.
 */
export function parseGuess(raw: string, q: { decimalPlaces: number; inputMin: number; inputMax: number }): ParseResult {
  const s = raw.trim();
  if (!s) return { ok: false, error: 'Enter a number.' };
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s)) {
    if (/^\d+,\d{1,2}$/.test(s)) return { ok: false, error: 'Use a period for decimals.' };
    return { ok: false, error: 'Numbers only — no units or symbols.' };
  }
  const value = Number(s.replace(/,/g, ''));
  if (!Number.isFinite(value) || value <= 0) return { ok: false, error: 'Enter a number above zero.' };
  const decimals = s.split('.')[1]?.length ?? 0;
  if (decimals > q.decimalPlaces)
    return { ok: false, error: q.decimalPlaces === 0 ? 'Whole numbers only.' : `Up to ${q.decimalPlaces} decimal places.` };
  if (value < q.inputMin || value > q.inputMax)
    return { ok: false, error: `Enter between ${q.inputMin.toLocaleString('en-US')} and ${q.inputMax.toLocaleString('en-US')}.` };
  return { ok: true, value };
}
