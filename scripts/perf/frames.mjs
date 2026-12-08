import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
await p.addInitScript(() => { window.__lt = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
  let n = 0, last = 0; window.__f = []; const raf = window.requestAnimationFrame; window.requestAnimationFrame = cb => raf(t => { const s = performance.now(); cb(t); const d = performance.now() - s; if (window.__f.length < 400) window.__f.push(Math.round(d)); }); });
await p.goto('http://localhost:4322/'); await p.waitForTimeout(5000);
const r = await p.evaluate(() => ({ lt: window.__lt.slice(0, 20), frames: window.__f.length, slow: window.__f.filter(x => x > 30).length, med: window.__f.slice().sort((a,b)=>a-b)[window.__f.length>>1], max: Math.max(...window.__f), canvas: [document.getElementById('space').width, document.getElementById('space').height] }));
console.log(JSON.stringify(r)); await b.close();
