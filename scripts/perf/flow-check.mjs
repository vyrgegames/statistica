// Clicks through practice mode and settings on a phone profile; saves screenshots to perf/flow/.
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('perf/flow', { recursive: true });
const b = await chromium.launch(); const ctx = await b.newContext(devices['iPhone 13']); const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(process.argv[2] || 'http://localhost:4322/'); await p.waitForTimeout(2000);
await p.screenshot({ path: 'perf/flow/home.png' });
await p.getByText(/practice past days/i).click(); await p.waitForTimeout(800); await p.screenshot({ path: 'perf/flow/practice-list.png' });
await p.locator('button', { hasText: '#00' }).first().click(); await p.waitForTimeout(1500);
for (const k of ['8', '000']) await p.locator(`.keypad button`, { hasText: new RegExp(`^${k}$`) }).first().click().catch(() => errs.push('no key ' + k));
await p.screenshot({ path: 'perf/flow/practice-question.png' });
const before = await p.evaluate(() => Object.keys(localStorage).sort().join(','));
await p.locator('#lock').click().catch(() => {}); await p.waitForTimeout(3000); await p.screenshot({ path: 'perf/flow/practice-reveal.png' });
const after = await p.evaluate(() => Object.keys(localStorage).sort().join(','));
await p.goto(process.argv[2] || 'http://localhost:4322/'); await p.waitForTimeout(1200);
await p.click('[data-go="settings"]'); await p.waitForTimeout(600); await p.screenshot({ path: 'perf/flow/settings.png' });
console.log(JSON.stringify({ errs, storageUnchanged: before === after, before, after }));
await b.close();
