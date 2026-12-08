import { describe, expect, it } from 'vitest';
import { Authority } from '../src/rules/authority';
import { collectSave, decodeSave, encodeSave } from '../src/rules/savecode';

describe('save code', () => {
  it('roundtrips, including unicode', () => {
    const d = { 'statistica:prefs': '{"name":"Zoë ✓"}' };
    expect(decodeSave(encodeSave(d))).toEqual(d);
  });
  it('rejects bad base64 and bad JSON', () => {
    expect(decodeSave('!!!not base64')).toBeNull();
    expect(decodeSave(btoa('nope'))).toBeNull();
  });
  it('rejects foreign keys, non-string values and wrong version', () => {
    expect(decodeSave(btoa(JSON.stringify({ v: 1, data: { evil: 'x' } })))).toBeNull();
    expect(decodeSave(btoa(JSON.stringify({ v: 1, data: { 'statistica:a': 5 } })))).toBeNull();
    expect(decodeSave(btoa(JSON.stringify({ v: 2, data: {} })))).toBeNull();
  });
  it('excludes practice and foreign keys when collecting', () => {
    expect(collectSave({ 'statistica:a': '1', 'statistica:practice:3': '2', other: '3' })).toEqual({ 'statistica:a': '1' });
  });
  const code = (data: Record<string, string>) => encodeSave(data);
  const real = () => {
    const m = new Map<string, string>();
    const auth = new Authority({ get: k => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: k => void m.delete(k) }, () => Date.UTC(2026, 11, 8, 20));
    const a = auth.startOrResume();
    return { key: `statistica:attempt:${a.challengeId}`, raw: m.get(`statistica:attempt:${a.challengeId}`)!, a };
  };
  it('roundtrips a real attempt', () => {
    const { key, raw } = real();
    expect(decodeSave(code({ [key]: raw, 'statistica:prefs': '{}' }))).toEqual({ [key]: raw, 'statistica:prefs': '{}' });
  });
  it('rejects an XSS ordinal', () => {
    const { key, a } = real();
    expect(decodeSave(code({ [key]: JSON.stringify({ ...a, ordinal: '<img src=x onerror=alert(1)>' }) }))).toBeNull();
  });
  it('rejects null rounds, bad receipts, non-JSON and unknown keys', () => {
    const { key, a } = real();
    expect(decodeSave(code({ [key]: JSON.stringify({ ...a, rounds: Array(7).fill(null) }) }))).toBeNull();
    expect(decodeSave(code({ [key]: JSON.stringify({ ...a, rounds: [{ revisionId: 'x', receipt: { points: 'a' } }] }) }))).toBeNull();
    expect(decodeSave(code({ [key]: JSON.stringify({ ...a, totalPoints: '9' }) }))).toBeNull();
    expect(decodeSave(code({ 'statistica:prefs': 'not json' }))).toBeNull();
    expect(decodeSave(code({ 'statistica:prefs': '[1]' }))).toBeNull();
    expect(decodeSave(code({ 'statistica:mystery': '1' }))).toBeNull();
  });
});
