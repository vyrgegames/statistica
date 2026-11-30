// Nebula background painter. Pure function, runs inside a Web Worker.
// Technique: domain-warped fbm for flowing gas, ridged noise for thin bright
// filaments, a separate fbm for dark dust lanes, additive two-colour emission,
// baked pin-sharp micro-stars. No posterization (that produced contour lines).

export type RGB = [number, number, number];
export interface BgSpec {
  sky: RGB[];      // vertical gradient top → bottom
  a: RGB; b: RGB;  // two emission colours, blended by a slow hue field
  hi: RGB;         // filament / core highlight
  amt: number;     // emission coverage 0..1
  dust: number;    // dust lane strength 0..1
  glow: number;    // emission brightness
  galaxies?: number; // count of distant galaxies to scatter
}

function hash3(x: number, y: number, z: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10); // quintic: no grid creases
function vnoise(x: number, y: number, z: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
  const c000 = hash3(xi, yi, zi, s), c100 = hash3(xi + 1, yi, zi, s), c010 = hash3(xi, yi + 1, zi, s), c110 = hash3(xi + 1, yi + 1, zi, s);
  const c001 = hash3(xi, yi, zi + 1, s), c101 = hash3(xi + 1, yi, zi + 1, s), c011 = hash3(xi, yi + 1, zi + 1, s), c111 = hash3(xi + 1, yi + 1, zi + 1, s);
  const x00 = c000 + (c100 - c000) * u, x10 = c010 + (c110 - c010) * u, x01 = c001 + (c101 - c001) * u, x11 = c011 + (c111 - c011) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
function fbm(x: number, y: number, z: number, s: number, oct: number) {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += a * vnoise(x * f + i * 7.1, y * f, z * f, s + i * 17); norm += a; a *= 0.5; f *= 2.02 }
  return sum / norm;
}
function ridged(x: number, y: number, z: number, s: number, oct: number) {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(vnoise(x * f, y * f, z * f, s + i * 23) * 2 - 1); sum += a * n * n; norm += a; a *= 0.55; f *= 2.1 }
  return sum / norm;
}
const sstep = (e0: number, e1: number, x: number) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) };

/** Returns RGBA pixels for a horizontally tileable w×h (already at final resolution). */
export function paintBackground(spec: BgSpec, w: number, h: number, seed: number, unit: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  const R = w / (2 * Math.PI * unit);
  const S = seed * 101;
  const { sky, a, b, hi, amt, dust, glow } = spec;
  const lo = 0.56 - amt * 0.26;
  for (let y = 0; y < h; y++) {
    // smooth sky gradient for this row
    const ty = (y / (h - 1)) * (sky.length - 1), si = Math.min(sky.length - 2, Math.floor(ty)), sf = ty - si;
    const s0 = sky[si], s1 = sky[si + 1];
    const skyR = s0[0] + (s1[0] - s0[0]) * sf, skyG = s0[1] + (s1[1] - s0[1]) * sf, skyB = s0[2] + (s1[2] - s0[2]) * sf;
    const ny = y / unit;
    for (let x = 0; x < w; x++) {
      const ang = (x / w) * Math.PI * 2;
      const px = Math.cos(ang) * R, pz = Math.sin(ang) * R;
      // domain warp → flowing, wispy structures
      const qx = fbm(px, ny, pz, S + 1, 3), qy = fbm(px + 5.2, ny + 1.3, pz + 2.8, S + 2, 3);
      const wx = px + (qx - 0.5) * 2.2, wy = ny + (qy - 0.5) * 2.2, wz = pz + (qx - qy) * 1.4;
      const e = fbm(wx * 1.1, wy * 1.1, wz * 1.1, S + 3, 5);
      const em = Math.pow(sstep(lo, 0.8, e), 1.2);
      const hue = sstep(0.3, 0.7, fbm(px * 0.55 + 9, ny * 0.55, pz * 0.55, S + 4, 2));
      // filaments: thin bright ridges living inside the emission
      const fil = em > 0.02 ? Math.pow(ridged(wx * 2.6, wy * 2.6, wz * 2.6, S + 5, 3), 5) * sstep(0.05, 0.5, em) : 0;
      // dust lanes: dark, sharp-edged occlusion following the same flow
      const dl = sstep(0.52, 0.64, fbm(wx * 1.9 + 3, wy * 1.9, wz * 1.9, S + 6, 4)) * dust;
      const eR = a[0] + (b[0] - a[0]) * hue, eG = a[1] + (b[1] - a[1]) * hue, eB = a[2] + (b[2] - a[2]) * hue;
      const haze = sstep(lo - 0.12, 0.75, e) * 0.28;
      const k = (em + haze) * glow, f = fil * 1.1;
      let r = skyR + eR * k + hi[0] * f, g = skyG + eG * k + hi[1] * f, bl = skyB + eB * k + hi[2] * f;
      const occ = 1 - dl * (0.35 + em * 0.5);
      r *= occ; g *= occ; bl *= occ;
      const o = (y * w + x) * 4;
      out[o] = r; out[o + 1] = g; out[o + 2] = bl; out[o + 3] = 255;
    }
  }
  // pin-sharp micro-stars, denser where gas glows
  let rs = seed * 9301 + 49297;
  const rnd = () => ((rs = (rs * 233280 + 49297) % 2147483647) / 2147483647);
  const count = Math.floor(w * h / 260);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), o = (y * w + x) * 4;
    const lum = (out[o] + out[o + 1] + out[o + 2]) / 765;
    if (rnd() > 0.35 + lum * 1.2) continue;
    const br = 90 + rnd() * 165, tint = rnd();
    out[o] = Math.min(255, out[o] + br * (tint < 0.3 ? 0.8 : 1)); out[o + 1] = Math.min(255, out[o + 1] + br * 0.95); out[o + 2] = Math.min(255, out[o + 2] + br);
  }
  // distant galaxies: tiny tilted spirals / ellipticals with soft cores
  const gN = spec.galaxies ?? 0;
  for (let i = 0; i < gN; i++) {
    const gx = rnd() * w, gy = rnd() * h, size = (unit / 150) * (3 + rnd() * rnd() * 16), tilt = rnd() * Math.PI, flat = 0.25 + rnd() * 0.6;
    const spiral = rnd() < 0.6, hueT = rnd();
    const col: RGB = hueT < 0.33 ? [255, 214, 170] : hueT < 0.66 ? [190, 200, 255] : [235, 180, 255];
    const br = 0.5 + rnd() * 0.5, ext = Math.ceil(size * 1.6);
    for (let yy = -ext; yy <= ext; yy++) for (let xx = -ext; xx <= ext; xx++) {
      const px2 = Math.round(gx + xx), py2 = Math.round(gy + yy);
      if (py2 < 0 || py2 >= h) continue;
      const X = ((px2 % w) + w) % w;
      const u = (xx * Math.cos(tilt) + yy * Math.sin(tilt)) / size, v = (-xx * Math.sin(tilt) + yy * Math.cos(tilt)) / (size * flat);
      const r2 = u * u + v * v; if (r2 > 2.5) continue;
      const rr = Math.sqrt(r2);
      let lum = Math.exp(-r2 * 3.2) * 1.2;
      if (spiral) { const ang = Math.atan2(v, u); lum += Math.max(0, Math.cos(2 * (ang - Math.log(rr + 0.08) * 2.2))) ** 3 * Math.exp(-rr * 1.6) * 0.55 }
      lum *= br; if (lum < 0.02) continue;
      const o = (py2 * w + X) * 4, core = Math.min(1, lum * 1.4);
      out[o] = Math.min(255, out[o] + (col[0] * (1 - core * 0.3) + 255 * core * 0.3) * lum);
      out[o + 1] = Math.min(255, out[o + 1] + (col[1] * (1 - core * 0.3) + 255 * core * 0.3) * lum);
      out[o + 2] = Math.min(255, out[o + 2] + (col[2] * (1 - core * 0.3) + 255 * core * 0.3) * lum);
    }
  }
  return out;
}
