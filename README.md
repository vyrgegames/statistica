# Statistica (working title)

A daily space-themed estimation game. Seven questions, 30 seconds each; the closer your guess, the farther your ship flies.

## Run locally

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test
npm run build
```

## Question bank

Questions live in `src/content/raw/*.json`. Editorial decisions (cuts and rewordings) are in `src/content/editorial.json`.
After editing either, rebuild the bank and the frozen daily schedule:

```bash
npx vite-node scripts/build-bank.ts
```

Daily challenges roll over at midnight Pacific time. All question facts are unverified drafts until checked against their sources.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Notices

Statistica is a free, independent, non-commercial game. It is not affiliated with, endorsed by, or connected to STATISTICA® software, TIBCO, Cloud Software Group, or any of their products; all trademarks belong to their respective owners. See also `THIRD_PARTY_NOTICES.md`.

## Marketing

Everything lives in `marketing/`. Settings are in one file: `marketing/config.json`.

| File | What it does |
|---|---|
| `MESSAGING.md` | Positioning, one-liner, audience and voice. Every post is built from it. |
| `PLAYBOOK.md` | What you do by hand: drafts, teacher email, Show HN, weekly routine, how to read the numbers. |
| `generate.mjs` | Writes ready-to-post content for the next N days to `marketing/queue/<date>.md` |
| `publish.mjs` | Posts today's auto items to Bluesky and Mastodon. Without credentials it only prints them (dry run). |
| `site-pages.mjs` | Runs during `npm run build`: answer pages for past days (`/day/N/`), `/feed.xml` (RSS), tracked links (`/go/<channel>/`), and the sitemap. |

```bash
npm run marketing                  # next 7 days of posts -> marketing/queue/
npm run marketing -- --days 14     # longer
npm run marketing:post -- --dry    # print what today's auto-post would say
```

**What runs on its own (GitHub Actions):**
- `deploy.yml` rebuilds every day at 00:10 Pacific, so yesterday's answer page, the feed and the sitemap go live. Today's answers are never published.
- `marketing.yml` runs at 7:30 Pacific: it generates today's posts and publishes them to Bluesky and Mastodon. It only posts once these repository secrets exist (repo → Settings → Secrets and variables → Actions):
  - `BLUESKY_HANDLE` (e.g. `playstatistica.bsky.social`) and `BLUESKY_APP_PASSWORD` (Bluesky → Settings → Privacy and security → App passwords)
  - `MASTODON_TOKEN` (your instance → Preferences → Development → New application, scope `write:statuses`) and optionally `MASTODON_INSTANCE` (default `https://mastodon.social`)
  - To try it safely: Actions → Daily marketing posts → Run workflow with "Dry run" ticked.
- To turn off a channel, set `autopost.bsky` or `autopost.mastodon` to `false` in `config.json`. To change the post wording, edit the `TEASE` and `REVEAL` lines in `generate.mjs`. To change the schedule, edit the `cron` lines in the two workflows (they're in UTC).

**Tracking:** share `https://playstatistica.com/go/<channel>/` links (channels are listed in `config.json`). Each one is its own page in Cloudflare Web Analytics, so filter by Path to see which channel brought visits.
