import { DESIGNS, forge, RED, GOLD } from './game/shipforge';
import { paintBackground, BgSpec } from './game/bgpaint';

const NOTES: Record<string, string> = {
  'Interceptor': 'Sleek single-seat fighter: tall tail fin, swept wing, long glass canopy and a gold trim stripe. Fast and classic.',
  'Falcon': 'Heavier twin-engine cruiser with upper and lower wings and a front canard. Feels powerful; two exhaust trails.',
  'Comet Courier': 'Rounded retro-futurist pod with a bubble cockpit, porthole and tail fins. Friendly and iconic, a bit 1950s sci-fi.',
  'Arrowhead': 'Long blade hull with a big delta wing and a slit canopy. Stealthy, sharp and modern.',
};
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const spec: BgSpec = { sky: ['#05041a', '#0e0b34', '#24135a', '#4a1c72', '#8a3488'].map(hex), a: hex('#3a1c80'), b: hex('#a03a9a'), hi: hex('#ffb8e0'), amt: 0.45, dust: 0.55, glow: 0.75 };
const BW = 220, BH = 60;
const bg = document.createElement('canvas'); bg.width = BW; bg.height = BH;
bg.getContext('2d')!.putImageData(new ImageData(paintBackground(spec, BW, BH, 1, 60) as unknown as Uint8ClampedArray<ArrayBuffer>, BW, BH), 0, 0);

function glowSprite(col: string) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.2, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
const cyan = glowSprite('rgba(120,220,255,.8)'), amber = glowSprite('rgba(255,180,80,.8)');

const cards = DESIGNS.map(d => {
  const red = forge(d, RED), gold = forge(d, GOLD);
  const fig = document.createElement('figure');
  const big = document.createElement('canvas'); big.width = 112; big.height = 30;
  const strip = document.createElement('canvas'); strip.width = BW; strip.height = BH;
  fig.append(big, strip);
  fig.insertAdjacentHTML('beforeend', `<figcaption><b>${d.name.toUpperCase()}</b><span>${NOTES[d.name]}</span></figcaption>`);
  document.getElementById('grid')!.append(fig);
  return { d, red, gold, big: big.getContext('2d')!, strip: strip.getContext('2d')! };
});

function engine(g: CanvasRenderingContext2D, x: number, y: number, t: number, s: number, gold: boolean) {
  g.save(); g.globalCompositeOperation = 'lighter';
  const p = 0.8 + 0.2 * Math.sin(t * 22), L = (10 + Math.sin(t * 9) * 1.5) * s;
  g.globalAlpha = p; g.drawImage(gold ? amber : cyan, x - L * 1.6, y - L * 0.35, L * 2, L * 0.7);
  g.globalAlpha = 0.5; g.drawImage(gold ? amber : cyan, x - L * 2.4, y - L * 0.5, L * 2.6, L);
  g.restore();
}

function frame(ts: number) {
  const t = ts / 1000;
  for (const c of cards) {
    const { big: g, strip: s, d } = c;
    g.imageSmoothingEnabled = false; g.fillStyle = '#0b0824'; g.fillRect(0, 0, 112, 30);
    const bob = Math.round(Math.sin(t * 1.4) * 1);
    for (const [img, ox, gold] of [[c.red, 6, false], [c.gold, 60, true]] as const) {
      for (const [ex, ey] of d.engines) engine(g, ox + ex + 1, 3 + ey + 1 + bob, t, 0.6, gold);
      g.drawImage(img, ox, 3 + bob);
    }
    s.imageSmoothingEnabled = false;
    s.drawImage(bg, -((t * 8) % BW), 0); s.drawImage(bg, BW - ((t * 8) % BW), 0);
    const sx = 70, sy = 18 + Math.sin(t * 1.4) * 1.5;
    for (const [ex, ey] of d.engines) engine(s, sx + ex + 1, sy + ey + 1, t, 0.9, false);
    s.drawImage(c.red, sx, sy);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
