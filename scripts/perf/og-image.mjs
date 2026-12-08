// Renders public/og.png (1200x630 link preview) from the real home scene.
// Usage: npm run build && npx vite preview --port 4322 & node scripts/perf/og-image.mjs  (then: sips -s format jpeg -s formatOptions 82 public/og.png --out public/og.jpg)
import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await p.goto(process.argv[2] || 'http://localhost:4322/'); await p.waitForTimeout(3000);
await p.addStyleTag({ content: `.hud, #play, .home .fine, .home .nav, .home .err { visibility: hidden !important; }
  .home .tag { font-size: 22px !important; } .home .title { transform: scale(1.25); }` });
await p.waitForTimeout(400);
await p.screenshot({ path: 'public/og.png' });
await b.close();
