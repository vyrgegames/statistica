// Rift concept previews (Infinity destination). Exploration page.
import { paintBackground, BgSpec } from './game/bgpaint';

const W = 640, H = 400;
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const spec: BgSpec = { sky: ['#080520', '#140c44', '#24105a', '#102a5a'].map(hex), a: hex('#c03aa0'), b: hex('#2ab8d8'), hi: hex('#fff4b0'), amt: 0.8, dust: 0.4, glow: 0.95 };
const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
bg.getContext('2d')!.putImageData(new ImageData(paintBackground(spec, W, H, 8, 150) as unknown as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);

const RB = ['#ff5a8a', '#ffb04a', '#fff05a', '#5affb0', '#5ac8ff', '#a05aff'];
const rb = (t: number) => RB[Math.floor((((t % 1) + 1) % 1) * RB.length)];
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
}

interface RiftOpts { cx: number; cy: number; len: number; width: number; angle: number; seed: number; jag: number }

/** Lens-shaped opening with fractured edges, in rift-local coords (u along the tear, v across). */
function lensPoints(o: RiftOpts, t: number) {
  const r = seeded(o.seed), N = 34, left: [number, number][] = [], right: [number, number][] = [];
  const breathe = 1 + Math.sin(t * 1.1) * 0.06;
  for (let i = 0; i <= N; i++) {
    const s = i / N, u = (s - 0.5) * o.len;
    const base = Math.pow(Math.sin(Math.PI * s), 0.85) * o.width * 0.5 * breathe;
    const bend = Math.sin(s * Math.PI * 1.3 + 0.4) * o.width * 0.18;
    const jl = 1 + (r() - 0.5) * o.jag * (i % 2 ? 1 : 0.4), jr = 1 + (r() - 0.5) * o.jag * (i % 2 ? 0.4 : 1);
    left.push([u, bend - base * jl]); right.push([u, bend + base * jr]);
  }
  return [...left, ...right.reverse()];
}
const toWorld = (o: RiftOpts, [u, v]: [number, number]): [number, number] => [o.cx + u * Math.cos(o.angle) - v * Math.sin(o.angle), o.cy + u * Math.sin(o.angle) + v * Math.cos(o.angle)];
function tracePoly(g: CanvasRenderingContext2D, pts: [number, number][]) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() }

// fractures: branching glowing cracks leaving the rim
function makeCracks(o: RiftOpts) {
  const r = seeded(o.seed + 5), out: [number, number][][] = [];
  const lens = lensPoints(o, 0);
  for (let k = 0; k < 11; k++) {
    const i = 3 + Math.floor(r() * (lens.length - 6));
    let [x, y] = toWorld(o, lens[i]);
    const dirSide = i < lens.length / 2 ? -1 : 1;
    let a = o.angle + Math.PI / 2 * dirSide + (r() - 0.5) * 1.1;
    const line: [number, number][] = [[x, y]];
    const segs = 4 + Math.floor(r() * 5);
    for (let s = 0; s < segs; s++) { a += (r() - 0.5) * 0.9; const l = 6 + r() * 14; x += Math.cos(a) * l; y += Math.sin(a) * l; line.push([x, y]); if (r() < 0.3) out.push([[x, y], [x + Math.cos(a + 0.8) * l * 0.8, y + Math.sin(a + 0.8) * l * 0.8]]) }
    out.push(line);
  }
  return out;
}

// broken pieces of space: polygons showing displaced starfield
function makeShards(o: RiftOpts, n: number) {
  const r = seeded(o.seed + 9);
  return Array.from({ length: n }, () => {
    const pts: [number, number][] = []; const m = 4 + Math.floor(r() * 3), s = 7 + r() * 16;
    for (let k = 0; k < m; k++) { const a = (k / m) * Math.PI * 2 + r() * 0.5, rr = s * (0.55 + r() * 0.5); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]) }
    return { pts, ph: r(), side: r() < 0.5 ? -1 : 1, along: (r() - 0.5) * 0.9, spin: (r() - 0.5) * 0.8, ox: (r() - 0.5) * 60, oy: (r() - 0.5) * 60, dist: 0.6 + r() * 1.6 };
  });
}

function drawRift(g: CanvasRenderingContext2D, t: number, o: RiftOpts, mode: 'shattered' | 'eye', cracks: [number, number][][], shards: ReturnType<typeof makeShards>) {
  const pts = lensPoints(o, t).map(p => toWorld(o, p));
  // 1. big soft bloom behind
  g.save(); g.globalCompositeOperation = 'lighter';
  glow(g, o.cx, o.cy, o.len * 0.9, 'rgba(150,110,255,.35)');
  glow(g, o.cx, o.cy, o.len * 0.45, 'rgba(255,200,240,.2)');
  // soft volumetric light shafts (blurred, low alpha)
  g.filter = 'blur(18px)';
  for (let k = 0; k < 7; k++) {
    const a = o.angle + Math.PI / 2 + (k - 3) * 0.28 + Math.sin(t * 0.3 + k) * 0.06;
    for (const side of [1, -1]) {
      const lg = g.createLinearGradient(o.cx, o.cy, o.cx + Math.cos(a) * side * 300, o.cy + Math.sin(a) * side * 300);
      lg.addColorStop(0, `${RB[(k + (side > 0 ? 0 : 3)) % 6]}55`); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.save(); g.translate(o.cx, o.cy); g.rotate(a + (side < 0 ? Math.PI : 0));
      g.beginPath(); g.moveTo(0, -o.width * 0.2); g.lineTo(320, -36); g.lineTo(320, 36); g.lineTo(0, o.width * 0.2); g.fill(); g.restore();
    }
  }
  g.filter = 'none';
  // 2. fractures (shattered only)
  if (mode === 'shattered') {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [blur, w, col, a] of [[3, 3, '#a8d8ff', 0.5], [0, 0.9, '#ffffff', 0.85]] as const) {
      g.filter = blur ? `blur(${blur}px)` : 'none'; g.strokeStyle = col; g.lineWidth = w;
      cracks.forEach((c, i) => { g.globalAlpha = a * (0.65 + 0.35 * Math.sin(t * 2 + i)); g.beginPath(); c.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() });
    }
    g.filter = 'none'; g.globalAlpha = 1;
  }
  g.restore();

  // 3. interior: what lies beyond
  g.save(); tracePoly(g, pts); g.clip();
  const core = g.createLinearGradient(...toWorld(o, [0, -o.width * 0.6]), ...toWorld(o, [0, o.width * 0.6]));
  core.addColorStop(0, '#2a0a5a'); core.addColorStop(0.22, '#8a2ad0'); core.addColorStop(0.4, '#ff6ab8'); core.addColorStop(0.5, '#fff0fa'); core.addColorStop(0.6, '#5ad0ff'); core.addColorStop(0.78, '#3a4ae0'); core.addColorStop(1, '#1a0a4a');
  g.fillStyle = core; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  if (mode === 'shattered') {
    // prismatic streams flowing along the tear
    g.filter = 'blur(1.5px)';
    for (let k = 0; k < 26; k++) {
      const v = ((k * 0.618) % 1 - 0.5) * o.width * 0.9, ph = (t * (0.25 + (k % 5) * 0.06) + k * 0.13) % 1;
      const [x1, y1] = toWorld(o, [(ph - 0.5) * o.len * 1.2, v]), [x2, y2] = toWorld(o, [(ph - 0.3) * o.len * 1.2, v]);
      g.strokeStyle = rb(k / 26 + t * 0.05); g.globalAlpha = 0.45; g.lineWidth = 1.5 + (k % 3);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
  } else {
    // slowly turning rainbow vortex
    g.filter = 'blur(1px)';
    for (let k = 0; k < 9; k++) {
      const rr = o.width * (0.08 + k * 0.07);
      g.globalCompositeOperation = 'source-over'; g.strokeStyle = rb(k / 9 - t * 0.08); g.globalAlpha = 0.9; g.lineWidth = 4;
      g.beginPath(); g.ellipse(o.cx, o.cy, rr * 1.6, rr, o.angle, t * (0.6 - k * 0.05), t * (0.6 - k * 0.05) + Math.PI * 1.5); g.stroke();
    }
    g.filter = 'none'; g.globalCompositeOperation = 'lighter'; glow(g, o.cx, o.cy, o.width * 0.16, 'rgba(255,255,255,.9)');
  }
  g.restore();

  // 4. hot rim
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
  for (const [blur, w, col, a] of [[14, 16, '#a05aff', 0.6], [5, 6, '#ff8ad0', 0.6], [1.5, 2.2, '#c8f4ff', 0.9], [0, 1, '#ffffff', 0.9]] as const) {
    g.filter = blur ? `blur(${blur}px)` : 'none'; g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = a; tracePoly(g, pts); g.stroke();
  }
  g.restore();

  // 5. eye: curling energy tendrils
  if (mode === 'eye') {
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2 + t * 0.25, R0 = o.len * 0.42;
      g.filter = 'blur(2px)'; g.strokeStyle = rb(k / 6 + t * 0.05); g.globalAlpha = 0.55; g.lineWidth = 2.5;
      g.beginPath();
      for (let s = 0; s <= 24; s++) { const q = s / 24, a = a0 + q * 1.6, R = R0 * (0.75 + q * 0.5) + Math.sin(t * 2 + k + q * 6) * 6; const x = o.cx + Math.cos(a) * R * 1.25, y = o.cy + Math.sin(a) * R * 0.7; s ? g.lineTo(x, y) : g.moveTo(x, y) }
      g.stroke();
    }
    g.restore();
  }

  // 6. shards of space: show displaced background, bright edge
  for (const s of shards) {
    let x: number, y: number, rot: number, fadeA = 1;
    if (mode === 'shattered') { // drift outward and loop
      const life = (t * 0.06 + s.ph) % 1; fadeA = Math.min(1, life * 6, (1 - life) * 4);
      const [bx, by] = toWorld(o, [s.along * o.len, s.side * (o.width * 0.6 + life * 120 * s.dist)]);
      x = bx; y = by; rot = s.spin * t + s.ph * 6;
    } else { // orbit
      const a = s.ph * Math.PI * 2 + t * 0.15 * (s.side), R = o.len * (0.5 + s.dist * 0.18);
      x = o.cx + Math.cos(a) * R * 1.2; y = o.cy + Math.sin(a) * R * 0.6; rot = s.spin * t;
    }
    g.save(); g.globalAlpha = fadeA; g.translate(x, y); g.rotate(rot);
    tracePoly(g, s.pts); g.save(); g.clip(); g.rotate(-rot); g.drawImage(bg, -x + s.ox, -y + s.oy); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(120,90,200,.22)'; g.fillRect(-60, -60, 120, 120); g.restore();
    g.globalCompositeOperation = 'lighter';
    g.filter = 'blur(2px)'; g.strokeStyle = '#c8b4ff'; g.lineWidth = 2.5; g.globalAlpha = fadeA * 0.6; tracePoly(g, s.pts); g.stroke();
    g.filter = 'none'; g.strokeStyle = '#ffffff'; g.lineWidth = 0.8; g.globalAlpha = fadeA * 0.8; tracePoly(g, s.pts); g.stroke();
    g.restore();
  }

  // 7. sparks streaming out
  g.save(); g.globalCompositeOperation = 'lighter';
  const r = seeded(o.seed + 3);
  for (let k = 0; k < 70; k++) {
    const life = (t * (0.15 + r() * 0.2) + r()) % 1, along = (r() - 0.5) * 0.8, side = r() < 0.5 ? -1 : 1;
    const [x, y] = toWorld(o, [along * o.len + Math.sin(life * 6 + k) * 6, side * (o.width * 0.3 + life * 140)]);
    glow(g, x, y, 2.5 + (1 - life) * 2, rb(k / 70), (1 - life) * 0.9);
  }
  g.restore();
}

const o1: RiftOpts = { cx: W * 0.64, cy: H * 0.45, len: H * 0.78, width: 64, angle: Math.PI / 2 + 0.12, seed: 11, jag: 0.55 };
const o2: RiftOpts = { cx: W * 0.64, cy: H * 0.44, len: H * 0.62, width: 110, angle: -0.38, seed: 23, jag: 0.25 };
const set = [
  { id: 'R1', o: o1, mode: 'shattered' as const, cracks: makeCracks(o1), shards: makeShards(o1, 12) },
  { id: 'R2', o: o2, mode: 'eye' as const, cracks: [], shards: makeShards(o2, 9) },
].map(v => { const c = document.getElementById(v.id) as HTMLCanvasElement; c.width = W; c.height = H; return { ...v, g: c.getContext('2d')! } });

function frame(ts: number) {
  const t = ts / 1000;
  for (const v of set) {
    const g = v.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.drawImage(bg, 0, 0);
    drawRift(g, t, v.o, v.mode, v.cracks, v.shards);
    g.fillStyle = '#e0384a'; g.fillRect(W * 0.2, H * 0.4, 18, 6); g.fillStyle = '#ff9a8a'; g.fillRect(W * 0.2 + 10, H * 0.4 + 1, 6, 3);
    g.globalCompositeOperation = 'lighter'; glow(g, W * 0.2 - 3, H * 0.4 + 3, 8, 'rgba(159,240,255,.9)');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
