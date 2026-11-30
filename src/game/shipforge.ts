// Ship sprite forge: designs are vector layers rasterised to a small pixel grid,
// then given automatic pixel-art finishing: hard edges, rim light on top edges,
// shade on bottom edges, and a 1px dark outline. Consistent, crisp, recolourable.

export interface ShipDesign { name: string; w: number; h: number; layers: ({ pts?: [number, number][]; circle?: [number, number, number]; m: Mat })[]; engines: [number, number][] }
export type Mat = 'h1' | 'h2' | 'h3' | 'metal' | 'canopy' | 'accent' | 'dark';

export interface Palette { outline: string; h1: [string, string, string]; h2: [string, string, string]; h3: [string, string, string]; metal: [string, string, string]; canopy: [string, string, string]; accent: [string, string, string]; dark: [string, string, string] }
// each material: [shadow, base, rim-light]
export const RED: Palette = {
  outline: '#16040c',
  h1: ['#3e0a18', '#6e1426', '#9a1e34'], h2: ['#8a1830', '#c42a40', '#ec5060'], h3: ['#d03848', '#e85a68', '#f88080'],
  metal: ['#2e2e48', '#565878', '#9a9cbc'], canopy: ['#0c3a68', '#2290d8', '#6ad0ff'], accent: ['#b07818', '#f0b84a', '#ffd27a'], dark: ['#140a1e', '#241634', '#3a2850'],
};
export const GOLD: Palette = {
  outline: '#2a1600',
  h1: ['#5a3608', '#8a5a10', '#b07a1a'], h2: ['#a87014', '#e0a628', '#ffd04a'], h3: ['#e8b028', '#f8cc48', '#ffe07a'],
  metal: ['#6a4a1a', '#a8803a', '#e8c87a'], canopy: ['#0c3a68', '#2290d8', '#6ad0ff'], accent: ['#b0401a', '#e8682a', '#ff9a5a'], dark: ['#2a1a08', '#4a3010', '#6a4a1a'],
};

/** k > 1 rasterises the same vector design at higher detail (finer pixels, same shape). */
export function forge(d0: ShipDesign, pal: Palette, k = 1): HTMLCanvasElement {
  const d: ShipDesign = k === 1 ? d0 : {
    ...d0, w: Math.ceil(d0.w * k), h: Math.ceil(d0.h * k), engines: d0.engines.map(([x, y]) => [x * k, y * k] as [number, number]),
    layers: d0.layers.map(L => ({ ...L, pts: L.pts?.map(([x, y]) => [x * k, y * k] as [number, number]), circle: L.circle ? [L.circle[0] * k, L.circle[1] * k, L.circle[2] * k] as [number, number, number] : undefined })),
  };
  const { w, h } = d;
  // 1. rasterise each material into an id map (later layers win)
  const ids = new Int8Array(w * h).fill(-1);
  const mats: Mat[] = ['h1', 'h2', 'h3', 'metal', 'canopy', 'accent', 'dark'];
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const t = tmp.getContext('2d', { willReadFrequently: true })!;
  for (const L of d.layers) {
    t.clearRect(0, 0, w, h); t.fillStyle = '#fff'; t.beginPath();
    if (L.circle) t.arc(L.circle[0], L.circle[1], L.circle[2], 0, Math.PI * 2); else L.pts!.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)));
    t.fill();
    const a = t.getImageData(0, 0, w, h).data, id = mats.indexOf(L.m);
    for (let i = 0; i < w * h; i++) if (a[i * 4 + 3] > 120) ids[i] = id;
  }
  // 1b. cleanup: fill 1px dents, drop lone pixels (repeat until stable)
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, n = [x > 0 ? ids[i - 1] : -1, x < w - 1 ? ids[i + 1] : -1, y > 0 ? ids[i - w] : -1, y < h - 1 ? ids[i + w] : -1];
      const filled = n.filter(v => v >= 0);
      if (ids[i] < 0 && filled.length >= 3) { ids[i] = mode(filled); changed = true }           // notch
      else if (ids[i] >= 0 && filled.length <= 1) { ids[i] = -1; changed = true }             // spur
      else if (ids[i] >= 0 && n.filter(v => v === ids[i]).length === 0 && filled.length >= 3) { ids[i] = mode(filled); changed = true } // speck of another material
    }
    if (!changed) break;
  }
  // 2. shade: rim light where the pixel above is a different material/empty, shadow below
  const out = document.createElement('canvas'); out.width = w + 2; out.height = h + 2; const o = out.getContext('2d')!;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : ids[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const id = at(x, y); if (id < 0) continue;
    const m = pal[mats[id]];
    const up = at(x, y - 1) !== id, down = at(x, y + 1) !== id, down2 = at(x, y + 2) !== id;
    o.fillStyle = up ? m[2] : down ? m[0] : down2 && (mats[id] === 'h1' || mats[id] === 'h2') ? m[0] : m[1];
    o.fillRect(x + 1, y + 1, 1, 1);
  }
  // 3. outline
  o.fillStyle = pal.outline;
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (at(x, y) >= 0) continue;
    if (at(x + 1, y) >= 0 || at(x - 1, y) >= 0 || at(x, y + 1) >= 0 || at(x, y - 1) >= 0) o.fillRect(x + 1, y + 1, 1, 1);
  }
  return out;
}

const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 24): [number, number][] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry]);

export const INTERCEPTOR_V1: ShipDesign = {
    name: 'Interceptor v1', w: 44, h: 22, engines: [[1, 11]],
    layers: [
      { m: 'h2', pts: [[4, 7], [8, 1.5], [12.5, 1.5], [14, 8]] },                       // tail fin
      { m: 'h1', pts: [[12, 12], [27, 13], [17, 21], [9, 21]] },                        // swept wing
      { m: 'metal', pts: [[0.5, 8], [6, 8], [6, 14.5], [0.5, 14.5]] },                   // engine block
      { m: 'h2', pts: [[4, 8.5], [15, 6.5], [31, 6.5], [43.5, 11], [31, 14.5], [10, 15], [4, 13.5]] }, // hull
      { m: 'h3', pts: [[12, 6.8], [31, 6.8], [39, 9.5], [14, 9.6]] },                    // upper hull plate
      { m: 'canopy', pts: [[24, 7.2], [29.5, 5.2], [35.5, 8.2], [31, 9.6], [24, 9.6]] },  // canopy
      { m: 'accent', pts: [[14, 11.2], [36, 11.2], [35, 12.3], [14, 12.3]] },             // trim stripe
      { m: 'dark', pts: [[6.5, 9.5], [10, 9.5], [10, 13], [6.5, 13]] },                 // intake
    ],
  };

export const DESIGNS: ShipDesign[] = [
  {
    // v2: every vertex on the pixel grid; fin flows into the hull line; canopy is a 4px-wide bump, not a spike
    name: 'Interceptor', w: 40, h: 20, engines: [[1, 10]],
    layers: [
      { m: 'h1', pts: [[3, 7], [5, 1], [8, 1], [14, 6], [14, 7]] },                 // swept tail fin (darker so it separates from hull)
      { m: 'h3', pts: [[5, 1], [8, 1], [9, 2], [6, 2]] },                           // fin cap highlight
      { m: 'h1', pts: [[13, 12], [27, 12], [15, 19], [10, 19]] },                   // swept wing
      { m: 'metal', pts: [[0, 7], [4, 7], [4, 13], [0, 13]] },                      // engine block
      { m: 'h2', pts: [[3, 7], [14, 6], [28, 6], [36, 9], [39, 10], [36, 11], [28, 13], [9, 14], [3, 12]] }, // hull, 2px blunt nose
      { m: 'h3', pts: [[14, 6], [28, 6], [33, 8], [14, 8]] },                       // upper plate
      { m: 'canopy', pts: [[22, 6], [25, 5], [29, 5], [33, 8], [22, 8]] },          // canopy
      { m: 'dark', pts: [[9, 12], [26, 12], [26, 13], [9, 13]] },                   // wing-root panel line
      { m: 'dark', pts: [[0, 8], [1, 8], [1, 12], [0, 12]] },                       // nozzle mouth
    ],
  },
  {
    name: 'Falcon', w: 44, h: 23, engines: [[1, 8], [1, 13.5]],
    layers: [
      { m: 'h1', pts: [[9, 6], [21, 6], [7, 0.5], [3, 0.5]] },                            // dorsal wing
      { m: 'h1', pts: [[9, 15], [23, 15], [9, 22.5], [4, 22.5]] },                        // ventral wing
      { m: 'metal', pts: [[0.5, 5.5], [6, 5.5], [6, 10], [0.5, 10]] },
      { m: 'metal', pts: [[0.5, 11.5], [6, 11.5], [6, 16], [0.5, 16]] },
      { m: 'h2', pts: [[4, 5.5], [27, 4.5], [40, 8.5], [43.5, 11], [40, 13.5], [27, 16.5], [4, 16]] },
      { m: 'h3', pts: [[8, 4.8], [27, 4.8], [36, 8], [8, 8.2]] },
      { m: 'canopy', pts: [[28, 6], [34, 7.2], [38.5, 10.2], [31, 10.2]] },
      { m: 'h1', pts: [[29, 13], [37, 12.5], [32, 17.5]] },                              // canard
      { m: 'accent', pts: [[11, 10.2], [29, 10.2], [29, 11.3], [11, 11.3]] },
      { m: 'dark', pts: [[13, 13], [24, 13], [23, 14.5], [13, 14.5]] },                  // panel line
    ],
  },
  {
    name: 'Comet Courier', w: 42, h: 22, engines: [[1, 11]],
    layers: [
      { m: 'h1', pts: [[9, 7], [6, 0.5], [12, 0.5], [17, 6]] },                           // top fin
      { m: 'h1', pts: [[9, 15], [6, 21.5], [12, 21.5], [17, 16]] },                       // bottom fin
      { m: 'metal', pts: [[1, 8], [7, 7], [7, 15], [1, 14]] },                          // nozzle
      { m: 'h2', pts: ellipse(22, 11, 17, 6.2) },                                        // pod hull
      { m: 'h3', pts: ellipse(23, 9, 14, 3.2) },                                         // highlight band
      { m: 'accent', pts: [[15, 5], [17.5, 5], [17.5, 17], [15, 17]] },                  // ring band
      { m: 'canopy', circle: [29.5, 8.8, 3.8] },                                         // bubble canopy
      { m: 'dark', circle: [22, 13.2, 1.3] },                                            // porthole
    ],
  },
  {
    name: 'Arrowhead', w: 46, h: 22, engines: [[1, 10.5]],
    layers: [
      { m: 'h1', pts: [[6, 9], [13, 2], [18, 2], [15, 9]] },                              // dorsal fin
      { m: 'h1', pts: [[7, 12], [32, 12.2], [5, 21.5]] },                                 // big delta wing
      { m: 'metal', pts: [[0.5, 8.5], [5, 8.5], [5, 12.5], [0.5, 12.5]] },
      { m: 'h2', pts: [[3, 9], [17, 7.5], [45.5, 11], [17, 14], [3, 12.5]] },            // blade hull
      { m: 'h3', pts: [[10, 8.3], [33, 9.6], [17, 10.2]] },                               // spine light
      { m: 'canopy', pts: [[25, 9.2], [35, 10.3], [28, 11.2]] },                         // slit canopy
      { m: 'accent', pts: [[8, 15], [22, 13.5], [21, 14.6], [9, 16.2]] },                // wing stripe
      { m: 'dark', pts: [[18, 11.5], [24, 11.5], [24, 12.6], [18, 12.6]] },
    ],
  },
];

function mode(a: number[]) { const c = new Map<number, number>(); let best = a[0], bn = 0; for (const v of a) { const n = (c.get(v) ?? 0) + 1; c.set(v, n); if (n > bn) { bn = n; best = v } } return best }
