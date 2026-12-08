// Screenshots of home, How to Play, a question and a reveal at phone and desktop size.
// Usage: node scripts/perf/shots.mjs <outdir> [url]   (serve dist/ first, e.g. npx vite preview --port 4322)
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'perf/shots', url = process.argv[3] || 'http://localhost:4322/';
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
for (const [name, opts] of [['mobile', devices['iPhone 13']], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
  const ctx = await b.newContext(opts); const p = await ctx.newPage();
  await p.goto(url); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/${name}-home.png` });
  await p.click('[data-go="how"]'); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/${name}-how.png` });
  await p.goto(url); await p.waitForTimeout(1200); await p.click('#play'); await p.waitForTimeout(2000);
  await p.screenshot({ path: `${out}/${name}-question.png` });
  if (name === 'desktop') await p.fill('#g', '50'); else for (const k of ['5', '0']) await p.click(`.keypad [data-k="${k}"]`).catch(() => {});
  await p.keyboard.press('Enter').catch(() => {}); await p.click('#lock').catch(() => {});
  await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/${name}-reveal.png` });
  await ctx.close();
}
await b.close();
