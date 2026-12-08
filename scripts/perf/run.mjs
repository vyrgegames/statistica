// Re-runnable speed + screenshot check. Usage:
//   npm run perf -- <label>        (builds nothing; run `npm run build` first)
// Serves dist/ with `vite preview`, measures with Playwright under a phone-like
// throttle (slow 4G, 4x CPU) and on desktop, runs Lighthouse (mobile), and saves
// screenshots + JSON to perf/<label>/.
import { chromium, devices } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const label = process.argv[2] || 'run';
const out = `perf/${label}`; mkdirSync(out, { recursive: true });
const PORT = 4321, URL = `http://localhost:${PORT}/`;
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));

async function measure(name, ctxOpts, throttle) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext(ctxOpts);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    if (throttle) {
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    let bytes = 0, reqs = 0;
    cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; reqs++; });
    await page.addInitScript(() => {
      window.__lcp = 0;
      new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    const t0 = Date.now();
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForSelector('.home .btn, button', { timeout: 30000 });
    const ui = Date.now() - t0;
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
      return { fcp, lcp: window.__lcp, domContentLoaded: n.domContentLoadedEventEnd, load: n.loadEventEnd };
    });
    runs.push({ ...m, uiReadyMs: ui, transferKB: bytes / 1024, requests: reqs });
    if (i === 0) await page.screenshot({ path: `${out}/${name}-home.png` });
    if (i === 0) {
      const play = page.locator('button', { hasText: /play|start|launch/i }).first();
      if (await play.count()) { await play.click(); await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/${name}-question.png` }); }
    }
    await browser.close();
  }
  const med = k => runs.map(r => r[k]).sort((a, b) => a - b)[1];
  const r = Object.fromEntries(Object.keys(runs[0]).map(k => [k, Math.round(med(k) * 10) / 10]));
  console.log(name, r); return r;
}

const result = {
  mobileThrottled: await measure('mobile', { ...devices['iPhone 13'] }, true),
  desktop: await measure('desktop', { viewport: { width: 1440, height: 900 } }, false),
};
try {
  execFileSync('npx', ['lighthouse', URL, '--quiet', '--output=json', `--output-path=${out}/lighthouse.json`,
    '--chrome-flags=--headless=new', '--only-categories=performance,accessibility,best-practices,seo'],
    { env: { ...process.env, CHROME_PATH: chromium.executablePath() }, stdio: 'ignore', timeout: 180000 });
  const lh = JSON.parse(readFileSync(`${out}/lighthouse.json`, 'utf8'));
  result.lighthouse = Object.fromEntries(Object.entries(lh.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  result.lighthouse.LCP = lh.audits['largest-contentful-paint'].displayValue;
  result.lighthouse.TBT = lh.audits['total-blocking-time'].displayValue;
  result.lighthouse.FCP = lh.audits['first-contentful-paint'].displayValue;
  console.log('lighthouse', result.lighthouse);
} catch (e) { console.log('lighthouse failed:', e.message.slice(0, 200)); }
writeFileSync(`${out}/metrics.json`, JSON.stringify(result, null, 2));
srv.kill();
process.exit(0);
