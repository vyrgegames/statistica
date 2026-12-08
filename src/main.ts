import '@fontsource/jersey-15';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import { Attempt, Authority, AnswerReceipt, browserStorage, dateForOrdinal, RuleError } from './rules/authority';
import { DESTINATIONS, destinationFor, MAX_TOTAL, scoreGuess } from './rules/scoring';
import { DESIGNS as SHIPS, forge as forgeShip, RED as RED_PAL, GOLD as GOLD_PAL } from './game/shipforge';
import { Scene } from './game/scene';
import { BANK } from './rules/content';
import { collectSave, decodeSave, encodeSave } from './rules/savecode';
import { play, sfx, music, musicPrefs, applyLevels, intensityFor } from './game/sfx';

const app = document.getElementById('app')!;
// Mobile keyboards: size the UI to the *visible* viewport and pin it there, so the panel sits right
// above the keyboard and the page itself never scrolls (which used to reveal empty space below the scene).
const vv = window.visualViewport;
function fitViewport() {
  const h = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0;
  app.style.height = `${h}px`;
  const shift = top ? `translateY(${top}px)` : '';
  app.style.transform = shift;
  // the scene follows the visible area too, so it always fills the space behind the keyboard
  const space = document.getElementById('space'); if (space) space.style.transform = shift;
  // keyboard open: it covers the home-indicator inset, so drop that padding and sit right above it
  document.body.classList.toggle('kb', h < innerHeight * 0.85 || h < (screen.height || innerHeight) * 0.7);
  if (scrollY || scrollX) scrollTo(0, 0);
}
vv?.addEventListener('resize', fitViewport); vv?.addEventListener('scroll', fitViewport);
addEventListener('resize', fitViewport); addEventListener('orientationchange', fitViewport);
fitViewport();

// Screen transitions: every time the app's content is replaced, the outgoing screen is cloned into a
// non-interactive ghost that fades/drifts out while the new screen rises in. One hook covers all screens.
const htmlDesc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML')!;
Object.defineProperty(app, 'innerHTML', {
  get() { return htmlDesc.get!.call(this) },
  set(v: string) {
    const calm = document.body.classList.contains('rm');
    if (!calm && app.childElementCount) {
      const g = app.cloneNode(true) as HTMLElement;
      g.removeAttribute('id'); g.classList.add('screen-ghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
      g.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      g.style.height = app.style.height; g.style.transform = app.style.transform;
      document.body.appendChild(g);
      requestAnimationFrame(() => g.classList.add('out'));
      setTimeout(() => g.remove(), 220);
    }
    htmlDesc.set!.call(this, v);
    if (!calm) { app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter') }
  },
});
const live = document.getElementById('live')!;
// Dev aid: ?sandbox keeps a throwaway game in sessionStorage so testing never touches real progress.
const params = new URLSearchParams(location.search);
// Dev-only switches are compiled out of production builds (import.meta.env.DEV is false there).
const sandbox = import.meta.env.DEV && params.has('sandbox');
// Dev aid: ?demo=<screen> renders any screen from throwaway in-memory data (used by screens.html)
const demo = import.meta.env.DEV ? params.get('demo') : null;
const mem = new Map<string, string>();
/** localStorage, or an in-memory stand-in when the browser blocks storage (private modes, disabled cookies). */
function safeStorage() {
  try { const k = 'statistica:probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return browserStorage() }
  catch { const m = new Map<string, string>(); return { get: (k: string) => m.get(k) ?? null, set: (k: string, v: string) => void m.set(k, v), remove: (k: string) => void m.delete(k), keys: () => [...m.keys()] } as ReturnType<typeof browserStorage> }
}
const readPrefs = () => { try { const v = JSON.parse(localStorage.getItem('statistica:prefs') ?? '{}'); return v && typeof v === 'object' ? v : {} } catch { return {} } };
const mainAuth = new Authority(demo ? {
  get: k => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v), remove: k => void mem.delete(k), keys: () => [...mem.keys()],
} as ReturnType<typeof browserStorage> : sandbox ? {
  get: k => sessionStorage.getItem(k), set: (k, v) => sessionStorage.setItem(k, v), remove: k => sessionStorage.removeItem(k),
  keys: () => Object.keys(sessionStorage).filter(k => k.startsWith('statistica:attempt:')),
} as ReturnType<typeof browserStorage> : safeStorage());
/** Practice runs live in memory only: nothing about them reaches official storage. */
const practiceAuth = new Authority({ get: k => mem.get(`p:${k}`) ?? null, set: (k, v) => void mem.set(`p:${k}`, v), remove: k => void mem.delete(`p:${k}`) });
let auth = mainAuth;
const scene = new Scene(document.getElementById('space') as HTMLCanvasElement);
const prefs = readPrefs() as { reducedMotion?: boolean; sound?: boolean; music?: boolean; sfxVol?: number; musicVol?: number; relaxed?: boolean };
sfx.enabled = prefs.sound ?? true; sfx.volume = prefs.sfxVol ?? 0.8;
musicPrefs.enabled = prefs.music ?? true; musicPrefs.volume = prefs.musicVol ?? 0.55;
const savePrefs = () => { try { localStorage.setItem('statistica:prefs', JSON.stringify(prefs)) } catch { /* storage blocked */ } applyLevels() };
// Browsers only allow audio after a user gesture: the first tap or key starts the music.
// (pointerdown is not a user activation for touch on iOS; pointerup/touchend/click are)
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;
const unlockAudio = () => { play.unlock(); if (play.running()) UNLOCK_EVENTS.forEach(ev => removeEventListener(ev, unlockAudio)) };
UNLOCK_EVENTS.forEach(ev => addEventListener(ev, unlockAudio, { passive: true }));
const applyPrefs = () => {
  const rm = prefs.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene.reducedMotion = rm; document.body.classList.toggle('rm', rm);
};
applyPrefs();

let attempt: Attempt | null = null;
const syncGold = (a: Attempt | null) => (scene.golden = !!a?.rounds.some(r => r.receipt?.points === 100));
let timerId = 0;
const fmt = (n: number) => n.toLocaleString('en-US');
/** Phones and tablets get the in-game number pad instead of the native keyboard. */
const touch = matchMedia('(pointer: coarse)').matches;
const h = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const say = (s: string) => { live.textContent = ''; setTimeout(() => (live.textContent = s), 30) };
const markColor = (p: number) => `rgb(${p >= 100 ? '255,210,90' : p >= 95 ? '90,216,255' : p >= 85 ? '90,255,176' : p >= 65 ? '184,240,74' : p >= 40 ? '255,162,74' : '255,72,96'})`; // tier colours

function hud(right: string) {
  const prac = attempt?.mode === 'practice';
  if (!attempt) return `<header class="hud"><div class="logo">STATISTICA</div><div>${right}</div></header>`;
  const a = attempt, total = Number(a.totalPoints) || 0;
  const pips = a.rounds.map((r, i) => `<i class="${r.receipt ? 'done' : i === a.currentIndex ? 'now' : ''}"></i>`).join('');
  return `<header class="topbar">
    <div class="chip"><small>SCORE</small><b id="hud-score">${total}</b></div>
    <div class="prog" aria-label="Question ${a.currentIndex + 1} of 7"><div class="pips">${pips}</div><small>${prac ? 'PRACTICE · ' : ''}QUESTION ${a.currentIndex + 1} OF 7</small></div>
    <div class="corner">${right}</div></header>`;
}

// ---------- Home ----------
function home() {
  clearInterval(timerId);
  auth = mainAuth;
  const d = auth.getDaily();
  const a = d.resumable ?? d.today;
  attempt = null;
  scene.setTotal(a?.totalPoints ?? 0); syncGold(a); music.setIntensity(1);
  const label = !a ? 'Play Daily Challenge' : a.state === 'completed' ? 'View Results' : a.state === 'expired' ? 'Challenge Closed' : 'Resume';
  const resetIn = () => { const ms = d.nextResetAt - Date.now(); const hh = Math.floor(ms / 3.6e6), mm = Math.floor(ms / 6e4) % 60; return `${hh}h ${String(mm).padStart(2, '0')}m` };
  app.innerHTML = `${hud(`<button class="icon-btn" data-go="settings" aria-label="Settings">⚙</button>`)}
    <div class="spacer"></div>
    <section class="dock home fade-in">
      <h1 class="title" data-text="STATISTICA">STATISTICA</h1>
      <p class="tag">HOW FAR CAN YOUR KNOWLEDGE TAKE YOU?</p><p class="fine top"><span class="nw">7 questions · 30 seconds each.</span> <span class="nw">Closer guesses fly farther.</span></p>
      <button class="btn" id="play" ${a?.state === 'expired' ? 'disabled' : ''}>${label}</button>
      <p class="fine">DAILY CHALLENGE #${String(Number(a?.ordinal ?? d.ordinal) || 0).padStart(3, '0')}<span class="sep"> · </span><br class="brk">Next challenge in <span id="reset">${resetIn()}</span></p>
      ${d.damaged ? `<p class="err">Saved progress for today is damaged and can’t be replayed officially.</p>` : ''}
      <nav class="nav"><button class="link" data-go="how">How to Play</button><button class="link" data-go="stats">Statistics</button><button class="link" data-go="practice" aria-label="Practice past days">Practice<span class="long"> past days</span></button></nav>
    </section>`;
  clearInterval(timerId);
  // tick the countdown; once midnight Pacific passes, rebuild the home screen for the new day
  timerId = window.setInterval(() => {
    const el = document.getElementById('reset'); if (!el) return clearInterval(timerId);
    if (Date.now() >= d.nextResetAt) return home();
    el.textContent = resetIn();
  }, 15_000);
  const play = document.getElementById('play') as HTMLButtonElement;
  play.disabled = play.disabled || d.damaged;
  play.onclick = () => {
    try { attempt = auth.startOrResume(a?.challengeId, prefs.relaxed ? 60 : 30); } catch (e) { return alertErr(e) }
    attempt.state === 'completed' ? results() : roundView();
  };
  play.focus();
  bindNav();
}

function bindNav() {
  app.querySelectorAll<HTMLElement>('[data-go]').forEach(el => (el.onclick = () => ({ home, how, stats, settings, terms, practice } as Record<string, () => void>)[el.dataset.go!]()));
}

// ---------- Question ----------
function roundView() {
  const a = attempt!;
  if (a.state === 'completed') return results();
  const r = a.rounds[a.currentIndex];
  if (r.receipt) return reveal(r.receipt);
  const prompt = auth.prompt(a);
  app.innerHTML = `${hud(`<button class="icon-btn" data-go="settings" aria-label="Settings (timer keeps running)">⚙</button>`)}
    <div class="spacer"></div>
    <section class="qpanel fade-in"><div class="kicker"><span>${a.mode === 'practice' ? 'PRACTICE · ' : ''}${h(prompt.categoryId.toUpperCase())}</span><span>QUESTION ${prompt.position} OF 7</span></div>
      <h2 class="prompt" id="q" tabindex="-1">${h(prompt.prompt)}</h2></section>
    <form class="dock inputbar fade-in" id="f" novalidate>
      <div class="ring" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" class="track"/><circle cx="20" cy="20" r="17" class="arc" id="ring"/></svg><span id="timer" role="timer">30</span></div>
      <div class="field"><input id="g" ${touch ? 'readonly inputmode="none" tabindex="-1"' : 'inputmode="text"'} autocomplete="off" aria-label="Your guess in ${h(prompt.unitLabel)}" aria-describedby="q err" placeholder="your estimate…" /><span class="unit">${h(prompt.unitLabel)}</span></div>
      <button class="btn lock" id="lock">LOCK IN</button>
      ${touch ? `<div class="keypad" role="group" aria-label="Number pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', prompt.decimalPlaces > 0 ? '.' : '000', '0', 'del']
        .map(k => k ? `<button type="button" class="key${k === 'del' ? ' del' : ''}" data-k="${k}" aria-label="${k === 'del' ? 'Delete' : k === '000' ? 'Three zeros' : k}">${k === 'del' ? '⌫' : k}</button>` : '<span></span>').join('')}</div>` : ''}
    </form>
    <div class="dock err" id="err" role="alert"></div>`;
  bindNav();
  const input = document.getElementById('g') as HTMLInputElement;
  const err = document.getElementById('err')!;
  const timer = document.getElementById('timer')!;
  const ring = document.getElementById('ring')!;
  // Deadline starts only now that prompt + input are on screen.
  let deadlineAt: number;
  try { ({ deadlineAt } = auth.beginRound(a)) } catch (e) { return alertErr(e) }
  say(`Question ${prompt.position} of 7. ${prompt.prompt} Answer in ${prompt.unitLabel}.`);
  let rev = r.draft?.rev ?? 0;
  if (r.draft) input.value = r.draft.raw;
  if (!touch) input.focus();
  // Built-in number pad on touch screens: the native keyboard would scroll the page and hide the scene.
  document.querySelectorAll<HTMLButtonElement>('.keypad .key').forEach(b => {
    b.onpointerdown = e => e.preventDefault(); // keep focus where it is
    b.onclick = () => {
      const k = b.dataset.k!;
      let v = input.value.replace(/,/g, '');
      const add = (c: string) => {
        if (v.replace('.', '').length >= 15) return;
        const dec = v.split('.')[1];
        if (dec !== undefined && dec.length >= prompt.decimalPlaces) return;
        v = v === '0' ? c : v + c;
      };
      if (k === 'del') v = v.slice(0, -1);
      else if (k === '.') { if (!v.includes('.')) v = (v || '0') + '.' }
      else if (k === '000') { if (v && v !== '0') for (let i = 0; i < 3; i++) add('0') }
      else add(k);
      const [ip, dp] = v.split('.');
      input.value = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (dp !== undefined ? `.${dp}` : '');
      if ('vibrate' in navigator && (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) navigator.vibrate?.(6);
      input.dispatchEvent(new Event('input'));
    };
  });
  input.oninput = () => {
    input.value = input.value.replace(touch ? /[^\d.,]/g : /[^\d.,a-zA-Z\s_^*+\u00d7]/g, '');
    err.textContent = '';
    play.key();
    try { auth.saveDraft(a, ++rev, input.value) } catch { /* deadline passed; tick handles it */ }
  };
  let announced = new Set<number>(); let lastTick = -1;
  const tick = () => {
    const left = Math.max(0, deadlineAt - Date.now());
    const s = Math.ceil(left / 1000);
    timer.textContent = String(s);
    ring.style.strokeDashoffset = String(106.8 * (1 - left / (a.timerSeconds * 1000)));
    timer.parentElement!.classList.toggle('low', s <= 5);
    for (const m of [10, 5]) if (s === m && !announced.has(m)) { announced.add(m); say(`${m} seconds left`) }
    if (s <= 5 && s > 0 && s !== lastTick) { lastTick = s; play.tick() }
    if (left <= 0 && !a.rounds[a.currentIndex].receipt) { clearInterval(timerId); reveal(auth.resolveTimeout(a)) }
  };
  clearInterval(timerId); timerId = window.setInterval(tick, 200); tick();
  const opId = `lock-${a.attemptId}-${a.currentIndex}`; // stable per round: repeated taps return one receipt
  (document.getElementById('f') as HTMLFormElement).onsubmit = e => {
    e.preventDefault();
    try {
      const rc = auth.lockAnswer(a, opId, input.value);
      input.blur(); // close the mobile keyboard before the reveal
      play.lock();
      clearInterval(timerId); reveal(rc);
    } catch (x) {
      if (x instanceof RuleError && x.code === 'INVALID_INPUT') { err.textContent = x.message; if (!touch) input.focus(); }
      else alertErr(x);
    }
  };
}

// ---------- Reveal ----------
function reveal(rc: AnswerReceipt) {
  const a = attempt!;
  const last = a.currentIndex === 6;
  const prevTotal = rc.cumulativeTotal - rc.points;
  const guess = rc.normalizedGuess === null ? '—' : fmt(rc.normalizedGuess);
  const tier = rc.normalizedGuess === null ? 'way-off' : rc.accuracyLabel.toLowerCase().replace(' ', '-');
  const g = rc.normalizedGuess;
  const offPct = g === null ? 0 : Math.abs(g - rc.actualAnswer) / rc.actualAnswer * 100;
  const ratio = g === null ? 1 : Math.max(g / rc.actualAnswer, rc.actualAnswer / g);
  const isPct = BANK.find(x => x.revisionId === a.rounds[a.currentIndex].revisionId)?.unitLabel === '%';
  const offPts = g === null ? 0 : Math.round(Math.abs(g - rc.actualAnswer));
  const offText = g === null ? '' : g === rc.actualAnswer ? 'Exact!'
    : isPct ? `${offPts} point${offPts === 1 ? '' : 's'} ${g > rc.actualAnswer ? 'high' : 'low'}`
    : ratio >= 2 ? `${ratio < 10 ? ratio.toFixed(1) : Math.round(ratio)}× too ${g > rc.actualAnswer ? 'high' : 'low'}`
    : `${offPct < 1 ? offPct.toFixed(1) : Math.round(offPct)}% ${g > rc.actualAnswer ? 'high' : 'low'}`;
  app.innerHTML = `${hud('')}
    <div class="spacer"></div>
    <section class="dock reveal tier-${tier}" id="rv">
      <div class="compare"><div class="guess"><small>YOUR GUESS</small><b>${guess}</b> <span class="src">${rc.normalizedGuess === null ? 'No answer' : h(rc.unitLabel)}</span></div>
        <div class="actual fade-in"><small>ACTUAL ANSWER</small><b>${fmt(rc.actualAnswer)}</b> <span class="src">${h(rc.unitLabel)}</span></div></div>
      <div class="award"><span class="pts" id="pts">+0</span><span class="tierpill">${rc.normalizedGuess === null ? 'No Answer' : rc.accuracyLabel}</span></div>
      <div class="meterrow"><div class="meter" aria-hidden="true"><i id="meter"></i></div>${offText ? `<span class="off">${offText}</span>` : ''}</div>
      <div class="morewrap">
        <div id="more" style="opacity:0;transition:opacity .3s">
          <p class="src srcline"><a href="${h(rc.source.url)}" target="_blank" rel="noopener">${h(rc.source.publisher)} — ${h(rc.source.title)} ↗</a></p>
          <button class="btn" id="next" style="margin-top:12px">${last ? 'View Results' : 'Next Question'}</button>
        </div>
        <button class="link skipover" id="skip">Skip animation</button>
      </div>
    </section>`;
  say(`Actual answer ${fmt(rc.actualAnswer)} ${rc.unitLabel}. ${rc.points} points, ${rc.accuracyLabel}. Total ${rc.cumulativeTotal}.`);
  const pts = document.getElementById('pts')!, more = document.getElementById('more')!, score = document.getElementById('hud-score')!;
  const next = document.getElementById('next') as HTMLButtonElement;
  let done = false;
  more.inert = true; // hidden Next/source can't be tapped or tabbed to until the reveal settles
  const settle = () => {
    if (done) return; done = true;
    pts.textContent = `+${rc.points}`; score.textContent = String(rc.cumulativeTotal);
    (document.getElementById('meter') as HTMLElement).style.width = `${rc.points}%`;
    if (rc.points < 40 && !scene.reducedMotion) document.getElementById('rv')?.classList.add('shake');
    
    more.style.opacity = '1'; more.inert = false;
    document.getElementById('skip')?.remove(); next.focus();
  };
  syncGold(a);
  const fb = scene.feedback(rc.points, rc.cumulativeTotal);
  music.setIntensity(intensityFor(rc.cumulativeTotal));
  scene.flashWith(TIER_RGB[tier], rc.points >= 85 ? 0.55 : rc.points < 40 ? 0.45 : 0.25);
  play.feedback(fb);
  const label = rc.normalizedGuess === null ? 'NO ANSWER' : rc.accuracyLabel.toUpperCase();
  const banner = fb.kind === 'gold' ? ['BULLSEYE!', 'gold'] : fb.kind === 'bad' ? [label, 'bad'] : fb.kind === 'nudge' && !fb.warp ? null
    : [fb.warp ? `${label} · ${destinationFor(rc.cumulativeTotal).name.toUpperCase()}` : label, fb.kind === 'boost' ? 'boost' : 'hyper'];
  document.querySelectorAll('.banner').forEach(b => b.remove());
  if (banner && !scene.reducedMotion) {
    const el = document.createElement('div'); el.className = `banner ${banner[1]}`; el.textContent = banner[0]; el.setAttribute('aria-hidden', 'true');
    el.style.animationDuration = `${Math.max(1400, fb.duration)}ms`;
    document.body.appendChild(el); setTimeout(() => el.remove(), Math.max(1400, fb.duration) + 100);
  }
  pts.classList.add(`tier-${fb.kind}`);
  if (scene.reducedMotion) settle();
  else {
    const t0 = performance.now() + 500;
    const step = (t: number) => {
      if (done) return;
      const k = Math.max(0, Math.min(1, (t - t0) / 650));
      pts.textContent = `+${Math.round(rc.points * k)}`;
      score.textContent = String(prevTotal + Math.round(rc.points * Math.max(0, Math.min(1, (t - t0 - 400) / 500))));
      (document.getElementById('meter') as HTMLElement).style.width = `${rc.points * k}%`;
      if (k >= 1 && !pts.classList.contains('pulse')) { pts.classList.add('pulse'); burst(pts, rc.points, tier) }
      if (t - t0 > 1300) settle(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  document.getElementById('skip')!.onclick = () => { scene.settle(); settle() };
  next.onclick = () => { if (!done) return; document.querySelectorAll('.banner').forEach(b => b.remove()); scene.settle(); if (last) return results(); try { auth.next(a) } catch (e) { return alertErr(e) } roundView(); };
}

const TIER_RGB: Record<string, string> = { bullseye: '255,210,90', 'dead-on': '90,216,255', sharp: '90,255,176', close: '184,240,74', ballpark: '255,162,74', 'way-off': '255,72,96' };
/** Spark burst from the points number: count and spread grow with accuracy. */
function burst(from: HTMLElement, points: number, tier: string) {
  if (scene.reducedMotion || points < 65) return;
  const n = points >= 100 ? 70 : points >= 95 ? 40 : points >= 85 ? 24 : 10;
  const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const col = TIER_RGB[tier];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'); p.className = 'spark';
    const a = Math.random() * Math.PI * 2, d = (points >= 100 ? 160 : points >= 95 ? 120 : 80) * (0.4 + Math.random() * 0.8);
    p.style.cssText = `left:${cx}px;top:${cy}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 20}px;--c:rgb(${col});--s:${2 + Math.random() * (points >= 100 ? 5 : 3)}px;animation-duration:${600 + Math.random() * 700}ms`;
    document.body.appendChild(p); setTimeout(() => p.remove(), 1400);
  }
}

// ---------- Results ----------
const tierOf = (p: number, answered = true) => !answered ? 'way-off' : p >= 100 ? 'bullseye' : p >= 95 ? 'dead-on' : p >= 85 ? 'sharp' : p >= 65 ? 'close' : p >= 40 ? 'ballpark' : 'way-off';

function results() {
  const a = attempt!;
  const shipIcon = forgeShip(SHIPS[0], scene.golden ? GOLD_PAL : RED_PAL).toDataURL();
  clearInterval(timerId);
  const prac = a.mode === 'practice';
  const total = Number(a.totalPoints) || 0, dest = destinationFor(total), num = String(Number(a.ordinal) || 0).padStart(3, '0');
  scene.setTotal(total);
  const recs = a.rounds.map(r => ({ rc: r.receipt!, q: BANK.find(x => x.revisionId === r.revisionId)! }));
  const bulls = recs.filter(x => x.rc.points === 100).length;
  const avg = Math.round(total / 7);
  const share = `STATISTICA #${num} · ${dest.name} · ${total}/${MAX_TOTAL}${a.timerSeconds === 60 ? ' · relaxed timer' : ''}\n${recs.map(x => ({ bullseye: '🟨', 'dead-on': '🟦', sharp: '🟩', close: '🟩', ballpark: '🟧', 'way-off': '🟥' } as Record<string, string>)[tierOf(x.rc.points, x.rc.normalizedGuess !== null)]).join('')}\nhttps://playstatistica.com`;
  app.innerHTML = `<header class="hud"><div class="logo">STATISTICA</div><div></div></header>
    <div class="results-page">
    <section class="sumcard fade-in tier-${tierOf(avg)}">
      <div class="sumhead"><span>${prac ? 'PRACTICE' : 'DAILY CHALLENGE'} #${num}</span><span>${new Date(`${dateForOrdinal(a.ordinal)}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}</span></div>
      <div class="sumscore" role="img" aria-label="Score ${total} out of ${MAX_TOTAL}"><b id="big">0</b><span>/ ${MAX_TOTAL}</span></div>
      <div class="sumdest">${dest.name.toUpperCase()}</div>
      <div class="journey" aria-label="Reached ${dest.name}, ${DESTINATIONS.indexOf(dest) + 1} of 8 destinations">
        <div class="jline"><i id="summeter"></i></div>
        ${DESTINATIONS.map((x, i) => `<span class="jstop ${total >= x.min ? 'on' : ''} ${x.id === dest.id ? 'here' : ''}" style="left:${(i / 7) * 100}%" title="${x.name}"></span>`).join('')}
        <img class="jship" id="jship" src="${shipIcon}" alt="" style="left:0%">
      </div>
      <div class="jends"><span>LIFTOFF</span><span>INFINITY</span></div>
      <div class="bars" aria-label="Points per question">${recs.map((x, i) => {
        const t = tierOf(x.rc.points, x.rc.normalizedGuess !== null);
        return `<div class="bar t-${t}"><b>${x.rc.points}</b><span class="col"><i style="height:${Math.max(4, x.rc.points)}%;animation-delay:${300 + i * 80}ms"></i></span><small>Q${i + 1}</small></div>`;
      }).join('')}</div>
      ${prac ? '<p class="fine practice-note">PRACTICE · NOT SCORED OR SHARED</p>' : '<div class="row"><button class="btn" id="share">Share</button></div>\n      <div class="err" id="copied" role="status" style="color:var(--muted);text-align:center"></div>'}
    </section>
    <section class="answers">
      <h3 class="bdtitle">Your answers</h3>
      <ol class="breakdown">${recs.map(({ rc, q }, i) => {
        const t = tierOf(rc.points, rc.normalizedGuess !== null);
        return `<li class="qrow tier-${t}" style="animation-delay:${120 + i * 45}ms">
          <span class="qn">${String(i + 1).padStart(2, '0')}</span>
          <div class="qbody">
            <p class="qp">${h(q.prompt)}</p>
            <div class="qnums"><span><small>You</small><b class="g">${rc.normalizedGuess === null ? '—' : fmt(rc.normalizedGuess)}</b></span><span><small>Answer</small><b>${fmt(rc.actualAnswer)}</b><em>${h(rc.unitLabel)}</em></span>
            <a class="qsrc" href="${h(rc.source.url)}" target="_blank" rel="noopener">${h(rc.source.publisher)} ↗</a></div>
          </div>
          <div class="qpts"><b>${rc.points}</b><small>${rc.normalizedGuess === null ? 'No answer' : rc.accuracyLabel}</small></div>
          <span class="qline"><i style="width:${rc.points}%"></i></span>
        </li>`;
      }).join('')}</ol>
    </section>
    <button class="link homebtn" data-go="home">${prac ? 'Back to home' : 'Back to Home'}</button>
    </div>`;
  bindNav();
  play.final(total);
  music.setIntensity(intensityFor(total));
  say(`Final score ${total} out of ${MAX_TOTAL}. Destination ${dest.name}.`);
  const big = document.getElementById('big')!, meter = document.getElementById('summeter')!;
  const stop = (DESTINATIONS.indexOf(dest) / 7) * 100;
  requestAnimationFrame(() => { meter.style.width = `${stop}%`; (document.getElementById('jship') as HTMLElement).style.left = `${stop}%` });
  if (scene.reducedMotion) big.textContent = String(total);
  else { const t0 = performance.now(); const step = (t: number) => { const k = Math.min(1, (t - t0) / 1600); big.textContent = String(Math.round(total * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); else big.classList.add('pulse') }; requestAnimationFrame(step) }
  if (prac) return;
  const copied = document.getElementById('copied')!;
  const copy = async () => { try { await navigator.clipboard.writeText(share); copied.textContent = 'Copied.' } catch { copied.innerHTML = `<textarea readonly style="width:100%;background:none;color:inherit;border:0" onclick="this.select()">${h(share)}</textarea>` } };
  document.getElementById('share')!.onclick = () => (navigator.share ? navigator.share({ text: share }).catch(e => { if (e?.name !== 'AbortError') copy() }) : copy());
}

// ---------- Secondary ----------
function panel(title: string, body: string) {
  clearInterval(timerId);
  app.innerHTML = `${hud('')}<div class="spacer"></div><section class="dock panel fade-in"><h2 tabindex="-1" id="ph">${title}</h2>${body}<div class="row"><button class="btn ghost" data-go="home">Back</button></div></section><div class="spacer"></div>`;
  bindNav(); document.getElementById('ph')!.focus();
}
function how() {
  panel('How to Play', `<ol class="steps"><li><b>Estimate</b> — type a number in the unit shown.</li><li><b>Lock In</b> — you have 30 seconds per question.</li><li><b>Travel</b> — the closer you are, the farther your ship flies. Up to 100 points each, 700 total.</li></ol>
  <p class="src"><b>Number questions</b> score by ratio: guessing half or double the answer scores the same (59).</p><p class="src"><b>Percentage questions</b> score by points off: 1 point off scores 95, 10 off scores 61.</p><p class="src">Way Off · Ballpark · Close · Sharp · Dead On · <b style="color:var(--gold)">Bullseye</b> (100). Hit a Bullseye and your ship turns gold.</p>`);
}
function stats() {
  const s = auth.stats();
  panel('Statistics', s.played ? `<div class="stats"><div><b>${s.played}</b><small>Played</small></div><div><b>${s.mean}</b><small>Average</small></div><div><b>${s.best}</b><small>Best</small></div><div><b>${s.streak}</b><small>Streak</small></div><div><b>${s.bestStreak}</b><small>Best streak</small></div></div>`
    : `<p class="fact">No completed challenges yet. Play today’s to start your record.</p>`);
  const body = document.querySelector('.dock.panel')!;
  body.querySelector('.row')!.insertAdjacentHTML('beforebegin', `<div class="row"><button class="link" id="savecopy">Copy save code</button><button class="link" id="saveload">Load save code</button></div><div id="savemsg" class="src" role="status"></div>`);
  const msg = document.getElementById('savemsg')!;
  document.getElementById('savecopy')!.onclick = async () => {
    const all: Record<string, string> = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; all[k] = localStorage.getItem(k) ?? '' } } catch { /* storage blocked */ }
    const code = encodeSave(collectSave(all));
    try { await navigator.clipboard.writeText(code); msg.textContent = 'Copied'; }
    catch { msg.innerHTML = '<textarea readonly rows="4" style="width:100%"></textarea>'; const t = msg.querySelector('textarea')!; t.value = code; t.focus(); t.select(); }
  };
  document.getElementById('saveload')!.onclick = () => {
    const code = prompt('Paste your save code'); if (code === null) return;
    const data = decodeSave(code);
    // Every saved round must point at a question this build knows, or the results screen can't render it.
    const known = new Set(BANK.map(q => q.revisionId));
    if (data && Object.entries(data).some(([k, v]) => k.startsWith('statistica:attempt:') && (JSON.parse(v).rounds as { revisionId: string }[]).some(r => !known.has(r.revisionId)))) { alert("That save code didn't work."); return; }
    if (!data) { alert("That save code didn't work."); return; }
    if (!confirm('Replace progress on this device?')) return;
    const mine = () => Object.keys(localStorage).filter(k => k.startsWith('statistica:') && !k.startsWith('statistica:practice:'));
    const snap: Record<string, string> = {};
    try {
      for (const k of mine()) snap[k] = localStorage.getItem(k) ?? '';
      mine().forEach(k => localStorage.removeItem(k));
      for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
    } catch {
      try { mine().forEach(k => localStorage.removeItem(k)); for (const [k, v] of Object.entries(snap)) localStorage.setItem(k, v) } catch { /* best effort */ }
      alert("That save code didn't work."); return;
    }
    location.reload();
  };
}
function practice() {
  const today = mainAuth.getDaily().ordinal;
  const items = Array.from({ length: Math.max(0, today - 1) }, (_, i) => today - 1 - i);
  panel('Practice past days', items.length ? `<p class="src">Unscored. Nothing here changes your stats or streak.</p><div class="archive">${items.map(n =>
    `<button class="link" data-ord="${n}">#${String(n).padStart(3, '0')} · ${new Date(`${dateForOrdinal(n)}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}</button>`).join('')}</div>`
    : `<p class="fact">No past days yet. Come back tomorrow.</p>`);
  app.querySelectorAll<HTMLElement>('[data-ord]').forEach(el => (el.onclick = () => {
    auth = practiceAuth;
    try { attempt = practiceAuth.startPractice(Number(el.dataset.ord), prefs.relaxed ? 60 : 30) } catch (e) { auth = mainAuth; return alertErr(e) }
    scene.setTotal(0); syncGold(null); music.setIntensity(1);
    roundView();
  }));
}
function terms() {
  panel('Terms & notices', `<div class="tos">
    <p><b>Free, independent game.</b> Statistica is a free, non-commercial indie game made for fun. It is provided as is, without warranties of any kind.</p>
    <p><b>Not affiliated.</b> Statistica is not affiliated with, endorsed by, or connected to STATISTICA® software, TIBCO, Cloud Software Group, or any of their products. Any similarity in name is coincidental. All trademarks belong to their respective owners.</p>
    <p><b>Facts.</b> Questions are based on publicly available sources, which are linked after each answer. Figures can change or be wrong; please don't rely on them for anything important.</p>
    <p><b>Your data.</b> There are no accounts. Your progress and settings are stored only in this browser on this device, and you can erase them from Settings.</p>
    <p><b>Credits.</b> Fonts: Jersey 15 and Inter, under the SIL Open Font License. All artwork is generated by the game's own code.</p>
  </div>`);
}

function settings() {
  const wasPlaying = attempt && attempt.state === 'active';
  panel('Settings', `<div class="audio-row"><label class="opt">Music <input type="checkbox" id="mus" ${musicPrefs.enabled ? 'checked' : ''}></label><input type="range" class="vol" id="musVol" min="0" max="100" value="${Math.round(musicPrefs.volume * 100)}" aria-label="Music volume"></div>
    <div class="audio-row"><label class="opt">Sound effects <input type="checkbox" id="snd" ${sfx.enabled ? 'checked' : ''}></label><input type="range" class="vol" id="sndVol" min="0" max="100" value="${Math.round(sfx.volume * 100)}" aria-label="Sound effects volume"></div>
    <label class="opt">Reduced motion <input type="checkbox" id="rm" ${scene.reducedMotion ? 'checked' : ''}></label>
    <label class="opt">Relaxed timer (60 seconds per question) <input type="checkbox" id="relaxed" ${prefs.relaxed ? 'checked' : ''}></label>
    <p class="src">Applies to new attempts only.</p>
    <p class="src">${wasPlaying ? 'Your timer keeps running while this is open. ' : ''}</p>
    <button class="link" id="reset" style="color:var(--bad)">Reset local data…</button>
    <button class="link tos-link" data-go="terms">Terms &amp; notices</button>`);
  (document.getElementById('rm') as HTMLInputElement).onchange = e => { prefs.reducedMotion = (e.target as HTMLInputElement).checked; localStorage.setItem('statistica:prefs', JSON.stringify(prefs)); applyPrefs() };
  const el = (id: string) => document.getElementById(id) as HTMLInputElement;
  el('relaxed').onchange = () => { prefs.relaxed = el('relaxed').checked; savePrefs() };
  el('snd').onchange = () => { prefs.sound = sfx.enabled = el('snd').checked; savePrefs(); if (sfx.enabled) play.tick() };
  el('mus').onchange = () => { prefs.music = musicPrefs.enabled = el('mus').checked; savePrefs(); musicPrefs.enabled ? music.start() : music.stop() };
  el('musVol').oninput = () => { prefs.musicVol = musicPrefs.volume = +el('musVol').value / 100; savePrefs() };
  el('sndVol').oninput = () => { prefs.sfxVol = sfx.volume = +el('sndVol').value / 100; savePrefs() };
  el('sndVol').onchange = () => play.key();
  document.getElementById('reset')!.onclick = () => { if (confirm('Erase all local progress and statistics on this device?')) { Object.keys(localStorage).filter(k => k.startsWith('statistica:')).forEach(k => localStorage.removeItem(k)); location.reload() } };
  if (wasPlaying) app.querySelector<HTMLElement>('[data-go="home"]')!.onclick = () => roundView();
}

function alertErr(e: unknown) {
  if (e instanceof RuleError && ['ATTEMPT_EXPIRED', 'STALE_REVISION', 'NOT_READY', 'ALREADY_FINALIZED'].includes(e.code)) { home(); toast(e.message); return }
  const msg = e instanceof Error ? e.message : 'Something went wrong.';
  app.insertAdjacentHTML('beforeend', `<p class="err" role="alert" style="text-align:center">${h(msg)}</p>`);
}

/** A short message that floats above whatever screen is showing. */
function toast(msg: string) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}

/** Play one round to land near a target award (demo only). */
function demoRound(pts: number) {
  const a = attempt!; auth.beginRound(a);
  const q = BANK.find(x => x.revisionId === a.rounds[a.currentIndex].revisionId)!;
  if (pts <= 0) return auth.resolveTimeout(a);
  const f = 10 ** q.decimalPlaces, A = q.canonicalAnswer, r = (pts / 100) ** (4 / 3);
  // try low/high guesses at the question's precision; keep whichever scores closest to the target
  let g = A, best = Infinity;
  const cands = q.unitLabel === '%' ? Array.from({ length: 100 }, (_, i) => i + 1)
    : [A * r, A / r].flatMap(base => [-3, -2, -1, 0, 1, 2, 3].map(k => Math.round(base * f + k) / f));
  for (const raw of cands) {
    const c = Math.min(q.inputMax, Math.max(q.inputMin, raw));
    if (c <= 0) continue;
    const d = Math.abs(scoreGuess(c, A, q.decimalPlaces, q.unitLabel) - pts);
    if (d < best) { best = d; g = c }
  }
  return auth.lockAnswer(a, `demo-${a.currentIndex}`, g.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: q.decimalPlaces }));
}
function demoGame(total: number) {
  const given = params.get('scores')?.split(',').map(Number);
  // a realistic spread around the target total rather than seven identical scores
  const shape = [1.35, 0.35, 1.15, 1.25, 1.3, 0.25, 1.05], sum = shape.reduce((x, y) => x + y, 0);
  const per = given?.length === 7 ? given : shape.map(w => Math.max(0, Math.min(100, Math.round((total * w) / sum))));
  attempt = auth.startOrResume();
  per.forEach((p, i) => { demoRound(p); if (i < 6) auth.next(attempt!) });
}
function runDemo(kind: string) {
  const total = Number(params.get('total') ?? 520), pts = Number(params.get('pts') ?? 92), at = Number(params.get('at') ?? 0);
  switch (kind) {
    case 'how': return how();
    case 'settings': return settings();
    case 'stats': demoGame(total); attempt = null; return stats();
    case 'stats-empty': return stats();
    case 'question': {
      attempt = auth.startOrResume();
      for (let i = 0; i < at; i++) { demoRound(85); auth.next(attempt) }
      scene.setTotal(attempt.totalPoints); return roundView();
    }
    case 'reveal': {
      attempt = auth.startOrResume();
      for (let i = 0; i < at; i++) { demoRound(Number(params.get('prev') ?? 80)); auth.next(attempt) }
      scene.setTotal(attempt.totalPoints); scene.golden = params.has('golden');
      return reveal(demoRound(pts));
    }
    case 'results': demoGame(total); scene.golden = attempt!.rounds.some(r => r.receipt?.points === 100); return results();
    case 'home-resume': attempt = auth.startOrResume(); auth.beginRound(attempt); attempt = null; return home();
    case 'home-done': demoGame(total); attempt = null; return home();
    default: return home();
  }
}
if (demo) runDemo(demo); else if (params.has('practice')) { history.replaceState(null, '', location.pathname); practice() } else home(); // ?practice opens the past-days list (linked from /day/ pages)
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ }) });

// Dev aid: ?region=0-7 previews a destination's art.
const dbg = import.meta.env.DEV ? new URLSearchParams(location.search).get('region') : null;
if (dbg !== null) scene.setTotal(Number(dbg) * 100);
