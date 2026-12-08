// Posts today's auto items from the queue to Bluesky and Mastodon. Without credentials it is a dry run that prints what it would post.
// Env: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, MASTODON_TOKEN (and optional MASTODON_INSTANCE). Flag --dry forces a dry run.
import { readFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONFIG, todayISO } from './lib.mjs';

const date = process.env.MARKETING_TODAY || todayISO();
const file = join(ROOT, 'marketing/queue', `${date}.json`);
if (!existsSync(file)) { console.error(`No queue for ${date}. Run: node marketing/generate.mjs`); process.exit(1) }
const { items } = JSON.parse(readFileSync(file, 'utf8'));
const dry = process.argv.includes('--dry');
const env = process.env;
const logDir = join(ROOT, 'marketing/log'); mkdirSync(logDir, { recursive: true });
const log = rec => appendFileSync(join(logDir, 'posted.jsonl'), JSON.stringify({ at: new Date().toISOString(), date, ...rec }) + '\n');

async function bsky(text) {
  const base = 'https://bsky.social/xrpc/';
  const s = await fetch(base + 'com.atproto.server.createSession', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: env.BLUESKY_HANDLE, password: env.BLUESKY_APP_PASSWORD }) }).then(r => r.ok ? r.json() : r.text().then(t => { throw new Error('bluesky login: ' + t) }));
  // Skip if this exact text is already among our recent posts (re-runs must not double-post).
  const feed = await fetch(base + `app.bsky.feed.getAuthorFeed?actor=${s.did}&limit=30`, { headers: { authorization: 'Bearer ' + s.accessJwt } }).then(r => r.ok ? r.json() : { feed: [] });
  if (feed.feed.some(f => f.post?.record?.text === text)) return 'already posted (skipped)';
  // Make URLs clickable: Bluesky needs byte-offset "facets" for links.
  const enc = new TextEncoder(), facets = [];
  for (const m of text.matchAll(/https?:\/\/\S+/g)) {
    const byteStart = enc.encode(text.slice(0, m.index)).length;
    facets.push({ index: { byteStart, byteEnd: byteStart + enc.encode(m[0]).length }, features: [{ $type: 'app.bsky.richtext.facet#link', uri: m[0] }] });
  }
  const r = await fetch(base + 'com.atproto.repo.createRecord', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + s.accessJwt },
    body: JSON.stringify({ repo: s.did, collection: 'app.bsky.feed.post', record: { $type: 'app.bsky.feed.post', text, facets, createdAt: new Date().toISOString(), langs: ['en'] } }) });
  if (!r.ok) throw new Error('bluesky post: ' + await r.text());
  return (await r.json()).uri;
}
async function mastodon(text) {
  const inst0 = env.MASTODON_INSTANCE || CONFIG.autopost.mastodonInstance;
  // Skip if already posted (re-runs must not double-post): compare against our last 20 statuses.
  const me = await fetch(`${inst0}/api/v1/accounts/verify_credentials`, { headers: { authorization: 'Bearer ' + env.MASTODON_TOKEN } }).then(r => r.ok ? r.json() : null);
  if (me) {
    const recent = await fetch(`${inst0}/api/v1/accounts/${me.id}/statuses?limit=20`, { headers: { authorization: 'Bearer ' + env.MASTODON_TOKEN } }).then(r => r.ok ? r.json() : []);
    const plain = t => t.replace(/<[^>]+>/g, '').replace(/&[#\w]+;/g, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (recent.some(st => plain(st.content).includes(plain(text).slice(0, 80)))) return 'already posted (skipped)';
  }
  const inst = inst0;
  const r = await fetch(`${inst}/api/v1/statuses`, { method: 'POST', headers: { authorization: 'Bearer ' + env.MASTODON_TOKEN, 'content-type': 'application/json', 'Idempotency-Key': `statistica-${date}-${text.length}` },
    body: JSON.stringify({ status: text, visibility: 'public', language: 'en' }) });
  if (!r.ok) throw new Error('mastodon post: ' + await r.text());
  return (await r.json()).url;
}

const ready = { bsky: !!(env.BLUESKY_HANDLE && env.BLUESKY_APP_PASSWORD), mastodon: !!env.MASTODON_TOKEN };
const send = { bsky, mastodon };
let failed = 0;
for (const it of items.filter(i => i.auto && CONFIG.autopost[i.channel])) {
  if (dry || !ready[it.channel]) { console.log(`[dry run: ${it.channel} ${ready[it.channel] ? 'forced' : 'no credentials'}] ${it.kind}\n${it.text}\n`); continue }
  try { const where = await send[it.channel](it.text); console.log(`posted ${it.channel} ${it.kind}: ${where}`); log({ channel: it.channel, kind: it.kind, where }) }
  catch (e) { failed++; console.error(`FAILED ${it.channel} ${it.kind}: ${e.message}`); log({ channel: it.channel, kind: it.kind, error: e.message }) }
}
process.exit(failed ? 1 : 0);
