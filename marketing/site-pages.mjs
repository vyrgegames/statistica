// Runs after `vite build`: writes past-day answer pages, an RSS feed, tracked /go/ links and the sitemap into dist/.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONFIG, todayISO, ordinalFor, dateFor, questions, answerText, esc, pad, safeAnswerDays } from './lib.mjs';

const DIST = join(ROOT, 'dist');
if (!existsSync(DIST)) { console.error('dist/ missing: run vite build first'); process.exit(1) }
const S = CONFIG.site;
const today = ordinalFor(process.env.MARKETING_TODAY || todayISO());
const BEACON = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "7a0c801fc53e4ac7868251c52020cd68"}'></script>`;
const write = (rel, body) => { const p = join(DIST, rel); mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, body) };
const pretty = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const CSS = `body{margin:0;background:#05060f;color:#e8ecff;font:17px/1.55 Inter,system-ui,sans-serif}main{max-width:720px;margin:0 auto;padding:32px 20px 64px}
a{color:#8fd3ff}h1{font-size:30px;line-height:1.2;margin:.2em 0}.k{color:#8a93c4;font-size:14px;letter-spacing:.08em;text-transform:uppercase}
ol{padding-left:1.3em}li{margin:0 0 22px}.a{display:block;font-size:22px;font-weight:800;color:#ffd166}.s{font-size:14px;color:#8a93c4}
.cta{display:inline-block;margin:8px 0 28px;padding:14px 22px;border-radius:12px;background:#ffd166;color:#05060f;font-weight:800;text-decoration:none}nav a{margin-right:14px}`;

// Only days that are fully closed and never repeat (see safeAnswerDays), newest first.
const past = safeAnswerDays(today);
if (!past.length && today > 2) console.warn(`WARNING site-pages: the question schedule has run out (day #${today}); answer pages are withheld so repeats aren't spoiled. Add questions (README, Question bank).`);

for (const n of past) {
  const iso = dateFor(n), qs = questions(n);
  const title = `Statistica #${pad(n)} answers · ${pretty(iso)}`;
  const desc = `All 7 answers for Statistica #${pad(n)}: ${qs[0].prompt}`;
  const items = qs.map(q => `<li>${esc(q.prompt)}<span class="a">${esc(answerText(q))}</span>${q.source?.url ? `<span class="s">Source: <a href="${esc(q.source.url)}" rel="noopener">${esc(q.source.publisher)}</a></span>` : ''}</li>`).join('\n');
  write(`day/${n}/index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${S}/day/${n}/">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${S}/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="Statistica daily answers" href="${S}/feed.xml"><link rel="icon" href="/favicon.svg"><style>${CSS}</style></head><body><main>
<p class="k">Daily estimation game · ${pretty(iso)}</p><h1>Statistica #${pad(n)}: the answers</h1>
<p>Want to try these first? <a href="/?practice">Replay #${pad(n)} in practice mode</a> (no effect on your streak).</p>
<a class="cta" href="/">Play today's 7 questions →</a>
<ol>${items}</ol>
<nav>${n > 1 ? `<a href="/day/${n - 1}/">← #${pad(n - 1)}</a>` : ''}${n < past[0] ? `<a href="/day/${n + 1}/">#${pad(n + 1)} →</a>` : ''}<a href="/day/">All days</a></nav>
</main>${BEACON}</body></html>`);
}

write('day/index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Statistica answers archive</title><meta name="description" content="Answers and sources for every past Statistica daily estimation game."><link rel="canonical" href="${S}/day/"><style>${CSS}</style></head><body><main>
<p class="k">Archive</p><h1>Every past Statistica, with answers</h1><a class="cta" href="/">Play today's game →</a>
<ol reversed>${past.map(n => `<li><a href="/day/${n}/">#${pad(n)} · ${pretty(dateFor(n))}</a></li>`).join('')}</ol></main>${BEACON}</body></html>`);

// RSS: the 30 most recent finished days.
const rss = past.slice(0, 30).map(n => {
  const qs = questions(n), iso = dateFor(n);
  const body = qs.map(q => `<p>${esc(q.prompt)}<br><b>${esc(answerText(q))}</b></p>`).join('');
  return `<item><title>Statistica #${pad(n)} answers</title><link>${S}/day/${n}/</link><guid>${S}/day/${n}/</guid><pubDate>${new Date(Date.parse(iso) + 86400000 + 8 * 3600000).toUTCString()}</pubDate><description>${esc(body)}</description></item>`;
}).join('');
write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Statistica daily answers</title><link>${S}/</link><description>Yesterday's 7 estimation questions, answered and sourced.</description>${rss}</channel></rss>`);

// Tracked links: each /go/<channel>/ is a real page Cloudflare counts, then it forwards to the game.
for (const ch of Object.keys(CONFIG.channels)) {
  write(`go/${ch}/index.html`, `<!doctype html><html><head><meta charset="utf-8"><title>Statistica</title><meta name="robots" content="noindex">
<meta property="og:title" content="Statistica · How far can your knowledge take you?"><meta property="og:description" content="A daily space-themed estimation game. Seven questions. One ship."><meta property="og:image" content="${S}/og.jpg"><meta name="twitter:card" content="summary_large_image">
<noscript><meta http-equiv="refresh" content="0;url=/?ref=${ch}"></noscript></head><body style="background:#05060f">${BEACON}
<script>setTimeout(function(){location.replace('/?ref=${ch}'+location.hash)},700)</script></body></html>`);
}

write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${S}/</loc><changefreq>daily</changefreq></url><url><loc>${S}/day/</loc><changefreq>daily</changefreq></url>${past.map(n => `<url><loc>${S}/day/${n}/</loc><lastmod>${dateFor(n + 1)}</lastmod></url>`).join('')}</urlset>`);

console.log(`site-pages: today #${today}; wrote ${past.length} answer pages, feed.xml (${Math.min(30, past.length)} items), ${Object.keys(CONFIG.channels).length} /go/ links, sitemap`);
