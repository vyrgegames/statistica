// Builds the content queue: for each upcoming day, ready-to-post social posts, plus weekly Reddit, email and Shorts drafts.
// Usage: node marketing/generate.mjs [--from YYYY-MM-DD] [--days N]   -> marketing/queue/<date>.md and .json
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONFIG, todayISO, ordinalFor, dateFor, weekday, questions, answerText, link, pad, scheduleLength } from './lib.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined };
const start = ordinalFor(arg('--from') || process.env.MARKETING_TODAY || todayISO());
const days = Number(arg('--days') || CONFIG.queueDays);
const OUT = join(ROOT, 'marketing/queue');
mkdirSync(OUT, { recursive: true });
const tags = CONFIG.hashtags.map(t => '#' + t).join(' ');

// Rotate which question gets featured so consecutive days don't feel the same.
const pickToday = n => questions(n)[(n * 3) % 7];
const pickPast = n => questions(n)[(n * 5 + 2) % 7];
const src = q => q.source?.publisher ? ` (source: ${q.source.publisher})` : '';
const fit = (s, max) => { if (s.length > max) { console.warn(`skipped a post: too long (${s.length}/${max}): ${s.slice(0, 60)}…`); return null } return s };
if (start + days - 1 > scheduleLength) { console.error(`ERROR: the question schedule ends at day #${scheduleLength} (${dateFor(scheduleLength)}). Add questions before then (README, Question bank). Answer posts stop until you do.`); process.exitCode = 1 }

const TEASE = [
  q => `Quick guess, no googling: ${q.prompt}`,
  q => `${q.prompt}\n\nYou get one guess and 30 seconds.`,
  q => `Today's Statistica asks: ${q.prompt}\n\nHow close can you get?`,
];
const REVEAL = [
  (q, n) => `Statistica #${pad(n)} asked: ${q.prompt}\n\nThe answer: ${answerText(q)}.`,
  (q, n) => `Did you guess it? ${q.prompt}\n\n→ ${answerText(q)}${src(q)}`,
];

function day(n) {
  const iso = dateFor(n), wd = weekday(iso), items = [];
  // Answers come from 2 days back (yesterday can still be resumed in-game) and stop once the schedule repeats.
  const ok = n <= scheduleLength;
  const t = pickToday(n), yn = n - 2, y = ok && yn >= 1 ? pickPast(yn) : null;
  const add = (channel, kind, text, auto = false, extra = {}) => { if (text) items.push({ channel, kind, auto, text, ...extra }) };

  // Daily: a teaser for today's game (prompt only, never the answer).
  let tease = `${TEASE[n % TEASE.length](t)}\n\nStatistica #${pad(n)}: 7 numbers, 30 seconds each.\n${link('bsky')}`;
  if (tease.length > 300) tease = `${t.prompt}\n\nStatistica #${pad(n)} · ${link('bsky')}`;
  add('bsky', 'daily-teaser', fit(tease, 300), true);
  // Daily: yesterday's answer, as a reply-able fact post.
  if (y) add('bsky', 'past-answer', fit(`${REVEAL[n % 2](y, yn)}\n\nAll 7: ${CONFIG.site}/day/${yn}/`, 300), true);
  add('mastodon', 'daily', fit([
    `${TEASE[(n + 1) % TEASE.length](t)}`,
    y ? `From #${pad(yn)}: ${y.prompt.replace(/\?$/, '')}? ${answerText(y)}${src(y)}.` : '',
    `Play Statistica #${pad(n)}: ${link('mastodon')}`, tags,
  ].filter(Boolean).join('\n\n'), 500), true);

  if (wd === CONFIG.weekly.redditDay && y) {
    const facts = questions(yn).slice(0, 3).map(q => `- ${q.prompt} (answer is on the archive page)`).join('\n');
    add('reddit', 'weekly-post', `TITLE: I made a free daily estimation game: 7 numbers, 30 seconds each, and your guesses fly a ship across space\n\n` +
      `BODY:\nIt's called Statistica. Each day there are 7 questions where you have to guess a number, like:\n\n${facts}\n\n` +
      `Close guesses still score (numbers are scored by ratio, percentages by how many points you were off), and your total flies a little ship through 8 destinations. No account, no ads, and every answer links to its source.\n\n` +
      `${link('reddit')}\n\nI'm the solo dev. I'd love to hear which question you thought was unfair, and what number formats broke for you.`,
      false, { note: 'Post by hand. Read the subreddit rules first (see PLAYBOOK.md for the order of subreddits).' });
  }
  if (wd === CONFIG.weekly.emailDay) {
    const week = [];
    for (let k = n - 8; k < n - 1; k++) if (k >= 1 && ok) { const q = pickPast(k); week.push(`#${pad(k)}  ${q.prompt}\n      → ${answerText(q)}   (${CONFIG.site}/day/${k}/)`) }
    add('email', 'weekly-digest', `SUBJECT: This week's 7 strangest numbers from Statistica\n\nHi! Here's the best number from each day this week. Try to guess each one before reading the answer.\n\n${week.join('\n\n')}\n\n` +
      `Today's game is up now: ${link('email')}\nIt takes 5 minutes, there's no account, and you can reply to tell me which one fooled you.`,
      false, { note: 'Send to your list (see PLAYBOOK.md, "Email list").' });
  }
  if (CONFIG.weekly.shortsDays.includes(wd) && y) {
    add('shorts', 'video-script', `HOOK (0-2 s, big text): "${y.prompt}"\nON SCREEN (2-5 s): "Guess now. You get 30 seconds." Show the keypad typing a guess.\n` +
      `REVEAL (5-8 s): hyperdrive jump, then "${answerText(y)}" in yellow.\nPAYOFF (8-12 s): "Close counts. A new 7 every day: playstatistica.com"\n` +
      `CAPTION: Could you have guessed it? ${tags} #estimation\nLINK IN BIO: ${link('shorts')}`,
      false, { note: 'Record a screen capture of practice mode on this question. Open on the hyperdrive, not the HUD.' });
  }
  return { date: iso, weekday: wd, ordinal: n, items };
}

const written = [];
for (let n = start; n < start + days; n++) {
  const d = day(n);
  writeFileSync(join(OUT, `${d.date}.json`), JSON.stringify(d, null, 1));
  const md = `# ${d.weekday} ${d.date} · Statistica #${pad(d.ordinal)}\n\n` + d.items.map(i =>
    `## ${CONFIG.channels[i.channel]} · ${i.kind}${i.auto ? ' (auto-posts if keys are set)' : ' (by hand)'}\n${i.note ? `_${i.note}_\n` : ''}\n\`\`\`text\n${i.text}\n\`\`\`\n`).join('\n');
  writeFileSync(join(OUT, `${d.date}.md`), md);
  written.push(`${d.date} (#${pad(d.ordinal)}): ${d.items.map(i => i.channel + ':' + i.kind).join(', ')}`);
}
console.log(`generate: ${written.length} days -> marketing/queue/\n  ` + written.join('\n  '));
