// Save code: pack/unpack progress (localStorage "statistica:" keys) into a copyable base64 string.
const PREFIX = 'statistica:';
const PRACTICE = 'statistica:practice:';

export function collectSave(all: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(all)) if (k.startsWith(PREFIX) && !k.startsWith(PRACTICE)) out[k] = all[k];
  return out;
}

export function encodeSave(data: Record<string, string>): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, data }));
  let bin = '';
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
function validAttempt(a: unknown): boolean {
  if (!isObj(a) || !Number.isInteger(a.ordinal) || (a.ordinal as number) < 1) return false;
  if (a.totalPoints !== undefined && !num(a.totalPoints)) return false;
  if (a.currentIndex !== undefined && !Number.isInteger(a.currentIndex)) return false;
  if (!Array.isArray(a.rounds)) return false;
  return a.rounds.every(r => isObj(r) && typeof r.revisionId === 'string'
    && (r.receipt === null || (isObj(r.receipt) && num(r.receipt.points))));
}
/** Only known key kinds are accepted, and every value must be valid JSON of the right shape. */
function validEntry(k: string, v: unknown): boolean {
  if (typeof v !== 'string') return false;
  let j: unknown;
  try { j = JSON.parse(v) } catch { return false }
  if (k === 'statistica:prefs') return isObj(j);
  if (k.startsWith('statistica:attempt:')) return validAttempt(j);
  return false;
}

/** Returns the key/value map, or null if the code is invalid. */
export function decodeSave(code: string): Record<string, string> | null {
  try {
    const bin = atob(code.trim());
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!obj || obj.v !== 1 || !obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) return null;
    for (const [k, v] of Object.entries(obj.data)) if (!validEntry(k, v)) return null;
    return obj.data as Record<string, string>;
  } catch { return null; }
}
