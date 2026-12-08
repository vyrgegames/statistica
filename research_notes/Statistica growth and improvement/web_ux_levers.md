# Web-platform and UX levers for Statistica (engagement, sharing, return visits)

Labels: [FACT] = stated by the cited source; [ESTIMATE] = number reported by a vendor or case study, not independently verified; [OPINION] = judgment, by me or by the source.

Summary ranking by impact divided by effort. All of this is [OPINION], drawn from the findings below.
1. Generate a result-image share through the Web Share API with files, with fallback to the current text and link. Effort is low to medium; impact is medium to high.
2. Add a manifest and a minimal service worker so the game is installable and works offline, plus a custom iOS "Add to Home Screen" hint shown only after a game is finished. Effort is low; impact is medium.
3. Offer an untimed or extended-time mode, which addresses WCAG 2.2.1. Effort is low; the impact is mainly on accessibility and inclusiveness.
4. Improve LCP and INP (LCP is about 2.2 s now). Effort is low to medium. Engagement gains are likely, but the SEO gain is small.
5. Make sure the first screen drops players straight into question 1. Effort is low; impact is unknown but plausible.
6. Add opt-in Web Push daily reminders, asked only after a completed game. Effort is high because it needs a push server, which a static GitHub Pages site does not have. On iOS it works only for installed apps. Impact is uncertain.

## PWA: manifest, service worker, install prompts, and evidence on return visits

### Takeaway
Installability is cheap to add. Google-published case studies report large retention gains, but those numbers come from vendors and suffer from selection effects. iOS Safari still has no programmatic install prompt, so iPhone users need custom instructions.

### Cited Findings
- [ESTIMATE] Rakuten 24 reported a 450% rise in visitor retention over one month after making its web app installable, compared with the previous mobile web flow. It also reported 310% higher visit frequency per user among installers. — [web.dev Rakuten 24](https://web.dev/case-studies/rakuten-24)
- [ESTIMATE] Blibli's PWA showed 2.5x more pages per session than its mobile browser experience. — [web.dev Blibli](https://web.dev/case-studies/blibli)
- [OPINION, Google] Users who install a PWA "are likely your most engaged users". This admits a selection effect: installers were already more engaged. — [web.dev drive business success](https://web.dev/articles/drive-business-success)
- [FACT] iOS Safari does not support `beforeinstallprompt`, up to 26.x in caniuse's tables. Developers have to show their own Share then "Add to Home Screen" instructions. — [caniuse](https://caniuse.com/mdn-api_window_beforeinstallprompt_event); [web.dev installation prompt](https://web.dev/learn/pwa/installation-prompt); [Apple Developer Forums request](https://developer.apple.com/forums/thread/807603)
- [FACT] Chrome has installability criteria, but users can install apps that do not meet them. — [web.dev install criteria](https://web.dev/articles/install-criteria)
- [FACT] iOS/iPadOS 16.4 added the manifest `id` member, the Badging API, and Add to Home Screen from third-party browsers. — [WebKit blog 13878](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)

### Inferences
- The case studies are e-commerce sites measuring installers against non-installers, so expect a much smaller causal effect for a daily game. The main values for Statistica are a home-screen icon as a daily cue, offline play, and the ability to send push on iOS at all.
- On Android, defer `beforeinstallprompt` and show the install offer on the results screen of the 2nd or 3rd daily play, not on first visit.

### Gaps
- I found no published PWA case study for a daily puzzle game, and no randomized test of installability's effect on retention.

## Web Push for daily reminders

### Takeaway
Notification prompts are the least-granted permission (12% on desktop, 23% on Android in Google's 2021 data). Chrome automatically switches sites with low accept rates to a quieter UI. On iOS, push works only for Home Screen web apps. A static site also needs a push backend.

### Cited Findings
- [FACT] Of all permission prompts, 74% are for notifications, and they are granted about 12% of the time on desktop and about 23% on Android. — [Bilogrevic et al., USENIX Security 2021 (Google)](https://www.usenix.org/conference/usenixsecurity21/presentation/bilogrevic)
- [FACT] Chrome 80 introduced the quieter permission UI. Sites with very low accept rates, and users who habitually deny, are enrolled automatically. — [Chromium Blog 2020](https://blog.chromium.org/2020/01/introducing-quieter-permission-ui-for.html)
- [FACT] CrUX reports per-origin notification accept, deny, ignore and dismiss rates, so a site can monitor its own rates. — [developer.chrome.com CrUX notification data](https://developer.chrome.com/blog/notification-permission-data-in-crux/)
- [FACT] iOS 16.4 or later supports Push, Notifications and the Badging API for web apps added to the Home Screen. Notifications follow Focus modes. — [WebKit blog](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [OPINION, Forrester] On iOS, web apps remain "second class" compared with native apps. — [Forrester](https://www.forrester.com/blogs/web-push-comes-to-ios-but-web-apps-are-still-second-class/)

### Inferences
- Never prompt on page load. Ask only after a finished game, through an in-page soft-ask such as "Remind me tomorrow?", and call `Notification.requestPermission()` only if the user says yes. This keeps the site out of the quieter-UI enrollment.
- The Badging API (a dot on the icon when today's puzzle is unplayed) is a cheaper, less annoying cue on installed apps, and it needs no server for local updates.
- GitHub Pages cannot send pushes. Push would need a small serverless function plus VAPID keys, which is the most effort of any item here.

### Gaps
- I found no 2024 to 2026 Chrome-published accept-rate averages and no web-game data on how push affects retention.

## Share: Web Share API with files, and image versus text

### Takeaway
File sharing is well supported on iOS/macOS Safari and Chrome (Android and desktop), but not on Firefox desktop, so use feature detection with a fallback. I found no rigorous evidence that image shares beat text. Wordle spread through a spoiler-free emoji text grid.

### Cited Findings
- [FACT] `navigator.canShare({files})` is supported in Safari 14 and later (iOS too) and in Chrome 89 and later. Firefox desktop does not support it. Firefox for Android data conflicts between caniuse tables. web.dev lists Chrome desktop at 128. — [caniuse files parameter](https://caniuse.com/mdn-api_navigator_canshare_data_files_parameter); [web.dev Web Share](https://web.dev/articles/web-share)
- [FACT] web.dev recommends feature detection through `canShare` before sharing files. — [web.dev share files](https://web.dev/articles/files/share-files)
- [FACT/reporting] Wordle's share copies an emoji grid to the clipboard with no login, and the grid gives no spoilers. Most sharing happened in group chats and texts, not public posts. — [Smithsonian](https://www.smithsonianmag.com/smart-news/heres-why-the-word-game-wordle-went-viral-180979439/); [TechCrunch](https://techcrunch.com/2022/05/04/wordle-new-york-times-user-growth)
- [FACT/reporting] Oversaturation produced a backlash: "Not Wordle" blocking appeared on Twitter. — [Know Your Meme](https://knowyourmeme.com/memes/subcultures/wordle)

### Inferences
- [OPINION] Keep the text share as the default, since it pastes into any chat and its preview shows the OG image. Add a "Share image" option that renders a canvas card with score, date and accuracy bars, then call `canvas.toBlob` and pass the file to `navigator.share({files, text, url})`. Some targets drop the text or URL when a file is attached, so put the URL on the image itself.
- Per-result dynamic OG images would need a server and so don't fit static hosting. A generated file share avoids that.

### Gaps
- I found no controlled data comparing image shares with text shares for games.

## Core Web Vitals: engagement and SEO

### Takeaway
Case studies tie better LCP and CLS to lower bounce rates, but they are confounded. Google says Core Web Vitals feed ranking but do not guarantee it, and other page experience factors give no direct boost.

### Cited Findings
- [ESTIMATE] The Economic Times cut p75 LCP from 4.5 to 2.5 s and CLS from 0.25 to 0.09, and bounce rate fell 43%. — [web.dev](https://web.dev/case-studies/economic-times-cwv)
- [ESTIMATE] NDTV improved LCP by 55% and bounce rate fell 50%, while other product changes were running at the same time. — [web.dev](https://web.dev/case-studies/ndtv)
- [ESTIMATE] Agrofy improved LCP by 70%, and load abandonment fell from 3.8% to 0.9%. — [web.dev](https://web.dev/case-studies/agrofy)
- [FACT] "Core Web Vitals are used by our ranking systems", but good scores do not guarantee top rankings. INP replaced FID on March 12, 2024. — [Google Search Central](https://developers.google.com/search/docs/appearance/core-web-vitals); [page experience](https://developers.google.com/search/docs/appearance/page-experience)

### Inferences
- An LCP of 2.2 s already sits under the 2.5 s "good" threshold, though that is a simulated lab figure. Check field data in CrUX or Search Console. For a canvas game, INP on the keypad matters more. The SEO gain from further work is small because Statistica's traffic is mostly direct and social.

### Gaps
- I found no Core Web Vitals case study for a game.

## Accessibility: WCAG 2.2.1 and the 30 s timer

### Takeaway
SC 2.2.1 (Level A) requires a way to turn off, adjust or extend time limits, unless the limit is essential or part of a real-time event. Whether a quiz timer is "essential" is debatable, so offering an untimed or extended mode is the safe option.

### Cited Findings
- [FACT] Exceptions to SC 2.2.1 cover real-time events (for example an auction), limits that are essential where extending them would invalidate the activity, and limits longer than 20 hours. — [W3C Understanding 2.2.1](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html)
- [FACT] W3C's own wiki notes the scope of "real-time event" is unclear. — [W3C wiki](https://www.w3.org/WAI/GL/wiki/Real_time_Event)

### Inferences
- [OPINION] A daily score compared across players arguably makes the timer "essential" to fair competition. Still, an "extended time" setting (for example 10x, or untimed with the score flagged or kept off the main streak) costs little and removes the risk. Also respect `prefers-reduced-motion` and add a mute toggle for the synth music.

### Gaps
- I found no legal or precedent guidance specific to timed games.

## Onboarding: play immediately, explain later

### Takeaway
Industry guidance (Unity, GameAnalytics) says to instrument the first-session funnel step by step, including skips. I found no rigorous public data showing that "play immediately" beats a tutorial, though it is common advice.

### Cited Findings
- [FACT/guidance] Build a funnel across tutorial steps to find drop-off, and track completion rate and time. — [Unity FTUE tips](https://unity.com/how-to/10-first-time-user-experience-tips-games); [GameAnalytics FTUE](https://gameanalytics.com/blog/tips-for-a-great-first-time-user-experience-ftue-in-f2p-games)
- [FACT/guidance] Log a `tutorial_skip` event alongside start and complete. — [Unity blog](https://blog.unity.com/technology/standard-events-explained-part-1-onboarding)
- [ESTIMATE] 2024 mobile medians across all genres were D1 about 22.9% and D7 about 4.2% for Q1. Top-quartile D1 was about 26 to 28%. — [GameAnalytics Q1 2024](https://gameanalytics.com/reports/mobile-games-benchmarks-q1-2024); [GameDevReports summary](https://gamedevreports.substack.com/p/gameanalytics-benchmarks-in-mobile)
- [ESTIMATE] One vendor cites D1 of 45% as a sign of a healthy FTUE. — [PocketGamer.biz](https://www.pocketgamer.biz/first-impressions-count-creating-the-ultimate-first-time-user-experience)

### Inferences
- These benchmarks are for installed native apps, where users pay an install cost before playing. Web games with no install will likely see lower D1, so use them only loosely. Statistica should measure its own D1 and D7 with privacy-friendly analytics before and after each change.

### Gaps
- I found no source isolating "play immediately" against an upfront tutorial, and no web-game retention benchmarks.

## Counter-evidence: where PWAs, push and streaks backfire

### Takeaway
Notification prompts are widely rejected and Chrome penalizes sites that spam them. Streak mechanics can cause loss-aversion stress, and some evidence suggests repairable streaks lower motivation. PWA gains are inflated by selection effects.

### Cited Findings
- [FACT] Low grant rates and automatic quieter-UI enrollment for abusive sites. — [USENIX 2021](https://www.usenix.org/conference/usenixsecurity21/presentation/bilogrevic); [Chromium Blog](https://blog.chromium.org/2020/01/introducing-quieter-permission-ui-for.html)
- [ESTIMATE, Duolingo internal] Learners on a 7-day streak are 2.4x more likely to return the next day (correlational). Separating the daily goal from the streak raised D14 retention by 3.3% in an A/B test. — [Duolingo blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit); [Improving the streak](https://blog.duolingo.com/improving-the-streak)
- [OPINION/secondary] Breaking a streak can demotivate users, and repairable streaks reduce motivation (citing a JCR study). — [The Decision Lab](https://thedecisionlab.com/insights/consumer-insights/streak-creep-the-perils-of-too-much-gamification)
- [OPINION] Streaks mostly count "did you open the app" and work through loss aversion. — [Mobbin study of 859 streak designs](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)

### Inferences
- Sources disagree. Duolingo's data favors streaks and Decision Lab and Mobbin warn of harm, and neither side offers independent causal evidence. Keep reminders opt-in, send at most one a day, stop after a few ignored ones, and consider a gentle streak freeze with clear messaging.

### Gaps
- I did not retrieve the primary JCR paper. I found no published case of a PWA install harming metrics.
