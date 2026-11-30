// "Shattered" rift for the Infinity destination. Drawn live each frame in art-pixel
// units (the caller's transform scales to device pixels). Vertical so it suits
// portrait phones; sized from the viewport so it also fits wide desktop screens.

const RB = ['#ff5a8a', '#ffb04a', '#fff05a', '#5affb0', '#5ac8ff', '#a05aff'];
const rb = (t: number) => RB[Math.floor((((t % 1) + 1) % 1) * RB.length)];
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
type P = [number, number];

function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  const prev = g.globalAlpha; g.globalAlpha = prev * a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = prev;
}
function trace(g: CanvasRenderingContext2D, pts: P[]) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() }

export interface RiftLayout { cx: number; cy: number; len: number; width: number }

/** Portrait: tall rift upper-right of the ship. Landscape: larger, centred right. */
export function riftLayout(W: number, H: number): RiftLayout {
  if (W < H) { const len = H * 0.42; return { cx: W * 0.7, cy: H * 0.3, len, width: Math.min(W * 0.17, len * 0.22) } }
  const len = H * 0.55; return { cx: W * 0.7, cy: H * 0.33, len, width: len * 0.2 };
}

export class Rift {
  private seed = 11;
  private jag: number[] = [];
  private cracks: P[][] = []; // normalised (u along, v across), scaled at draw
  private shards: { pts: P[]; ph: number; side: number; along: number; spin: number; ox: number; oy: number; dist: number }[] = [];
  private sparks: { sp: number; ph: number; along: number; side: number }[] = [];

  constructor() {
    const r = seeded(this.seed);
    for (let i = 0; i <= 68; i++) this.jag.push(1 + (r() - 0.5) * 0.55 * (i % 2 ? 1 : 0.4));
    const rc = seeded(this.seed + 5);
    for (let k = 0; k < 12; k++) {
      const s = 0.12 + rc() * 0.76, side = rc() < 0.5 ? -1 : 1;
      let u = s - 0.5, v = side * Math.pow(Math.sin(Math.PI * s), 0.85) * 0.5, a = (side > 0 ? Math.PI / 2 : -Math.PI / 2) + (rc() - 0.5) * 1.1;
      const line: P[] = [[u, v]];
      for (let n = 0, m = 4 + Math.floor(rc() * 5); n < m; n++) {
        a += (rc() - 0.5) * 0.9; const l = 0.02 + rc() * 0.045;
        u += Math.cos(a) * l * 0.35; v += Math.sin(a) * l * 1.6; line.push([u, v]);
        if (rc() < 0.3) this.cracks.push([[u, v], [u + Math.cos(a + 0.8) * l * 0.3, v + Math.sin(a + 0.8) * l * 1.3]]);
      }
      this.cracks.push(line);
    }
    const rs = seeded(this.seed + 9);
    for (let i = 0; i < 12; i++) {
      const pts: P[] = []; const m = 4 + Math.floor(rs() * 3), sz = 0.022 + rs() * 0.05;
      for (let k = 0; k < m; k++) { const a = (k / m) * Math.PI * 2 + rs() * 0.5, rr = sz * (0.55 + rs() * 0.5); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]) }
      this.shards.push({ pts, ph: rs(), side: rs() < 0.5 ? -1 : 1, along: (rs() - 0.5) * 0.9, spin: (rs() - 0.5) * 0.8, ox: (rs() - 0.5) * 0.2, oy: (rs() - 0.5) * 0.2, dist: 0.6 + rs() * 1.6 });
    }
    const rp = seeded(this.seed + 3);
    for (let k = 0; k < 60; k++) this.sparks.push({ sp: 0.15 + rp() * 0.2, ph: rp(), along: (rp() - 0.5) * 0.8, side: rp() < 0.5 ? -1 : 1 });
  }

  /** paintSpace draws the destination background in art units (used inside shards). */
  draw(g: CanvasRenderingContext2D, t: number, L: RiftLayout, alpha: number, reducedMotion: boolean, devPx: number, paintSpace: (g: CanvasRenderingContext2D) => void) {
    if (reducedMotion) t = 0;
    const { cx, cy, len, width } = L, k = len / 312; // 312 = len the design was tuned at
    const ang = Math.PI / 2 + 0.12, ca = Math.cos(ang), sa = Math.sin(ang);
    const W = (u: number, v: number): P => [cx + u * ca - v * sa, cy + u * sa + v * ca];
    const breathe = 1 + Math.sin(t * 1.1) * 0.06;
    const N = 34, left: P[] = [], right: P[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, u = (s - 0.5) * len, base = Math.pow(Math.sin(Math.PI * s), 0.85) * width * 0.5 * breathe, bend = Math.sin(s * Math.PI * 1.3 + 0.4) * width * 0.18;
      left.push(W(u, bend - base * this.jag[i * 2])); right.push(W(u, bend + base * this.jag[i * 2 + 1]));
    }
    const pts = [...left, ...right.reverse()];
    const save = () => { g.save(); g.globalAlpha = alpha };
    const filt = (px: number) => (g.filter = px ? `blur(${px * k * devPx}px)` : 'none'); // canvas blur ignores the transform

    // bloom + soft shafts
    save(); g.globalCompositeOperation = 'lighter';
    glow(g, cx, cy, len * 0.9, 'rgba(150,110,255,.32)');
    glow(g, cx, cy, len * 0.45, 'rgba(255,200,240,.18)');
    filt(18);
    for (let i = 0; i < 7; i++) {
      const a = ang + Math.PI / 2 + (i - 3) * 0.28 + Math.sin(t * 0.3 + i) * 0.06;
      for (const side of [1, -1]) {
        const lg = g.createLinearGradient(cx, cy, cx + Math.cos(a) * side * len, cy + Math.sin(a) * side * len);
        lg.addColorStop(0, `${RB[(i + (side > 0 ? 0 : 3)) % 6]}44`); lg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = lg; g.save(); g.translate(cx, cy); g.rotate(a + (side < 0 ? Math.PI : 0));
        g.beginPath(); g.moveTo(0, -width * 0.2); g.lineTo(len, -36 * k); g.lineTo(len, 36 * k); g.lineTo(0, width * 0.2); g.fill(); g.restore();
      }
    }
    // fractures
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [b, w, col, a] of [[3, 3, '#a8d8ff', 0.5], [0, 0.9, '#ffffff', 0.85]] as const) {
      filt(b); g.strokeStyle = col; g.lineWidth = Math.max(0.5, w * k);
      this.cracks.forEach((c, i) => { g.globalAlpha = alpha * a * (0.65 + 0.35 * Math.sin(t * 2 + i)); g.beginPath(); c.forEach(([u, v], j) => { const [x, y] = W(u * len, v * width * 1.8); j ? g.lineTo(x, y) : g.moveTo(x, y) }); g.stroke() });
    }
    g.restore();

    // interior
    save(); trace(g, pts); g.clip();
    const core = g.createLinearGradient(...W(0, -width * 0.6), ...W(0, width * 0.6));
    [['#2a0a5a', 0], ['#8a2ad0', 0.22], ['#ff6ab8', 0.4], ['#fff0fa', 0.5], ['#5ad0ff', 0.6], ['#3a4ae0', 0.78], ['#1a0a4a', 1]].forEach(([c, o]) => core.addColorStop(o as number, c as string));
    g.fillStyle = core; g.fillRect(cx - len, cy - len, len * 2, len * 2);
    g.globalCompositeOperation = 'lighter'; filt(1.5);
    for (let i = 0; i < 26; i++) {
      const v = ((i * 0.618) % 1 - 0.5) * width * 0.9, ph = (t * (0.25 + (i % 5) * 0.06) + i * 0.13) % 1;
      const [x1, y1] = W((ph - 0.5) * len * 1.2, v), [x2, y2] = W((ph - 0.3) * len * 1.2, v);
      g.strokeStyle = rb(i / 26 + t * 0.05); g.globalAlpha = alpha * 0.45; g.lineWidth = (1.5 + (i % 3)) * k;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    g.restore();

    // rim
    save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
    for (const [b, w, col, a] of [[14, 16, '#a05aff', 0.6], [5, 6, '#ff8ad0', 0.6], [1.5, 2.2, '#c8f4ff', 0.9], [0, 1, '#ffffff', 0.9]] as const) {
      filt(b); g.strokeStyle = col; g.lineWidth = Math.max(0.6, w * k); g.globalAlpha = alpha * a; trace(g, pts); g.stroke();
    }
    g.restore();

    // shards of displaced space drifting outward
    for (const s of this.shards) {
      const life = (t * 0.06 + s.ph) % 1, fa = Math.min(1, life * 6, (1 - life) * 4) * alpha;
      const [x, y] = W(s.along * len, s.side * (width * 0.6 + life * len * 0.38 * s.dist)), rot = s.spin * t + s.ph * 6;
      const sp = s.pts.map(([a, b]) => [a * len, b * len] as P);
      g.save(); g.globalAlpha = fa; g.translate(x, y); g.rotate(rot);
      trace(g, sp); g.save(); g.clip(); g.rotate(-rot); g.translate(-x + s.ox * len, -y + s.oy * len); paintSpace(g); g.restore();
      g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(120,90,200,.22)'; trace(g, sp); g.fill();
      filt(2); g.strokeStyle = '#c8b4ff'; g.lineWidth = 2.5 * k; g.globalAlpha = fa * 0.6; trace(g, sp); g.stroke();
      filt(0); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(0.5, 0.8 * k); g.globalAlpha = fa * 0.8; trace(g, sp); g.stroke();
      g.restore();
    }

    // sparks
    save(); g.globalCompositeOperation = 'lighter';
    this.sparks.forEach((p, i) => {
      const life = (t * p.sp + p.ph) % 1;
      const [x, y] = W(p.along * len + Math.sin(life * 6 + i) * 6 * k, p.side * (width * 0.3 + life * len * 0.45));
      glow(g, x, y, (2.5 + (1 - life) * 2) * k, rb(i / 60), (1 - life) * 0.9);
    });
    g.restore();
  }
}
