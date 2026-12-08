# Statistica: Growth and Monetization Research

*Written 2026-12-08. Live site: https://playstatistica.com*

**What it is.** A free daily estimation game. You get 7 questions a day (3 percentages, 4 big-number "how many / how far" estimates) with 30 s each. Each question scores 0-100: number guesses are scored by ratio, percentage guesses by absolute points off. The max is 700. Your score flies a 16-bit ship through 8 destinations, from Liftoff to Infinity (black hole), and a perfect run earns the gold "Bullseye" ship. Other details: synth audio, a mobile keypad, emoji-square share text, a reset at midnight Pacific, localStorage only with no accounts, GitHub Pages hosting, and Cloudflare Web Analytics. One student developer runs it with no budget.

**Baseline (last 7 days).** 27 visits: 18 US, 24 direct, 3 Google, 17 desktop / 10 mobile. That is effectively pre-launch. Nothing below assumes traction yet.

**Legend.** [V] means verified this session with a cited source. [U] means unverified or from memory. [A] means an assumption.

---

## 0. The name: decide before anything gets loud

"Statistica" is also the name of STATISTICA® analytics software, which belongs to Cloud Software Group. The README already carries a non-affiliation notice. The trademark risk grows with **commercial use** and **visibility**:

- **Ads, a paid tier, sponsorships, portal licensing, or paid ads that bid on "Statistica"** turn this into commercial use of a confusingly similar mark in an adjacent class (software). That makes a cease-and-desist more likely and more costly. [A, not legal advice]
- Every press hit, backlink, and SEO gain under the current name has to be migrated if you rename later. Renaming at 30 visits a week costs almost nothing. Renaming at 10k DAU costs real traffic.

**Recommendation.** Keep the name while the site is free and small. **Rename to Guesstronaut (or similar) before whichever comes first:** (a) any money, ads, or sponsor, (b) any paid promotion, (c) a planned big launch (Show HN, Product Hunt, a portal submission). Before committing, check the backup name on USPTO TESS, as a .com, and as social handles [U: availability not checked]. If you do rename, keep `playstatistica.com` as a 301 redirect.

---

## 1. Improving the site

### 1.1 Share link (the most important fix)
The share text in `src/main.ts` (around line 333) has the header, score, destination, and emoji squares, but **no URL**. Wordle-style growth depends on the result card carrying the link.
- Append `playstatistica.com` (or a short `/d/123` path) as the last line of the share text.
- Keep it short. A good shape is `Statistica #123 · 512/700 · Saturn` plus the squares and the URL.
- Optional: add a `?ref=share` query so Cloudflare analytics can count shared arrivals. It holds no personal data.

### 1.2 Retention
- **Streaks and stats screen.** Track current and best streak, games played, average score, a histogram by destination, and best per category (percent vs. number). All of it fits in localStorage.
- **"Next ship in 07:42:10" countdown** on the results screen. One already exists on home; repeat it after the game ends.
- **Export/import progress code.** A base64 blob in Settings, so people can move devices without accounts. This protects streaks, which is what people get angry about losing.
- **Archive (past days).** The frozen daily schedule already exists (see `scripts/build-bank.ts`), so you can expose `/archive/#N`. Archive plays don't count toward the streak. This also becomes a monetization lever (section 3).
- **Notifications.** Web Push needs a service worker and, on iOS, home-screen install. Cheaper path: a "Remind me" option that downloads an `.ics` calendar event repeating daily. A newsletter (section 2) is a further option.
- **Post-game hook.** After results, show the single closest and worst guess with a "fun fact" source link, which already exists as the `srcline`. That is the "I learned something" moment people screenshot.

### 1.3 Conversion (first visit to finishing the game)
- The first screen should show a 3-second rules strip ("7 questions · 30 s · closer = farther") and one big **Launch** button.
- Make the first question one of the easier ones.
- Audio off by default, or wait for the first tap, to avoid autoplay surprises. [A: check current behavior]
- Measure: Cloudflare Web Analytics shows page views only. Add cheap custom counters via `fetch('/beacon?e=finish')` to a free Cloudflare Worker, or simply compare `/` views with share-link arrivals. [A]

### 1.4 SEO and link previews
`index.html` has `og:title`, `og:description`, and `og:type`. Add:
- `og:image` / `twitter:image`: a 1200×630 PNG of the pixel ship over the destination strip. This is the biggest lift for Discord, iMessage, and Reddit previews.
- `twitter:card=summary_large_image`, `og:url`, `link rel=canonical`, and a `meta name=description` with the phrases "daily estimation game" and "a Wordle for numbers".
- `robots.txt` and `sitemap.xml` in `public/`.
- JSON-LD `WebApplication` or `VideoGame` structured data (name, url, `applicationCategory: Game`, `offers price 0`).
- A crawlable `/how-to-play` page and an `/about` page with real text. The game screen is JS-rendered, and Google needs plain text.
- Target queries: "daily estimation game", "wordle for numbers", "guess the number trivia daily", "fermi estimation game". These have low competition, but the volume is unknown. [U]

### 1.5 Accessibility
- `prefers-reduced-motion` is already respected (there is an `rm` toggle). Also add an **untimed mode** (no 30 s limit) for screen-reader and motor-impaired users, and keep it out of the leaderboard or streak if you care about fairness.
- Results should be readable as text: give the emoji grid an `aria-label` such as "Question 1 bullseye, question 2 close...".
- Check contrast on the HUD's colored text against WCAG AA 4.5:1.
- Keypad buttons need a hit target of at least 44 px. Keep the existing `tabindex=-1` heading focus pattern for screen changes.

---

## 2. Advertising (ranked by fit)

Audience: trivia and daily-puzzle players (the Wordle/Connections crowd), numbers and data nerds, math teachers, and space and pixel-art fans.

| Rank | Channel | Cost | Why it fits | Notes |
|---|---|---|---|---|
| 1 | **Reddit**: r/WebGames, r/InternetIsBeautiful, r/dailygames [U: existence/rules not verified], r/trivia, r/estimation-type subs, r/teachers (sparingly) | $0 | Daily browser games break out here. One post on WebGames anecdotally brought "many thousands" of players ([itch.io](https://itch.io/post/10451670)) [U] | Read each sidebar first. Self-promotion limits are often buried, and subs like r/Games use a ~10% self-promo ceiling ([r/Games FAQ mirror](https://axebps-redlib.hf.space/r/Games/wiki/faq), [gtstu guide](https://gtstu.com/promote-indie-game-reddit-without-ban/)). Post as a dev who answers comments. |
| 2 | **Hacker News Show HN** | $0 | HN loves small, clever browser games. [HN Arcade](https://andrewgy8.github.io/hnarcade/games/how-it-works) automatically lists Show HN games, which gives extra discovery | Show HN rules [U, from memory]: it must be something people can try right now, no signup, no landing page. Statistica qualifies. Post at ~8-10am ET on a weekday and stay in the thread. |
| 3 | **Share link plus friends/Discord** | $0 | Organic loop | Needs fix 1.1 first. |
| 4 | **TikTok / YouTube Shorts / Reels** | $0 | The "guess before the reveal" format works well | Screen-record one question: "How many golf balls fit in a 747? I said 2 million..." then the reveal and the ship flight. Daily series: "Can I reach Infinity today? Day 12." |
| 5 | **Teachers** (Twitter/Bluesky #MTBoS, Facebook math-teacher groups) | $0 | [Estimation180](https://estimation180.com/) proves teachers want daily estimation. It is free with paid toolkits ([FAQ](https://estimation180.com/faqs/)) [V] | Pitch: "a 5-minute bell ringer, no logins, works on Chromebooks." |
| 6 | **Product Hunt** | $0 | One-day spike, but the audience is developers and makers rather than puzzle players | Do it after the rename and the OG image. [U: current PH policies not checked] |
| 7 | **itch.io HTML5 page** | $0 | Small but permanent discovery, plus the jam ecosystem | Embed or link out to the canonical site. |
| 8 | **Daily-game directories/newsletters** (puzzle roundup sites, "Wordle alternatives" lists) | $0 | Lists drive long-tail traffic | Email the curators with a one-line pitch and a GIF. [U: specific lists not researched] |
| 9 | **Paid social/search** | $50-200 | Last. Low ROI for a free web game with no monetization | Trademark caution: **never** bid on "Statistica". |

**Budget tiers**
- **$0 (recommended now):** Ship 1.1 and 1.4. Post on Reddit, one sub a week, with different angles. Do Show HN once. Post Shorts 3× a week for a month.
- **$50:** Use Reddit Ads on r/trivia/r/WebGames-type interest audiences, or boost the best-performing Short. The goal is learning which hook converts, not growth. [U: CPCs not researched]
- **$200:** Rename first. Then split $100 on Reddit/Meta for the winning creative and $100 to sponsor a small puzzle or teacher newsletter (one placement).

**Hook examples**
- Reddit title: "I made a daily estimation game where your guesses fly a pixel spaceship. 7 questions, 30 s each, no signup."
- Show HN: "Show HN: Statistica, a daily estimation game (Wordle for numbers)." First comment: how the scoring works (log ratio vs. absolute points), the stack, and the question sourcing.
- Short: "Guess: what % of Earth's water is fresh? ...3%? Let's see how far that gets my ship."
- Teacher post: "Free daily estimation warm-up for grades 6-12. No accounts, 5 minutes, scores go to space."

---

## 3. Monetization

### 3.1 Comparables
- **Wordle**: free with no ads, went viral, and was sold to the NYT for "low seven figures" in Jan 2022 ([NiemanLab](https://www.niemanlab.org/2022/01/the-new-york-times-buys-wordle-for-a-price-in-the-low-seven-figures/), [NPR](https://www.npr.org/2022/01/31/1077089945/nyt-wordle)) [V]. The lesson: virality came from the share grid, not from monetization.
- **Globle / Worldle / Framed / Costcodle**: mostly ad-supported or tip-jar daily games [U: individual business models not verified this session].
- **Estimation180**: free daily content, revenue from paid classroom toolkits ([FAQ](https://estimation180.com/faqs/)) [V]. This is the most relevant model for a classroom edition.

### 3.2 Options

| Option | Pros | Cons | Fit |
|---|---|---|---|
| **Display ads (AdSense etc.)** | Passive | One page per day means few impressions. Hurts the clean feel. Needs a cookie banner in the EU. **Commercial use raises the trademark risk** | Low until 10k+ DAU |
| **EthicalAds / Carbon** | Privacy-friendly | EthicalAds targets **developer** sites with 50k+ monthly pageviews ([publisher page](https://www.ethicalads.io/publishers/)) [V]. Carbon is also dev/design-focused [U]. A trivia game likely won't qualify | Very low |
| **Tips (Ko-fi / Buy Me a Coffee)** | Zero friction, no accounts, fits a "free indie" image | Small sums. Platform fees [U: check current %] | **High now** |
| **One-time "Archive / Unlimited" unlock** (~$4-5) | Matches localStorage (license-key unlock). Players get something real | Needs payment (Stripe/Lemon Squeezy/Gumroad) and a key check. Determined users can bypass client-side checks | Medium, at 5k+ DAU |
| **Subscription** | Recurring | Needs accounts and a backend. Hard to justify for 7 questions a day | Low |
| **Freemium** (custom packs, untimed practice) | Upsell without paywalling the daily | Needs a content pipeline | Medium later |
| **Patreon** | Community, early-question previews | Needs an audience first | Low-medium |
| **Affiliate** (books on Fermi estimation, etc.) | Easy | Tiny conversion. Off-brand | Low |
| **Sponsored daily packs** ("Today's questions brought to you by [museum/data org]") | Fits perfectly. Questions can be on-topic and cited | Needs reach (~5k+ DAU) and sales effort. **Raises trademark exposure** | Medium-high later |
| **Portal licensing (Poki / CrazyGames)** | Huge audiences. Poki splits ad revenue 50/50 for Poki-sourced players and also offers flat-fee licenses ([Poki SDK](https://sdk.poki.com/)) [V]. CrazyGames requires a Basic Launch (7-21 days, 500+ plays, no monetization) before a Full Launch with an SDK ad share ([docs](https://docs.crazygames.com/resources/basic-launch-metrics/)) [V]. The CrazyGames split is unpublished; 60% is cited by a third party [U] | A daily 7-question format is short-session, while portals reward replayable sessions. Needs an **endless/practice mode**. **The name must change first** | Medium, as a side channel |
| **Classroom edition** (teacher dashboard, custom question sets, no timer, printable) | Clear willingness to pay (Estimation180 sells toolkits). Fits the content | Student privacy (COPPA/FERPA) if you collect anything. Sales cycle | **High long-term bet** |

### 3.3 Rough revenue math

All numbers here are assumptions [A], not benchmarks. One session per DAU per day, about 30 sessions per DAU per month. Display RPM is $2-5 per 1,000 sessions for mostly-US casual traffic [U: no verified RPM source was found for game sites]. Tips come from 0.3% of monthly actives at $5 each, with monthly actives taken as about 2× DAU. Archive unlock is bought by 1.5% of DAU at $4, once, so the figure is a one-time launch amount, then it trickles. Sponsorship is $0.50-2 CPM-equivalent on a daily pack, sold for a few weeks a month. The classroom edition assumes 1 paying teacher per 1,000 DAU at $30/yr.

| per month | 1k DAU | 10k DAU | 100k DAU |
|---|---|---|---|
| Display ads | $60-150 | $600-1.5k | $6k-15k |
| Tips | ~$30 | ~$300 | ~$3k |
| Archive unlock (one-time wave) | ~$60 | ~$600 | ~$6k |
| Sponsored packs | ~$0 (unsellable) | $300-1k | $3k-10k |
| Classroom ($30/yr, 1 teacher per 1k DAU) | ~$3 | ~$25 | ~$250 |

The classroom row is a deliberately pessimistic placeholder. The real upside is a district or school license, which this model doesn't capture.

**Recommendation.** At today's scale, monetization is irrelevant. Spend effort on growth.
1. Add a **Ko-fi tip link** now. Tips carry the smallest trademark risk because they are not selling a product under the name. Still, consider waiting until after the rename. [A]
2. **Rename before** any ads, sponsors, unlocks, or portals.
3. At ~5k DAU, add the **Archive unlock** and pitch **sponsored packs**.
4. Explore the **classroom edition** in parallel once teachers start using the game unprompted.
5. Skip ad networks until 10k+ DAU, if ever.

---

## 4. Prioritized action list

**Quick wins (this week, free)**
1. Add the URL to the share text (`main.ts` ~L333).
2. Add an OG image, twitter card, canonical, meta description, robots.txt, sitemap.xml, and JSON-LD.
3. Build a streak and stats screen, plus the post-game countdown.
4. Add an `aria-label` on the emoji grid and an untimed mode toggle.
5. Write the `/how-to-play` page with real text.
6. Decide the rename trigger and check Guesstronaut availability (USPTO, domain, handles).

**Next (2-6 weeks)**
7. Make one Reddit post a week (r/WebGames first) and one Show HN, with the dev staying in the threads.
8. Run a Shorts/TikTok series of 3 posts a week for 4 weeks. Track which hook brings `?ref` traffic.
9. Ship the archive using the frozen schedule, plus export/import progress.
10. Do targeted teacher outreach with a classroom one-pager.

**Bigger bets (after traction)**
11. Rename, then launch on Product Hunt and itch.io.
12. Add an endless/practice mode, then a CrazyGames Basic Launch and a Poki submission.
13. Sell a sponsored daily pack and the Archive unlock.
14. Build a classroom edition: teacher-made sets, a join code, no student PII.

**Top recommendation per area**
- **Site:** Put the link in the share text and add an OG image. Without them, every share is a dead end.
- **Advertising:** Free Reddit (r/WebGames) and Show HN posts, with the dev answering every comment. No paid spend yet.
- **Monetization:** None yet except an optional tip jar. Rename before any revenue, then lead with sponsored packs and a classroom edition.

---

### Unverified / to check before acting
- Exact rules for r/WebGames, r/InternetIsBeautiful, and whether r/dailygames exists and allows self-promotion (not found in search).
- Official Show HN guidelines (news.ycombinator.com/showhn.html), from memory only.
- AdSense/game-site RPMs, Carbon Ads acceptance criteria, Ko-fi/BMC/Patreon fee levels, Product Hunt policies.
- The CrazyGames revenue split percentage. Current Poki terms may vary by deal.
- Business models of Globle, Worldle, Framed, Costcodle, and Connections.
- Search volume for the target keywords.
