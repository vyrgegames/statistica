// Times each long task in the first 6 s on a 4x-throttled phone profile.
import { chromium, devices } from 'playwright';
const b = await chromium.launch(); const ctx = await b.newContext(devices['iPhone 13']); const p = await ctx.newPage();
const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.addInitScript(() => { window.__lt = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); });
await p.goto(process.argv[2] || 'http://localhost:4322/'); await p.waitForTimeout(6000);
console.log(JSON.stringify(await p.evaluate(() => window.__lt))); await b.close();
