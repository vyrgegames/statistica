// Statistica audio: all sound is synthesised live with Web Audio (no files, nothing to license).
//
//   master ─┬─ musicBus ← 5 music layers (pad, bass, arp, percussion, lead)
//           └─ sfxBus   ← sound effects
//   both buses also feed a shared "space" reverb (generated impulse response).
//
// Audio starts only after a user gesture (browser rule), pauses when the tab is hidden,
// and music/effects volumes are independent and persisted by the caller.
import type { Feedback } from './scene';

export const sfx = { enabled: true, volume: 0.8 };      // effects on/off + level 0..1
export const musicPrefs = { enabled: true, volume: 0.55 }; // music on/off + level 0..1

let ac: AudioContext | null = null;
let master: GainNode, musicBus: GainNode, sfxBus: GainNode, reverb: ConvolverNode, reverbIn: GainNode;

function boot(): AudioContext | null {
  if (!ac) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    ac = new Ctx();
    master = ac.createGain(); master.gain.value = 0.9;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    master.connect(comp).connect(ac.destination);
    musicBus = ac.createGain(); sfxBus = ac.createGain();
    musicBus.connect(master); sfxBus.connect(master);
    reverb = ac.createConvolver(); reverb.buffer = impulse(ac, 2.8, 2.4);
    reverbIn = ac.createGain(); reverbIn.gain.value = 0.9;
    reverbIn.connect(reverb).connect(master);
    applyLevels();
    document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? void ac.suspend() : void ac.resume() });
  }
  // resume from 'suspended' and iOS's non-standard 'interrupted' (e.g. after a phone call)
  if ((ac.state as string) !== 'running' && !document.hidden) void ac.resume().catch(() => {});
  return ac;
}

/** Push the current preference levels onto the buses (smoothly). */
export function applyLevels() {
  if (!ac) return;
  const t = ac.currentTime;
  musicBus.gain.setTargetAtTime(musicPrefs.enabled ? musicPrefs.volume * 0.5 : 0, t, 0.08);
  sfxBus.gain.setTargetAtTime(sfx.enabled ? sfx.volume * 0.7 : 0, t, 0.05);
}

function impulse(a: AudioContext, seconds: number, decay: number) {
  const len = Math.floor(a.sampleRate * seconds), buf = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) }
  return buf;
}
let noiseBuf: AudioBuffer | null = null;
function noise(a: AudioContext) {
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  return noiseBuf;
}
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Voice { type?: OscillatorType; f: number; to?: number; at?: number; dur: number; vol: number; attack?: number; bus?: AudioNode; wet?: number; detune?: number; filter?: number; glideCurve?: 'exp' | 'lin' }
/** One enveloped oscillator note routed to a bus with an optional reverb send. */
function note(a: AudioContext, v: Voice) {
  const t0 = a.currentTime + (v.at ?? 0), att = v.attack ?? 0.008;
  const o = a.createOscillator(), g = a.createGain();
  o.type = v.type ?? 'square'; o.frequency.setValueAtTime(v.f, t0); if (v.detune) o.detune.value = v.detune;
  if (v.to) (v.glideCurve === 'lin' ? o.frequency.linearRampToValueAtTime(v.to, t0 + v.dur) : o.frequency.exponentialRampToValueAtTime(v.to, t0 + v.dur));
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v.vol, t0 + att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + v.dur);
  let out: AudioNode = g;
  if (v.filter) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = v.filter; g.connect(f); out = f }
  o.connect(g); out.connect(v.bus ?? sfxBus);
  if (v.wet) { const s = a.createGain(); s.gain.value = v.wet; out.connect(s).connect(reverbIn) }
  o.start(t0); o.stop(t0 + v.dur + 0.05);
}
function burst(a: AudioContext, o: { at?: number; dur: number; vol: number; type?: BiquadFilterType; from: number; to?: number; q?: number; bus?: AudioNode; wet?: number }) {
  const t0 = a.currentTime + (o.at ?? 0), src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noise(a); src.loop = true; f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.from, t0); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol, t0 + Math.min(0.02, o.dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  src.connect(f).connect(g).connect(o.bus ?? sfxBus);
  if (o.wet) { const s = a.createGain(); s.gain.value = o.wet; g.connect(s).connect(reverbIn) }
  src.start(t0, Math.random()); src.stop(t0 + o.dur + 0.05);
}

// ───────────────────────────── music ─────────────────────────────
// A minor, 84 BPM, 4-bar loop: Am – F – C – G. Layers enter as the score climbs.
const BPM = 84, STEP = 60 / BPM / 4;                         // 16th-note length
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // A3 C4 E4 | F3 A3 C4 | C3 E3 G3 | G3 B3 D4
const LEAD = [76, 74, 72, 74, 76, 79, 76, 74, 72, 69, 72, 74, 76, 74, 72, 69]; // pentatonic phrase, one note per half bar
const LAYER_AT = [0, 1, 2, 3, 4];                            // layer index → minimum intensity level
let layerGains: GainNode[] = [];
let level = 1, targetLevel = 1, step = 0, nextT = 0, timer = 0, playing = false;

function ensureLayers(a: AudioContext) {
  if (layerGains.length) return;
  layerGains = LAYER_AT.map(() => { const g = a.createGain(); g.gain.value = 0; g.connect(musicBus); return g });
}

export const music = {
  /** Start (or keep) the loop. Safe to call repeatedly; requires a prior user gesture. */
  start() {
    if (!musicPrefs.enabled) return;
    const a = boot(); if (!a || playing) return;
    ensureLayers(a); playing = true; step = 0; nextT = a.currentTime + 0.1;
    setLayerGains(a, true);
    timer = window.setInterval(() => schedule(a), 25);
  },
  stop() { if (!ac || !playing) return; playing = false; clearInterval(timer); layerGains.forEach(g => g.gain.setTargetAtTime(0, ac!.currentTime, 0.4)) },
  /** 0 (menu, calm) … 4 (deep into a great run). Applied on the next bar line. */
  setIntensity(l: number) { targetLevel = Math.max(0, Math.min(4, Math.round(l))) },
  /** Brief duck so a big effect can breathe. */
  duck(seconds = 1.2) { if (!ac) return; const t = ac.currentTime; musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(musicPrefs.enabled ? musicPrefs.volume * 0.18 : 0, t, 0.05); musicBus.gain.setTargetAtTime(musicPrefs.enabled ? musicPrefs.volume * 0.5 : 0, t + seconds, 0.4) },
};
/** Score → music intensity: calm on the menu, richer as the ship travels further. */
export const intensityFor = (total: number | null) => total === null ? 1 : total >= 550 ? 4 : total >= 400 ? 3 : total >= 200 ? 2 : 1;

function setLayerGains(a: AudioContext, instant = false) {
  const LEVELS = [0.55, 0.42, 0.22, 0.28, 0.2]; // pad, bass, arp, perc, lead
  layerGains.forEach((g, i) => g.gain.setTargetAtTime(level >= LAYER_AT[i] ? LEVELS[i] : 0, a.currentTime, instant ? 0.5 : 1.2));
}

function schedule(a: AudioContext) {
  while (nextT < a.currentTime + 0.12) { playStep(a, step, nextT); nextT += STEP; step = (step + 1) % 64 }
}

function playStep(a: AudioContext, s: number, t: number) {
  const bar = Math.floor(s / 16), beat16 = s % 16, chord = CHORDS[bar], at = t - a.currentTime;
  if (beat16 === 0 && level !== targetLevel) { level = targetLevel; setLayerGains(a) }   // layers change on bar lines
  const [pad, bass, arp, perc, lead] = layerGains;
  // pad: soft detuned chord, swelling each bar
  if (beat16 === 0) for (const m of chord) for (const d of [-7, 7]) note(a, { type: 'sawtooth', f: hz(m), at, dur: STEP * 16 + 0.6, vol: 0.05, attack: 0.9, detune: d, filter: 900, bus: pad, wet: 0.5 });
  // bass: root on 1, the "and" of 2, and 3
  if ([0, 6, 8].includes(beat16)) note(a, { type: 'triangle', f: hz(chord[0] - 12), at, dur: STEP * (beat16 === 6 ? 2 : 3.5), vol: 0.35, attack: 0.01, filter: 600, bus: bass });
  // arpeggio: 16ths across the chord, up an octave, with echoing reverb
  const arpNote = [0, 1, 2, 1][beat16 % 4] + (beat16 >= 8 ? 1 : 0);
  note(a, { type: 'square', f: hz(chord[arpNote % 3] + 12 + (arpNote > 2 ? 12 : 0)), at, dur: STEP * 0.9, vol: 0.06, filter: 2400, bus: arp, wet: 0.6 });
  // percussion: soft kick on 1 & 3, closed hats on 8ths, a little shaker ghost
  if (beat16 % 8 === 0) note(a, { type: 'sine', f: 130, to: 45, at, dur: 0.22, vol: 0.5, bus: perc });
  if (beat16 % 2 === 0) burst(a, { at, dur: beat16 % 4 === 2 ? 0.06 : 0.035, vol: beat16 % 4 === 2 ? 0.12 : 0.06, type: 'highpass', from: 7000, bus: perc });
  // lead: a sparse singing melody on top
  if (beat16 % 8 === 0) note(a, { type: 'triangle', f: hz(LEAD[(bar * 2 + beat16 / 8) % LEAD.length]), at, dur: STEP * 7, vol: 0.12, attack: 0.05, bus: lead, wet: 0.7 });
}

// ───────────────────────────── effects ─────────────────────────────
const C5 = [72, 76, 79, 84, 88, 91]; // C major arpeggio notes (MIDI)
export const play = {
  /** Call from any user gesture to unlock audio and start the music. */
  unlock() { boot(); music.start() },
  /** True once the browser has actually let audio start. */
  running() { return ac?.state === 'running' },
  key() { const a = boot(); if (!a) return; note(a, { type: 'square', f: 1500 + Math.random() * 180, dur: 0.035, vol: 0.035, filter: 3500 }) },
  lock() {
    const a = boot(); if (!a) return;
    note(a, { type: 'triangle', f: 220, to: 110, dur: 0.14, vol: 0.4 });                 // chunk
    burst(a, { dur: 0.08, vol: 0.18, type: 'bandpass', from: 1800, q: 2 });               // click
    note(a, { type: 'square', f: hz(76), at: 0.05, dur: 0.12, vol: 0.06, filter: 3000, wet: 0.3 });
  },
  tick() { const a = boot(); if (!a) return; note(a, { type: 'triangle', f: 1320, dur: 0.06, vol: 0.12 }); note(a, { type: 'sine', f: 660, dur: 0.08, vol: 0.06 }) },
  feedback(f: Feedback) {
    const a = boot(); if (!a) return;
    const whoosh = (dur: number, peak: number, vol: number) => { burst(a, { dur, vol, type: 'bandpass', from: 250, to: peak, q: 1.4, wet: 0.4 }); burst(a, { at: dur * 0.45, dur: dur * 0.55, vol: vol * 0.6, type: 'lowpass', from: peak, to: 300, wet: 0.3 }) };
    switch (f.kind) {
      case 'gold':
        music.duck(f.duration / 1000);
        whoosh(f.duration / 1000, 6000, 0.35);
        note(a, { type: 'sawtooth', f: 110, to: 880, dur: 1.3, vol: 0.12, filter: 2500, glideCurve: 'exp' });               // riser
        C5.forEach((m, i) => note(a, { type: 'square', f: hz(m), at: i * 0.07, dur: 0.4, vol: 0.09, filter: 4000, wet: 0.5 }));
        [84, 88, 91, 96].forEach((m, i) => note(a, { type: 'triangle', f: hz(m), at: 0.55 + i * 0.09, dur: 1.1, vol: 0.12, wet: 0.8 })); // fanfare
        note(a, { type: 'sine', f: hz(48), at: 0.5, dur: 1.6, vol: 0.3, wet: 0.5 });
        break;
      case 'hyper':
        music.duck(f.duration / 1600);
        whoosh(f.duration / 1000, 3500 * f.intensity, 0.28);
        note(a, { type: 'sawtooth', f: 110, to: 440, dur: 0.9, vol: 0.08, filter: 1800 });
        C5.slice(0, 4).forEach((m, i) => note(a, { type: 'square', f: hz(m), at: i * 0.08, dur: 0.28, vol: 0.08, filter: 3500, wet: 0.45 }));
        break;
      case 'boost':
        whoosh(f.duration / 1000, 1800, 0.18);
        C5.slice(0, 3).forEach((m, i) => note(a, { type: 'square', f: hz(m), at: i * 0.08, dur: 0.22, vol: 0.07, filter: 3000, wet: 0.35 }));
        break;
      case 'nudge':
        note(a, { type: 'triangle', f: hz(72), dur: 0.2, vol: 0.12, wet: 0.3 }); note(a, { type: 'triangle', f: hz(76), at: 0.1, dur: 0.24, vol: 0.1, wet: 0.3 });
        break;
      case 'bad':
        note(a, { type: 'sawtooth', f: 220, to: 82, dur: 0.45, vol: 0.12, filter: 1400 });
        note(a, { type: 'square', f: 233, to: 87, dur: 0.45, vol: 0.06, filter: 1200 });
        [0, 0.11, 0.22].forEach(t => burst(a, { at: 0.38 + t, dur: 0.07, vol: 0.12, type: 'lowpass', from: 500 })); // engine sputter
        break;
    }
    if (f.warp) setTimeout(() => { const b = boot(); if (!b) return; [55, 62, 67, 72].forEach((m, i) => note(b, { type: 'triangle', f: hz(m), at: i * 0.05, dur: 1.4, vol: 0.09, attack: 0.04, wet: 0.8 })) }, f.duration * 0.42);
  },
  final(total: number) {
    const a = boot(); if (!a) return;
    music.duck(2.2);
    const run = total >= 600 ? [60, 64, 67, 72, 76, 79, 84] : total >= 400 ? [60, 64, 67, 72, 76] : [60, 64, 67, 72];
    run.forEach((m, i) => note(a, { type: 'square', f: hz(m), at: i * 0.11, dur: 0.5, vol: 0.08, filter: 3500, wet: 0.5 }));
    const end = run.length * 0.11;
    [run[run.length - 1], run[run.length - 1] + 4, run[run.length - 1] + 7].forEach(m => note(a, { type: 'triangle', f: hz(m), at: end, dur: 2.2, vol: 0.1, attack: 0.03, wet: 0.9 }));
  },
};
