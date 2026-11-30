// Concept previews for the Infinity destination. Throwaway exploration page.
import { paintBackground, BgSpec } from './game/bgpaint';

const W = 640, H = 400;
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const spec: BgSpec = { sky: ['#080520', '#140c44', '#24105a', '#102a5a'].map(hex), a: hex('#c03aa0'), b: hex('#2ab8d8'), hi: hex('#fff4b0'), amt: 0.8, dust: 0.4, glow: 0.95 };
const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
bg.getContext('2d')!.putImageData(new ImageData(paintBackground(spec, W, H, 8, 150) as unknown as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);

const RAINBOW = ['#ff5a8a', '#ffb04a', '#fff05a', '#5affb0', '#5ac8ff', '#a05aff'];
const rainbowAt = (t: number) => RAINBOW[Math.floor((((t % 1) + 1) % 1) * RAINBOW.length)];
function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
}
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647) })();

// ---------- A: The Edge ----------
const gal = Array.from({ length: 420 }, () => ({ a: rnd() * Math.PI * 2, r: Math.sqrt(rnd()), s: 0.6 + rnd() * 2.2, h: rnd(), tilt: rnd() * Math.PI }));
function edge(g: CanvasRenderingContext2D, t: number) {
  const cx = W * 0.5, cy = H * 2.05, R = H * 1.55;
  // prismatic aurora beyond the edge
  g.save(); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(14px)';
  for (let k = 0; k < 6; k++) {
    g.strokeStyle = RAINBOW[k]; g.globalAlpha = 0.28; g.lineWidth = 18;
    g.beginPath(); g.arc(cx, cy, R + 30 + k * 16 + Math.sin(t * 0.6 + k) * 6, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  }
  g.restore();
  // shell interior
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  const fill = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R);
  fill.addColorStop(0, 'rgba(10,8,40,.95)'); fill.addColorStop(0.85, 'rgba(40,20,90,.9)'); fill.addColorStop(1, 'rgba(160,120,255,.95)');
  g.fillStyle = fill; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  for (const p of gal) {
    const a = p.a + t * 0.02, rr = R * (0.55 + p.r * 0.45);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; if (y > H + 10) continue;
    g.save(); g.translate(x, y); g.rotate(p.tilt + t * 0.2); g.scale(1, 0.4);
    glow(g, 0, 0, p.s * 3, rainbowAt(p.h * 0.6 + 0.6), 0.75); g.restore();
    g.fillStyle = '#fff'; g.globalAlpha = 0.8; g.fillRect(x - 0.5, y - 0.5, 1, 1); g.globalAlpha = 1;
  }
  g.restore();
  // bright rim
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [w, a, b] of [[14, 0.25, 8], [5, 0.7, 2], [1.5, 1, 0]] as const) {
    g.filter = b ? `blur(${b}px)` : 'none'; g.lineWidth = w; g.globalAlpha = a;
    const lg = g.createLinearGradient(0, 0, W, 0); RAINBOW.forEach((c, k) => lg.addColorStop(k / 5, c));
    g.strokeStyle = w < 2 ? '#ffffff' : lg; g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  }
  g.restore();
}

// ---------- B: The Multiverse ----------
const bubbles = [[0.68, 0.42, 0.24], [0.3, 0.3, 0.13], [0.86, 0.78, 0.1], [0.18, 0.75, 0.08], [0.48, 0.82, 0.06]].map(([x, y, r], i) => ({ x, y, r, ph: i * 1.7, stars: Array.from({ length: 260 }, () => ({ r: rnd(), a: rnd() * 6.28 })) }));
function multiverse(g: CanvasRenderingContext2D, t: number) {
  for (const b of bubbles) {
    const x = W * b.x + Math.sin(t * 0.3 + b.ph) * 8, y = H * b.y + Math.cos(t * 0.25 + b.ph) * 6, R = H * b.r * 1.6;
    g.save();
    // interior: faint tint + mini spiral galaxy
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.clip();
    const fill = g.createRadialGradient(x, y, 0, x, y, R); fill.addColorStop(0, 'rgba(40,20,90,.55)'); fill.addColorStop(1, 'rgba(120,80,220,.25)');
    g.fillStyle = fill; g.fillRect(x - R, y - R, R * 2, R * 2);
    g.globalCompositeOperation = 'lighter';
    glow(g, x, y, R * 0.35, 'rgba(255,230,255,.9)');
    for (const s of b.stars) {
      const arm = s.r * 6 + t * 0.4 + b.ph, rr = s.r * R * 0.75;
      const a = s.a < 3.14 ? arm : arm + Math.PI;
      g.fillStyle = rainbowAt(s.r * 0.5 + b.ph * 0.1); g.globalAlpha = 0.9 - s.r * 0.6;
      g.fillRect(x + Math.cos(a + s.a * 0.08) * rr, y + Math.sin(a + s.a * 0.08) * rr * 0.55, 1.4, 1.4);
    }
    g.restore();
    // iridescent film rim + highlight
    g.save(); g.globalCompositeOperation = 'lighter';
    const cg = g.createConicGradient(t * 0.5 + b.ph, x, y); [...RAINBOW, RAINBOW[0]].forEach((c, k) => cg.addColorStop(k / 6, c));
    g.strokeStyle = cg; g.filter = 'blur(3px)'; g.lineWidth = 6; g.globalAlpha = 0.5; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.stroke();
    g.filter = 'none'; g.lineWidth = 1.6; g.globalAlpha = 0.95; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * 0.82, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
    g.restore();
  }
}

// ---------- C: The Rift ----------
const riftPts = Array.from({ length: 18 }, (_, i) => [W * 0.62 + (rnd() - 0.5) * 34 + (i % 2 ? 10 : -10), H * 0.05 + (i / 17) * H * 0.85] as [number, number]);
const shards = Array.from({ length: 14 }, () => ({ x: W * (0.35 + rnd() * 0.55), y: H * (0.08 + rnd() * 0.8), s: 6 + rnd() * 14, r: rnd() * 6, v: (rnd() - 0.5) * 0.6, n: 3 + Math.floor(rnd() * 3) }));
function rift(g: CanvasRenderingContext2D, t: number) {
  const open = 1 + Math.sin(t * 1.3) * 0.12;
  // light beams fanning out
  g.save(); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(10px)';
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI / 2 + (k - 4) * 0.32 + Math.sin(t * 0.4 + k) * 0.05, y0 = H * 0.45;
    const lg = g.createLinearGradient(W * 0.62, y0, W * 0.62 + Math.cos(a + Math.PI / 2) * 400, y0);
    lg.addColorStop(0, `${RAINBOW[k % 6]}44`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.save(); g.translate(W * 0.62, y0); g.rotate(a + Math.PI / 2);
    g.beginPath(); g.moveTo(0, -4); g.lineTo(420, -40); g.lineTo(420, 40); g.lineTo(0, 4); g.fill(); g.restore();
  }
  // the tear: layered glows along a jagged path
  const path = (w: number) => { g.beginPath(); riftPts.forEach(([x, y], i) => { const dx = Math.sin(i * 1.7 + t * 2) * 1.5; i ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y) }); g.lineWidth = w * open; g.stroke() };
  g.lineJoin = 'miter'; g.lineCap = 'round';
  g.filter = 'blur(16px)'; g.strokeStyle = '#a05aff'; g.globalAlpha = 0.8; path(40);
  g.filter = 'blur(6px)'; g.strokeStyle = '#5ac8ff'; g.globalAlpha = 0.9; path(18);
  g.filter = 'blur(2px)'; g.strokeStyle = '#ffd0f0'; g.globalAlpha = 1; path(8);
  g.filter = 'none'; g.strokeStyle = '#ffffff'; path(3);
  g.restore();
  // floating shards of broken space
  for (const s of shards) {
    const x = s.x + Math.sin(t * 0.5 + s.r) * 6, y = s.y + Math.cos(t * 0.4 + s.r) * 5, rot = s.r + t * s.v;
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
    for (let k = 0; k < s.n; k++) { const a = (k / s.n) * Math.PI * 2, rr = s.s * (0.6 + ((k * 37) % 10) / 25); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) }
    g.closePath(); g.fillStyle = 'rgba(10,6,30,.92)'; g.fill();
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = rainbowAt(s.r / 6 + t * 0.1); g.lineWidth = 1.4; g.stroke();
    g.restore();
  }
}

// ---------- D: The Tesseract ----------
const V: number[][] = []; for (let i = 0; i < 16; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
const E: [number, number][] = []; for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (i < j) E.push([i, j]) }
function tesseract(g: CanvasRenderingContext2D, t: number) {
  const cx = W * 0.64, cy = H * 0.44, S = H * 0.36;
  const a = t * 0.45, b = t * 0.3, c = t * 0.2;
  const P = V.map(([x, y, z, w]) => {
    [x, w] = [x * Math.cos(a) - w * Math.sin(a), x * Math.sin(a) + w * Math.cos(a)];
    [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)];
    [x, z] = [x * Math.cos(c) - z * Math.sin(c), x * Math.sin(c) + z * Math.cos(c)];
    const k4 = 2.4 / (3 - w), X = x * k4, Y = y * k4, Z = z * k4, k3 = 2.6 / (4 - Z);
    return [cx + X * k3 * S * 0.5, cy + Y * k3 * S * 0.5, w];
  });
  glow(g, cx, cy, S * 1.2, 'rgba(160,120,255,.35)');
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (const [blur, wd, al, white] of [[8, 9, 0.35, false], [2, 3.5, 0.9, false], [0, 1.2, 0.9, true]] as const) {
    g.filter = blur ? `blur(${blur}px)` : 'none';
    E.forEach(([i, j], k) => {
      g.strokeStyle = white ? '#ffffff' : rainbowAt(k / E.length + t * 0.08); g.lineWidth = wd; g.globalAlpha = al * (0.55 + 0.45 * (P[i][2] + P[j][2] + 2) / 4);
      g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke();
    });
  }
  g.filter = 'none'; g.globalAlpha = 1;
  for (const p of P) glow(g, p[0], p[1], 7, 'rgba(255,255,255,.95)');
  glow(g, cx, cy, S * 0.25, 'rgba(255,240,255,.6)');
  g.restore();
}

const concepts: Record<string, (g: CanvasRenderingContext2D, t: number) => void> = { A: edge, B: multiverse, C: rift, D: tesseract };
const ctxs = Object.keys(concepts).map(id => { const c = document.getElementById(id) as HTMLCanvasElement; c.width = W; c.height = H; return [id, c.getContext('2d')!] as const });
function frame(ts: number) {
  const t = ts / 1000;
  for (const [id, g] of ctxs) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.drawImage(bg, 0, 0);
    concepts[id](g, t);
    // the player's ship for scale
    g.fillStyle = '#e0384a'; g.fillRect(W * 0.22, H * 0.4, 18, 6); g.fillStyle = '#ff9a8a'; g.fillRect(W * 0.22 + 10, H * 0.4 + 1, 6, 3);
    glow(g, W * 0.22 - 3, H * 0.4 + 3, 8, 'rgba(159,240,255,.9)');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
