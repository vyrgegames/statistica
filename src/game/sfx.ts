// Synthesized placeholder SFX (WebAudio). Started only after a user gesture.
import type { Feedback } from './scene';

let ac: AudioContext | null = null;
let master: GainNode | null = null;
export const sfx = { enabled: true, volume: 0.5 };

function ctx() {
  if (!sfx.enabled) return null;
  if (!ac) { ac = new AudioContext(); master = ac.createGain(); master.connect(ac.destination) }
  if (ac.state === 'suspended') void ac.resume();
  master!.gain.value = sfx.volume * 0.6;
  return ac;
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'square', vol = 0.18, slideTo?: number) {
  const a = ctx(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, a.currentTime + at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, a.currentTime + at + dur);
  g.gain.setValueAtTime(0.0001, a.currentTime + at);
  g.gain.exponentialRampToValueAtTime(vol, a.currentTime + at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + dur);
  o.connect(g).connect(master!); o.start(a.currentTime + at); o.stop(a.currentTime + at + dur + 0.05);
}

function whoosh(dur: number, from: number, to: number, vol = 0.25) {
  const a = ctx(); if (!a) return;
  const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, a.currentTime); f.frequency.exponentialRampToValueAtTime(to, a.currentTime + dur * 0.5);
  f.frequency.exponentialRampToValueAtTime(from, a.currentTime + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(vol, a.currentTime + dur * 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  src.connect(f).connect(g).connect(master!); src.start();
}

export const play = {
  lock() { tone(440, 0, 0.08, 'square', 0.1); tone(660, 0.05, 0.1, 'square', 0.08) },
  key() { tone(1200 + Math.random() * 200, 0, 0.03, 'square', 0.03) },
  tick() { tone(880, 0, 0.05, 'triangle', 0.08) },
  feedback(f: Feedback) {
    const C = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    switch (f.kind) {
      case 'gold':
        whoosh(f.duration / 1000, 300, 5000, 0.35);
        [0, 1, 2, 3, 4, 5].forEach((n, i) => tone(C[n], i * 0.07, 0.35, 'square', 0.12));
        [3, 4, 5].forEach((n, i) => tone(C[n] * 1.5, 0.5 + i * 0.09, 0.6, 'triangle', 0.12));
        tone(130, 0, 1.4, 'sawtooth', 0.12, 520);
        break;
      case 'hyper':
        whoosh(f.duration / 1000, 250, 3200 * f.intensity, 0.28);
        [0, 1, 2, 3].forEach((n, i) => tone(C[n], i * 0.08, 0.25, 'square', 0.1));
        tone(110, 0, 1, 'sawtooth', 0.08, 330);
        break;
      case 'boost':
        whoosh(f.duration / 1000, 300, 1800, 0.18);
        [0, 1, 2].forEach((n, i) => tone(C[n], i * 0.08, 0.2, 'square', 0.09));
        break;
      case 'nudge':
        tone(C[0], 0, 0.18, 'triangle', 0.1); tone(C[1], 0.1, 0.22, 'triangle', 0.08);
        break;
      case 'bad':
        tone(220, 0, 0.35, 'sawtooth', 0.12, 90);
        tone(233, 0.02, 0.35, 'square', 0.07, 95);
        [0, 0.12, 0.24].forEach(t => tone(70, 0.35 + t, 0.08, 'square', 0.1));
        break;
    }
    if (f.warp) setTimeout(() => { tone(196, 0, 0.6, 'triangle', 0.12); tone(293.7, 0.05, 0.6, 'triangle', 0.1); tone(392, 0.1, 0.8, 'triangle', 0.1) }, f.duration * 0.4);
  },
  final(total: number) {
    const C = [261.6, 329.6, 392, 523.25, 659.25, 784];
    const n = total >= 600 ? 6 : total >= 400 ? 4 : 3;
    for (let i = 0; i < n; i++) tone(C[i], i * 0.12, 0.5, 'square', 0.1);
    tone(C[n - 1] * 2, n * 0.12, 1.2, 'triangle', 0.12);
  },
};
