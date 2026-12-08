// Procedural 16-bit-style space renderer. Rich palette ramps + ordered dithering,
// pre-rendered per destination into offscreen layers, composited with parallax.
// Reads committed state only; it can never award points.
import { DESTINATIONS } from '../rules/scoring';
import type { BgSpec } from './bgpaint';
import BgWorker from './bgworker?worker';
import { Rift, riftLayout } from './rift';
import { DESIGNS, forge, RED, GOLD } from './shipforge';
import { drawBlackHole } from './blackhole';

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h: string[]) => h.map(hex);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const dither = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** Smoothly interpolate a ramp for t∈[0,1]. x/y kept for call-site compatibility. */
function pick(r: RGB[], t: number, _x = 0, _y = 0): RGB {
  const f = Math.max(0, Math.min(0.9999, Number.isFinite(t) ? t : 0)) * (r.length - 1);
  const i = Math.floor(f);
  return mix(r[i], r[Math.min(i + 1, r.length - 1)], f - i);
}

// ---- noise ----
function hash3(x: number, y: number, z: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, y: number, z: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
function fbm(x: number, y: number, z: number, s: number, oct = 5) {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += a * vnoise(x * f, y * f, z * f, s + i * 17); norm += a; a *= 0.5; f *= 2.03 }
  return sum / norm;
}

// ---- destination art direction ----
interface Region {
  sky: RGB[];        // vertical background ramp, top → bottom
  neb: RGB[];        // nebula ramp, transparent below first step
  nebAmt: number;    // 0..1 nebula density
  starTint: RGB[];
  body: 'earth' | 'moon' | 'ringed' | 'none' | 'binary' | 'galaxy' | 'blackhole' | 'prism';
}
const REGIONS: Region[] = [
  { sky: ramp('#07061a', '#120d3a', '#2a1660', '#56207a', '#a33d8c', '#f08a8a'), neb: ramp('#2a1660', '#4b2a8f', '#7044e8'), nebAmt: 0.35, starTint: ramp('#ffffff', '#c4f4ff', '#ffd6f2'), body: 'earth' },
  { sky: ramp('#05061a', '#0d1036', '#1c1c55', '#2e2a72'), neb: ramp('#1c1c55', '#33338f', '#5a5ac8', '#8f9cf0'), nebAmt: 0.45, starTint: ramp('#ffffff', '#c4f4ff', '#a8b8ff'), body: 'moon' },
  { sky: ramp('#080520', '#1a0d3d', '#35175e', '#4c1f6e'), neb: ramp('#35175e', '#6a2a8f', '#b04cc0', '#f0a0d0'), nebAmt: 0.5, starTint: ramp('#ffffff', '#ffe2b8', '#e6c8ff'), body: 'ringed' },
  { sky: ramp('#0a0420', '#24093f', '#4a0f5e', '#2a0a4a'), neb: ramp('#3a0d50', '#6a1a7a', '#a8309a', '#e0589c', '#ff9ac8'), nebAmt: 0.6, starTint: ramp('#ffffff', '#9ff0ff', '#ffb8e0'), body: 'none' },
  { sky: ramp('#040a1c', '#0a1a3a', '#12305a', '#1a2050'), neb: ramp('#12305a', '#1d5a8a', '#2fa0c0', '#9ff0e0'), nebAmt: 0.6, starTint: ramp('#ffffff', '#9ff0ff', '#ffd27a'), body: 'binary' },
  { sky: ramp('#05041a', '#100a35', '#1e1050', '#120a38'), neb: ramp('#1e1050', '#3a1f8a', '#6a3ad0', '#b07af0'), nebAmt: 0.55, starTint: ramp('#ffffff', '#e0d0ff', '#ffe8b0'), body: 'galaxy' },
  { sky: ramp('#030208', '#0c0618', '#1a0c22', '#0c0612'), neb: ramp('#1a0c22', '#4a1830', '#9a3a30', '#f08a3a'), nebAmt: 0.45, starTint: ramp('#ffffff', '#ffd8a8', '#ffb080'), body: 'blackhole' },
  { sky: ramp('#0a0628', '#1a1050', '#3a1a7a', '#1a4a8a'), neb: ramp('#3a1a7a', '#c040c0', '#ff8a5a', '#ffe85a', '#5affb0', '#5ac8ff', '#c4f4ff'), nebAmt: 0.6, starTint: ramp('#ffffff', '#fff4a0', '#a0fff0'), body: 'prism' },
];

const BG: BgSpec[] = [
  { sky: ramp('#05041a', '#0e0b34', '#24135a', '#4a1c72', '#8a3488', '#d86a86'), a: hex('#3a1c80'), b: hex('#a03a9a'), hi: hex('#ffb8e0'), amt: 0.45, dust: 0.55, glow: 0.75 },
  { sky: ramp('#03041a', '#090c30', '#141848', '#1e2058'), a: hex('#22308a'), b: hex('#5a4ac8'), hi: hex('#b8c8ff'), amt: 0.5, dust: 0.6, glow: 0.7 },
  { sky: ramp('#060418', '#120a34', '#22104a', '#2e1452'), a: hex('#5a2280'), b: hex('#c0507a'), hi: hex('#ffd8b8'), amt: 0.55, dust: 0.55, glow: 0.75 },
  { sky: ramp('#07031a', '#160733', '#28093f', '#1a0632'), a: hex('#9a1c8a'), b: hex('#2a8ac8'), hi: hex('#ffe0f4'), amt: 0.85, dust: 0.75, glow: 0.95 },
  { sky: ramp('#020818', '#061430', '#0a2040', '#0c1838'), a: hex('#145a8a'), b: hex('#1fa08a'), hi: hex('#c8fff0'), amt: 0.6, dust: 0.5, glow: 0.75 },
  { sky: ramp('#04031a', '#0c0830', '#160c44', '#0e0832'), a: hex('#2e1a80'), b: hex('#7a34c0'), hi: hex('#e8d0ff'), amt: 0.5, dust: 0.45, glow: 0.7 },
  { sky: ramp('#020106', '#080412', '#120818', '#08040c'), a: hex('#7a1c3a'), b: hex('#d0602a'), hi: hex('#ffd8a8'), amt: 0.6, dust: 0.7, glow: 0.95 },
  { sky: ramp('#020108', '#05031a', '#0a0624', '#04030f'), a: hex('#3a1a6a'), b: hex('#1a3a6a'), hi: hex('#c8b8ff'), amt: 0.12, dust: 0.3, glow: 0.45, galaxies: 26 },
];

interface Star { x: number; y: number; z: number; tw: number; c: number; big: boolean }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; g: number }

/** Soft radial glow sprite (non-pixel), tinted. */
function glowSprite(rgb: RGB, size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!; const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.25, `rgba(${rgb},.45)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
}
const ease = (k: number) => k * k * (3 - 2 * k);
/** Fraction of a warp effect at which the destination changes (the veil is opaque around it). */
const WARP_PEAK = 0.42;
function sparkleSprite(rgb: RGB, size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!; const m = size / 2;
  const core = g.createRadialGradient(m, m, 0, m, m, m * 0.45);
  core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(0.2, `rgba(${rgb},.7)`); core.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = core; g.fillRect(0, 0, size, size);
  g.filter = 'blur(1.2px)';
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const lg = g.createLinearGradient(m - dx * m, m - dy * m, m + dx * m, m + dy * m);
    lg.addColorStop(0, `rgba(${rgb},0)`); lg.addColorStop(0.42, `rgba(${rgb},.35)`); lg.addColorStop(0.5, 'rgba(255,255,255,.9)'); lg.addColorStop(0.58, `rgba(${rgb},.35)`); lg.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = lg;
    g.beginPath(); // diamond-tapered glint
    if (dx) { g.moveTo(0, m); g.lineTo(m, m - 2); g.lineTo(size, m); g.lineTo(m, m + 2) } else { g.moveTo(m, 0); g.lineTo(m + 2, m); g.lineTo(m, size); g.lineTo(m - 2, m) }
    g.fill();
  }
  return c;
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Feedback tier for one committed award. */
export interface Feedback { kind: 'gold' | 'hyper' | 'boost' | 'nudge' | 'bad'; duration: number; intensity: number; warp: boolean }
export function feedbackFor(points: number, crossedRegion: boolean): Feedback {
  let f: Feedback =
    points >= 100 ? { kind: 'gold', duration: 3400, intensity: 1, warp: false } :
    points >= 95 ? { kind: 'hyper', duration: 2700, intensity: 0.92, warp: false } :
    points >= 85 ? { kind: 'hyper', duration: 2200, intensity: 0.75, warp: false } :
    points >= 65 ? { kind: 'boost', duration: 1400, intensity: 0.5, warp: false } :
    points >= 40 ? { kind: 'nudge', duration: 800, intensity: 0.25, warp: false } :
    { kind: 'bad', duration: 1300, intensity: 0, warp: false };
  if (crossedRegion) f = { ...f, warp: true, kind: f.kind === 'gold' ? 'gold' : 'hyper', duration: Math.max(f.duration, 2300), intensity: Math.max(f.intensity, 0.7) };
  return f;
}

// tier palettes: [streak, glow sprite index]
const TIER = { gold: { streak: '255,214,110', glow: 4 }, hyper: { streak: '159,240,255', glow: 0 }, boost: { streak: '190,170,255', glow: 1 }, nudge: { streak: '196,244,255', glow: 0 } };

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private W = 480; private H = 270; private px = 2;
  private stars: Star[] = [];
  private speed = 0.2;
  private travel = 0;
  private region = 0; private prevRegion = 0; private fade = 1; private pendingRegion = -1;
  private layers = new Map<string, { bg: HTMLCanvasElement | null; readyAt?: number; q: number; body: HTMLCanvasElement | null; bloom: HTMLCanvasElement | null }>();
  private worker: Worker | null = null;
  private rift = new Rift();
  private t = 0; private last = 0;
  private dust: { x: number; y: number; z: number }[] = [];
  private sparks: Spark[] = [];
  private ship!: HTMLCanvasElement; private goldShip!: HTMLCanvasElement;
  private glows: HTMLCanvasElement[];
  private sparkles: HTMLCanvasElement[];
  private shipY = 0; private shipVY = 0; private shake = 0; private flash = 0; private flashColor = '255,255,255';
  private fx: (Feedback & { t: number }) | null = null;
  private goldGlow = 0; // lingering golden aura after a perfect
  reducedMotion = false;
  /** Ship stays gold for the rest of an attempt once a Bullseye lands. */
  golden = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    const rnd = mulberry(11);
    for (let i = 0; i < 460; i++) {
      const z = rnd() < 0.55 ? 0.05 : rnd() < 0.7 ? 0.15 : 0.35;
      this.stars.push({ x: rnd() * 4000, y: rnd(), z, tw: rnd() * 6.28, c: Math.floor(rnd() * 3), big: rnd() < 0.04 });
    }
    for (let i = 0; i < 50; i++) this.dust.push({ x: rnd() * 4000, y: rnd(), z: 1 + rnd() });
    this.glows = [hex('#9ff0ff'), hex('#b04ce0'), hex('#ff7ab8'), hex('#ffffff'), hex('#ffd27a'), hex('#ff4a4a')].map(c => glowSprite(c));
    this.sparkles = [hex('#bff4ff'), hex('#e0c8ff'), hex('#ffc8e4')].map(c => sparkleSprite(c));
    let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => this.resize(), 150) });
    this.resize();
    requestAnimationFrame(ts => this.frame(ts));
    this.warmLayers();
  }

  private cssW = 0; private cssH = 0; private shipK = 1;
  private vigKey = ''; private vigGrad: CanvasGradient | null = null;
  /**
   * The canvas covers the LARGEST viewport seen at this width (so it is never cut off when a
   * mobile keyboard or browser bar changes the visible height), and is only rebuilt when the
   * width changes or the height grows — opening the keyboard never triggers a repaint.
   */
  private resize() {
    const w = innerWidth, h = Math.max(innerHeight, document.documentElement.clientHeight, screen.height || 0) + (w < 700 ? 120 : 0); // spare height for iOS keyboard animation
    const sameWidth = w === this.cssW;
    if (sameWidth && h <= this.cssH) return;
    this.cssH = sameWidth ? Math.max(h, this.cssH) : h; this.cssW = w;
    const dpr = Math.min(2, devicePixelRatio || 1); // 3x screens: same art, 56% fewer pixels to fill each frame
    // phones: 1 art pixel per CSS pixel so the ship, planets and nebula share one pixel density
    const scale = w < 700 ? 1 : Math.max(2, Math.round(Math.min(w / 480, innerHeight / 300)));
    this.W = w / scale; this.H = this.cssH / scale; this.px = scale * dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(this.cssH * dpr);
    this.canvas.style.height = `${this.cssH}px`;
    // finer-detail ship on phones so it stays a good size at the same pixel density as the scene
    this.shipK = scale === 1 ? 1.6 : 1;
    this.ship = forge(DESIGNS[0], RED, this.shipK); this.goldShip = forge(DESIGNS[0], GOLD, this.shipK);
    this.layers.forEach(l => this.release(l)); this.layers.clear(); this.bgQueue = [];
    if (this.last) this.warmLayers();
  }

  /** Play the response to a committed award. Region change (if any) lands at the hyperdrive's peak. */
  feedback(points: number, newTotal: number): Feedback {
    const idx = regionIndex(newTotal);
    const f = feedbackFor(points, idx !== this.region);
    if (this.reducedMotion) { this.setTotal(newTotal); this.travel += points * 4; this.flash = f.kind === 'bad' ? 0 : 0.25; this.flashColor = f.kind === 'gold' ? '255,214,110' : '159,240,255'; return f }
    this.fx = { ...f, t: 0 };
    if (idx !== this.region) { this.pendingRegion = idx; this.layer(idx) }
    if (f.kind === 'bad') { this.shake = 1; this.flash = 0.35; this.flashColor = '255,60,90'; this.shipVY += 0.5 }
    else { this.shipVY -= f.intensity * 0.9; this.flash = f.kind === 'gold' ? 0.9 : f.intensity * 0.45; this.flashColor = f.kind === 'gold' ? '255,214,110' : '196,244,255' }
    if (f.kind === 'gold') this.goldGlow = 1;
    return f;
  }
  /** Screen-wide tinted flash in a tier colour ("r,g,b"). */
  flashWith(rgb: string, amount: number) { if (!this.reducedMotion) { this.flash = Math.max(this.flash, amount); this.flashColor = rgb } }
  /** Back-compat */
  boost(points: number) { this.feedback(points, regionTotal(this.region)) }

  setTotal(total: number) {
    const idx = regionIndex(total);
    if (idx !== this.region) { this.prevRegion = this.region; this.region = idx; this.fade = this.reducedMotion ? 1 : 0; this.warmLayers() }
  }

  /** Jump any running effect to its settled state (Skip Animation). */
  settle() {
    if (this.pendingRegion >= 0) { this.prevRegion = this.region; this.region = this.pendingRegion; this.fade = 1; this.pendingRegion = -1 }
    this.fx = null; this.shake = 0; this.flash = 0;
  }

  /** Keep only the current and next destination in memory (≈ 2 × 12 MB on a 3× phone, not 8×). */
  private warmLayers() {
    const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 2000 }) : setTimeout(cb, 200));
    idle(() => {
      const keep = new Set([this.region, this.prevRegion, Math.min(REGIONS.length - 1, this.region + 1), this.pendingRegion].filter(r => r >= 0));
      for (const [key, l] of this.layers) if (!keep.has(+key.split(':')[0])) { this.release(l); this.layers.delete(key) }
      const order = [...keep].sort((a, b) => (a === this.region ? -1 : b === this.region ? 1 : 0));
      const next = () => { const r = order.shift(); if (r === undefined) return; this.layer(r); if (order.length) idle(next) };
      next();
    });
  }
  private release(l: { bg: HTMLCanvasElement | null; body: HTMLCanvasElement | null; bloom: HTMLCanvasElement | null }) {
    for (const c of [l.bg, l.body, l.bloom]) if (c) { c.width = 0; c.height = 0 } // free backing memory now, not at GC
  }

  private bgQueue: { key: string; msg: object }[] = []; private bgBusy = false;
  private requestBg(key: string, i: number, w: number, h: number, q: number) {
    if (!this.worker) {
      this.worker = new BgWorker();
      this.worker.onmessage = (e: MessageEvent<{ key: string; w: number; h: number; px: Uint8ClampedArray }>) => {
        this.bgBusy = false;
        const l = this.layers.get(e.data.key);
        if (l) {
          const c = document.createElement('canvas'); c.width = e.data.w; c.height = e.data.h;
          const cx = c.getContext('2d');
          if (cx) { cx.putImageData(new ImageData(e.data.px as unknown as Uint8ClampedArray<ArrayBuffer>, e.data.w, e.data.h), 0, 0); l.bg = c; l.readyAt = performance.now() }
        }
        this.pumpBg();
      };
    }
    this.bgQueue = this.bgQueue.filter(j => j.key !== key);
    // current region first, so the scene you are looking at paints before the prefetch
    const job = { key, msg: { key, spec: BG[i], w, h, seed: i + 1, unit: 120 * q } };
    i === this.region ? this.bgQueue.unshift(job) : this.bgQueue.push(job);
    this.pumpBg();
  }
  private pumpBg() {
    if (this.bgBusy || !this.worker) return;
    this.bgQueue = this.bgQueue.filter(j => this.layers.has(j.key)); // drop jobs for sizes we no longer show
    const job = this.bgQueue.shift(); if (!job) return;
    this.bgBusy = true; this.worker.postMessage(job.msg);
  }

  private layer(i: number) {
    const Wi = Math.ceil(this.W), Hi = Math.ceil(this.H);
    const key = `${i}:${Wi}x${Hi}`;
    let l = this.layers.get(key);
    if (!l) {
      const body = renderBody(REGIONS[i], Wi, Hi, i);
      let bloom: HTMLCanvasElement | null = null;
      if (body && i !== 6) {
        bloom = document.createElement('canvas'); bloom.width = body.width; bloom.height = body.height;
        const b = bloom.getContext('2d')!;
        // blur a quarter-size copy (16x fewer pixels), then scale it back up: same soft glow, far cheaper
        const sm = document.createElement('canvas'); sm.width = Math.max(1, body.width >> 2); sm.height = Math.max(1, body.height >> 2);
        const sg = sm.getContext('2d')!; sg.filter = 'blur(1px) brightness(1.35) saturate(1.3)'; sg.drawImage(body, 0, 0, sm.width, sm.height);
        b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high'; b.drawImage(sm, 0, 0, body.width, body.height);
        sm.width = sm.height = 0;
        if (i === 6) { // keep the event horizon pure black: no glow may leak into it
          const S = Math.min(Wi, Hi), Rs = Math.max(10, S * 0.105);
          b.filter = 'none'; b.globalCompositeOperation = 'destination-out';
          b.beginPath(); b.arc(Wi * 0.68, Hi * 0.36, Rs * 0.98, 0, Math.PI * 2); b.fill();
        }
      }
      const q = this.cssW < 700 ? 1 : Math.min(2, Math.max(1, this.px / 1.5));
      l = { bg: null, q, body, bloom }; this.layers.set(key, l);
      this.requestBg(key, i, Math.round(Wi * 2 * q), Math.round(Hi * q), q);
    }
    return l;
  }

  /** 0..1 envelope of the current effect: fast attack, hold, smooth release. */
  private env() {
    if (!this.fx) return 0;
    const k = this.fx.t / this.fx.duration;
    if (k >= 1) return 0;
    return k < 0.12 ? ease(k / 0.12) : k > 0.6 ? ease(1 - (k - 0.6) / 0.4) : 1;
  }

  /** 0..1 warp veil: rises to fully opaque at the swap, holds briefly, then opens onto the new place. */
  private veil() {
    if (!this.fx?.warp || this.reducedMotion) return 0;
    const k = this.fx.t / this.fx.duration, d = k - WARP_PEAK;
    if (d < 0) return ease(Math.max(0, 1 + d / 0.2));          // ramp up over the 20% before the peak
    if (d < 0.06) return 1;                                     // hold fully covered while the scene changes
    return ease(Math.max(0, 1 - (d - 0.06) / 0.3));             // open up over the next 30%
  }

  private frame(ts: number) {
    requestAnimationFrame(t => this.frame(t)); // schedule first: one bad frame must never stop the scene
    try { this.step(ts) } catch (e) { if (!this.warned) { this.warned = true; console.error('scene frame failed', e) } }
  }
  private warned = false;
  private step(ts: number) {
    const dt = Math.min(40, ts - (this.last || ts)); this.last = ts; this.t += dt / 1000;
    if (this.fx) {
      this.fx.t += dt;
      // swap destinations at the veil's peak, instantly, while the warp light fully covers the screen
      if (this.pendingRegion >= 0 && this.fx.t > this.fx.duration * WARP_PEAK) {
        this.prevRegion = this.region; this.region = this.pendingRegion; this.pendingRegion = -1; this.fade = 1;
      }
      if (this.fx.t >= this.fx.duration) this.fx = null;
    }
    const e = this.env();
    const hyper = this.fx && this.fx.kind !== 'bad' ? this.fx.intensity * e : 0;
    const target = this.fx?.kind === 'bad' ? 0.05 : 0.2 + hyper * 16;
    this.speed += (target - this.speed) * (1 - Math.exp(-dt / (target > this.speed ? 160 : 420)));
    if (!this.reducedMotion) this.travel += this.speed * dt * 0.05;
    this.fade = Math.min(1, this.fade + dt / (this.fx ? 900 : 2000));
    this.flash = Math.max(0, this.flash - dt / 700);
    this.shake = Math.max(0, this.shake - dt / 900);
    this.goldGlow = Math.max(0, this.goldGlow - dt / 9000);
    this.shipVY += (-this.shipY * 0.004 - this.shipVY * 0.010) * dt; this.shipY += this.shipVY * dt * 0.06;
    this.updateSparks(dt, hyper);
    this.draw(hyper);
  }

  private shipPos() {
    const bob = this.reducedMotion ? 0 : Math.sin(this.t * 1.4) * 1.6 + this.shipY;
    const surge = this.fx && this.fx.kind !== 'bad' ? this.fx.intensity * this.env() * 18 : 0;
    return { x: this.W * 0.34 + surge, y: this.H * 0.30 + bob };
  }

  private updateSparks(dt: number, hyper: number) {
    if (!this.reducedMotion) {
      const { x, y } = this.shipPos();
      const bad = this.fx?.kind === 'bad';
      const gold = this.fx?.kind === 'gold' || this.goldGlow > 0.5 || this.golden;
      // sputter: intermittent bursts when bad
      const on = !bad || Math.sin(this.t * 40) > 0.4;
      const n = on ? (0.5 + this.speed * 1.6) * (bad ? 0.6 : 1) : 0;
      for (let i = 0; i < n * dt / 16; i++) {
        const lane = this.ship.height / 2 + (Math.random() - 0.5) * 2 * this.shipK;
        const back = Math.random() * (0.6 + this.speed * 0.9) * dt * 0.06; // spread along the frame's travel → continuous ribbon
        this.sparks.push({ x: x + 1 - back, y: y + lane + (Math.random() - 0.5) * (bad ? 3 : 1),
          vx: -(0.6 + this.speed * 0.9 + Math.random() * 0.5), vy: (Math.random() - 0.5) * (bad ? 0.8 : 0.15),
          life: 0, max: 240 + Math.random() * 380 + hyper * 500, r: 1.2 + Math.random() * 1.4 + hyper * 1.5,
          g: bad ? 5 : gold ? 4 : Math.random() < 0.6 ? 0 : 1 });
      }
    }
    for (const s of this.sparks) { s.life += dt; s.x += s.vx * dt * 0.06; s.y += s.vy * dt * 0.06 }
    this.sparks = this.sparks.filter(s => s.life < s.max).slice(-900);
  }

  private draw(hyper: number) {
    const { ctx, W, H, px } = this;
    const sx = this.shake ? (Math.random() - 0.5) * 4 * this.shake : 0, sy = this.shake ? (Math.random() - 0.5) * 3 * this.shake : 0;
    ctx.setTransform(px, 0, 0, px, sx * px, sy * px);
    ctx.imageSmoothingEnabled = false;
    const f = ease(this.fade);
    // back to front: sky → stars/dust → celestial bodies → effects → ship
    if (f < 1) this.drawRegion(this.prevRegion, 1, 'bg');
    this.drawRegion(this.region, f, 'bg');

    const kind = this.fx?.kind;
    const tier = kind && kind !== 'bad' ? TIER[kind] : TIER.nudge;
    const tint = REGIONS[this.region].starTint;
    ctx.globalCompositeOperation = 'lighter';
    // stars → streaks during hyperdrive
    for (const s of this.stars) {
      const span = W + 40;
      const x = ((((s.x - this.travel * s.z) % span) + span) % span) - 20, y = s.y * H;
      const tw = this.reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(this.t * (0.8 + s.z * 3) + s.tw);
      const [r, g, b] = tint[s.c];
      const streak = this.reducedMotion ? 0.6 : Math.max(0.6, this.speed * (s.z * 4 + 0.4) * 1.4);
      ctx.globalAlpha = Math.min(1, (s.z === 0.05 ? 0.5 : 0.85) * tw + hyper * 0.3);
      ctx.fillStyle = hyper > 0.15 && s.z >= 0.15 ? `rgb(${tier.streak})` : `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, streak, 0.6 + hyper * 0.3);
      if (s.big && hyper < 0.3) {
        const R = 3.5 + 2.5 * tw;
        ctx.globalAlpha = 0.75 * tw; ctx.drawImage(this.sparkles[s.c], x - R, y - R, R * 2, R * 2);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(196,244,255,.35)';
    for (const d of this.dust) {
      const span = W + 60, x = ((((d.x - this.travel * d.z) % span) + span) % span) - 30;
      ctx.fillRect(x, d.y * H, this.reducedMotion ? 0.6 : Math.max(0.6, Math.min(60, this.speed * 2.6)), 0.5);
    }
    if (f < 1) this.drawRegion(this.prevRegion, 1, 'fg');
    this.drawRegion(this.region, f, 'fg');
    ctx.globalCompositeOperation = 'lighter';
    // hyperdrive tunnel: radial light lines from the vanishing point ahead of the ship
    if (hyper > 0.05) {
      const vx = W * 0.92, vy = H * 0.32;
      const lines = Math.floor(40 + hyper * 80);
      ctx.lineCap = 'round';
      for (let i = 0; i < lines; i++) {
        const a = (i * 2.399 + this.t * 0.3) % (Math.PI * 2);
        const ph = ((this.t * (1.2 + hyper * 2.5) + i * 0.137) % 1);
        const r0 = 10 + ph * ph * W * 0.9, len = (8 + hyper * 70) * ph;
        ctx.globalAlpha = hyper * ph * 0.55;
        ctx.strokeStyle = `rgb(${i % 5 === 0 && kind !== 'gold' ? '255,122,184' : tier.streak})`;
        ctx.lineWidth = 0.4 + ph * 1.2 * hyper;
        ctx.beginPath();
        ctx.moveTo(vx + Math.cos(a) * r0, vy + Math.sin(a) * r0 * 0.7);
        ctx.lineTo(vx + Math.cos(a) * (r0 + len), vy + Math.sin(a) * (r0 + len) * 0.7);
        ctx.stroke();
      }
      ctx.globalAlpha = hyper * 0.5; const R = 30 + hyper * 60;
      ctx.drawImage(this.glows[tier.glow], vx - R, vy - R * 0.7, R * 2, R * 1.4);
    }
    // engine trail
    for (const s of this.sparks) {
      const a = 1 - s.life / s.max, R = s.r * (1 + (1 - a) * 2.2);
      ctx.globalAlpha = a * a * 0.9;
      ctx.drawImage(this.glows[s.life < 100 && s.g !== 5 ? 3 : s.g], s.x - R * 2, s.y - R * 2, R * 4, R * 4);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    this.drawShip(hyper);
    // screen-space polish: vignette, tier tint, flash
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vl = this.veil();
    if (vl > 0.001) {
      const cw0 = this.canvas.width, ch0 = this.canvas.height, gold = this.fx?.kind === 'gold';
      const vx = cw0 * 0.92, vy = ch0 * 0.32;
      const gr = ctx.createRadialGradient(vx, vy, 0, vx, vy, Math.hypot(cw0, ch0));
      gr.addColorStop(0, gold ? 'rgb(255,250,230)' : 'rgb(245,252,255)');
      gr.addColorStop(0.35, gold ? 'rgb(255,214,120)' : 'rgb(190,235,255)');
      gr.addColorStop(1, gold ? 'rgb(190,110,30)' : 'rgb(120,100,240)');
      ctx.globalAlpha = Math.min(1, vl * 1.05); ctx.fillStyle = gr; ctx.fillRect(0, 0, cw0, ch0);
      ctx.globalAlpha = 1;
    }
    const cw = this.canvas.width, ch = this.canvas.height;
    const vq = Math.round(hyper * 20) / 20;
    const edge = kind === 'bad' ? `rgba(60,0,20,${(0.55 + this.shake * 0.3).toFixed(2)})` : kind === 'gold' ? `rgba(80,40,0,${(0.4 + vq * 0.3).toFixed(2)})` : `rgba(5,3,20,${(0.55 + vq * 0.2).toFixed(2)})`;
    const vKey = `${cw}x${ch}:${vq}:${edge}`;
    if (this.vigKey !== vKey) {
      this.vigKey = vKey;
      this.vigGrad = ctx.createRadialGradient(cw / 2, ch * 0.45, Math.min(cw, ch) * (0.35 - vq * 0.1), cw / 2, ch * 0.45, Math.max(cw, ch) * 0.75);
      this.vigGrad.addColorStop(0, 'rgba(0,0,0,0)'); this.vigGrad.addColorStop(1, edge);
    }
    const v = this.vigGrad!;
    ctx.fillStyle = v; ctx.fillRect(0, 0, cw, ch);
    if (this.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = this.flash * 0.35; ctx.fillStyle = `rgb(${this.flashColor})`; ctx.fillRect(0, 0, cw, ch); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over' }
  }

  private drawRegion(i: number, alpha: number, part: 'bg' | 'fg') {
    const { ctx, W } = this;
    const l = this.layer(i);
    ctx.globalAlpha = alpha;
    if (part === 'bg') {
    const fadeIn = l.bg && l.readyAt ? Math.min(1, (performance.now() - l.readyAt) / 700) : 0;
    if (!l.bg || fadeIn < 1) { // plain sky gradient while the nebula paints, cross-faded once ready
      const sky = BG[i].sky, g = ctx.createLinearGradient(0, 0, 0, this.H);
      sky.forEach((c, k) => g.addColorStop(k / (sky.length - 1), `rgb(${c})`)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, this.H);
    }
    if (l.bg) {
      ctx.globalAlpha = alpha * ease(fadeIn);
      const tw = l.bg.width / l.q, th = l.bg.height / l.q; // tile is two screens wide
      const off = (this.travel * 0.05) % tw;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(l.bg, -off, 0, tw, th); ctx.drawImage(l.bg, tw - off, 0, tw, th);
      ctx.imageSmoothingEnabled = false;
    }
    ctx.globalAlpha = 1; return;
    }
    if (i === 7) {
      const bg = l.bg, q = l.q, tw = bg ? bg.width / q : 0, off = bg ? (this.travel * 0.05) % tw : 0;
      ctx.imageSmoothingEnabled = true;
      this.rift.draw(ctx, this.t, riftLayout(W, this.H), alpha, this.reducedMotion, this.px, g => { if (bg) g.drawImage(bg, -off, 0, tw, bg.height / q) });
      ctx.imageSmoothingEnabled = false;
    }
    if (l.body) {
      const bob = this.reducedMotion ? 0 : Math.sin(this.t * 0.25) * 2;
      const slide = -((this.travel * 0.012) % 12);
      const place = (img: HTMLCanvasElement) => {
        if (i === 5 && !this.reducedMotion) { ctx.save(); ctx.translate(W * 0.66, this.H * 0.36); ctx.rotate(this.t * 0.01); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore() }
        else ctx.drawImage(img, slide, bob);
      };
      place(l.body);
      ctx.imageSmoothingEnabled = true; ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * (0.2 + 0.06 * Math.sin(this.t * 0.7));
      if (l.bloom) place(l.bloom);
      ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
    }
    ctx.globalAlpha = 1;
  }

  private drawShip(hyper: number) {
    const { ctx } = this;
    const { x, y } = this.shipPos();
    const bad = this.fx?.kind === 'bad';
    const gold = this.fx?.kind === 'gold';
    const tilt = this.reducedMotion ? 0 : Math.max(-0.18, Math.min(0.18, this.shipVY * 0.25));
    const stretch = 1 + hyper * 0.12;
    const k = this.shipK, hw = this.ship.width / 2, hh = this.ship.height / 2;
    ctx.save(); ctx.translate(x + hw, y + hh); ctx.rotate(tilt); ctx.scale(stretch, 1 / Math.sqrt(stretch));
    ctx.globalCompositeOperation = 'lighter';
    const pulse = bad ? (Math.sin(this.t * 40) > 0.4 ? 0.9 : 0.15) : 0.75 + 0.25 * Math.sin(this.t * 22);
    const eg = (6 + this.speed * 1.4) * k;
    const eng = bad ? 5 : gold ? 4 : 0;
    ctx.globalAlpha = 0.9 * pulse; ctx.drawImage(this.glows[eng], -hw + k - eg, -eg / 2, eg * 2, eg);
    ctx.globalAlpha = 0.5 * pulse; ctx.drawImage(this.glows[gold ? 4 : bad ? 5 : 1], -hw + k - eg * 1.6, -eg * 0.8, eg * 2.6, eg * 1.6);
    // aura: gold for perfect, cool shield for hyperdrive
    const aura = gold ? 0.9 * this.env() + 0.35 * this.goldGlow : this.goldGlow * 0.35 + hyper * 0.35 + (this.golden ? 0.22 : 0);
    if (aura > 0.02) { ctx.globalAlpha = aura * (0.8 + 0.2 * Math.sin(this.t * 9)); const R = (28 + hyper * 10) * k; ctx.drawImage(this.glows[gold || this.golden || this.goldGlow > 0.3 ? 4 : 0], -R, -R * 0.75, R * 2, R * 1.5) }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const goldMix = gold ? this.env() : this.goldGlow * 0.6;
    ctx.drawImage(this.golden ? this.goldShip : this.ship, -hw, -hh);
    if (goldMix > 0.01) { ctx.globalAlpha = Math.min(1, goldMix); ctx.drawImage(this.goldShip, -hw, -hh); ctx.globalAlpha = 1 }
    if (bad && Math.sin(this.t * 30) > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * this.shake; ctx.drawImage(this.glows[5], -14, -10, 28, 20) }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(this.t * 3); ctx.drawImage(this.glows[0], 3.5 * k, -8 * k, 7 * k, 5 * k);
    if (this.reducedMotion || Math.sin(this.t * 4) > 0) { ctx.globalAlpha = 0.9; ctx.drawImage(this.glows[2], -17 * k, -12.5 * k, 6 * k, 6 * k) }
    ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}

function regionIndex(total: number) { return DESTINATIONS.reduce((acc, d, i) => (total >= d.min ? i : acc), 0) }
function regionTotal(i: number) { return DESTINATIONS[i].min }
function sprite(pal: Record<string, string>) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 17;
  const g = c.getContext('2d')!;
  SHIP.forEach((row, y) => [...row].forEach((ch, x) => { const col = pal[ch]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1) } }));
  return c;
}
const GOLD_C: Record<string, string> = { o: '#4a2a00', a: '#c07a10', b: '#ffc94a', c: '#fff2b0', g: '#ffffff', h: '#ffffff', t: '#ff9a3a' };


// 32×17 side-view ship, nose right. Outline o, hull shades a/b/c, canopy g/h, trim t.
const SHIP = [
  '................................',
  '...........oo...................',
  '..........obco..................',
  '..........obbco.................',
  '.........oabbbco................',
  'ooo......oabbbbbooooo...........',
  'otto....oaabbbbbbbbbbooo........',
  'ottao..oaaabbbbbbbbbbbbbooo.....',
  'otaaaooaaaabbbbbcccghhhgggbboo..',
  'otaaaaaaaaabbbbbcccgghhhgggbbbo.',
  'otaaaaaaaaaabbbbbcccccgggbbbbbbo',
  'ooaaaaaaaaaaabbbbbbbbbbbbbbbbbo.',
  'ottaaaaaaaaaaaaabbbbbbbbbbbooo..',
  'ooo..oaaaaaaaaaaaaaaaooooo......',
  '........oaaattaaaao.............',
  '.........oaaaaaao...............',
  '..........oooooo................',
];
const SHIP_C: Record<string, string> = { o: '#2a0612', a: '#9a1830', b: '#e0384a', c: '#ff9a8a', g: '#9ff0ff', h: '#ffffff', t: '#ffd27a' };

function sphere(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, seed: number,
  surface: (nx: number, ny: number, nz: number, lit: number, x: number, y: number) => RGB | null, atmo?: RGB) {
  const size = Math.ceil(R * 2 * 1.08 + 12), x0 = Math.floor(cx - size / 2), y0 = Math.floor(cy - size / 2);
  const img = ctx.getImageData(x0, y0, size, size); const d = img.data;
  const L = [-0.55, -0.45, 0.7]; const ln = Math.hypot(...L);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const dx = (x0 + px - cx) / R, dy = (y0 + py - cy) / R, rr = dx * dx + dy * dy;
    const o = (py * size + px) * 4;
    if (rr > 1) {
      if (atmo && rr < 1.16) { // atmospheric halo, dithered falloff on the lit side
        const k = (1.16 - rr) / 0.16 * Math.max(0, (-dx * 0.6 - dy * 0.4) + 0.4);
        if (k > 0) { d[o] = atmo[0]; d[o + 1] = atmo[1]; d[o + 2] = atmo[2]; d[o + 3] = Math.min(255, k * 230) }
      }
      continue;
    }
    const nz = Math.sqrt(1 - rr);
    const lit = Math.max(0, (dx * L[0] + dy * L[1] + nz * L[2]) / ln);
    let col = surface(dx, dy, nz, lit, px, py);
    if (!col) continue;
    if (atmo && rr > 0.8) col = mix(col, atmo, Math.min(1, ((rr - 0.8) / 0.2) ** 1.6 * (0.25 + lit)));
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  ctx.putImageData(img, x0, y0);
  void seed;
}

function renderBody(r: Region, W: number, H: number, seed: number): HTMLCanvasElement | null {
  const c = document.createElement('canvas'); c.width = W + 24; c.height = H; const ctx = c.getContext('2d')!;
  const S = Math.min(W, H);
  const glow = (x: number, y: number, rad: number, col: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  switch (r.body) {
    case 'earth': {
      const R = Math.floor(W * 0.62), cx = W * 0.5, cy = H + R * 0.72;
      glow(cx, cy - R * 0.2, R * 1.35, 'rgba(255,140,170,.22)');
      const ocean = ramp('#0a1440', '#123a8a', '#1f6ac0', '#3aa0e0'), land = ramp('#1a3a2a', '#2f6a3a', '#5a9a4a', '#a8c870'), cloud = ramp('#8aa0d0', '#dce8ff', '#ffffff');
      sphere(ctx, cx, cy, R, seed, (nx, ny, nz, lit, x, y) => {
        const t = fbm(nx * 2.4 + 3, ny * 2.4, nz * 2.4, 5, 5), cl = fbm(nx * 4 + 9, ny * 7, nz * 4, 9, 4);
        const sh = 0.12 + lit * 0.95;
        if (cl > 0.58) return pick(cloud, (cl - 0.58) * 3 * sh + sh * 0.3, x, y);
        return t > 0.53 ? pick(land, sh * (0.6 + (t - 0.53) * 3), x, y) : pick(ocean, sh, x, y);
      }, hex('#9ff0ff'));
      break;
    }
    case 'moon': {
      const R = Math.floor(S * 0.3), cx = W * 0.72, cy = H * 0.38;
      const grey = ramp('#141428', '#2e2e4a', '#56567a', '#8a8aac', '#c8c8e0', '#f0f0ff');
      sphere(ctx, cx, cy, R, seed, (nx, ny, nz, lit, x, y) => {
        const t = fbm(nx * 3, ny * 3, nz * 3, 21, 5), cr = fbm(nx * 9, ny * 9, nz * 9, 33, 2);
        const crater = cr > 0.66 ? -0.25 : cr > 0.62 ? 0.12 : 0;
        return pick(grey, lit * (0.75 + (t - 0.5) * 0.8) + crater * lit, x, y);
      }, hex('#c4d0ff'));
      const er = Math.floor(S * 0.05);
      const ocean = ramp('#0a1440', '#1f6ac0', '#5ac0ff', '#e0f8ff');
      sphere(ctx, W * 0.2, H * 0.78, er, seed, (nx, ny, nz, lit, x, y) => pick(ocean, lit * (0.7 + fbm(nx * 3, ny * 3, nz * 3, 5) * 0.5), x, y), hex('#9ff0ff'));
      break;
    }
    case 'ringed': {
      const R = Math.floor(S * 0.27), cx = W * 0.7, cy = H * 0.4;
      const bands = ramp('#2a1240', '#5a2a6a', '#9a4a7a', '#d0806a', '#f0c090', '#fff0d0');
      const ringC = ramp('#4a2a5a', '#8a5a80', '#c898b0', '#ecd0d8', '#fff0e8');
      // per-pixel annulus in the ring plane: smooth bands, anti-aliased edges, soft gap
      const ring = (front: boolean) => {
        const tilt = -0.28, flat = 0.33, kin = 1.3, kout = 2.2;
        const ext = Math.ceil(R * kout + 2), x0 = Math.floor(cx - ext), y0 = Math.floor(cy - ext * 0.7);
        const wR = ext * 2, hR = Math.ceil(ext * 1.4);
        const img = ctx.getImageData(x0, y0, wR, hR), d = img.data;
        const ct = Math.cos(tilt), st = Math.sin(tilt), pxk = 1 / (R * flat); // ~1 pixel in k units (worst case)
        for (let py = 0; py < hR; py++) for (let px = 0; px < wR; px++) {
          const dx = x0 + px + 0.5 - cx, dy = y0 + py + 0.5 - cy;
          const u = dx * ct + dy * st, v = (-dx * st + dy * ct) / flat;
          if ((v > 0) !== front) continue;
          if (!front && dx * dx + dy * dy < R * R) continue; // hidden behind the planet disc
          const k = Math.hypot(u, v) / R;
          if (k < kin - pxk || k > kout + pxk) continue;
          let cov = Math.min(1, (k - kin) / pxk + 0.5, (kout - k) / pxk + 0.5);
          const gap = Math.max(0, 1 - Math.abs(k - 1.71) / 0.035);
          cov *= 1 - gap * 0.9;
          if (cov <= 0) continue;
          const bandN = fbm(k * 9, 0.5, 0.5, 4, 3);
          const lit = 0.55 + 0.45 * (-u / (R * kout));              // lit from the left like the planet
          const col = pick(ringC, Math.min(1, (0.25 + bandN * 0.75) * lit + 0.15));
          const al = cov * Math.min(1, 0.72 + bandN * 0.35);
          const o = (py * wR + px) * 4;
          d[o] = d[o] + (col[0] - d[o]) * al; d[o + 1] = d[o + 1] + (col[1] - d[o + 1]) * al; d[o + 2] = d[o + 2] + (col[2] - d[o + 2]) * al;
          d[o + 3] = Math.max(d[o + 3], al * 255);
        }
        ctx.putImageData(img, x0, y0);
      };
      sphere(ctx, cx, cy, R, seed, (nx, ny, nz, lit, x, y) => {
        const b = Math.sin(ny * 9 + fbm(nx * 2, ny * 6, nz * 2, 41, 4) * 4) * 0.5 + 0.5;
        return pick(bands, lit * (0.45 + b * 0.6), x, y);
      }, hex('#ffc8e0'));
      ring(false); // after the planet so its halo can't cover the ring; masked by the disc
      ring(true);
      for (let i = 0; i < 3; i++) { const mr = 3 + i * 2; sphere(ctx, W * (0.15 + i * 0.12), H * (0.2 + i * 0.22), mr, i, (_a, _b, _c, lit, x, y) => pick(ramp('#2a2040', '#7a6aa0', '#d8d0f0'), lit, x, y)) }
      break;
    }
    case 'binary': {
      glow(W * 0.78, H * 0.28, S * 0.45, 'rgba(255,200,120,.35)');
      glow(W * 0.6, H * 0.2, S * 0.3, 'rgba(120,220,255,.3)');
      const sun = (cx: number, cy: number, r: number, rp: RGB[], ray: string, sd: number) => {
        for (const [k, al] of [[2.6, 0.18], [1.7, 0.35], [1.25, 0.55]] as const) glow(cx, cy, r * k, ray.replace(',1)', `,${al})`));
        ctx.globalAlpha = 1;
        sphere(ctx, cx, cy, r, sd, (nx, ny, nz, _lit, x, y) => pick(rp, 0.35 + nz * 0.55 + (fbm(nx * 7, ny * 7, nz * 7, sd * 13, 3) - 0.5) * 0.45, x, y));
      };
      sun(W * 0.78, H * 0.28, Math.floor(S * 0.09), ramp('#c0401a', '#ff8a3a', '#ffd27a', '#fff4d0', '#ffffff'), 'rgba(255,200,120,1)', 1);
      sun(W * 0.6, H * 0.2, Math.floor(S * 0.05), ramp('#1a50c0', '#3aa0ff', '#9ff0ff', '#ffffff'), 'rgba(150,230,255,1)', 2);
      const pr = Math.floor(S * 0.16);
      sphere(ctx, W * 0.82, H * 0.74, pr, 3, (nx, ny, nz, lit, x, y) => pick(ramp('#0a1a2a', '#0f4a4a', '#1f8a7a', '#5ad0a0', '#c0ffd8'), lit * (0.6 + fbm(nx * 4, ny * 4, nz * 4, 61) * 0.7), x, y), hex('#ffd27a'));
      break;
    }
    case 'galaxy': {
      const R = S * 0.42, w = Math.ceil(R * 2.4); c.width = w; c.height = w;
      const g2 = c.getContext('2d')!; const img = g2.createImageData(w, w); const d = img.data;
      const gr = ramp('#1e1050', '#4a2a9a', '#8a5ae0', '#d0a0ff', '#ffe0f0', '#ffffff');
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        const dx = (x - w / 2) / R, dy = (y - w / 2) / (R * 0.55), rr = Math.hypot(dx, dy); if (rr > 1.15) continue;
        const ang = Math.atan2(dy, dx), arm = Math.cos(2 * (ang - Math.log(rr + 0.05) * 2.6));
        const n = fbm(dx * 5, dy * 5, 0, 71, 4);
        const dust = Math.max(0, Math.cos(2 * (ang - Math.log(rr + 0.05) * 2.6) + 0.9)) ** 12 * 0.7 * (1 - rr);
        let v = Math.max(0, arm) ** 1.6 * (1 - rr) * (0.7 + n * 0.8) + Math.max(0, 0.38 - rr) ** 1.2 * 3 + (n - 0.5) * 0.25 * (1 - rr) - dust;
        const halo = Math.max(0, 1 - rr) ** 2 * 0.25;
        v = Math.max(v, 0);
        const al = Math.min(1, v * 1.8 + halo);
        if (al < 0.02) continue;
        let col = pick(gr, Math.min(1, v));
        const h = hash3(x, y, 0, 99);
        if (h < 0.035 * (v + 0.2)) col = mix(col, [255, 255, 255], 0.8); // resolved stars in the arms
        const o = (y * w + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = al * 255;
      }
      g2.putImageData(img, 0, 0);
      return c;
    }
    case 'blackhole': {
      drawBlackHole(ctx, { cx: W * 0.68, cy: H * 0.36, Rs: Math.max(10, S * 0.14) }, 'classic');
      break;
    }
    default: return null;
  }
  return c;
}

function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
