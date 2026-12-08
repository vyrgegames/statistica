# Free Distribution Channels for Statistica (2025-2026)

Researched 2026-12-08. Labels: [FACT] verified on the cited page; [SECONDARY] a third-party report; [ESTIMATE]; [OPINION].
**Main limitation:** Reddit blocked every automated fetch (reddit.com JSON, old.reddit, redlib mirrors). This session could **not** verify any subreddit rules. Check each sidebar by hand before posting.

## 1. Reddit (r/WebGames, r/InternetIsBeautiful, r/dailygames, r/puzzles, r/trivia, r/IndieGaming, r/playmygame, r/SideProject)

### Takeaway
Reddit is probably the highest-upside free channel for a no-signup web game, but none of the rules could be verified here. Read each subreddit's sidebar and rules before posting.

### Cited Findings
- [FACT] The r/WebGames wiki describes itself as "an ever updating page that aims to contain all information regarding /r/WebGames". It also has a separate rules section for owners of mass web-game hosting sites. The search snippet did not show a self-promotion rule for individual developers — [r/WebGames wiki mirror](https://axebps-redlib.hf.space/r/WebGames/wiki/index)
- [SECONDARY] One developer posted their game on r/webgames a month after making it. It "got picked up and snowballed", but they gave no numbers — [itch.io post](https://itch.io/post/12892111) (anecdote, page not opened)
- [SECONDARY] A web game reached the front page of r/webdev and got 156K views in 48 hours. The developer reported lower engagement — [dev.to](https://dev.to/raxxostudios/how-i-built-a-viral-web-game-that-got-156k-views-bgd)
- [SECONDARY] Other developers say Reddit traffic was "very unengaged", and one had to pull a link because their hosting could not handle the load — itch.io threads, e.g. [itch.io](https://itch.io/t/304408/promoting-games-cheaply-what-worked-for-me)
- [SECONDARY] Some subreddits cap self-promotion at about 10% of a user's post history. Others ban it outright (for example, r/rpg_gamers Rule 2) — [MakeUseOf](https://www.makeuseof.com/tag/reddiquette-reddit-behavior/), [r/rpg_gamers mirror](https://lr.sudovanilla.org/r/rpg_gamers/comments/q3gtoj/updates_to_the_rules/hfrtv2m/?context=3)
- [SECONDARY] An older Gamasutra/GameDeveloper analysis looks at the value of a Reddit front-page post — [GameDeveloper](https://gamedeveloper.com/business/how-a-front-page-reddit-post-affected-the-sales-of-an-indie-game-)

### Inferences
- [OPINION] Suggested order: r/WebGames first (it fits the format best), then r/playmygame and r/SideProject (built for self-promotion, but smaller and less engaged), then r/InternetIsBeautiful. Note that I believe r/InternetIsBeautiful has historically discouraged or removed games, but I could not verify this. Post to r/puzzles or r/trivia only if the sidebar allows it.
- [ESTIMATE] A typical r/WebGames post probably brings tens to a few hundred visitors. A top post could bring thousands. I found no measured data.
- Comment in the threads and use an aged account. Make sure the static host can handle spikes; a CDN host like Netlify, Vercel or Cloudflare Pages is fine.

### Gaps
- Verbatim rules, flair and ratios for all 8 subreddits are unverified because Reddit blocked access. I did not confirm whether r/dailygames exists.
- I found no public traffic numbers for a front-page r/WebGames post.

## 2. Hacker News (Show HN)

### Takeaway
Statistica qualifies for Show HN: it is playable, needs no signup, and was built by its author. A close comparable, a Wordle-style Fermi estimation game, got 35 points and about 42 comments, mostly useful feedback.

### Cited Findings
- [FACT] Show HN is for things people can run or try. Reading material, signup pages and landing pages do not qualify. Avoid "signups or emails". Post only when the project is ready to try (early-stage work is OK). The project must be non-trivial and you must be available to discuss it. The title must start with "Show HN". Do not ask friends to upvote — [HN Show HN guidelines](https://news.ycombinator.com/showhn.html)
- [FACT] "Show HN: Wordle-style game for Fermi questions" got 35 points and about 42 comments roughly a year ago. Feedback covered bisection exploits, locale bugs with decimal and thousands separators, scientific-notation input, a ±20% tolerance debate, confusing arrows, and requests for a share feature — [hn.svelte.dev mirror](https://hn.svelte.dev/item/44769338)
- [SECONDARY] "Show HN: Wonderhop", a daily crowd-guess game, was also posted, but I found no points data — [mirror](https://cornfordandcross.com/?p=30675)

### Inferences
- [ESTIMATE] A 30-50 point Show HN probably brings a few hundred to low thousands of visitors in one day. The front page could bring 5-20K. This is unverified.
- Fix the exact issues raised on the Fermi thread before posting: locale number parsing, "8e9" input, and guess feedback that discourages bisection.
- The trademark-risk name could draw comments. [OPINION] Rename before HN or Product Hunt if a rename is likely.

### Gaps
- I found no official HN traffic statistics.

## 3. Product Hunt

### Takeaway
Any personal account can post (new accounts need posting access). Several daily estimation games have launched there, which means there is direct competition.

### Cited Findings
- [FACT] You need a personal account; company accounts cannot post. New accounts need posting access. A hunter is not required, and self-posting is recommended. Unready launches can be saved as drafts — [PH help](https://help.producthunt.com/en/articles/479557-how-to-post-a-product)
- [FACT] Existing PH listings of daily estimation games: Give or Take ([PH](https://www.producthunt.com/p/give-or-take-a-daily-estimation-game/give-or-take-a-daily-estimation-game)), Ballpark ([PH](https://www.producthunt.com/products/ballpark-the-daily-estimation-game)), Moonshot ([PH](https://www.producthunt.com/products/moonshot-16)), and Daily Guesser ([PH](https://www.producthunt.com/products/daily-guesser/makers))

### Inferences
- [OPINION] Games rarely win on PH, and featuring is selective. Expect a modest one-day bump, but the listing is a durable backlink.

### Gaps
- I did not verify the current featuring criteria or whether games are deprioritized ([Launch Guide](https://help.producthunt.com/en/collections/19793093-launch-guide) not fetched). I found no vote or traffic numbers for the comparable games.

## 4. Game portals: itch.io, Newgrounds, CrazyGames, Poki

### Takeaway
itch.io is easy and free: upload a ZIP of the static site. CrazyGames' "Basic Launch" accepts non-monetized games without its SDK. Poki prefers 5-year web exclusivity, which conflicts with keeping playstatistica.com, so skip it.

### Cited Findings
- [FACT] itch.io HTML5: upload a ZIP with index.html. Limits are 1,000 files, a 240-character path, 500 MB total and 200 MB per file. Paths must be relative (a leading "/" fails) and external resources must use HTTPS. HTML5 games can only take donations. The docs do not describe embedding an external URL instead of uploading — [itch.io docs](https://itch.io/docs/creators/html5)
- [FACT] CrazyGames Basic Launch: the SDK is optional, there is no monetization, external ads are banned, no external login is allowed, and the game must pass basic visual QA and meet PEGI 12. Full Launch requires the SDK, SDK-only ads, and CrazyGames account integration. The page does not mention exclusivity — [CrazyGames requirements](https://docs.crazygames.com/requirements/intro/)
- [FACT] Poki prefers "Web Exclusive" deals, 5 years by default. It also offers non-exclusive one-time license fees. Every game gets human review and needs the SDK — [Poki deals](https://sdk.poki.com/deals), [Poki requirements](https://sdk.poki.com/requirements)

### Inferences
- Statistica uses date-seeded daily puzzles and local state. Check that it works inside an iframe on another origin (localStorage partitioning, relative paths).
- [OPINION] Portal audiences favor action and casual games. A daily estimation game is likely to get low engagement there, though itch.io adds a free backlink and page. Newgrounds was not researched.

### Gaps
- Newgrounds rules were not fetched. I found no traffic data for itch.io HTML5 discovery.

## 5. Daily-game directories and aggregators

### Takeaway
Several directories exist and some accept submissions. These are low-effort listings with long-tail value.

### Cited Findings
- [SECONDARY] Playlin accepts submissions of browser daily games, reviewed for quality, originality and a daily cadence — [Playlin guide](https://playlin-site-production.pages.dev/guide-to-daily-games)
- [SECONDARY] The Word Finder's daily games library lists over 500 games and invites developers to submit — [TheWordFinder](https://www.thewordfinder.com/blog/?p=1761)
- [SECONDARY] DailyGameList is a curated directory of free daily browser puzzles. I found no submission path — [HuntScreens](https://huntscreens.com/products/dailygamelist)
- [SECONDARY] The "dles" GitHub list is a community catalog of daily games (a pull request is likely the way in; unverified) — [GitHub qubit10/dles](https://github.com/qubit10/dles)
- [SECONDARY] AlternativeTo's crowdsourced Wordle-alternatives list — [AlternativeTo](https://alternativeto.net/software/wordle-game/)
- [SECONDARY] Editorial lists of Wordle-likes appear at [PC Gamer](https://www.pcgamer.com/best-games-like-wordle) and [Den of Geek](https://www.denofgeek.com/games/best-daily-games-wordle-clones-spin-offs). These are pitch targets, not submission forms.

### Gaps
- I did not check Puzzmo, since it is a curated first-party platform with no open submissions as far as I know (unverified).

## 6. SEO and structured data

### Takeaway
Use WebApplication schema with applicationCategory "GameApplication" and offers.price 0. Rich results also need a rating or review, which Statistica lacks, so expect no rich snippet.

### Cited Findings
- [FACT] Google supports SoftwareApplication, WebApplication and MobileApplication. Required fields are name, offers.price (0 for free), and aggregateRating or review. Recommended fields are applicationCategory (e.g. GameApplication) and operatingSystem. VideoGame works only combined with another type, e.g. ["VideoGame","WebApplication"]. Validate with the Rich Results Test, and rich results are not guaranteed — [Google Search Central](https://developers.google.com/search/docs/appearance/structured-data/software-app)
- [SECONDARY] Competing pages for "daily estimation game" already exist (Give or Take, Ballpark, Moonshot on PH), so the term is in use — see the PH links above

### Inferences
- [OPINION] Do not fake ratings. Add the schema anyway so the page is described correctly. Set up Search Console with a domain property and DNS TXT record, then submit the sitemap.
- [ESTIMATE] Search volume for "estimation game" is likely small. Backlinks from directories, HN and PH matter more than on-page SEO at 27 visits per week.

### Gaps
- I did not fetch keyword volume data or the Search Console setup docs.

## 7. Short-form video and teacher channels

### Takeaway
I could not gather evidence this session. Treat this as an untested hypothesis.

### Cited Findings
- [SECONDARY] A web game reaching 156K views came from Reddit, not video — [dev.to](https://dev.to/raxxostudios/how-i-built-a-viral-web-game-that-got-156k-views-bgd)

### Inferences
- [OPINION] Estimation180 and math-teacher communities (r/matheducation, teacher Twitter/Bluesky, the Desmos community) fit naturally. A "class mode" or printable daily question could help reach them.

### Gaps
- I found no data on TikTok or YouTube Shorts driving traffic to web games, and no verified contact routes for Estimation180 or Desmos.

## Ranked shortlist (opinion, given $0 and 27 visits/week)
1. Show HN (rules verified; fix locale and number-input issues first)
2. r/WebGames, then r/playmygame and r/SideProject (verify rules by hand)
3. Directories: Playlin, TheWordFinder, dles GitHub, AlternativeTo
4. itch.io HTML5 upload (backlink; test the iframe)
5. Product Hunt (after any rename)
6. CrazyGames Basic Launch (optional); skip Poki (exclusivity)
7. Schema and Search Console (hygiene, slow payoff)
8. Teachers and short video (experiment)
