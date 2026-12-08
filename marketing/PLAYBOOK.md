# Your marketing playbook (the part only you can do)

Automation covers the daily posts. This page covers the things that need a real person: posting in communities, talking to people, and answering comments. Its sources are `reports/Statistica growth and improvement.md` and the voice in `MESSAGING.md`.

**The one rule:** with fewer than 100 players a week, a single well-matched post or one creator playing the game will matter more than everything else combined. So do fewer things, do them well, and stay in the comments for the first two hours.

Every draft below uses its own tracked link (`/go/<channel>/`). That's how Cloudflare tells you which post worked (see "Reading the numbers" at the end).

---

## Priority order

| # | Do this | When | Time |
|---|---|---|---|
| 1 | Send it to 10 friends or group chats you're already in | Day 1 | 15 min |
| 2 | Set up the Bluesky and Mastodon accounts so the daily auto-posts start (see README) | Day 1 | 20 min |
| 3 | Post on r/WebGames | Week 1, a Tuesday or Wednesday morning (Pacific time) | 10 min, plus 2 h answering |
| 4 | Submit to the 4 free directories | Week 1 | 30 min total |
| 5 | Show HN | Week 2, after Reddit feedback is fixed | 10 min, plus 3 h in the thread |
| 6 | Email 5 teachers a week | Weeks 2 to 6 | 20 min a week |
| 7 | Post one topic-matched subreddit a week | Weeks 3 to 8 | 10 min a week |
| 8 | Post 3 Shorts a week for 4 weeks (scripts are in the queue) | Weeks 2 to 5 | 20 min each |
| 9 | Pitch one dles streamer or YouTuber a week | Weeks 3 to 8 | 10 min a week |

**Not yet:** Product Hunt (wait for a rename decision and some traction), Poki (it wants 5-year exclusivity), and paid ads.

---

## 1. Friends and group chats
Link: `https://playstatistica.com/go/friends/`

> I made a little daily game: 7 number guesses, 30 seconds each, and your guesses fly a spaceship. Today it asked me how many people were on the Titanic and I was way off. Takes 5 min, no sign-up. Paste me your score? https://playstatistica.com/go/friends/

Then actually post your own score in the chat every day for a week. That's what makes the share grids spread.

## 3. r/WebGames
First read the sidebar rules in the app or on old.reddit.com. My automated check couldn't open Reddit, so nobody has verified them. If self-promotion is limited, comment on a few other people's games first.
Link: `https://playstatistica.com/go/reddit/`

**Title:** Statistica: a daily estimation game where 7 number guesses fly your ship across space

**Body:**
> Hi! I'm the solo dev. Every day there are 7 questions where you guess a number in 30 seconds, like "What percentage of an avocado's weight is fat?" or "How many Earths would span the Sun?"
>
> You don't need to know the answer. Close guesses still score: numbers are scored by ratio and percentages by points off. Your total flies a little pixel ship through 8 destinations, and you get an emoji grid to share. There's no account and no ads, and every answer links to its source. There's also a practice mode for past days and a relaxed 60-second timer.
>
> https://playstatistica.com/go/reddit/
>
> I'd really like to know which question felt unfair, and any number format that didn't work for you.

Every Monday the queue also writes a fresh version of this post with that week's questions (`reddit:weekly-post`).

**Topic subreddits for weeks 3 to 8,** one a week, checking the rules each time. Lead with the question, not the game:
- r/theydidthemath and r/estimation: "Guess before you calculate: [a question from the queue]. I built a daily game around this kind of question."
- r/space: lead with the space question of the week and the hyperdrive clip.
- r/dataisbeautiful: only with a real chart, for example "How 50 players guessed the Titanic question". Make it once you have the data.
- r/SideProject and r/playmygame: use the r/WebGames body, plus one line on how you built it.

## 4. Directories (one-time submissions, a free backlink each)
Use this text:
> **Statistica**: a free daily estimation game. Seven number questions, 30 seconds each; the closer your guess, the farther your spaceship flies. Close guesses score, every answer is sourced, and there's no account or ads. https://playstatistica.com/go/directory/

- **dles list on GitHub** (github.com/qubit10/dles): open a pull request that adds one line in the same format as the others. I can write the PR for you if you say yes, but it posts publicly from your account, so it needs your OK.
- **AlternativeTo:** add Statistica as an alternative to Wordle and Krillion.
- **Playlin** and **TheWordFinder** daily-game lists: use their contact or submit form.
- **itch.io (optional):** upload the built `dist` folder as an HTML5 ZIP. Test it first, because the game's `/` paths may break inside itch's frame.

## 5. Show HN
Rules: the project must be something people can try, the title must start with "Show HN", and you must not ask anyone to upvote ([guidelines](https://news.ycombinator.com/showhn.html)). Post on a weekday around 8 am Eastern time, and answer every comment for 3 hours.
Link: `https://playstatistica.com/go/hn/`

**Title:** Show HN: Statistica – a daily estimation game scored by how close you get

**First comment (post it right away):**
> I made this as a solo side project. Each day there are 7 questions with numeric answers and 30 seconds each. It's vanilla TypeScript and a canvas scene, with no backend: the game state lives in localStorage and the daily set comes from a frozen schedule.
>
> Scoring was the interesting part. Plain numbers are scored on the ratio between your guess and the answer, so 900 vs 1,000 is close and 1 vs 1,000 isn't. Percentages are scored on absolute points off, because there are only 100 of them and ratio scoring was far too forgiving there. Input accepts 8e9, 8x10^9, "8 billion", 8b and 1.000.000.
>
> Every answer links to its source. I'd love to hear about any you think are wrong, and about any number format that breaks.

## 6. Teachers (5 emails a week)
Find math and science teachers who post estimation warm-ups (Estimation180 fans, #MTBoS, #iteachmath on Bluesky). Email the ones whose address is public on a school page or blog. Send one at a time, and never mass-mail.
Link: `https://playstatistica.com/go/teachers/`

**Subject:** A free 5-minute estimation warm-up (no accounts)

> Hi [name],
>
> I saw your [post / Estimation180 work] and thought this might be useful. I built Statistica, a free daily estimation game. It has 7 questions like "How many Earths would span the Sun?", 30 seconds each, and scoring that rewards being close, not being exact.
>
> It works well as a projected warm-up: the class agrees on a guess together, then you reveal the sourced answer. There are no accounts, no student data and no ads, and there's a relaxed 60-second timer in Settings. Past days can be replayed in Practice, and the answers with sources are at playstatistica.com/day/.
>
> https://playstatistica.com/go/teachers/
>
> If you try it with a class, I'd love to hear what worked and what didn't.
> [Your first name]

**Classroom one-pager** (paste it into the email or print it):
> **Statistica in class: a 5-minute estimation warm-up**
> 1. Project playstatistica.com. Turn on Settings → Relaxed timer (60 s).
> 2. Read the question aloud. Students write their own guess first, then the class agrees on one.
> 3. Type the class guess. On the reveal, ask: were we too high or too low, and by how much?
> 4. Talk about the source link: where does this number come from?
> - Free, no login, no ads, no student data. Works on any browser.
> - Past days: playstatistica.com/?practice · Answer keys: playstatistica.com/day/
> - Good for: ratio thinking, percent error, scientific notation (8e9 works), and number sense.

## 8. Shorts, TikTok and Reels
The queue writes a script every Tuesday, Thursday and Saturday (`shorts:video-script`). Screen-record practice mode on your phone. Open on the hyperdrive, not the HUD (heads-up display), and put `/go/shorts/` in your bio. After 12 posts, keep going only if `/go/shorts/` shows visits.

## 9. Streamers and YouTubers (one a week)
Look for people who already play "dles" on stream, such as daily-game compilation channels and small Twitch streamers with fewer than 2,000 followers who run a daily-games segment. Contact them through the business email or Discord in their profile.

> Hey [name], I enjoy your daily-games segment. I made one that might fit: Statistica, 7 number guesses in 30 seconds each, where chat can argue about the guess before you lock it in. It's free, with no login, and the reveal plays a hyperdrive jump. https://playstatistica.com/go/streamers/ No pressure at all. Thanks for the streams!

---

## Your weekly routine (under 1 hour a day)

| Day | Do (in this order) | Time |
|---|---|---|
| **Every day** | Play the day's game and post your score somewhere real. Reply to anyone who replied to the auto-posts. | 10 min |
| **Mon** | Run `npm run marketing`, then skim `marketing/queue/` for the week. Post the Reddit draft if it's that week's subreddit. | 30 min |
| **Tue** | Record and post Short #1. Email 2 teachers. | 40 min |
| **Wed** | Do one directory or streamer pitch. Check Cloudflare (see below) and note the numbers. | 25 min |
| **Thu** | Record Short #2. Send the weekly email digest from the queue (if you have a list). Email 3 teachers. | 45 min |
| **Fri** | Fix the one thing players complained about most this week. | 45 min |
| **Sat** | Record Short #3. | 20 min |
| **Sun** | Off. | 0 |

## Reading the numbers
1. Open dash.cloudflare.com, go to Web Analytics, and choose playstatistica.com.
2. Filter by **Path** and look for `/go/reddit/`, `/go/hn/`, `/go/bsky/` and the others. Each one is a click from that channel.
3. Also check the **Referer** list, since it catches people who shared the plain link.
4. Look at `/day/` pages over time: that's search traffic arriving.
5. Keep a weekly line in a note, for example "Week 2: reddit 140, bsky 12, teachers 3". Double down on the top channel and drop anything at zero after 3 tries.

## Email list
There isn't one yet, and building signup forms needs a service account (Buttondown has a free tier). Until you have one, send the Thursday digest by hand to friends who asked for it, or post it as a Bluesky thread.
