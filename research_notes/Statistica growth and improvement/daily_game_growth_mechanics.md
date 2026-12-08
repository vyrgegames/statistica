# Daily Browser Game Growth and Retention Mechanics (for Statistica)

Labels: [FACT] = reported/verified by a named source; [EST] = estimate or third-party tracker; [OPINION] = commentary/judgment; [INFERENCE] = my reasoning.
Research date: 2026-12-08. Constraint note: ~13 tool calls; several sub-questions (PWA, push reminders, Costcodle) got no reliable sources — see Gaps.

## 1. Wordle's growth: share grid, one-per-day scarcity, timeline, numbers

### Takeaway
Wordle went from ~90 daily players (1 Nov 2021) to ~300,000 (2 Jan 2022) and 2M+ a week later, with the spike starting in December 2021 right after the copy-paste emoji grid shipped. Wardle credits the one-puzzle-per-day limit for creating the social conversation. The grid was copied from what players were already doing, and notably it had no URL.

### Cited Findings
- [FACT] Players: ~90 on 1 Nov 2021 -> 300,000 on 2 Jan 2022 -> 2M+ about a week later — [TechCrunch/NYT growth report](https://techcrunch.com/2022/05/04/wordle-new-york-times-user-growth); [Wikipedia: Josh Wardle](https://wikipedia.com/wiki/Josh_Wardle)
- [FACT, figure differs] RNZ (8 Jan 2022) put regular players at ~440,000 — [RNZ](https://www.rnz.co.nz/national/programmes/the-weekend/audio/2018826546/josh-wardle-the-power-of-wordle). Sources disagree on exact counts by date; [EST] "almost 3 million daily" — [UQ Contact](https://stories.uq.edu.au/contact-magazine/2022/word-on-wordle/index.html)
- [FACT] The emoji grid came from a New Zealand player who typed emoji results by hand on Twitter; Wardle built it into the game in December 2021, after which it spread on Twitter — [Wikipedia: Wordle](https://wikipedia.com/wiki/Wordle); [Game Developer GDC 2022 recap](https://www.gamedeveloper.com/marketing/josh-wardle-reflects-on-the-the-unconventional-road-to-wordle-s-success)
- [FACT] Wardle deliberately left the URL out of the share text. He thought it would look bad and didn't want to be pushy — [Game Developer](https://www.gamedeveloper.com/marketing/josh-wardle-reflects-on-the-the-unconventional-road-to-wordle-s-success)
- [FACT] An early prototype had unlimited play. The once-a-day limit (inspired by NYT Crossword/Spelling Bee; "three minutes of your time a day") was added in 2021, and Wardle says it unintentionally created the social element — [Game Developer](https://www.gamedeveloper.com/marketing/josh-wardle-reflects-on-the-the-unconventional-road-to-wordle-s-success)
- [FACT] NYT bought it for "low seven figures" (Jan 2022), and it brought "tens of millions" of new users to NYT — [AOL](https://www.aol.com/news/wordle-brought-tens-millions-users-150000203.html); [Fortune Dec 2026](https://fortune.com/2026/12/06/krillion-wordle-daily-brain-games/)
- [FACT] NYT Games 2024: 11.1B total plays; Wordle 5.3B, Connections 3.3B, Strands 1.3B — [AOL/TODAY](https://www.aol.com/exclusive-wordle-puzzle-ended-5-013624721.html). 2025: 11.2B+ puzzles solved, Connections 1.6B solves (different metric) — [NBC New York](https://www.nbcnewyork.com/entertainment/entertainment-news/hardest-wordle-connections-games-2025/6436464/)
- [FACT] NYT says subscribers who both play games and read news in a week show the strongest long-term retention of any behavior it tracks — [Fortune](https://fortune.com/2026/12/06/krillion-wordle-daily-brain-games/)

### Inferences
- The grid was spoiler-free and showed the shape of a result, which made people curious without giving the answer away. Statistica's share text should also show the shape of the result (per-question accuracy tiles) without revealing answers.
- Wordle spread without a URL because its name was easy to search. Statistica is unknown, so keeping the link is right. Wardle's no-URL choice depended on a brand people already recognized.
- The timeline suggests the shareable grid was the trigger and scarcity was what kept people talking. Correlation, not a controlled test.

### Gaps
- No primary NYT DAU numbers after 2022. The exact contribution of the grid versus press coverage can't be separated.

## 2. Other daily games' growth stories

### Takeaway
Most indie daily games got their first spike from one niche community post (subreddit) or one influencer/streamer, not from general marketing. Reliable player counts are rare.

### Cited Findings
- [FACT] Globle: posted to r/webdev (zero traffic) and r/geography ("immediately got some momentum"); creator credits luck and the name's similarity to Wordle; still his most played game by an order of magnitude; ads added without noticeable player loss; >50% of his studio's revenue — [hey.gg interview](https://hey.gg/blog/trainwrecklabs); [Hey, Good Game podcast](https://share.transistor.fm/s/6776240e)
- [FACT] Bandle: 100,000+ daily players; early boost from streamer Northernlion playing it; Reddit (~1,500 members) runs daily discussion threads; revenue from genre song packs plus ads — [Berklee Online](https://online.berklee.edu/takenote/bandle-creator-johann-levy-on-the-music-quiz-100k-daily-players-love/)
- [FACT] Worldle: spread through shared results on Twitter (per Washington Post interview with Antoine Teuf, as summarized in search results); no player count found — [NPR transcript context](https://www.npr.org/transcripts/1075168693)
- [FACT] Heardle: launched Feb 2022, bought by Spotify Jul 2022, shut down 5 May 2023 to "focus on other features" amid cost-cutting — [TechCrunch](https://techcrunch.com/2023/04/14/spotify-is-shutting-down-heardle-the-wordle-like-music-guessing-game-it-bought-last-year); [Fortune](https://fortune.com/2023/04/14/spotify-shutting-down-heardle/)
- [EST] TimeGuessr app: ~45.8K Android installs, ~107K iOS installs, ~7.1K MAU (third-party trackers, rough) — [AppGoblin](https://appgoblin.info/apps/com.timeguessr.app); [Similarweb](https://www.similarweb.com/app/google/com.timeguessr.app/germany)
- [FACT/reported] Krillion (daily trivia that rewards rare correct answers; 8-bit style; launched Jul 2026 by a 23-year-old solo dev) reached "millions" of daily players via TikTok sharing, per Fast Company as cited by Fortune — [Fortune Dec 2026](https://fortune.com/2026/12/06/krillion-wordle-daily-brain-games/)
- [OPINION] Investor Brian Cho: "Virality and durability are just very, very different things" — [Fortune](https://fortune.com/2026/12/06/krillion-wordle-daily-brain-games/)
- [FACT] The streamer Northernlion's endorsement became the source of a curated "dles" list — [GitHub qubit10/dles](https://github.com/qubit10/dles)

### Inferences
- For Statistica: post it to topic-matched subreddits (r/dataisbeautiful-adjacent, r/trivia, r/estimation, r/space?) rather than dev subs. Globle's r/webdev vs r/geography result shows this directly. Also pitch streamers who already play "dles" (Northernlion's list).
- Krillion is the closest analog to Statistica: a solo young dev, a pixel-art trivia game, a twist on scoring, and TikTok spread. A unique scoring mechanic seems to be the shareable hook.

### Gaps
- No reliable numbers found for Costcodle, Framed, Travle, Numble, or Connections' early growth drivers. Similarweb public pages weren't retrieved.

## 3. Retention mechanics: streaks, archives, reminders, PWA, practice modes

### Takeaway
Streak evidence comes almost entirely from Duolingo, which reports large correlational effects and small but real A/B lifts. Archives are valuable enough that NYT shut down third-party ones and later sold its own as a subscriber perk. I found no public data for PWA installs or web push in daily games.

### Cited Findings
- [FACT, correlational] Duolingo: learners reaching a 7-day streak are 2.4x more likely to use the app the next day — [Duolingo blog: how streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit); 3.6x more likely to complete their course — [Duolingo blog: improving the streak](https://blog.duolingo.com/improving-the-streak). Secondary sites misquote 3.6x as daily return.
- [FACT, A/B] Streak milestone animation: +1.7% day-7 retention for new learners; Streak Wager: day-7 retention +14% (largest effect) — [Duolingo Making](https://making.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals); [Duolingo streak research](https://blog.duolingo.com/duolingo-streak-research/)
- [FACT] Over half of Duolingo daily learners have a 7+ day streak — [Duolingo blog](https://blog.duolingo.com/improving-the-streak)
- [FACT] Mar 2022: NYT had a third-party Wordle Archive taken down ("usage was unauthorized") — [PC Gamer](https://www.pcgamer.com/wordle-archive-taken-down-at-new-york-times-request/); [GameSpot](https://www.gamespot.com/articles/wordle-archive-shuts-down-after-new-york-times-issues-legal-demand/1100-6501588/)
- [FACT] May 2024: NYT launched its own Wordle archive (1,000+ puzzles) for paying Games subscribers only — [TechCrunch](https://techcrunch.com/2024/05/07/nyt-games-wordle-archive-access-1000-past-puzzles/)
- [FACT] Ballpark (an estimation daily) sells unlimited practice plus the archive as a $6.99 Pro unlock — [Product Hunt](https://www.producthunt.com/products/ballpark-the-daily-estimation-game)
- [OPINION] NYT's Jonathan Knight: "We want you to be in control of the amount of time you spend" (supports capped daily play) — [Fortune](https://fortune.com/2026/12/06/krillion-wordle-daily-brain-games/)

### Inferences
- An archive and unlimited mode don't conflict with daily scarcity if they're kept separate from the daily score and streak. NYT and Ballpark both treat them as extras, even monetizable ones. For Statistica (no accounts), an archive is cheap to build from the existing question bank. It also gives new visitors from a share something to keep playing, which matters at ~27 visits/week.
- Statistica already has streaks. The Duolingo A/B data suggests the gains come from visible milestones and streak protection (a freeze or wager), not from the counter itself.

### Gaps
- No public data found on PWA install prompts or web push/email reminders for browser daily games. Treat these as unproven.

## 4. Counter-evidence: failures, plateaus, share fatigue

### Takeaway
Wordle's own search interest dropped sharply within months, and acquired clones (Heardle) were shut down. Hard 2025-26 data on share-grid fatigue doesn't exist. Claims either way are opinion.

### Cited Findings
- [FACT] Google search interest in "Wordle" fell ~67% from mid-Feb to mid-Sep 2022 — [Yahoo News](https://news.yahoo.com/wordle-dead-data-google-reveals-130000361.html); ~51% in five months — [WordFinder](https://wordfinder.yourdictionary.com/blog/is-wordle-dying-the-data-weighs-in). Search interest isn't the same as play count: NYT still reported 5.3B Wordle plays in 2024 (section 1).
- [FACT] Heardle was shut down less than a year after its acquisition — [TechCrunch](https://techcrunch.com/2023/04/14/spotify-is-shutting-down-heardle-the-wordle-like-music-guessing-game-it-bought-last-year)
- [OPINION] Wordle has "faded from the daily conversation" and become ritual — [TechRadar](https://techradar.com/opinion/wordle-is-now-more-ritual-than-game-and-im-fine-with-that); most clones failed, and the survivors are genuinely good games — [dinogame.gg](https://dinogame.gg/blog/wordle-saved-or-ruined-puzzle-games/)
- [FACT] HQ Trivia was a cautionary case of a viral game that faded — [Fortune](https://fortune.com/2026/12/06/krillion-wordle-daily-brain-games/)
- [FACT] Pitches to NYT from developers have "risen sharply" as AI coding tools lower the barrier, which means more competition — [Fortune](https://fortune.com/2026/12/06/krillion-wordle-daily-brain-games/)

### Inferences
- A plain grid copied from Wordle is probably less novel in 2026. Krillion's spread suggests sharing works when the result shows something distinctive about the player (rarity, a surprising estimate) rather than just a color grid. Statistica could share "how far off" in a memorable form (e.g. "I was off by 3% on X").

### Gaps
- No quantitative data on share-click-through decline 2022-2026.

## 5. Competition: existing daily number/estimation games

### Takeaway
The niche is occupied but fragmented, with no breakout leader found: Ballpark, Give or Take, Estimate, Numberess, and Guess the Number exist; none had published player numbers.

### Cited Findings
- [FACT] Ballpark: daily estimation game with a paid Pro tier (archive + unlimited practice) — [Product Hunt](https://www.producthunt.com/products/ballpark-the-daily-estimation-game)
- [FACT] Give or Take: 5 real-world questions/day, answered by dragging a slider to set a range — [Product Hunt](https://www.producthunt.com/p/give-or-take-a-daily-estimation-game/give-or-take-a-daily-estimation-game)
- [FACT] "Estimate": number-guessing game launched on Product Hunt — [Product Hunt](https://www.producthunt.com/p/self-promotion/estimate-launched-it-today-a-number-guessing-game)
- [FACT] Numberess (Wordle-style digit guessing) — [AlternativeTo](https://alternativeto.net/software/numberess/about); Tom's Guide "Guess the Number" daily game — [Tom's Guide](https://www.tomsguide.com/au/guess-the-number-daily-game); Mathler — [Tom's Guide](https://www.tomsguide.com/news/what-is-mathler-and-how-to-play)

### Inferences
- Statistica's differentiators: a mix of statistics and percentages, a 30 s timer, and the spaceship journey. None of the competitors found have the journey/destination metaphor, and it could be the shareable hook ("I reached Saturn").

### Gaps
- No player data for any estimation competitor. Couldn't verify "Estimathon" or "Fermi" daily web games.
