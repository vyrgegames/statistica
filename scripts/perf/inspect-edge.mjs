// Screenshot the region under the home title with and without the page UI, to see which layer draws an edge.
import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(process.argv[2] || 'http://localhost:4322/'); await p.waitForTimeout(2500);
const clip = { x: 300, y: 520, width: 840, height: 220 };
await p.screenshot({ path: 'perf/edge-ui.png', clip });
await p.addStyleTag({ content: '#app{visibility:hidden}' }); await p.waitForTimeout(300);
await p.screenshot({ path: 'perf/edge-canvas.png', clip });
await b.close();
