# Load speed and design pass (Dec 8, 2026)

Re-run any time: `npm run build && npm run perf -- <label>` → writes `perf/<label>/metrics.json`,
screenshots and a Lighthouse report. `node scripts/perf/shots.mjs <dir>` (with `npx vite preview --port 4322`
running) screenshots home, How to Play, a question and a reveal at phone and desktop size.
`scripts/perf/frames.mjs` and `scripts/perf/bodytime.mjs` print frame cost and long tasks.

Test setup: production build served locally; "phone" = iPhone 13 profile, slow 4G (1.6 Mbps, 150 ms), 4x slower CPU;
median of 3 loads. Lighthouse = mobile defaults, one run (its score varied 53–72 between runs on the same build,
so treat it as a range).

| Metric | Before | After |
|---|---|---|
| Lighthouse performance (mobile) | 25 | 72 (53–72 across runs) |
| Lighthouse Total Blocking Time | 12,470 ms | 1,730 ms |
| Lighthouse LCP | 9.8 s | 2.2 s |
| Lighthouse FCP | 7.7 s | 0.8 s |
| Phone: buttons usable (UI ready) | 3.9 s | 2.1 s |
| Phone: first paint / LCP | 1.63 s / 1.78 s | 1.36 s / 1.46 s |
| Phone: animation frames in 5 s (headless, 3x screen) | 98 | 255 |
| Desktop: UI ready | 0.49 s | 0.49 s (unchanged, already fast) |
| Page weight / requests | 119 KB / 7 | 119 KB / 7 |

Accessibility 100, Best practices 96, SEO 91 before and after.

## What was slow
Not the download (119 KB). The main thread: the space scene redrew a full 3x-resolution canvas
(1170×2892 px on an iPhone 13) every frame, the planet glow used a full-size canvas blur, and all
nearby scene layers were painted in one block.

## Fixes (src/game/scene.ts)
1. Canvas resolution capped at 2x. Phones draw 1 art pixel per CSS pixel, so 3x added no detail, only 2.25x the pixels.
2. Planet glow blurs a quarter-size copy and scales it up (16x fewer pixels to blur; same soft look).
3. Background layers warm one per idle slot, current scene first, instead of all at once.

## Not verified
- Real-device numbers: Cloudflare Web Analytics (real visitors, P75) showed LCP 3.4 s before; check it again in a week.
- Headless Chrome draws canvas without a GPU, so its per-frame cost overstates a real phone's.

Screenshots: `perf/before/*.png`, `perf/after/*.png` (home, question), `perf/polish2/*.png` (all screens).
