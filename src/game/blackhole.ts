// Black hole renderer for the Event Horizon destination. Three styles, all drawn per-pixel
// into the caller's canvas at art resolution:
//   'classic'      — first version, cleaned up: tilted orange disk ring, solid lensed arc, black hole
//   'interstellar' — edge-on disk with a streaked lensed dome above and ring below
//   'eye'          — pixel-art "eye": thick glowing ring all round, thin flat disk with flares
export type BHStyle = 'classic' | 'interstellar' | 'eye';
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h: string[]) => h.map(hex);
function pick(r: RGB[], t: number): RGB {
  const f = Math.max(0, Math.min(0.9999, Number.isFinite(t) ? t : 0)) * (r.length - 1), i = Math.floor(f), k = f - i, a = r[i], b = r[Math.min(i + 1, r.length - 1)];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
function hash(x: number, y: number) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(u) + (c - a) * s(v) + (a - b - c + d) * s(u) * s(v);
}
const sm = (e0: number, e1: number, x: number) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) };
const clamp01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

export interface BHPlacement { cx: number; cy: number; Rs: number }

export function drawBlackHole(ctx: CanvasRenderingContext2D, P: BHPlacement, style: BHStyle) {
  const { cx, cy, Rs } = P;
  const ext = Math.ceil(Rs * 5.2), x0 = Math.floor(cx - ext), y0 = Math.floor(cy - Rs * 2.8), wB = ext * 2, hB = Math.ceil(Rs * 5.6);
  // soft glow first (canvas gradient, behind everything)
  const g = ctx.createRadialGradient(cx, cy, Rs, cx, cy, Rs * (style === 'eye' ? 3.2 : 4));
  g.addColorStop(0, style === 'eye' ? 'rgba(255,120,80,.35)' : 'rgba(255,120,50,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - Rs * 4, cy - Rs * 4, Rs * 8, Rs * 8);
  const img = ctx.getImageData(x0, y0, wB, hB), d = img.data;
  const put = (o: number, c: RGB, a: number) => {
    a = clamp01(a); if (a <= 0.004) return;
    const A = d[o + 3] / 255, na = a + A * (1 - a);
    for (let ch = 0; ch < 3; ch++) d[o + ch] = (c[ch] * a + d[o + ch] * A * (1 - a)) / na;
    d[o + 3] = na * 255;
  };
  const black = (o: number) => { d[o] = 0; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = 255 };

  for (let py = 0; py < hB; py++) for (let px = 0; px < wB; px++) {
    const X = (x0 + px + 0.5 - cx) / Rs, Y = (y0 + py + 0.5 - cy) / Rs, o = (py * wB + px) * 4, r = Math.hypot(X, Y);

    if (style === 'classic') {
      const heat = ramp('#5a0c08', '#b02a10', '#ee6a1c', '#ffa640', '#ffe0a0', '#fff8e8');
      const tilt = -0.2, flat = 0.28, kin = 1.0, kout = 3.2, ct = Math.cos(tilt), st = Math.sin(tilt);
      const u = X * ct + Y * st, w = -X * st + Y * ct, v = w / flat, k = Math.hypot(u, v), front = v > 0;
      const disk = () => {
        if (k < kin || k > kout) return;
        const t = (k - kin) / (kout - kin);
        const I = Math.pow(1 - t, 1.3) * (0.85 + 0.15 * Math.sin(k * 16 + noise(k * 3, u) * 3));
        put(o, pick(heat, 0.18 + I * 0.82), I * 2);
      };
      if (!front) disk();                                   // far half of disk, behind
      // lensed aura: starts flush on the horizon, domes over the top and sweeps down both sides into the disk
      if (r >= 1 && w < 0.3) {
        const ang = Math.atan2(u, -w);                       // 0 straight up (in disk frame), ±π/2 at the disk line
        const reach = 0.62 * Math.pow(Math.max(0, Math.cos(ang * 0.92)), 0.7) + 0.2; // tallest on top, tapering to the sides
        const t = (r - 1) / reach;
        if (t < 1) {
          const I = Math.pow(1 - t, 1.25) * sm(0.3, 0.05, w) * (0.88 + 0.12 * Math.sin(r * 22 + ang * 3));
          put(o, pick(heat, 0.3 + I * 0.7), I * 2.2);
        }
      }
      // lensed underside: a thin band flush under the horizon
      if (r >= 1 && w >= -0.05) {
        const t = (r - 1) / 0.16;
        if (t < 1) { const I = Math.pow(1 - t, 1.4) * 0.8 * sm(-0.05, 0.1, w); put(o, pick(heat, 0.3 + I * 0.6), I * 1.8) }
      }
      if (r < 1) black(o);
      else if (r < 1 + 1.2 / Rs) { const e = 1 - (r - 1) * Rs / 1.2; d[o] *= 1 - e * 0.85; d[o + 1] *= 1 - e * 0.85; d[o + 2] *= 1 - e * 0.85 } // anti-aliased horizon edge
      if (front) disk();                                    // near half crosses in front
    }

    else if (style === 'interstellar') {
      const heat = ramp('#2a0400', '#6e1206', '#b8300e', '#e8601c', '#ff9440', '#ffc27a', '#ffe8c8');
      const side = X / Math.max(r, 1e-6);
      const stri = (t: number, s2: number) => clamp01(0.55 + 0.22 * Math.sin(t * 38 + noise(t * 3, s2) * 8) + 0.15 * Math.sin(t * 71) + 0.1 * Math.sin(t * 13));
      const rD = Math.hypot(X / (1 + 0.5 * sm(1.2, 2.4, Math.abs(X))), Y);
      if (Y < 0.05 && rD > 1.18 && r > 1.18 && rD < 2.6) {
        const I = Math.pow(clamp01(1 - (rD - 1.22) / 1.3), 1.15) * sm(1.18, 1.26, r) * sm(0.05, -0.1, Y) * (0.5 + 0.5 * stri(rD, side * 0.6));
        put(o, pick(heat, 0.2 + I * 0.8), I * 1.8);
      }
      if (Y > -0.05 && r > 1.1 && r < 1.6) {
        const I = Math.pow(clamp01(1 - (r - 1.13) / 0.42), 1.3) * sm(1.1, 1.17, r) * sm(-0.05, 0.12, Y) * 0.85 * (0.55 + 0.45 * stri(r * 1.3, 2 + side));
        put(o, pick(heat, 0.15 + I * 0.8), I * 1.5);
      }
      const pr = Math.exp(-Math.pow((r - 1.035) * Rs / 0.7, 2)); if (pr > 0.02) put(o, pick(heat, 0.8), pr * 0.95);
      if (r < 1) black(o);
      const ax = Math.abs(X), th = 0.1 + 0.035 * ax;
      if (ax < 5 && Math.abs(Y) < th) {
        const along = Math.max(ax, 1.25);
        const I = Math.pow(clamp01(1 - (along - 1.05) / 4), 1.6) * 1.15 * Math.pow(1 - Math.abs(Y) / th, 0.5) * (0.45 + 0.55 * stri(Y * 14 + along * 0.35, X > 0 ? 3 : 4));
        put(o, pick(heat, 0.2 + I * 0.85), I * 2.4);
      }
    }

    else { // eye
      const heat = ramp('#4a0a20', '#a02040', '#ff5a5a', '#ff9a6a', '#ffd8b0', '#ffffff');
      if (r > 0.98 && r < 2.0) {                            // thick glowing ring hugging the horizon
        const I = Math.pow(clamp01(1 - (r - 1) / 0.95), 1.6) * sm(0.98, 1.03, r) * (0.9 + 0.1 * Math.sin(Math.atan2(Y, X) * 6 + r * 20));
        put(o, pick(heat, 0.2 + I * 0.8), I * 1.7);
      }
      if (r < 1) black(o);
      const ax = Math.abs(X), th = 0.045 + 0.02 * ax;        // thin flat disk straight across, in front
      if (ax < 4.6 && Math.abs(Y) < th) {
        const I = Math.pow(clamp01(1 - ax / 4.6), 1.1) * Math.pow(1 - Math.abs(Y) / th, 0.6);
        put(o, pick(heat, 0.35 + I * 0.65), I * 2);
      }
      for (const fx of [-1.02, 1.02]) {                     // 4-point flares where the disk meets the ring
        const dx = X - fx, f = Math.max(0, 1 - Math.abs(dx) / 0.12) * Math.max(0, 1 - Math.abs(Y) / 0.9) + Math.max(0, 1 - Math.abs(Y) / 0.08) * Math.max(0, 1 - Math.abs(dx) / 0.9);
        if (f > 0) put(o, [255, 240, 230], f * 0.8);
      }
    }
  }
  ctx.putImageData(img, x0, y0);
}
