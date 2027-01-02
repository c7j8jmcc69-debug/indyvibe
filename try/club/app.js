// Indy Vibe web app prototype: builders (apps, tests, results, rating), testers (queue, browser recorder,
// file upload), credits and the owner's queue. Vanilla JS, no build step (build plan: framework-free).
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const main = $('#main');
const state = { me: null, balance: 0, tester: null }; // tester: signed in on the paid testers' side (tester.js)
const fmtTime = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const fmtDate = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// The deadline that applies now. A test that isn't started within an hour goes back on the list (START_WITHIN, src/club.js). A phone
// test has started once they press "Start the test"; they then have a day to upload it.
// A website for either device is tested on the one they're using now.
const onLaptop = (app) => app.platform === 'web_desktop' || (!!app.any_device && !HANDHELD);
const dueLine = (a) => (a.status !== 'claimed' || a.start_by >= a.submit_by ? `Send it by ${fmtDate(a.submit_by)}`
  : onLaptop(a.app) ? `Start recording by ${fmtDate(a.start_by)} and send it by ${fmtDate(a.submit_by)}` : new Date(a.start_by) - new Date(a.claimed_at) < 2 * 3600000 ? `Start by ${fmtDate(a.start_by)}` : `Upload your recording by ${fmtDate(a.start_by)}`);
const mb = (b) => `${(b / 1048576).toFixed(1)} MB`;
// What this device is, in a word, for the builder's results. Never a model or a version.
function deviceKind() {
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  return /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'Chromebook' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
}
// How a test was made, for its builder. An uploaded video may have been recorded on another device, so it only says where it came from.
const DEVICE_NAMES = { iPhone: 'an iPhone', iPad: 'an iPad', Android: 'an Android device', Mac: 'a Mac', Windows: 'a Windows computer', Chromebook: 'a Chromebook', Linux: 'a Linux computer' };
function madeOn(rec) {
  if (rec.path === 'ios') return 'recorded on iPhone';
  const d = rec.device_info || {}; const on = Object.hasOwn(DEVICE_NAMES, d.os || '') ? DEVICE_NAMES[d.os] : '';
  if (rec.path !== 'browser') return on ? `uploaded from ${on}` : 'recorded and uploaded';
  const browser = /^(Google Chrome|Chrome|Microsoft Edge|Firefox|Safari|Brave|Opera)\b/.exec(d.browser || '')?.[1].replace(/^(Google|Microsoft) /, '') || '';
  return on ? `recorded on ${on}${browser ? ` in ${browser}` : ''}` : 'recorded in the browser';
}
function autoGrow(root = document) {
  if (CSS.supports('field-sizing', 'content')) return;
  $$('textarea', root).forEach((t) => { const fit = () => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 4}px`; }; t.addEventListener('input', fit); fit(); });
}
const LOCAL = false;
if (LOCAL) $('.proto-bar').hidden = false;
let siteOn = false; // apps can be shown on our public home page (src/site-apps.js)
let openCats = false; // builders choose whether people who build in the same category can test their app. Set before any form is drawn: they all wait for info
const info = fetch('/api/info').then((r) => r.json()).then((i) => { if (i.beta) $('.beta-bar').hidden = false; openCats = !!i.open_categories; siteOn = !!i.site_apps; return i; }).catch(() => ({}));
const isFree = () => state.me?.plan === 'free';
const FIVE = 5; // tests we recommend per app (src/first-test.js has the same number)
const byDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
// How far an app is towards five tests, and why five. Sources: see fiveSection in src/free.js.
const fiveMeter = (n) => `<div class="meter" role="img" aria-label="${Math.min(n, FIVE)} of ${FIVE} tests done"><i style="width:${(Math.min(n, FIVE) / FIVE) * 100}%"></i></div>`;
// How many more to ask for, after the ones already asked for.
const stillNeeds = (a) => FIVE - a.tests_done - (a.tests_coming || 0);
// Always names its app: with several apps, "1 of 5" alone reads as the one below it. Outlined like the apps, so it holds its own above them.
const fiveCard = (n, app, button = 'lime') => (n >= FIVE ? `<section class="card"><img class="mascot" src="duo-party.webp" width="400" height="302" alt="" style="width:170px"><h2>${app ? `${esc(app.name)} has had ${n} tests` : `You have ${n} tests`}</h2><p>That's enough to see the pattern. Fix what several people hit first, then test the new version.</p></section>` : `<section class="card stack"><h2>${app ? `${esc(app.name)} has had ${n} of ${FIVE} recommended tests` : `${n} of ${FIVE} recommended tests`}</h2>${fiveMeter(n)}
  <p><strong>One person shows you their problems. Five show you the pattern.</strong> You'll know what to fix first, what can wait, and how five people react to your price.</p>
  <p class="small muted">Why five? Usability researcher Jakob Nielsen found that <a href="https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/" target="_blank" rel="noopener">five testers find about 85% of the problems</a>, on average. Google Ventures' <a href="https://www.gv.com/sprint/" target="_blank" rel="noopener">Design Sprint</a> tests with five people too.</p>
  ${app?.tests_coming ? `<p>${stillNeeds(app) > 0 ? `You've already asked for ${app.tests_coming} more.` : 'You\'ve already asked for enough testers to reach five.'}</p>` : ''}
  ${button && (!app || stillNeeds(app) > 0) ? `<a class="btn ${button}" href="#/more${app ? `?app=${app.id}` : ''}">Get ${app ? stillNeeds(app) : FIVE - n} more</a>` : ''}</section>`);
// The app's own icon, or a coloured tile with its first letter. Decorative: the name is always beside it.
const appIcon = (a) => (a.icon ? `<img class="app-icon" src="${esc(a.icon)}" alt="" width="56" height="56">`
  : `<span class="app-icon tile t${[...String(a.name)].reduce((n, c) => n + c.codePointAt(0), 0) % 3}" aria-hidden="true">${esc([...String(a.name).trim()][0]?.toUpperCase() || '?')}</span>`);
const tagline = (a) => (a.tagline ? `<br><span class="small">${esc(a.tagline)}</span>` : '');
// Shrinks a chosen picture to a 256 x 256 logo before it's sent.
async function sendLogo(file, appId) {
  const img = new Image(); img.src = URL.createObjectURL(file);
  try { await img.decode(); } catch { throw new Error('We couldn\'t open that picture. Try a PNG or JPEG.'); } finally { URL.revokeObjectURL(img.src); }
  const c = document.createElement('canvas'); c.width = c.height = 256; const s = Math.min(img.naturalWidth, img.naturalHeight) || 256;
  const w = img.naturalWidth || s; const h = img.naturalHeight || s;
  c.getContext('2d').drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 256, 256);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  return api(`/api/apps/${appId}/icon`, { method: 'PUT', body: blob, headers: { 'content-type': 'image/png' } });
}
const lookFields = (id, a = {}) => `<div class="grid two">
  <div class="field"><label for="${id}-line">One line about it (optional)</label><input id="${id}-line" maxlength="120" value="${esc(a.tagline || '')}"><p class="hint">Like the line under an app's name in the App Store. For example: "Split any bill in seconds."</p></div>
  <div class="field"><label for="${id}-logo">Logo (optional)</label><input id="${id}-logo" type="file" accept="image/*"><p class="hint">${a.icon ? 'Choose a picture to replace the one shown.' : 'Leave this empty and we\'ll look for one on your store page or website.'}</p></div></div>`;
// Shown to other members while no test is open. Off for apps added before this existed, until their builder says yes.
const listedField = (id, on) => `<div class="field"><label class="check"><input type="checkbox" id="${id}-listed" ${on ? 'checked' : ''} aria-describedby="${id}-listed-h"> <span>Show it to members when it isn't open for testing</span></label>
  <p class="hint" id="${id}-listed-h">They see its name, logo, one line and category, never its link. ${openCats ? 'They' : 'People who build in the same category never see it. The rest'} can say they'd test it, and you see how many.</p></div>`;
// Under the category. New apps start open to everyone; an app added before this keeps the old promise until its builder unticks it.
const sameField = (id, on) => `<label class="check"><input type="checkbox" id="${id}-same" ${on ? 'checked' : ''} aria-describedby="${id}-same-h"> <span>Hide it from people who build in the same category</span></label>
  <p class="hint" id="${id}-same-h">With this off, more people can test your app. With it on, possible rivals in your category can't see it. "Other" doesn't count as a category here.</p>`;

// Our public home page shows apps up for testing unless their builder says no. An app hidden from its own category is never there, so the box is ticked for them.
const siteField = (id, off, hidden) => (!siteOn ? '' : `<div class="field"><label class="check"><input type="checkbox" id="${id}-site" ${off || hidden ? 'checked' : ''} ${hidden ? 'disabled' : ''} data-off="${off ? 1 : ''}" aria-describedby="${id}-site-h"> <span>Don't show it on our website</span></label>
  <p class="hint" id="${id}-site-h">${siteHint(hidden)}</p></div>`);
const siteHint = (hidden) => (hidden ? 'It won\'t be shown, because you\'ve hidden it from people in the same category and anyone can visit our website.'
  : 'While your app is up for testing, our home page can show its name, logo, one line and category to anyone. Never its link or your name.');
// Ticking "Hide it from people who build in the same category" settles this one too; unticking it brings their own answer back.
function wireSite(id, changed = () => {}) {
  const box = $(`#${id}-site`); const same = $(`#${id}-same`); if (!box) return;
  box.addEventListener('change', () => { box.dataset.off = box.checked ? 1 : ''; changed(box.checked); });
  if (same) same.addEventListener('change', () => { box.disabled = same.checked; box.checked = same.checked || !!box.dataset.off; $(`#${id}-site-h`).textContent = siteHint(same.checked); });
}
const siteAnswer = (id) => ($(`#${id}-site`) ? { on_site: !$(`#${id}-site`).checked } : {});

// Owner only: "View as a free tester". The server answers as if for a new free account and refuses to save (src/preview.js).
const DEVICE_SETS = [['iphone,android,laptop', 'All devices'], ['iphone', 'iPhone only'], ['android', 'Android only'], ['laptop', 'Laptop only'], ['iphone,laptop', 'iPhone and laptop']];
// A test they were sent to from an email opens once they've signed in, with the code or the link (which opens a new tab). Kept for an hour.
const want = {
  set(hash) { try { if (/^#\/do\//.test(hash)) localStorage.setItem('iv-want', JSON.stringify({ hash, at: Date.now() })); } catch { /* private browsing */ } },
  take() { try { const w = JSON.parse(localStorage.getItem('iv-want')); localStorage.removeItem('iv-want'); return w && Date.now() - w.at < 3600000 ? w.hash : null; } catch { return null; } },
};
const preview = { get: () => sessionStorage.getItem('iv_preview'),
  set(v, hash) { if (v) sessionStorage.setItem('iv_preview', v); else sessionStorage.removeItem('iv_preview'); state.me = null; preview.bar(); if (location.hash === hash) route(); else location.hash = hash; },
  bar() {
    const v = preview.get(); const el = $('#preview-bar'); el.hidden = !v; if (!v) return;
    el.innerHTML = `<strong>Viewing as a new free tester.</strong> Recordings are practice: only you see them. <label>Has <select id="pv-dev">${DEVICE_SETS.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <span class="row"><a href="#/join">Sign-up page</a> <a href="#/build">First screen</a> <a href="#/practice">Last practice run</a> <button class="secondary" id="pv-exit">Exit</button></span>`;
    $('#pv-dev').onchange = (e) => preview.set(e.target.value, '#/test');
    $('#pv-exit').onclick = () => preview.set(null, '#/owner');
  } };
async function api(path, opts = {}) {
  let r;
  if (preview.get()) {
    if (path.startsWith('/api/auth')) throw new Error('You\'re viewing as a free tester, so nothing is sent.');
    opts = { ...opts, headers: { ...(opts.headers || {}), 'x-preview': preview.get() } };
  }
  try {
    r = await fetch(path, { credentials: 'same-origin', ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) },
      body: opts.body && typeof opts.body !== 'string' && !(opts.body instanceof Blob) ? JSON.stringify(opts.body) : opts.body });
  } catch {
    // "Failed to fetch" means nothing to a member.
    const e = new Error('Couldn\'t reach Indy Vibe. Check your connection and try again.'); e.code = 'network'; throw e;
  }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.startsWith('/api/auth')) { state.me = null; sessionStorage.removeItem('iv_preview'); preview.bar(); location.hash = '#/signin'; }
  if (!r.ok) { const e = new Error(data.error || `Something went wrong (${r.status}).`); e.code = data.code; e.data = data; throw e; }
  return data;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3500); }
// What's wrong goes beside the box, and stays until they change it. A toast is gone in a few seconds (owner, 28 Dec 2026).
function fieldError(el, msg, focus = true) {
  clearError(el); const id = `${el.id}-err`;
  (el.type === 'checkbox' ? el.closest('label') : el).insertAdjacentHTML('afterend', `<p class="err" id="${id}" role="alert">${esc(msg)}</p>`);
  el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', `${id} ${el.getAttribute('aria-describedby') || ''}`.trim());
  const clear = () => { clearError(el); el.removeEventListener('input', clear); el.removeEventListener('change', clear); };
  el.addEventListener('input', clear); el.addEventListener('change', clear);
  if (focus) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); }
}
function clearError(el) {
  const id = `${el.id}-err`; const p = document.getElementById(id); if (!p) return;
  p.remove(); el.removeAttribute('aria-invalid');
  const rest = (el.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== id).join(' ');
  if (rest) el.setAttribute('aria-describedby', rest); else el.removeAttribute('aria-describedby');
}
// For a mistake that isn't about one box: above the form's button, until they change something or try again.
function formError(form, msg) {
  $('[data-form-err]', form)?.remove(); const go = $$('button[type=submit]', form).pop();
  (go.closest('.row') || go).insertAdjacentHTML('beforebegin', `<p class="err" role="alert" data-form-err>${esc(msg)}</p>`);
  const said = $('[data-form-err]', form); said.scrollIntoView({ block: 'center' });
  form.addEventListener('input', () => said.remove(), { once: true }); form.addEventListener('submit', () => said.remove(), { once: true });
}
// Marks every box that needs fixing at once, and moves to the first. Each is [the box's id, what to do].
function showMissing(all, boxes) {
  all.forEach((id) => clearError($(`#${id}`))); const missing = boxes.filter(Boolean);
  missing.reverse().forEach(([id, msg], i) => fieldError($(`#${id}`), msg, i === missing.length - 1)); return missing.length > 0;
}
// A vague task is caught before it's sent, with a clearer one to edit. It never stops them: they can keep theirs.
function taskAdvice(box, input, d, { button, keep, later, settle, send, examples = true }) {
  const mine = input.value.trim(); const vague = d.why === 'vague';
  box.innerHTML = `<div class="note" tabindex="-1"><p><strong>${vague ? 'That\'s a bit vague for testers' : 'Check your task'}</strong></p><p>${esc(d.problem)}</p>
      ${d.suggestion ? `<p>How about this? Edit anything that isn't right.</p><p class="goal-try">${esc(d.suggestion)}</p>` : vague ? `<p>Name one thing to do or find out in your app.${examples ? ' The examples above show how.' : ''}</p>` : ''}
      <div class="row">${d.suggestion ? '<button type="button" class="secondary" data-use>Use this</button>' : ''}<button type="button" class="link" data-keep>${keep}</button></div>
      <p class="hint">${vague ? later : 'If you keep yours, a person checks it before testers see it, usually within one working day.'}</p></div>`;
  const put = (v) => { input.value = v; settle(v); input.dispatchEvent(new Event('input', { bubbles: true })); };
  if (d.suggestion) $('[data-use]', box).onclick = () => { put(d.suggestion); box.innerHTML = `<p class="hint">Edit it if you like, then press ${button}.</p>`; input.focus(); };
  $('[data-keep]', box).onclick = () => { put(mine); box.innerHTML = ''; send(); };
  box.firstElementChild.focus({ preventScroll: true }); box.scrollIntoView({ block: 'center' });
}
function chip(status) {
  const map = {
    pending: ['warn', 'Being checked'], approved: ['ok', 'Approved'], rejected: ['bad', 'Not approved'],
    open: ['ok', 'Open'], claimed: ['info', 'Taken, not started'], recording: ['info', 'Recording'], in_review: ['warn', 'Quick check by Indy Vibe'],
    delivered: ['ok', 'Ready to watch'], rated: ['info', 'Rated'], released: ['info', 'Given back'], cancelled: ['info', 'Cancelled'],
    discarded: ['info', 'Given back'], expired: ['info', 'Time ran out'], pending_review: ['warn', 'Quick check by Indy Vibe'], closed: ['info', 'Closed'],
    held: ['warn', 'Your turn'], paused: ['info', 'Removed'], done: ['info', 'Done'], testing: ['info', 'Being tested'], resting: ['warn', 'Testing paused'],
  };
  const [k, label] = map[status] || ['info', status];
  return `<span class="chip ${k}">${esc(label)}</span>`;
}
// "Open" only when testers can really take the test: places left, its app approved, and testing not paused.
const places = (r) => r.slots + (r.reopens || 0); // a poorly rated test adds a place for a replacement
const fullStatus = (r) => (!['open', 'closed'].includes(r.status) || !(r.filled >= places(r)) ? null : r.delivered >= places(r) ? 'done' : 'testing');
const testStatus = (r, app) => (r.held ? 'held' : fullStatus(r) ? fullStatus(r) : app.status === 'rejected' && r.status !== 'cancelled' ? 'rejected' : r.status !== 'open' ? r.status : app.status !== 'approved' ? app.status : app.resting ? 'resting' : 'open');
async function refreshMe() {
  const d = await api('/api/me');
  state.me = d.member; state.balance = d.balance;
  $('#top').hidden = false; $('#who-name').textContent = d.member.first_name; $('#bal').textContent = d.member.is_owner ? '∞' : d.balance;
  $('#nav-owner').hidden = !d.member.is_owner; $('#nav-tester').hidden = !d.tester; document.body.classList.remove('tester-only');
}

// ---------- router ----------
const routes = [
  [/^#\/signin$/, viewSignIn, false], [/^#\/join$/, viewJoin, false], [/^#\/start(?:\/(add|what|test|join))?$/, viewStart, false], [/^#\/ready$/, viewReady], [/^#\/testers$/, viewTesters, false], [/^#\/tester$/, viewTester, false], [/^#\/outside$/, viewOutside], [/^#\/stop$/, viewStop, false], [/^#\/panel$/, viewPanel], [/^#\/more$/, viewMore], [/^#\/build$/, viewBuild], [/^#\/new$/, viewNewTest], [/^#\/edit$/, viewEditApp], [/^#\/request\/([\w-]+)$/, viewResults],
  [/^#\/test$/, viewQueue], [/^#\/do\/([\w-]+)$/, viewDoTest], [/^#\/credits$/, viewCredits], [/^#\/owner$/, viewOwner],
  [/^#\/account$/, viewAccount], [/^#\/account\/you$/, viewAccountYou], [/^#\/account\/about$/, viewAccountAbout], [/^#\/account\/help$/, viewAccountHelp], [/^#\/account\/delete$/, viewAccountDelete], [/^#\/practice$/, viewPractice], [/^#\/free$/, viewFreeList], [/^#\/own\/([\w-]+)(?:\/(setup))?$/, viewOwn], [/^#\/own\/([\w-]+)\/watch$/, viewOwnWatch], [/^#\/go\/(\w+)$/, viewGo, false], [/^#\/my-test\/([0-9a-f]+)$/, viewMyTest, false], [/^#\/free\/([\w-]+)$/, viewFree],
];
let cleanup = null;
// Phone recordings are about 100 MB a minute, so make them smaller here before uploading (public/shrink.mjs). Always gives back
// something to upload: the smaller file, or the original if shrinking isn't possible or fails. People can't skip it: full-size videos are too big.
// If a phone runs out of memory it reloads the page, so after two tries in a row that never finished the next one skips shrinking.
// One isn't enough: reloading the page once would then be a way round it.
// Keeps the screen on. Browsers let go of this when someone leaves the page, so ask again when they're back.
// Safari only says yes just after a tap, and choosing a video takes too long for that to count (owner's iPhone slept, 2 Jan 2027).
// Once it has said yes it keeps saying yes until the page reloads, so ask on the tap that opens the video picker (below).
// If it still says no, every later tap asks again.
const askAwake = async () => (await navigator.wakeLock?.request('screen').catch(() => null)) || null;
async function keepAwake() {
  let lock = null; let over = false;
  const ask = async () => { if (over || document.visibilityState !== 'visible' || (lock && !lock.released)) return; const got = await askAwake(); if (over || (lock && !lock.released)) got?.release?.().catch(() => {}); else lock = got; };
  document.addEventListener('visibilitychange', ask); document.addEventListener('click', ask, true); await ask();
  return { release: async () => { over = true; document.removeEventListener('visibilitychange', ask); document.removeEventListener('click', ask, true); await lock?.release?.(); } };
}
document.addEventListener('click', (e) => { if (e.target.matches?.('input[type="file"][accept^="video"]')) askAwake().then((l) => l?.release?.()).catch(() => {}); }, true);
const shrinkCache = new WeakMap();
const fullSize = new WeakMap(); // why a video is going up full size, shown to the tester and never sent to us
async function smallerVideo(file, { bar, text, signal }) {
  if (shrinkCache.has(file)) return shrinkCache.get(file);
  const flag = { get: () => { try { return localStorage.getItem('iv-shrinking'); } catch { return null; } }, set: (v) => { try { if (v) localStorage.setItem('iv-shrinking', v); else localStorage.removeItem('iv-shrinking'); } catch { /* private browsing */ } } };
  return file;
  const unfinished = Number(flag.get()) || 0;
  fullSize.delete(file);
  if (unfinished >= 2) { flag.set(null); fullSize.set(file, 'the page closed twice while trying'); return file; }
  const stop = new AbortController(); signal.addEventListener('abort', () => stop.abort(), { once: true });
  let t0 = Date.now(); const stay = HANDHELD ? 'Don\'t switch apps or lock the screen, or it starts again.' : 'Keep this page open.';
  text.textContent = `Making the video smaller, so it uploads faster. ${stay}`;
  flag.set(String(unfinished + 1));
  try {
    const { shrinkVideo } = await import('/shrink.mjs');
    const small = await shrinkVideo(file, { signal: stop.signal, onGiveUp: (why) => fullSize.set(file, why), onRestart: (left) => {
      if (signal.aborted) return;
      t0 = Date.now(); bar.style.width = '0%'; text.textContent = `${left ? 'You left this page' : 'That stopped partway'}, so we're making the video smaller again from the start. ${stay}`;
    }, onProgress: (p) => {
      if (signal.aborted) return;
      const mins = p > 0.03 ? Math.ceil(((Date.now() - t0) / p) * (1 - p) / 60000) : 0;
      bar.style.width = `${p * 100}%`; text.textContent = `Making the video smaller: ${Math.round(p * 100)}%.${mins ? ` About ${mins} minute${mins === 1 ? '' : 's'} left.` : ''} ${stay}`;
    } });
    if (small) shrinkCache.set(file, small);
    return small || file;
  } catch (e) { fullSize.set(file, e?.message || 'the converter didn\'t load'); return file; } finally { flag.set(null); if (!signal.aborted) bar.style.width = '0%'; }
}
// While a recording isn't sent yet, leaving the page would lose it, so ask first (owner, 28 Dec 2026).
let leaving = null; // { hash, msg }
const mayLeave = () => !leaving || confirm(leaving.msg);
window.addEventListener('beforeunload', (e) => { if (leaving) e.preventDefault(); });
async function route() {
  leaving = null;
  document.body.classList.remove('testing');
  if (cleanup) { try { await cleanup(); } catch { /* ignore */ } cleanup = null; }
  if (!location.hash) { const to = want.take(); if (to) { location.hash = to; return; } } // back from the sign-in link
  const hash = location.hash.split('?')[0] || '#/build';
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  document.body.classList.toggle('guest', GUEST.test(hash)); document.body.classList.remove('wide'); // someone with a private test link (own.js)
  if (!state.me && !routes.some(([re, , auth = true]) => !auth && re.test(hash))) {
    const asked = location.hash; // api() changes it when nobody's signed in
    try { await refreshMe(); } catch { want.set(asked); location.hash = await findTester() ? '#/tester' : '#/signin'; return; }
  }
  for (const [re, view, auth = true] of routes) {
    const m = re.exec(hash);
    if (!m) continue;
    $$('[data-nav]').forEach((a) => a.toggleAttribute('aria-current', false));
    const nav = hash.split('/')[1]; const navEl = $(`[data-nav="${{ new: 'build', edit: 'build', request: 'build', more: 'build', start: 'build', ready: 'build', do: 'test', free: 'owner', practice: 'owner', panel: 'owner', outside: 'build', own: 'build' }[nav] || nav}"]`);
    if (navEl) navEl.setAttribute('aria-current', 'page');
    main.innerHTML = '<p class="muted">Loading…</p>';
    try { await view(m, params); autoGrow(main); if ($('#pv-start')) $('#pv-start').onclick = () => preview.set(DEVICE_SETS[0][0], '#/test'); } catch (e) {
      main.innerHTML = `<div class="note bad">${esc(e.message)}</div><p style="margin-top:16px"><button class="secondary" id="retry">Try again</button></p>`;
      $('#retry').onclick = () => route();
    }
    main.focus({ preventScroll: true });
    if (auth && state.me) refreshMe().catch(() => {});
    return;
  }
  location.hash = '#/build';
}
window.addEventListener('hashchange', () => {
  if (leaving && location.hash === leaving.hash) return;
  if (!mayLeave()) { history.pushState(null, '', leaving.hash); return; } // they stay, and nothing on the page has changed
  route();
});
$('#signout').addEventListener('click', async () => { if (!mayLeave()) return; leaving = null; if (preview.get()) { preview.set(null, '#/owner'); return; } await api('/api/auth/logout', { method: 'POST' }); state.me = state.tester = null; document.body.classList.remove('tester-only'); $('#top').hidden = true; location.hash = '#/signin'; });

// "Send a new code", on the pages that wait for one (owner, 29 Dec 2026: iCloud refused a code, and the page gave no way on).
// Shown after 30 seconds, and again 30 seconds after each new code. send() asks for the code; only the newest one works.
const AGAIN_AFTER = 30e3;
const againHtml = '<div class="again" hidden><p class="small">No email yet? Check your junk or spam folder first.</p><button type="button" class="secondary">Send a new code</button></div><p class="small" role="status" data-again-said hidden></p>';
function offerAgain(form, send) {
  const box = $('.again', form); const said = $('[data-again-said]', form); const btn = $('button', box);
  const wait = () => { box.hidden = true; clearTimeout(form.again); form.again = setTimeout(() => { box.hidden = false; }, AGAIN_AFTER); };
  const say = (msg, bad) => { said.hidden = !msg; said.textContent = msg; said.classList.toggle('err', !!bad); };
  say(''); wait();
  btn.onclick = async () => {
    btn.disabled = true; say('Sending…');
    try { await send(); wait(); say('We\'ve sent a new code. Only the newest one works, so use the latest email.'); } catch (e) { say(e.message, true); }
    btn.disabled = false;
  };
}

// ---------- bot check (src/botcheck.js) ----------
// Cloudflare's script loads only on the two forms that need it. Most people see nothing; a few get a box to tick.
let botScript;
const loadBot = () => (botScript ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.onload = () => ok(window.turnstile); s.onerror = () => { botScript = null; s.remove(); no(new Error('blocked')); };
  document.head.append(s);
}));
const BOT_WAIT = 60000; // long enough to tick the box
const BOT_FAILED = 'We couldn\'t check that you\'re a person. If you use an ad blocker, turn it off for this page, then reload it.';
// Gives a function that waits for a fresh pass. Each pass works once, so asking for another code gets a new one.
function botCheck(form, action, key, quiet) { // quiet: the page says so in its own words
  if (!key) return async () => undefined;
  const box = document.createElement('div'); form.after(box); // under the button, but outside the form: "Send a new code" needs it once the form is hidden
  if (!quiet) form.querySelector('button[type=submit]').insertAdjacentHTML('beforebegin', '<p class="small muted" style="margin:0">Cloudflare checks that you\'re a person, not a bot. <a href="../privacy.html#bot-check">How it works</a></p>');
  let token = null; let failed = false; let wake = () => {}; let widget; let ts; let waiting = false; let ticking = false;
  const show = () => { ticking = true; box.scrollIntoView({ block: 'center' }); toast('Tick the box to show you\'re a person.'); };
  const set = (t, bad) => { token = t; failed = !!bad; wake(); };
  const begin = () => loadBot().then((x) => { ts = x; if (!box.isConnected) return; widget = ts.render(box, { sitekey: key, action, appearance: 'interaction-only', theme: 'auto',
    'before-interactive-callback': () => { box.style.margin = '16px 0'; if (waiting) show(); }, 'after-interactive-callback': () => { box.style.margin = ''; ticking = false; },
    callback: (t) => set(t), 'expired-callback': () => set(null), 'error-callback': () => { set(null, true); return true; } }); }).catch(() => set(null, true));
  begin();
  return async () => {
    if (failed) { failed = false; if (widget === undefined) begin(); else ts.reset(widget); }
    const until = Date.now() + BOT_WAIT; waiting = true;
    if (!token && box.offsetHeight > 20 && !ticking) show();
    while (!token && !failed && Date.now() < until) await new Promise((ok) => { wake = ok; setTimeout(ok, 1000); });
    const t = token; token = null; waiting = false; ticking = false;
    if (!t) { failed = true; const e = new Error(BOT_FAILED); e.code = 'bot_check'; throw e; }
    ts.reset(widget); return t;
  };
}

// ---------- sign in ----------
async function viewSignIn() {
  $('#top').hidden = true;
  main.innerHTML = `
  <div class="grid two" style="align-items:center">
    <div>
      <h1>Sign in to Indy Vibe</h1>
      <p class="muted">Members swap recorded tests of each other's apps. Give a test, earn a credit; spend a credit, get a test.</p>
      <form id="f-email" class="card stack" novalidate>
        <div class="field"><label for="email">Your Indy Vibe email</label><input id="email" type="email" autocomplete="email" required></div>
        <button type="submit">Email me a code</button>
      </form>
      <form id="f-code" class="card stack" hidden novalidate>
        <p>We've sent a 6-digit code to <strong id="sent-to"></strong>. It works for 15 minutes.</p>
        <div class="field"><label for="code">Code</label><input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
        <p class="note small" id="devcode" hidden></p>
        <div class="row"><button type="submit">Sign in</button><button type="button" class="link" id="back">Use a different email</button></div>
        ${againHtml}
      </form>
      <p id="to-join" hidden>New here? <a href="#/join"><strong>Join free</strong></a> and get your app tested.</p>
      ${location.search.includes('signin=expired') ? '<p class="note small">That sign-in link has expired or was already used. Ask for a new code below.</p>' : ''}
      <div class="card small" id="shortcuts" ${LOCAL ? '' : 'hidden'}><strong>Local sample members.</strong> Sign in as:
        <div class="row" style="margin-top:8px">
          <button class="secondary" data-as="priya@tester.test" id="as-priya" hidden>Priya (paid tester)</button>
          <button class="secondary" data-as="bea@indyvibe.test">Bea (builds a web app)</button>
          <button class="secondary" data-as="ade@indyvibe.test">Ade (tester)</button>
          <button class="secondary" data-as="sam@indyvibe.test">Sam (builds an iPhone app)</button>
          <button class="secondary" data-as="nia@indyvibe.test">Nia (free, app tested)</button>
          <button class="secondary" data-as="jo@indyvibe.test">Jo (free, app not shown)</button>
          <button class="secondary" data-as="owner@indyvibe.test">Owner</button>
        </div>
        <p class="hint">Use a second browser or a private window to be two members at once. <button class="link" id="reset">Reset the sample data</button></p>
      </div>
    </div>
    <div style="text-align:center"><img class="mascot" id="si-pic" src="indy-standing.webp" width="405" height="480" alt="Indy, the club's dog mascot" style="width:220px"></div>
  </div>`;
  info.then((i) => { if (i.signups && $('#to-join')) { $('#to-join').hidden = false; if (i.start) $('#to-join a').href = '#/start'; } });
  // The same sign-in for both sides: a paid tester goes to their own page.
  const enter = async (v, to = '#/build') => { if (v.tester) { location.hash = '#/tester'; return; } await refreshMe(); location.hash = want.take() || to; };
  info.then((i) => { if (i.samples) $('#as-priya')?.removeAttribute('hidden'); });
  let email = '';
  const start = async (e, again) => {
    const d = await api('/api/auth/start', { method: 'POST', body: { email: e } }); email = e;
    if (!again) offerAgain($('#f-code'), () => start(e, true));
    $('#f-email').hidden = true; $('#f-code').hidden = false; $('#si-pic').src = 'indy-envelope.webp'; $('#sent-to').textContent = email;
    if (d.dev_code) { const n = $('#devcode'); n.hidden = false; n.innerHTML = `Development only, no email is sent: your code is <strong>${d.dev_code}</strong>. <button type="button" class="link" id="fill">Fill it in</button>`; $('#fill').onclick = () => { $('#code').value = d.dev_code; }; }
    $('#code').focus();
    return d;
  };
  $('#f-email').onsubmit = async (ev) => { ev.preventDefault(); try { await start($('#email').value.trim()); } catch (e) { fieldError($('#email'), e.message); } };
  $('#f-code').onsubmit = async (ev) => {
    ev.preventDefault();
    try { await api('/api/auth/verify', { method: 'POST', body: { email, code: $('#code').value, kind: 'web' } }).then(enter); }
    catch (e) { fieldError($('#code'), e.message); }
  };
  $('#back').onclick = () => { $('#f-email').hidden = false; $('#f-code').hidden = true; };
  $$('[data-as]').forEach((b) => b.onclick = async () => {
    try { const d = await start(b.dataset.as); await api('/api/auth/verify', { method: 'POST', body: { email: b.dataset.as, code: d.dev_code, kind: 'web' } }).then((v) => enter(v, b.dataset.as.startsWith('ade') ? '#/test' : '#/build')); }
    catch (e) { toast(e.message); }
  });
  $('#reset').onclick = async () => { try { await api('/api/dev/reset', { method: 'POST' }); } catch (e) { toast(e.message); } };
}

// ---------- free membership ----------
const EMAIL_LIKE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const JOIN_COUNTRIES = [['GB', 'United Kingdom'], ['US', 'United States'], ['NZ', 'New Zealand'], ['CA', 'Canada, outside Quebec'], ['QC', 'Quebec, Canada'], ['other', 'Somewhere else']];
async function viewJoin() {
  const i = await info;
  if (!i.signups) { location.hash = '#/signin'; return; }
  $('#top').hidden = true;
  main.innerHTML = `<div style="max-width:560px;margin:0 auto">
  <h1>Get your app tested, free</h1>
  <p>Test someone's app, and someone tests yours. You get a video of a person using your app for the first time and saying out loud what's confusing.</p>
  <section class="card"><h2>Give one, get one</h2>${i.open_apps ? `<ol>
    <li><strong>Add your app.</strong> Once we've checked it's safe, another member can test it. Just here to test for someone? You can skip this.</li>
    <li><strong>Test another app.</strong> About 15 minutes, recording your screen and voice.</li>
    <li><strong>Watch your test.</strong> You can watch your video once you've tested someone else's app. We'll email you when it's in.</li></ol>` : `<ol>
    <li><strong>Add your app.</strong> Just here to test for someone? You can skip this.</li>
    <li><strong>Test another app.</strong> About 15 minutes, recording your screen and voice.</li>
    <li><strong>Get your test.</strong> Your app goes on the list for other members to test. We'll email you when yours is ready.</li></ol>`}
    <p style="margin:0">Members do every test, so we can't promise a date. It depends on who's around and has the right device.</p></section>
  <form id="j" class="card stack" novalidate>
    <div class="field"><label for="j-name">First name</label><input id="j-name" maxlength="40" autocomplete="given-name"><p class="hint">Builders see it beside tests you give.</p></div>
    <div class="field"><label for="j-email">Email</label><input id="j-email" type="email" autocomplete="email"></div>
    <fieldset class="field" style="border:0;padding:0"><legend><strong>What can you test on?</strong></legend>
      ${[['iphone', 'An iPhone'], ['android', 'An Android phone'], ['laptop', 'A laptop']].map(([v, l]) => `<label class="check"><input type="checkbox" id="j-d-${v}" data-jd="${v}"> ${l}</label>`).join('')}</fieldset>
    <div class="field"><label for="j-country">Where do you live?</label><select id="j-country"><option value="" selected disabled>Choose</option>
      ${JOIN_COUNTRIES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      <p class="note small" id="j-qc" role="status" hidden>Sorry, we can't offer membership in Quebec yet. We haven't saved your details.</p></div>
    <p class="note small"><strong>When you test an app, its builder gets your screen recording, your voice and your first name.</strong> Recordings can show personal things on your screen, so turn on Do Not Disturb first. We're based in the UK and use services in the EU and US.</p>
    <label class="check"><input type="checkbox" id="j-ok"> <span>I'm 18 or over, and I agree to the <a href="../terms.html">terms</a>. The <a href="../privacy.html">privacy policy</a> says how we use your details.</span></label>
    <label class="check"><input type="checkbox" id="j-tips"> <span>Don't email me about getting more tests. We only send these now and then, and you can stop them at any time.</span></label>
    <button type="submit" id="j-go">Email me a code</button></form>
  <form id="jc" class="card stack" hidden novalidate><img class="mascot" src="indy-envelope.webp" width="400" height="341" alt=""><p>We've sent a 6-digit code to <strong id="j-to"></strong>. It works for 15 minutes.</p>
    <div class="field"><label for="j-code">Code</label><input id="j-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><p class="hint" id="j-dev"></p></div>
    <div class="row"><button type="submit">Become a member</button><button type="button" class="link" id="j-back">Change my details</button></div>${againHtml}</form>
  <section class="card"><h2>What's free, and what isn't</h2><p>Everyone who signs up is a member.</p><ul>
    <li><strong>Free membership:</strong> one app, one recorded test of it ${i.open_apps ? 'to watch ' : ''}once you've given one, and testing as many other apps as you like.</li>
    <li><strong>Full membership:</strong> more apps, and more tests of them. You pay with credits, and earn one for each test you give that's rated 3 stars or more. Free members earn credits too, but only full members can spend them.</li></ul>
    <p class="small muted" style="margin:0">No card needed. Nothing starts charging later.</p></section>
  <p style="margin-top:16px">Already a member? <a href="#/signin">Sign in</a></p></div>`;
  let email = ''; const pass = botCheck($('#j'), 'join', i.bot_key);
  $('#j-country').onchange = () => { const qc = $('#j-country').value === 'QC'; $('#j-qc').hidden = !qc; $('#j-go').disabled = qc; };
  $$('[data-jd]').forEach((c) => c.addEventListener('change', () => clearError($('#j-d-laptop'))));
  $('#j').onsubmit = async (ev) => {
    ev.preventDefault(); email = $('#j-email').value.trim();
    if (showMissing(['j-name', 'j-email', 'j-d-laptop', 'j-country', 'j-ok'], [!$('#j-name').value.trim() && ['j-name', 'Add your first name.'], !EMAIL_LIKE.test(email) && ['j-email', 'Add your email address.'],
      !$$('[data-jd]:checked').length && ['j-d-laptop', 'Tick at least one thing you can test on.'], !$('#j-country').value && ['j-country', 'Choose where you live.'], !$('#j-ok').checked && ['j-ok', 'Tick the box to accept the terms.']])) return;
    const ask = { email, signup: { first_name: $('#j-name').value, devices: $$('[data-jd]').filter((c) => c.checked).map((c) => c.dataset.jd), country: $('#j-country').value, agree: $('#j-ok').checked, tips: !$('#j-tips').checked } };
    const start = async () => {
      const d = await api('/api/auth/start', { method: 'POST', body: { ...ask, bot: await pass() } });
      $('#j').hidden = true; $('#jc').hidden = false; $('#j-to').textContent = email; if (d.dev_code) $('#j-dev').textContent = `Development only: ${d.dev_code}`; $('#j-code').focus();
    };
    $('#j-go').disabled = true; // the bot check can take a moment: one press, one code
    try { await start(); offerAgain($('#jc'), start); } catch (e) { if (['email_failed', 'bad_email'].includes(e.code)) fieldError($('#j-email'), e.message); else formError($('#j'), e.message); }
    if ($('#j-go')) $('#j-go').disabled = $('#j-country').value === 'QC';
  };
  $('#jc').onsubmit = async (ev) => {
    ev.preventDefault();
    try { await api('/api/auth/verify', { method: 'POST', body: { email, code: $('#j-code').value, kind: 'web' } }); await refreshMe(); location.hash = '#/build'; } catch (e) { fieldError($('#j-code'), e.message); }
  };
  $('#j-back').onclick = () => { $('#j').hidden = false; $('#jc').hidden = true; };
}

// ---------- waiting list for paid testers (src/panel.js) ----------
async function viewTesters(_, params) {
  $('#top').hidden = true;
  const wrap = (html) => { main.innerHTML = `<div style="max-width:560px;margin:0 auto">${html}</div>`; };
  const leave = params.get('leave');
  if (leave) {
    wrap(`<h1>Come off the waiting list?</h1><section class="card stack"><p>This deletes your name, email and answers from the paid testers' list. If you also have an Indy Vibe club account, that stays.</p>
      <div><button class="danger" id="t-leave">Take me off the list</button></div></section>`);
    $('#t-leave').onclick = async (ev) => {
      ev.target.disabled = true;
      try { await api('/api/panel/leave', { method: 'POST', body: { token: leave } }); history.replaceState(null, '', '#/testers'); wrap('<h1>You\'re off the list</h1><p>We\'ve deleted your details. You can join again whenever you like.</p>'); }
      catch (e) { toast(e.message); ev.target.disabled = false; }
    };
    return;
  }
  const i = await info;
  if (!i.panel) { wrap('<h1>The waiting list isn\'t open yet</h1><p><a href="https://indyvibe.app">Go to indyvibe.app</a></p>'); return; }
  const opt = (list) => `<option value="">Prefer not to say</option>${list.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}">${esc(l)}</option>`; }).join('')}`;
  wrap(`<h1>Join the paid testers' waiting list</h1>
  <p>Try apps and websites, say what you think out loud, and get paid for each test we accept. No experience needed.</p>
  <p class="note"><strong>This is a waiting list, not a job offer.</strong> There's no paid work yet. We'll start when Indy Vibe launches. We're working hard to do that as soon as we can, and by 30 April 2027 at the latest. We can't promise you tests.</p>
  <form id="t" class="card stack" novalidate>
    <div class="field"><label for="t-name">First name</label><input id="t-name" maxlength="40" autocomplete="given-name"></div>
    <div class="field"><label for="t-email">Email</label><input id="t-email" type="email" autocomplete="email"></div>
    <fieldset class="field" style="border:0;padding:0"><legend><strong>What can you test on?</strong></legend>
      ${[['iphone', 'An iPhone'], ['android', 'An Android phone'], ['laptop', 'A laptop']].map(([v, l]) => `<label class="check"><input type="checkbox" id="t-d-${v}" data-td="${v}"> ${l}</label>`).join('')}</fieldset>
    <h2>About you <span class="muted small">(all optional)</span></h2>
    <p class="small">These help us offer you tests that suit you. Skip any you like.</p>
    <div class="grid two">
      <div class="field"><label for="t-age">Age</label><select id="t-age">${opt(AGE_BANDS)}</select></div>
      <div class="field"><label for="t-region">Where you live</label><select id="t-region">${opt(REGIONS.filter((x) => x !== 'Outside the UK'))}</select></div>
      <div class="field"><label for="t-work">Your work, in a few words</label><input id="t-work" maxlength="60" placeholder="for example: nurse, student, plumber"></div>
      <div class="field"><label for="t-new">How often you try new apps</label><select id="t-new">${opt(NEW_APPS)}</select></div>
    </div>
    <fieldset class="field" style="border:0;padding:0"><legend><strong>Interests</strong> <span class="muted small">(up to 5)</span></legend>
      <div class="row">${INTERESTS.filter((x) => x !== 'Health').map((x) => `<label class="check small" style="padding:4px 8px 4px 0"><input type="checkbox" data-ti="${esc(x)}"> ${esc(x)}</label>`).join('')}</div></fieldset>
    <label class="check"><input type="checkbox" id="t-ok"> <span>I'm 18 or over and I live in the UK.</span></label>
    <p class="small muted" style="margin:0">We use these details only to run the list and offer you paid tests. You can come off it at any time. See our <a href="../privacy.html">privacy policy</a>.</p>
    <button type="submit">Email me a code</button></form>
  <form id="tc" class="card stack" hidden novalidate><img class="mascot" src="indy-envelope.webp" width="400" height="341" alt=""><p>We've sent a 6-digit code to <strong id="t-to"></strong>. It works for 15 minutes.</p>
    <div class="field"><label for="t-code">Code</label><input id="t-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><p class="hint" id="t-dev"></p></div>
    <div class="row"><button type="submit">Join the list</button><button type="button" class="link" id="t-back">Change my details</button></div></form>
  <p style="margin-top:16px">${i.samples ? 'Already on the list? <a href="#/signin">Sign in</a>. ' : ''}Built an app yourself? <a href="#/join">Get it tested, free</a>.</p>`);
  let email = ''; const pass = botCheck($('#t'), 'waiting-list', i.bot_key);
  const ints = $$('[data-ti]');
  ints.forEach((c) => c.onchange = () => { if (ints.filter((x) => x.checked).length > 5) { c.checked = false; toast('Pick up to 5 interests.'); } });
  const busy = async (form, fn) => { const b = form.querySelector('button[type=submit]'); b.disabled = true; try { await fn(); } catch (e) { formError(form, e.message); } finally { b.disabled = false; } };
  $$('[data-td]').forEach((c) => c.addEventListener('change', () => clearError($('#t-d-laptop'))));
  $('#t').onsubmit = (ev) => {
    ev.preventDefault(); email = $('#t-email').value.trim();
    if (showMissing(['t-name', 't-email', 't-d-laptop', 't-ok'], [!$('#t-name').value.trim() && ['t-name', 'Add your first name.'], !EMAIL_LIKE.test(email) && ['t-email', 'Add your email address.'],
      !$$('[data-td]:checked').length && ['t-d-laptop', 'Tick at least one thing you can test on.'], !$('#t-ok').checked && ['t-ok', 'Tick the box if this is true. Paid tests are only for adults in the UK.']])) return;
    busy(ev.target, async () => {
      const d = await api('/api/panel/start', { method: 'POST', body: { email, first_name: $('#t-name').value, devices: $$('[data-td]').filter((c) => c.checked).map((c) => c.dataset.td),
        age_band: $('#t-age').value, region: $('#t-region').value, work: $('#t-work').value, new_apps: $('#t-new').value, interests: ints.filter((c) => c.checked).map((c) => c.dataset.ti), adult_uk: $('#t-ok').checked, bot: await pass() } });
      $('#t').hidden = true; $('#tc').hidden = false; $('#t-to').textContent = email; $('#t-dev').textContent = d.dev_code ? `Development only: ${d.dev_code}` : ''; $('#t-code').value = ''; $('#t-code').focus();
    });
  };
  $('#tc').onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.target, async () => {
      await api('/api/panel/confirm', { method: 'POST', body: { email, code: $('#t-code').value } });
      if (i.samples) { location.hash = '#/tester'; return; }
      wrap(`<div class="card stack" style="text-align:center"><img class="mascot" src="jlo-star.webp" width="316" height="400" alt="" style="margin:auto"><h1>You're on the list</h1>
        <p>Paid tests start when Indy Vibe launches. We're working hard to do that as soon as we can, and by 30 April 2027 at the latest. When we're ready we'll email you a short sample test. Being on the list doesn't guarantee you work.</p>
        <p class="small muted">We've emailed you a link to come off the list at any time.</p></div>`);
      window.scrollTo(0, 0);
    });
  };
  $('#t-back').onclick = () => { $('#t').hidden = false; $('#tc').hidden = true; };
}

// The stop link in emails about getting more tests (src/thanks.js). A button, so a mail app that opens links can't press it.
function viewStop(_, params) {
  $('#top').hidden = true;
  const wrap = (html) => { main.innerHTML = `<div style="max-width:560px;margin:0 auto">${html}</div>`; };
  wrap(`<h1>Stop emails about getting more tests?</h1><section class="card stack"><p>We'll still email you about your account, your app and your tests.</p>
    <div><button id="s-go">Stop these emails</button></div></section>`);
  $('#s-go').onclick = async (ev) => {
    ev.target.disabled = true;
    try { await api('/api/tips/stop', { method: 'POST', body: { token: params.get('k') } }); wrap('<h1>Done</h1><p>We won\'t email you about getting more tests. <a href="#/build">Go to your apps</a>.</p>'); }
    catch (e) { toast(e.message); ev.target.disabled = false; }
  };
}

// Owner: who's on the paid testers' waiting list.
async function viewPanel() {
  const d = await api('/api/admin/panel'); const n = d.testers.length;
  if (d.samples) { ownerPanel(d); return; } // samples are on: invite, watch and decide (tester.js)
  const names = { iphone: 'iPhone', android: 'Android', laptop: 'Laptop' };
  const has = (k) => d.testers.filter((t) => t.devices.includes(k)).length;
  main.innerHTML = `<p><a href="#/owner">← Owner's queue</a></p><h1>Paid testers' waiting list</h1>
  <p class="muted">${n} ${n === 1 ? 'person' : 'people'}${n ? `: ${Object.keys(names).map((k) => `${names[k]} ${has(k)}`).join(' · ')}` : ''}. ${d.open ? 'The list is open.' : 'The list is closed: nobody can join yet.'}</p>
  ${n ? `<ul class="records">${d.testers.map((t) => `<li class="stack record"><div><strong>${esc(t.first_name)}</strong> · <a href="mailto:${esc(t.email)}">${esc(t.email)}</a> · joined ${fmtDate(t.joined_at)}</div>
    <p class="small">${[t.devices.map((x) => names[x]).join(', '), t.age_band, t.region, t.work, t.new_apps && `new apps ${t.new_apps}`, t.interests.join(', ')].filter(Boolean).map(esc).join(' · ')}</p>
    <div class="row"><button class="link" data-panel-rm="${t.id}">Remove</button></div></li>`).join('')}</ul>` : '<p class="empty">Nobody yet.</p>'}
  ${demandList(d)}`;
  $$('[data-panel-rm]').forEach((b) => b.onclick = async () => {
    if (!confirm('Remove this person and delete their details? They aren\'t told.')) return;
    try { await api(`/api/admin/panel/${b.dataset.panelRm}`, { method: 'DELETE' }); toast('Removed.'); route(); } catch (e) { toast(e.message); }
  });
}

// How to get from one test to five.
async function viewMore(_m, params) {
  await refreshMe(); const paid = (await info).paid_tests;
  const { apps } = await api('/api/apps'); const app = apps.find((a) => a.id === params.get('app')) || apps.find((a) => a.status === 'approved') || apps[0];
  const n = app?.tests_done || 0; const coming = ['waiting', 'locked'].includes(app?.first_test?.status); const left = Math.max(0, (app ? stillNeeds(app) : FIVE) - (coming ? 1 : 0));
  main.innerHTML = `<p><a href="#/build">← Your apps and tests</a></p><h1>Get to five tests</h1>
  ${fiveCard(n, app, false)}
  ${coming ? `<p class="note ok" style="margin-top:16px">${app.first_test.status === 'locked' ? '<strong>Your first is free once you\'ve tested an app.</strong>' : '<strong>Your first is on its way.</strong>'} Here's how to get the other four.</p>` : ''}
  <section class="card stack"><h2>How to get ${!left ? 'more tests' : left === 1 ? 'one more' : `the next ${left}`}</h2><ol>
    <li><strong>Test ${left <= 1 ? 'an app' : `${left} apps`}.</strong> About 15 minutes each. Every test rated 3 stars or more earns 1 credit. Indy Vibe's own apps earn up to 2 credits a month.</li>
    <li><strong>Spend the credits on your own app.</strong> 1 credit is 1 test from another member.${isFree() ? ' This part needs full membership.' : ''}</li></ol>
    <p>You have <strong>${state.balance} credit${state.balance === 1 ? '' : 's'}</strong>.</p>
    <div class="row"><a class="btn" href="#/test">Test an app</a>${isFree() ? '' : app ? `<a class="btn secondary" href="#/new?app=${app.id}">Ask for tests</a>` : ''}</div></section>
  ${isFree() ? `<section class="card stack"><h2>Become a full member</h2>
    ${app?.fix_list ? `<p><strong>See everything to fix, not just the biggest problem.</strong> Every test of ${esc(app.name)} comes with the whole list, a prompt for each fix to paste into Claude Code or Cursor, and a comparison when you test it again.</p>` : ''}
    <p>Founding members pay £19.99 for a year that starts when the club opens. We're working hard to open as soon as we can, and by 30 April 2027 at the latest. You can swap tests from the day you pay. If we don't open by then, you get all of it back.</p>
    <p>Pay with <strong>the same email you use here</strong> and this account becomes a full member within about 5 minutes. Your credits stay with you. It's open to people living in the UK, the US, Canada (except Quebec and Saskatchewan), Australia and New Zealand.</p>
    <a class="btn secondary" href="../index.html#price">See full membership</a></section>` : ''}
  ${paid ? outsideCard() : ''}`;
}

// ---------- build: apps and tests ----------
const PLATFORMS = [['web_any', 'Website on a phone or laptop'], ['web_mobile', 'Website on a phone only'], ['web_desktop', 'Website on a laptop only'], ['ios', 'iPhone app'], ['android', 'Android app'], ['proto_web_any', 'Prototype on a phone or laptop'], ['proto_web_mobile', 'Prototype on a phone only'], ['proto_web_desktop', 'Prototype on a laptop only']];
const PROTO_HINT = 'The link that plays your prototype, from Figma, ProtoPie, Marvel, Adobe XD, Axure, UXPin or Penpot. Set it so anyone with the link can view it, with no sign-in or password.';
const WEB_HINT = 'The address of your web app. It needs to be something people can use, not a portfolio or blog.';
const LINK_HINTS = { proto_web_any: PROTO_HINT, web_any: WEB_HINT, proto_web_mobile: PROTO_HINT, proto_web_desktop: PROTO_HINT, web_desktop: WEB_HINT, web_mobile: WEB_HINT,
  ios: 'Your TestFlight public link, or your App Store link if the app is live. If it costs money to download, use TestFlight: testers never pay.',
  android: 'Your Google Play testing link (play.google.com/apps/testing/… or /apps/internaltest/…), or your Google Play store link if the app is live. If it costs money to download, use a testing link: testers never pay. Testers record with their phone\'s own recorder until our Android app exists.' };
const SHOW_APP_REVIEW = false; // the App Review sign-in form on the owner page: turn on when the iPhone app goes to Apple
const CATEGORIES = ['Productivity', 'Finance', 'Health & Fitness', 'Lifestyle', 'Education', 'Games', 'Utilities', 'Social', 'Developer tools', 'Other'];
// Our own apps take any number of testers (999 slots; members choose up to 5), so "of 999" would mean nothing.
// In quotes, because it's what the builder wrote (owner, 28 Dec 2026).
const testName = (r) => { const t = (r.objective || '').trim(); return t ? `"${t.length > 80 ? `${t.slice(0, 80).replace(/[\s,.;:]+\S*$/, '')}…` : t}"` : 'Your test'; };
const seeTest = (r) => (r.held ? 'See your test' : r.to_watch ? 'Watch and rate' : r.delivered ? 'Watch again' : 'See progress');
const testerCount = (r, of = places(r)) => (r.slots > 5 ? (r.filled ? `${r.filled} tester${r.filled === 1 ? '' : 's'} so far` : 'No testers yet') : `${r.filled} of ${of} tester${of === 1 ? '' : 's'}${r.filled >= of || !['open', 'pending_review'].includes(r.status) ? '' : ' so far'}`);
// The video is in, but they haven't tested anyone's app yet (owner, 1 Jan 2027). Says what we know without giving away the test.
function heldCard(name, tester, h, checking, href) {
  const facts = [`${fmtTime(h.duration_ms)} long`, h.stuck ? `${esc(tester)} got stuck ${h.stuck === 1 ? 'once' : h.stuck === 2 ? 'twice' : `${h.stuck} times`}` : ''].filter(Boolean).join(' · ');
  return `<section class="card stack" id="held"><h2>${esc(tester)} tested ${esc(name)}</h2><p class="muted small" style="margin:0">${facts}</p>
    ${checking ? '<p><strong>Thanks for giving a test.</strong> It needs a quick look first. If it\'s fine, you can watch yours straight after.</p>'
    : `<p><strong>Test someone else's app, then watch yours.</strong> It takes about 15 minutes, and your video is ready as soon as you've sent it and it passes our checks.</p>${RECORDING_NOTICE}<div><a class="btn" href="${href}">Choose an app to test</a></div>`}
    ${h.keep_until ? `<p class="small muted">We keep your video until ${fmtDate(h.keep_until).split(",")[0]}.</p>` : ''}</section>`;
}
// Open to testers, and they haven't given a test yet.
function giveCard(a, f, href) {
  const n = esc(a.name); const where = f.replacement ? `Sorry that one wasn't good enough. ${n} is back on the list for another member to test.` : f.with === 'taken' ? `Someone is testing ${n}.`
    : a.status === 'pending' ? `We're checking ${n} is safe. Most apps pass within a few minutes, then another member can test it.` : `${n} is open, so another member can test it now.`;
  return `<section class="card stack"><h2>${f.checking ? 'Thanks for giving a test' : 'While you wait, test someone else\'s app'}</h2><p>${where} We can't promise a date, but we'll email you when your video is in.</p>
    ${f.checking ? '<p>Your test needs a quick look first. If it\'s fine, you can watch your video as soon as it arrives.</p>'
    : `<p><strong>You'll need to test one app before you can watch yours.</strong> It takes about 15 minutes.</p>${RECORDING_NOTICE}<div><a class="btn" href="${href}">Choose an app to test</a></div>`}</section>`;
}
async function viewBuild() {
  const [{ apps, first_used: used }, { requests }] = await Promise.all([api('/api/apps'), api('/api/requests')]);
  const toWatch = requests.reduce((t, r) => t + r.to_watch, 0); const ownNew = apps.filter((a) => a.own?.fresh); const allNew = toWatch + ownNew.reduce((t, a) => t + a.own.fresh, 0);
  const free = isFree(); const live = apps.find((a) => a.status !== 'rejected');
  const easy = free && !live && !used && !!(await info).start; const clubInfo = await info; const paid = clubInfo.paid_tests; // the new onboarding writes their test for them
  const pickTest = (state.me.devices || []).length ? '#/test' : '#/ready';
  const firstTest = (a) => { const f = a.first_test; if (!f) return '';
    const box = (h, html) => `<section class="card stack"><h2>${h}</h2>${html}</section>`;
    if (f.held) return heldCard(a.name, f.tester, f.held, f.checking, pickTest);
    if (f.give && f.status === 'waiting') return a.status === 'rejected' ? '' : giveCard(a, f, pickTest);
    if (f.status === 'ready') return a.tests_done > 1 ? '' : box(`Your first test of ${esc(a.name)} is ready`, `<p>Watch where ${esc(f.tester || 'Christian')} got stuck, and what worked.</p><a class="btn" href="${esc(f.path)}">Watch it</a>`);
    if (f.status === 'locked') return f.checking ? box('Thanks for giving a test', `<p>It needs a quick look first. If it's fine, ${esc(a.name)} opens for its free test straight after.</p>`)
      : `<section class="card stack"><div class="row spread"><h2 style="margin:0">Test someone else's app</h2><span class="small muted">2 of 3 done</span></div><div class="task-dots" aria-hidden="true"><i class="on"></i><i class="on"></i><i></i></div>
        <p>About 15 minutes. As soon as you send it, ${esc(a.name)} opens for its free test.</p>${RECORDING_NOTICE}<div><a class="btn" href="${(state.me.devices || []).length ? '#/test' : '#/ready'}">Choose an app to test</a></div></section>`;
    if (f.status === 'paused') return box(`Testing of ${esc(a.name)} is paused`, '<p>Your free test is kept. Resume testing below when you\'re ready, and it goes back on the list.</p>');
    if (f.status === 'used') return box(`You've had your free test of ${esc(a.name)}`, '<p>We\'re sorry neither test was good enough. A free test is only reopened once. Email <a href="mailto:hello@indyvibe.app">hello@indyvibe.app</a> if something went wrong.</p>');
    if (f.status === 'refused') return box(`We couldn't open the test of ${esc(a.name)}`, '<p>Its task wasn\'t right for testers. You still have your free test: remove the app below, then add it again with a different task.</p>');
    if (f.status !== 'waiting') return '';
    const by = f.due && `<strong>${byDate(f.due)}</strong>`; const ready = by ? `It should be ready by ${by}. We'll email you.` : 'We\'ll email you when it\'s ready.';
    if (f.replacement && f.with === 'open') return box('You\'re getting a new test', `<p>Sorry that one wasn't good enough. ${esc(a.name)} is back on the list for another member to test. We'll email you when it's ready.</p>`);
    if (f.replacement) return box('You\'re getting a new test', `<p>Sorry that one wasn't good enough. Christian will record a new test of ${esc(a.name)} by ${by}, and we'll email you when it's ready.</p>`);
    if (f.with === 'owner') return box(`Christian is testing ${esc(a.name)}`, `<p>${ready}</p>`);
    if (f.with === 'taken') return box(`Someone is testing ${esc(a.name)}`, `<p>${ready}</p>`);
    return box(`${esc(a.name)} is ${a.status === 'pending' ? 'nearly ready' : 'open'} for its free test`, `<p>${a.status === 'pending' ? 'We check that every app is safe before others see it. Most pass within a few minutes; if yours needs a closer look, a person checks it, usually within one working day. Then another builder can take it.' : 'Another builder can take it now.'} ${by ? `If nobody has in time, Christian does it. Either way, it should be ready by ${by}.` : 'We can\'t promise a date, but we\'ll email you when it\'s ready.'}</p>`); };
  const testsOf = (id) => requests.filter((r) => r.app.id === id && (r.status !== 'cancelled' || r.filled));
  const removed = requests.filter((r) => r.filled && !apps.some((a) => a.id === r.app.id)); // recordings outlive a removed app
  const waiting = (a) => testsOf(a.id).reduce((t, r) => t + r.to_watch, 0);
  const shown = [...apps].sort((x, y) => (waiting(y) > 0) - (waiting(x) > 0)); // apps with something to watch come first
  const testRow = (r, app, name, resume = '') => `<div class="row spread test-row"><span class="small"><strong class="test-name">${name ? `${esc(name)}: ` : ''}${esc(testName(r))}</strong> ${chip(testStatus(r, app))}<br>${testerCount(r)} · ${r.task_count} task${r.task_count === 1 ? '' : 's'}${r.held ? '<br>Test an app to watch your recording' : r.delivered ? `<br>${r.delivered} recording${r.delivered === 1 ? '' : 's'} ready${r.to_watch ? ` · <strong>${r.to_watch} not rated yet</strong>` : ''}` : ''}</span>
    <span class="row test-acts">${resume}<a class="btn ${r.to_watch ? 'lime' : 'secondary'}" href="#/request/${r.id}" aria-label="${seeTest(r)}: ${esc(r.app.name)}, ${esc(testName(r))}">${seeTest(r)}</a></span></div>`;
  // The title bar holds what belongs to the app: its details, pausing and removing. The body holds its tests, and asking for more.
  // The app's own task only starts off its first test. A test keeps its own copy, so once one is sent, changing it here would do nothing.
  const appRow = (a) => { const tests = testsOf(a.id); const dead = a.status === 'rejected'; const canAsk = !dead && !a.resting && !free; const id = `l-${a.id}`;
    const act = (label, attrs, cls = 'secondary') => `<button type="button" class="${cls} compact" ${attrs} data-name="${esc(a.name)}" aria-label="${label}: ${esc(a.name)}">${label}</button>`;
    // Pausing covers the whole app. With one unfinished test, Resume sits beside that test (owner, 28 Dec 2026); with several, one button says it restarts them all.
    const held = a.resting ? tests.filter((r) => !fullStatus(r) && ['open', 'pending_review'].includes(r.status)) : [];
    const resume = (label) => `<button type="button" class="lime" data-pause="resume" data-app="${a.id}" data-name="${esc(a.name)}" aria-label="${label}: ${esc(a.name)}">${label}</button>`;
    // Members who'd test it, or the choice to be seen by them (owner, 31 Dec 2026). Only while there's no test for them to take.
    const would = a.interest ? `<div class="row spread test-row"><span class="small"><strong>${people(a.interest)} would test ${esc(a.name)} next.</strong>${free && a.first_test?.status !== 'locked'
      ? `<br>${state.balance ? `You have ${state.balance} credit${state.balance === 1 ? '' : 's'} saved. ` : ''}Founding members can spend credits on more tests.` : a.first_test?.status === 'locked' ? '<br>Test someone\'s app and yours opens for them.' : ''}</span>${free && a.first_test?.status !== 'locked' ? `<a class="btn lime" href="#/more?app=${a.id}" aria-label="Get more tests of ${esc(a.name)}">Get more tests</a>` : ''}</div>`
      : a.not_open && !a.listed ? `<div class="row spread test-row"><span class="small"><strong>Let members say they'd test ${esc(a.name)} next.</strong><br>They'd see its name, logo, one line and category, never its link.${openCats && !a.hide_same ? '' : ' People who build in the same category won\'t see it.'}</span><button type="button" class="secondary" data-list="${a.id}" aria-label="Show ${esc(a.name)} to members">Show it to members</button></div>` : '';
    const body = `${would}${tests.map((r) => testRow(r, a, '', held.length === 1 && r === held[0] ? resume('Resume testing') : '')).join('')}
      ${!tests.length && canAsk ? `<div class="row spread test-row"><span class="small">${a.status === 'pending' && !a.goal ? 'Add test tasks, so we can check your app' : 'No tests yet'}</span><a class="btn lime" href="#/new?app=${a.id}" aria-label="Ask for a ${a.own ? 'club ' : ''}test of ${esc(a.name)}">Ask for a ${a.own ? 'club ' : ''}test</a></div>` : ''}
      ${tests.length && canAsk && a.status === 'pending' ? `<div class="row ask-more"><button type="button" class="secondary" disabled aria-describedby="${id}-wait">+ Ask for another test</button><span class="small muted" id="${id}-wait">You can ask once we've finished checking your app.</span></div>`
    : tests.length && canAsk ? `<div class="row ask-more"><a class="btn secondary" href="#/new?app=${a.id}" aria-label="Ask for another test of ${esc(a.name)}">+ Ask for another ${a.own ? 'club ' : ''}test</a>${state.me.is_owner ? '' : '<span class="small muted">Uses 1 credit for each tester</span>'}</div>` : ''}
      ${ownRow(a)}
      ${a.resting ? `<div class="row spread test-row"><span class="small muted">New testers can't see this app. Everything is kept.</span>${held.length === 1 ? '' : resume(held.length > 1 ? held.length === 2 ? 'Resume both tests' : `Resume all ${held.length} tests` : 'Resume testing')}</div>` : ''}`.trim();
    return `<li class="app-row record${body ? '' : ' bare'}"><div class="app-head"><div class="with-icon">${appIcon(a)}<div><strong>${esc(a.name)}</strong> ${a.resting ? '<span class="chip warn">Testing paused</span>' : a.status === 'approved' ? '' : chip(a.status)}${tagline(a)}<br><span class="small muted">${esc(a.platform_label)} · ${esc(a.category)}${a.reject_reason ? ` · ${esc(a.reject_reason)}` : ''}</span></div></div>
      <div class="app-acts">${dead ? '' : `<a class="btn secondary compact" href="#/edit?app=${a.id}" aria-label="Edit details: ${esc(a.name)}">Edit details</a>`}${dead || a.resting ? act('Remove app', `data-rmapp="${a.id}" data-own="${a.own?.kept || ''}"`, 'danger') : act('Pause testing', `data-pause="pause" data-app="${a.id}"`)}</div></div>
      ${body}</li>`; };
  main.innerHTML = `
  <div class="row spread"><h1>Your apps</h1><div class="row"><button class="secondary" id="add-app" ${free && (live || easy) ? 'hidden' : ''}>Add ${free ? 'your' : 'an'} app</button>${allNew ? `<a class="btn lime" href="${toWatch ? `#/request/${requests.find((r) => r.to_watch).id}` : `#/own/${ownNew[0].id}/watch`}">${allNew} new test${allNew > 1 ? 's' : ''} to watch</a>` : ''}</div></div>
  ${apps.map(firstTest).join('')}
  ${/* one app at a time: the closest to five, leaving out any that have asked for enough already (owner, 28 Dec 2026) */ shown.filter((a) => a.status === 'approved' && !a.resting && a.tests_done > 0 && stillNeeds(a) > 0 && !a.first_test?.held).sort((x, y) => stillNeeds(x) - stillNeeds(y)).slice(0, 1).map((a) => fiveCard(a.tests_done, a, free && a.interest ? '' : toWatch ? 'secondary' : 'lime')).join('')}
  ${free && !live ? '<p class="note ok">' + (used ? '<strong>You\'ve had your free test.</strong> You can still add an app, but more tests of it need full membership.' : clubInfo.open_apps ? '<strong>First, add your app.</strong> Another member tests it, and you can watch once you\'ve tested someone else\'s.' : '<strong>First, add your app.</strong> Then test someone else\'s, and yours gets its free test.') + '</p>' + (easy ? '<p>All we need is its name and one line on what it does. We write the test for you.</p>' : '') + '<p class="row">' + (easy ? '<a class="btn" href="#/start">Add your app</a> ' : '') + '<a class="btn secondary" href="#/test">Skip: I\'m just here to test</a> <span class="small muted">You can add an app later.</span></p>' : ''}
  <section class="card" id="add-card" aria-labelledby="add-h" hidden>
    <h2 id="add-h">Add ${free ? 'your' : 'an'} app</h2>
    <form id="app-form" class="stack" novalidate>
      <p class="note ok small"><strong>Got an AI agent?</strong> It's welcome to fill in this form for you.</p>
      <div class="grid two">
        <div class="field"><label for="a-name">App name</label><input id="a-name" required></div>
        <div class="field"><label for="a-platform">What is it?</label><select id="a-platform">${PLATFORMS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
        <div class="field"><label for="a-cat">Category</label><select id="a-cat" required><option value="" selected disabled>Choose a category</option>${CATEGORIES.map((c) => `<option>${c}</option>`).join('')}</select>
          ${openCats ? state.me.is_owner ? '' : sameField('a', false) : '<p class="hint">Your apps are never tested by people who build in the same category.</p>'}</div>
        <div class="field"><label for="a-link">Link</label><input id="a-link" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="yourapp.com" required><p class="hint" id="a-link-hint">${WEB_HINT}</p></div>
      </div>
      <div id="a-look" class="start-look" aria-live="polite"></div>
      <div class="field"><label for="a-goal">Give testers one thing to do</label>
        <div class="hint" id="a-goal-h"><p>Something a stranger can finish, so they know when they're done. Say the goal, not the buttons to press.</p><p class="goal-eg"><strong id="a-eg-for">For example:</strong> <span id="a-eg"></span></p></div>
        <details class="small more-examples"><summary>See good and bad examples</summary>${[VAGUE_EXAMPLE, ...EXAMPLES].map(examplePair).join('')}</details>
        <textarea id="a-goal" maxlength="400" rows="3" aria-describedby="a-goal-h"></textarea><p class="hint" id="a-login-h" hidden>Does your app need a login? Put a test one here, never a real one.</p>
        <div id="a-goal-check" aria-live="polite"></div></div>
      ${lookFields('a')}
      ${state.me.is_owner ? '' : listedField('a', true) + siteField('a', false, false)}
      <p class="small muted" >Every new app gets a safety check before testers see it. Most pass within a few minutes. If yours needs a closer look, a person checks it, usually within one working day.</p>
      <div class="row"><button type="submit">Add app</button>${free ? '<button type="button" class="secondary" id="preview-app">Preview the test</button>' : ''}<button type="button" class="link" id="cancel-app">Cancel</button></div>
    </form>
  </section>
  ${apps.length || removed.length || !free ? `<section id="app-list" aria-label="Your apps">
    <h2 id="list-h" hidden>Apps you've added</h2>
    ${apps.length ? `<ul class="records">${shown.map(appRow).join('')}</ul>` : free ? '' : '<div class="card"><p class="empty">No apps yet. Add one, then ask for a test.</p></div>'}
    ${removed.length ? `<div class="card removed"><details class="look"><summary class="small">Tests of apps you've removed (${removed.length})</summary>${removed.map((r) => testRow(r, { status: 'paused' }, r.app.name)).join('')}</details></div>` : ''}
  </section>` : ''}
  ${paid && apps.length ? outsideCard() : ''}`;
  const example = () => { const c = $('#a-cat').value; $('#a-eg-for').textContent = GOAL_EXAMPLES[c] ? `For example, in ${c}:` : 'For example:'; $('#a-eg').textContent = `"${GOAL_EXAMPLES[c] || GOAL_EXAMPLE}"`; };
  $('#a-cat').onchange = example; example();
  $('#a-link').onblur = () => { $('#a-link').value = withHttps($('#a-link').value); };
  const aWeb = () => $('#a-platform').value.startsWith('web_'); const aLook = {}; // only websites are looked at
  const loginHint = () => { $('#a-login-h').hidden = aWeb() && aLook.sign === 'yes'; }; // then it has a box of its own
  const look = wireLook({ box: $('#a-look'), link: $('#a-link'), name: $('#a-name'), x: aLook, askNote: true, save: loginHint }); loginHint();
  $('#a-platform').onchange = (e) => { $('#a-link-hint').textContent = LINK_HINTS[e.target.value]; $('#a-look').hidden = !aWeb(); loginHint(); };
  // The form has a card of its own, so it never runs into the list. While it's open the list gets a heading, or goes if it's empty.
  const adding = (on) => { $('#add-card').hidden = !on; $('#add-app').hidden = on; const list = $('#app-list'); if (list) { $('#list-h').hidden = !on; list.hidden = on && !apps.length && !removed.length; } };
  if (free && !live && !easy) adding(true);
  $('#add-app').onclick = () => { adding(true); $('#a-name').focus(); };
  if (free) $('#preview-app').onclick = () => {
    const goal = $('#a-goal').value.trim(); if (!goal) { fieldError($('#a-goal'), 'Give testers one thing to do first.'); return; }
    const name = $('#a-name').value.trim() || 'your app'; const kind = $('#a-platform'); previewTest({ name, about: `${kind.options[kind.selectedIndex].text} · about 15 minutes`, link: withHttps($('#a-link').value), script: freeScript(name, goal) });
  };
  $('#cancel-app').onclick = () => { adding(false); $('#add-app').focus(); };
  $$('[data-pause]').forEach((b) => b.onclick = async () => {
    const pause = b.dataset.pause === 'pause';
    if (pause && !confirm(`Pause testing of ${b.dataset.name}? New testers won't see it. Everything you've set up is kept, and anyone already testing it can still send theirs.`)) return;
    b.disabled = true;
    try { await api(`/api/apps/${b.dataset.app}/${b.dataset.pause}`, { method: 'POST' }); toast(pause ? 'Testing paused.' : 'Testing resumed.'); route(); }
    catch (e) { toast(e.message); b.disabled = false; }
  });
  $$('[data-list]').forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await api(`/api/apps/${b.dataset.list}`, { method: 'PUT', body: { listed: true } }); toast('Members can see it now. Change this in Edit details.'); route(); } catch (e) { toast(e.message); b.disabled = false; }
  });
  $$('[data-rmapp]').forEach((b) => b.onclick = async () => {
    if (!confirm(`Remove ${b.dataset.name}? Its tasks and description go too, and any unused credits come back to you. ${b.dataset.own ? `Recordings from club testers stay, but the ${b.dataset.own} from your private link ${b.dataset.own === '1' ? 'is' : 'are'} deleted.` : 'Recordings you already have stay.'} To keep everything, leave it paused instead.`)) return;
    try { const x = await api(`/api/apps/${b.dataset.rmapp}`, { method: 'DELETE' }); toast(x.released ? `Removed. ${x.released} credit${x.released > 1 ? 's' : ''} returned.` : 'Removed.'); await refreshMe(); route(); }
    catch (e) { toast(e.message); }
  });
  wireSite('a');
  let settled = ''; // the task they've already been told about, or the one we suggested: not checked again
  $('#app-form').onsubmit = async (ev) => {
    ev.preventDefault(); const go = $('#app-form button[type=submit]'); if (go.disabled) return;
    $('#a-link').value = withHttps($('#a-link').value);
    const missing = [!$('#a-name').value.trim() && ['a-name', 'Give your app a name.'], !$('#a-cat').value && ['a-cat', openCats ? 'Choose a category.' : 'Choose a category: it decides who tests your app.'],
      !/^https:\/\/\S+/.test($('#a-link').value.trim()) && ['a-link', 'Add a link that starts with https://.'], !$('#a-goal').value.trim() && ['a-goal', 'Give testers one thing to do.']].filter(Boolean);
    ['a-name', 'a-cat', 'a-link', 'a-goal'].forEach((id) => clearError($(`#${id}`)));
    if (missing.length) { missing.reverse().forEach(([id, msg], i) => fieldError($(`#${id}`), msg, i === missing.length - 1)); return; } // all of them at once, starting at the first
    const goal = $('#a-goal').value.trim(); go.disabled = true; go.textContent = 'Checking…'; $('#a-goal-check').innerHTML = '';
    try {
      if (aWeb() && await look.settle()) { $('#a-look')?.scrollIntoView({ block: 'center' }); return; }
      if (!$('#app-form')) return;
      if (goal !== settled && !state.me.is_owner) {
        const d = await api('/api/apps/check-task', { method: 'POST', body: { name: $('#a-name').value, category: $('#a-cat').value, tagline: $('#a-line').value, link: $('#a-link').value, goal } }).catch(() => ({ ok: true }));
        if (!$('#app-form')) return; // they've left the page
        if (!d.ok) {
          taskAdvice($('#a-goal-check'), $('#a-goal'), d, { button: 'Add app', keep: 'Add it as it is', later: 'Keeping yours won\'t hold your app up, but a clear task gets you a more useful test.',
            settle: (v) => { settled = v; }, send: () => $('#app-form').requestSubmit() });
          return;
        }
      }
      const { app } = await api('/api/apps', { method: 'POST', body: { name: $('#a-name').value, platform: $('#a-platform').value.replace('proto_', '').replace('web_any', 'web_mobile'), any_device: $('#a-platform').value.endsWith('web_any'), ...(aWeb() ? lookAnswers(aLook, webLink($('#a-link').value)) : {}), prototype: $('#a-platform').value.startsWith('proto_'), category: $('#a-cat').value, link: $('#a-link').value, tagline: $('#a-line').value, goal: $('#a-goal').value, listed: !!$('#a-listed')?.checked, ...($('#a-same') ? { hide_same: $('#a-same').checked } : {}), ...siteAnswer('a') } });
      const logo = $('#a-logo').files[0]; let logoError = '';
      if (logo) await sendLogo(logo, app.id).catch((e) => { logoError = ` But the logo didn't save: ${e.message}`; });
      if (free) { toast(`Added.${logoError}`); window.scrollTo(0, 0); route(); return; }
      toast((app.status === 'pending' ? 'Added. Indy Vibe checks it before testers see it.' : 'Added.') + logoError);
      location.hash = `#/new?app=${app.id}`;
      // Name, kind and category are always there by now, so a bad_app answer is about the link.
    } catch (e) { if (e.code === 'bad_app') fieldError($('#a-link'), e.message); else formError($('#app-form'), e.message); } finally { go.disabled = false; go.textContent = 'Add app'; }
  };
}

// An app's own details, on a page like "Ask for a test" (owner, 28 Dec 2026). What can't change is shown greyed out, with why.
// Steps and a price from the new onboarding. Only shown when they gave some, so other apps' forms stay short.
const testExtras = (a) => (!(a.steps || []).length && !a.price ? '' : `${a.steps.map((t, k) => `<div class="field"><label for="e-step${k}">Step ${k + 4}, added by you</label><textarea id="e-step${k}" data-e-step rows="2" maxlength="400" aria-describedby="e-step${k}-h">${esc(t)}</textarea><p class="hint" id="e-step${k}-h">Clear the box to remove this step.</p></div>`).join('')}
    <div class="field"><label for="e-price">Your price (optional)</label><input id="e-price" class="short" maxlength="40" autocomplete="off" value="${esc(a.price || '')}"></div>`);
async function viewEditApp(_m, params) {
  await info;
  const [{ apps }, { requests }] = await Promise.all([api('/api/apps'), api('/api/requests')]);
  const a = apps.find((x) => x.id === params.get('app')); const free = isFree();
  if (!a || a.status === 'rejected') { location.hash = '#/build'; return; }
  const web = a.platform.startsWith('web_'); const whereNow = a.any_device ? 'any' : a.platform;
  const tests = requests.some((r) => r.app.id === a.id && (r.status !== 'cancelled' || r.filled)); // a sent test keeps its own copy of the task
  const task = tests ? '' : a.status === 'pending' ? `<div class="field"><label for="e-goal">Give testers one thing to do</label><textarea id="e-goal" maxlength="400" aria-describedby="e-goal-h">${esc(a.goal || '')}</textarea><p class="hint" id="e-goal-h">${free ? 'This is the main task in your free test.' : 'We\'ll put this in your first test when you ask for it.'} You can change it until we approve the app.</p></div>${testExtras(a)}`
    : a.goal ? `<div class="field"><label for="e-task">Give testers one thing to do</label><textarea id="e-task" disabled aria-describedby="e-task-h">${esc(a.goal)}</textarea><p class="hint" id="e-task-h">${free ? 'This can\'t change now we\'ve approved your app.' : 'This can\'t change here now we\'ve approved your app. You can edit it when you ask for a test.'}</p></div>` : '';
  main.innerHTML = `
  <p><a href="#/build">← Your apps</a></p>
  <h1>Edit ${esc(a.name)}</h1>
  <form id="edit-form" class="card stack" novalidate>
    <p class="small muted">These are the same for all your tests of ${esc(a.name)}.</p>
    <div class="grid two">
      <div class="field"><label for="e-name">App name</label><input id="e-name" maxlength="80" value="${esc(a.name)}"></div>
      ${web ? `<div class="field"><label for="e-where">Where should people try it?</label><select id="e-where" aria-describedby="e-where-h">${WHERE.map(([v, l]) => `<option value="${v}" ${v === whereNow ? 'selected' : ''}>${l}</option>`).join('')}</select><p class="hint" id="e-where-h">"Phone or laptop" gets you more testers: they use whichever they have.</p></div>`
      : `<div class="field"><label for="e-kind">What is it?</label><input id="e-kind" value="${esc(a.platform_label)}" disabled aria-describedby="e-kind-h"><p class="hint" id="e-kind-h">This can't change. If it's now on another device, add it as a new app.</p></div>`}
      <div class="field"><label for="e-cat">Category</label><select id="e-cat">${[...new Set([...CATEGORIES, a.category])].map((c) => `<option ${c === a.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>${openCats ? state.me.is_owner ? '' : sameField('e', a.hide_same) : '<p class="hint">Your apps are never tested by people who build in the same category.</p>'}</div>
      <div class="field"><label for="e-link">Link</label><input id="e-link" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="500" value="${esc(a.link)}" aria-describedby="e-link-h"><p class="hint" id="e-link-h">${LINK_HINTS[a.platform] || ''}</p><div aria-live="polite" id="e-recheck"></div></div>
    </div>
    ${web ? `<div class="grid two"><div class="field"><label for="e-lang">What language will testers see?</label><select id="e-lang" aria-describedby="e-lang-h"><option value="">English</option>${Object.entries(LANGS).map(([v, l]) => `<option value="${v}" ${v === a.language ? 'selected' : ''}>${v === 'xx' ? 'Another language' : l}</option>`).join('')}</select><p class="hint" id="e-lang-h">If it isn't English, we tell testers before they take your test and show them how to translate it.</p></div>
      <div class="field"><label for="e-note">Help getting started (optional)</label><textarea id="e-note" rows="2" maxlength="300" autocapitalize="off" spellcheck="false" aria-describedby="e-note-h">${esc(a.entry_note || '')}</textarea><p class="hint" id="e-note-h">A test login, never a real one, or how to switch to English. Only people who take your test see this.</p></div></div>` : ''}
    ${lookFields('e', a)}
    ${state.me.is_owner ? '' : listedField('e', a.listed) + siteField('e', !a.on_site, openCats && a.hide_same)}
    ${task}
    <div class="row"><button type="submit">Save changes</button><a href="#/build" class="link">Cancel</a></div>
  </form>`;
  wireSite('e');
  const link = $('#e-link');
  // A new link is a new thing to check, so say what that costs them before they save.
  const recheck = () => { const on = a.status === 'approved' && !state.me.is_owner && withHttps(link.value) !== a.link; const box = $('#e-recheck');
    if (on !== !!box.innerHTML) box.innerHTML = on ? '<p class="note small"><strong>A new link needs a new safety check.</strong> Testers can\'t open your app until it passes. Most pass within a few minutes, or up to one working day if a person needs to look.</p>' : ''; };
  link.oninput = recheck; link.onblur = () => { link.value = withHttps(link.value); recheck(); };
  $('#edit-form').onsubmit = async (ev) => {
    ev.preventDefault(); const go = $('#edit-form [type=submit]'); if (go.disabled) return;
    const now = { name: $('#e-name').value.trim(), category: $('#e-cat').value, link: withHttps(link.value) };
    if (!now.name) { fieldError($('#e-name'), 'Give your app a name.'); return; }
    if (now.link !== a.link && !/^https:\/\/\S+/.test(now.link)) { fieldError(link, 'Add a link that starts with https://.'); return; }
    const bad = web && noteProblem($('#e-note').value); if (bad) { fieldError($('#e-note'), bad); return; }
    const changed = Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== a[k]));
    const where = web ? { language: $('#e-lang').value || null, entry_note: $('#e-note').value, ...($('#e-where').value !== whereNow ? { platform: $('#e-where').value === 'any' ? 'web_mobile' : $('#e-where').value, any_device: $('#e-where').value === 'any' } : {}) } : {};
    go.disabled = true;
    try {
      const { app } = await api(`/api/apps/${a.id}`, { method: 'PUT', body: { ...changed, ...where, tagline: $('#e-line').value, ...($('#e-listed') ? { listed: $('#e-listed').checked } : {}), ...($('#e-same') ? { hide_same: $('#e-same').checked } : {}), ...siteAnswer('e'), ...($('#e-goal') ? { goal: $('#e-goal').value } : {}), ...($('#e-price') ? { price: $('#e-price').value, steps: $$('[data-e-step]').map((t) => t.value) } : {}) } });
      const file = $('#e-logo').files[0]; if (file) await sendLogo(file, a.id);
      toast(app.status === 'pending' && a.status === 'approved' ? 'Saved. We\'re checking your new link before testers see it.' : 'Saved.'); location.hash = '#/build';
    } catch (e) { if (e.code === 'bad_app') fieldError(link, e.message); else if (e.code === 'bad_note') fieldError($('#e-note'), e.message); else if (e.code === 'being_tested') fieldError($('#e-where'), e.message); else formError($('#edit-form'), e.message); go.disabled = false; }
  };
}

const withHttps = (v) => { const s = v.trim(); return s && !/^[a-z][a-z\d+.-]*:/i.test(s) ? `https://${s.replace(/^\/+/, '')}` : s; };
// One task per category for the add-app form. Each has made-up details and a clear end, and none names a button or a price.
const GOAL_EXAMPLE = 'Set up a reminder to water a basil plant every 3 days.';
const GOAL_EXAMPLES = {
  Productivity: 'Plan tomorrow with three jobs on it, and get a reminder set for the first one.',
  Finance: 'Split a £64 dinner bill between three friends, and find out what each one owes.',
  'Health & Fitness': 'You want to run three times a week. Get a plan ready, and find out what your first run is.',
  Lifestyle: 'Find a café that lets dogs in this Saturday, and save it for later.',
  Education: 'Learn how to order a coffee in Spanish. Stop at the end of the first lesson.',
  Games: 'Finish the first level, then find out how to play with a friend.',
  Utilities: 'You have a photo that\'s too big to email. Make it smaller and save it.',
  Social: 'Find a group for people who like baking, and get a first message ready. Stop before you send it.',
  'Developer tools': 'Open the sample project, and find out why its last build failed.',
};
const VAGUE_EXAMPLE = ['See if you like the app.', 'Find a walk near you that\'s under 5 miles, and save it for Sunday.', 'A stranger knows what to do, and when they\'ve finished.'];
const SWITCH_QUESTION = 'Next time you need this, would you use it, stick with what you do now, or use something else? Any answer is fine. What\'s the main reason?';
const TEMPLATES = {
  // Order matters: the first look comes before anything that says what the app does, and no task shows a price, because
  // "What would you expect this app to cost?" is asked after recording. Why: reports/Writing good test tasks.md (main branch).
  main: { label: 'Main job and would they pay', intro: 'You\'ve just come across this and want to see whether it\'s for you.', goalAt: 2, tasks: [
    { goal: 'Before you tap or click anything, look at the first screen. What is this for, who is it for, and what would you do first?', ask_ease: false },
    { goal: 'When did you last need something like this? Say what you did, what you used and anything you paid for. If it never comes up, say so.', ask_ease: false },
    { goal: '', ask_ease: true }],
    final_question: SWITCH_QUESTION },
  onboarding: { label: 'First-time setup', intro: 'You\'ve just heard about this app from a friend and want to try it.', goalAt: 0, tasks: [
    { goal: 'Get set up so the app is ready to use for you.', ask_ease: true },
    { goal: 'Do the first useful thing the app offers.', ask_ease: true }],
    final_question: 'What\'s the main thing that would stop you using this again?' },
  blank: { label: 'Start from blank', intro: '', goalAt: 0, tasks: [{ goal: '', ask_ease: true }], final_question: SWITCH_QUESTION },
};
// The builder types a price; we ask the question. No price (or a free app) means no question: testers always say what they'd expect to pay.
const payQuestion = (typed) => { const p = typed.trim(); if (!p || /^(free|none|[£$€]?0+([.,]0+)?)$/i.test(p)) return '';
  return `At ${/^\d+([.,]\d{1,2})?$/.test(p) ? `£${p}` : p}, would you buy this or stick with what you do now? What decides it?`; };
const EXAMPLES = [
  ['Tap New Quote and add a client.', 'A customer wants a price for painting a room, 4 m by 3 m. Get a quote ready. Stop before you send it.', 'Button names give the answer away.'],
  ['How would you book a haircut?', 'You need a haircut on Saturday before noon. Book one as Sam Test. Stop when you\'re sure it\'s booked.', 'Doing beats guessing.'],
  ['Try the budgeting features.', 'You\'re paid in euros. Make the app show your money that way.', 'A goal has a finish.'],
];
const examplePair = ([bad, good, why]) => `<div class="example"><p><strong>✗ Instead of</strong> ${bad}</p><p><strong>✓ Write</strong> ${good}</p><p class="muted">${why}</p></div>`;
function scriptWarningsLocal(s) {
  const w = [];
  if (s.tasks.length > 4) w.push('More than 4 tasks rarely fits in 15 minutes. Three is the sweet spot.');
  const text = [s.intro, ...s.tasks.map((t) => t.goal)].join(' ');
  if (/\b(tap|click|press|select)\s+(the\s+)?["“'‘]?[A-Z]/.test(text) || /["“].{1,20}["”]\s+button/i.test(text)) w.push('A task names a button or menu. Describe the goal instead, or you give the answer away.');
  if (/\b(your|real|own)\s+(password|card|bank|address|phone number)/i.test(text)) w.push('Never ask for real personal or payment details. Give testers a test login and fake data.');
  if (/\[.*\]/.test(text + s.value_question)) w.push('Replace the text in [square brackets] with your own.');
  if (/\b(find|see|check|look at|work out)\b[^.?!]{0,25}\b(what (it|this|the app) costs?|how much (it|this|the app) costs?|the pric(e|ing) of (it|this|the app))\b(?! to\b)|\bpricing page\b|\bwould you (pay|buy)\b/i.test(text)) w.push('A task shows or asks about your price. Testers say what they\'d expect to pay after recording, so keep it out of the tasks.');
  if (s.tasks.some((t) => /^\s*(how )?would you\b/i.test(t.goal))) w.push('A task asks what they would do. Ask them to do it instead: watching beats guessing.');
  if (/review|rate (us|the app)/i.test(text)) w.push('Don\'t ask for App Store ratings or reviews. That breaks App Store rules.');
  return w;
}
const COST_QUESTION = 'What would you expect this app to cost, if anything?';
// A free member writes one task; the rest of their test is standard (scriptFor in src/first-test.js, kept the same by a test).
const freeScript = (name, goal, steps = [], price = '') => ({ intro: `You've just come across ${name} and want to see whether it's for you.`,
  tasks: [TEMPLATES.main.tasks[0].goal, 'When did you last need something like this? Say what you did, what you used and anything you paid for. If it never comes up, say so.', goal, ...steps].map((g, i) => ({ goal: g, ask_ease: i >= 2 })),
  final_question: SWITCH_QUESTION, value_question: price.trim() ? payQuestion(price) : 'Would you pay for this, or stick with what you do now? What decides it?' });

// The builder's note: how to sign in, or switch to English. It comes back while they're recording, when they need it.
const builderNote = (v) => (v ? `<div class="note small"><strong>From its builder</strong><p class="from-builder">${esc(v)}</p></div>` : '');
const builderHelp = (v) => (v ? `<details class="small"><summary>Help from its builder</summary><p class="from-builder">${esc(v)}</p></details>` : '');
// What a tester sees, screen by screen, before anything is sent (owner, 28 Dec 2026). Nothing is saved, and closing it goes back to the form as it was.
function previewTest({ name, about, link, note, script, sent = false }) { // sent: they're looking back at it, so there's nothing left to edit
  const tasks = script.tasks.map((t) => ({ ...t, goal: t.goal.trim() })).filter((t) => t.goal);
  if (!tasks.length) { toast('Write a task first.'); return; }
  const open = /^https:\/\/\S+$/.test(link || '') ? `<p><a class="btn secondary" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open ${esc(name)}</a></p>` : '';
  const screens = [
    `<p class="small muted">${esc(name)} · ${esc(about)}</p><h2>The situation</h2><p>${esc(script.intro)}</p><p><strong>Your ${tasks.length === 1 ? 'task' : `${tasks.length} tasks`}.</strong> You'll see them one at a time.</p>${builderNote(note)}<p class="hint">Testers also get safety advice here, and start recording their screen and voice.</p>`,
    ...tasks.map((t, i) => `<div class="guide-top"><span class="guide-step">Task ${i + 1} of ${tasks.length}</span></div><div class="task-dots" aria-hidden="true">${tasks.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <h2>${esc(t.goal)}</h2><p><strong>Read the task out loud first.</strong> Then keep talking as you do it: what you're looking for, and what you expect to happen.</p>${open}
      <p class="hint">Testers press "Done" when they've finished, or "I'm stuck".${t.ask_ease ? ' Then they rate how easy it was, from 1 (very hard) to 5 (very easy).' : ''}</p>`),
    `<div class="guide-top"><span class="guide-step">Last question</span></div><p>Answer this out loud:</p><h2>${esc(script.final_question)}</h2><p class="hint">Then they stop recording.</p>`,
    `<p class="small"><strong>After recording</strong></p><h2>${COST_QUESTION}</h2>${script.value_question?.trim() ? `<p class="hint">Once they've answered that, they see:</p><h2>${esc(script.value_question)}</h2>` : ''}<p class="hint">They type these answers, then send you the recording.</p>`];
  const gaps = !sent && /\[.*\]/.test([script.intro, ...tasks.map((t) => t.goal), script.final_question, script.value_question].join(' '));
  const box = document.createElement('dialog'); box.className = 'preview-test'; box.setAttribute('aria-label', 'Preview of your test'); let at = 0;
  const from = $('#preview-test') || $('#preview-app');
  const end = () => { if (!box.isConnected) return; if (box.open) box.close(); box.remove(); from?.focus(); };
  const show = () => {
    const last = at === screens.length - 1;
    box.innerHTML = `<div class="row spread"><strong>What testers see</strong><span class="small muted">${at + 1} of ${screens.length}</span></div>
      ${gaps ? '<p class="note small">Replace the text in [square brackets] before you send this.</p>' : ''}
      <div class="screen stack${at && !last ? ' guide' : ''}" tabindex="-1">${screens[at]}</div>
      <div class="row">${at ? '<button type="button" class="secondary" data-to="-1">Back</button>' : ''}${last ? '' : '<button type="button" data-to="1">Next</button>'}<button type="button" class="${last ? '' : 'link'}" data-close>${last && !sent ? 'Back to editing' : 'Close'}</button></div>`;
    box.querySelectorAll('[data-to]').forEach((b) => b.onclick = () => { at += Number(b.dataset.to); show(); box.scrollTop = 0; box.querySelector('.screen').focus(); });
    box.querySelector('[data-close]').onclick = end;
  };
  box.onclose = end; // Esc
  show(); main.append(box); box.showModal(); box.querySelector('.screen').focus();
}

// A test they've sent, as a starting point for another (owner, 28 Dec 2026). Its objective goes in the main box.
function reuseTest(r) {
  const tasks = r.script.tasks.map((t) => ({ goal: t.goal, ask_ease: !!t.ask_ease })); const own = Math.max(0, tasks.findIndex((t) => t.goal === r.objective));
  const value = r.script.value_question || '';
  return { label: 'Your earlier test', intro: r.script.intro || '', goalAt: own, tasks, final_question: r.script.final_question || '', value_question: value,
    best_if: r.best_if || '', price: value.match(/^At (.{1,40}), would you buy this or stick/)?.[1] || '', minutes: [10, 15, 20].includes(r.minutes) ? r.minutes : 15 };
}
// Two things only the builder knows, the main task and the price, come first. The rest is filled in, under More options (owner, 28 Dec 2026).
async function viewNewTest(_m, params) {
  const [{ apps }, { requests }] = await Promise.all([api('/api/apps'), api('/api/requests')]);
  const app = apps.find((a) => a.id === params.get('app')) || apps[0];
  if (!app) { location.hash = '#/build'; return; }
  if (isFree()) { location.hash = '#/more'; return; }
  // The first test can be written while the app is checked, so nobody waits. Another one can't (owner, 28 Dec 2026).
  if (app.status === 'pending' && requests.some((r) => r.app.id === app.id && r.status !== 'cancelled')) {
    main.innerHTML = `<p><a href="#/build">← Your apps</a></p><section class="card stack"><h1>We're still checking ${esc(app.name)}</h1>
      <p>The test you've sent is saved, and testers can take it once the app is approved. You can ask for another one then.</p>
      <div class="row"><a class="btn" href="#/build">Back to your apps</a><a class="btn secondary" href="#/test">Test someone else's app</a></div></section>`;
    return;
  }
  const from = params.get('from') && (await api(`/api/requests/${encodeURIComponent(params.get('from'))}`).catch(() => null))?.request;
  const again = from?.script?.tasks?.length ? reuseTest(from) : null; const kinds = again ? { again, ...TEMPLATES } : TEMPLATES;
  const start = (key, goal) => { const x = structuredClone(kinds[key]); x.tasks[x.goalAt].main = true; if (goal && (key === 'again' || !x.tasks[x.goalAt].goal)) x.tasks[x.goalAt].goal = goal; return x; };
  let key = again ? 'again' : 'main'; let mine = again ? '' : app.goal || ''; // the task they gave with the app, or have typed here
  let s = start(key, mine); let price = again?.price || '';
  // Steps and a price they gave when they added the app start off its first test.
  if (!again && !requests.some((r) => r.app.id === app.id)) { s.tasks.push(...(app.steps || []).map((goal) => ({ goal, ask_ease: true }))); price = app.price || ''; if (price) s.value_question = payQuestion(price); }
  // Most tests only need the first page. Everything else is on a second one, which the browser's Back button leaves too (owner, 28 Dec 2026).
  let custom = false; let redraw = () => {}; let form = null; let wrongNext = null;
  // Tasks they've already had advice on, or have already sent, aren't checked again.
  const settled = new Set([app.goal, again && again.tasks[again.goalAt].goal].filter(Boolean).map((x) => x.trim()));
  const render = () => {
    const most = state.me.is_owner ? 5 : Math.min(5, Math.max(0, state.balance || 0)); // only as many testers as they can pay for
    const cost = Math.max(1, Math.min(most, Number($('#slots')?.value || 1))); const minutes = Number($('#minutes')?.value || again?.minutes || 15);
    const at = s.tasks.findIndex((t) => t.main);
    main.innerHTML = `
    <p>${custom ? '<button type="button" class="link" id="back-test">← Back to your test</button>' : '<a href="#/build">← Your apps</a>'}</p>
    <h1>${custom ? 'Tasks and questions for' : 'Ask for a test of'} ${esc(app.name)}</h1>
    ${custom ? '' : `${key === 'again' ? `<p class="note ok">Filled in from your test of ${fmtDate(from.created_at)}. Change anything you like: that test and its recordings stay as they are.</p>` : ''}
    ${app.status === 'pending' ? '<p class="note">Indy Vibe is still checking this app. You can write the test now; testers see it once the app is approved.</p>' : ''}
    ${most ? '' : '<p class="note"><strong>You need 1 credit to send this.</strong> <a href="#/test">Test someone\'s app</a> to earn one. You can still write and preview a test here, but it isn\'t saved until you send it.</p>'}`}
    <div class="grid ${custom ? '' : 'side'}">
    <form id="tf" class="card stack" novalidate>
      <div class="stack" ${custom ? 'hidden' : ''}>
      <h2>What testers will do</h2>
      <div class="field"><label for="goal${at}">Give testers one thing to do</label>
        <div class="hint goal-h" id="goal-h"><p>Say what they need, with made-up details, and when to stop.</p><p class="goal-eg"><strong>For example:</strong> "${esc(GOAL_EXAMPLES[app.category] || GOAL_EXAMPLE)}"</p></div>
        <details class="small more-examples"><summary>See good and bad examples</summary>${[VAGUE_EXAMPLE, ...EXAMPLES].map(examplePair).join('')}</details>
        <textarea id="goal${at}" data-goal="${at}" maxlength="400" rows="3" aria-describedby="goal-h">${esc(s.tasks[at].goal)}</textarea><div id="goal-check" aria-live="polite"></div></div>
      <div class="field"><label for="price">Your price (optional)</label><input id="price" maxlength="40" autocomplete="off" value="${esc(price)}" placeholder="£4.99 a month" aria-describedby="price-h">
        <p class="hint" id="price-h">We ask if they'd pay it, after they've said what they'd expect to pay. Leave it empty if your app is free.</p></div>
      <div class="plan small"><p><strong>The whole test, in order</strong> <span class="muted">${key === 'again' ? 'Copied from your earlier test.' : key === 'blank' ? '' : 'We\'ve filled in the rest. You can leave it as it is.'}</span></p>
        <ol>${s.tasks.filter((t) => t.main || t.goal.trim()).map((t) => (t.main ? '<li><strong>Your task, from the box above</strong></li>' : `<li>${esc(t.goal)}</li>`)).join('')}</ol>
        <p><strong>Then we ask:</strong> ${esc(s.final_question)}<span id="asks-price"> We also ask if they'd pay your price.</span></p>
        <button type="button" class="secondary" id="customise">Edit tasks and questions</button></div>
      <h2 class="settings-h">Test settings</h2>
      <div class="grid settings">
        <div class="field"><label for="slots">How many testers?</label><select id="slots">${[1, 2, 3, 4, 5].slice(0, Math.max(1, most)).map((n) => `<option ${n === cost ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <p class="hint" id="cost">${state.me.is_owner ? 'House apps use no credits.' : `Uses ${cost} credit${cost > 1 ? 's' : ''}. You have ${state.balance}.${most && most < 5 ? ' <a href="#/test">Test more apps</a> to earn more.' : ''}`} We recommend five tests in total${app.tests_done ? `; this app has ${app.tests_done} so far` : ''}.</p></div>
        <div class="field"><label for="minutes">How long should it take?</label><select id="minutes">${[10, 15, 20].map((n) => `<option value="${n}" ${n === minutes ? 'selected' : ''}>${n} minutes</option>`).join('')}</select>
          <p class="hint">Three tasks fit in about 15 minutes.</p></div>
      </div>
      </div>
      <div id="more" class="stack" ${custom ? '' : 'hidden'}>
        <div class="field"><label for="tpl">Start from</label><select id="tpl">${Object.entries(kinds).map(([k, t]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${t.label}</option>`).join('')}</select></div>
        <div class="field"><label for="intro">The situation</label><textarea id="intro" aria-describedby="intro-h">${esc(s.intro)}</textarea><p class="hint" id="intro-h">Say why they're here, in a sentence. Don't explain what the app does: their first look tests that.</p></div>
        <fieldset class="field tasks"><legend><strong>All the tasks, in order</strong></legend>
          ${s.tasks.map((t, i) => `<div class="task"><span class="num" aria-hidden="true">${i + 1}</span>
            <div>${t.main ? `<p class="main-task"><strong>Your main task:</strong> ${t.goal.trim() ? esc(t.goal) : 'you write this one on the first page.'}</p>` : `<label class="sr" for="goal${i}">Task ${i + 1}</label><textarea id="goal${i}" data-goal="${i}" maxlength="400" rows="2">${esc(t.goal)}</textarea>`}
            <label class="check small"><input type="checkbox" data-ease="${i}" ${t.ask_ease ? 'checked' : ''}> Ask "How easy was that? 1 to 5" after this task</label></div>
            ${t.main ? '' : `<button type="button" class="link" data-del="${i}" aria-label="Remove task ${i + 1}">Remove</button>`}</div>`).join('')}
          <button type="button" class="secondary" id="add-task" ${s.tasks.length >= 6 ? 'disabled' : ''}>Add a task</button>
        </fieldset>
        <div class="field"><label for="final">Last question (they answer out loud)</label><textarea id="final" rows="2" maxlength="300" aria-describedby="final-h">${esc(s.final_question)}</textarea><p class="hint" id="final-h">Ask what they'd do and why, not whether they like it.</p></div>
        <div class="field"><label for="value">Would they pay?</label><textarea id="value" rows="2" maxlength="300" aria-describedby="value-h">${esc(s.value_question || '')}</textarea>
          <p class="hint" id="value-h">Changing your price on the first page rewrites this question. Testers find problems. They can't tell you how many people will buy.</p></div>
        <div class="field"><label for="bestif">Best if the tester…</label><input id="bestif" maxlength="200" value="${esc(s.best_if || '')}" placeholder="has sent an invoice this month">
          <p class="hint">Testers whose profile matches see your test first. Nobody is hidden from it, and testers fill in their profile only if they want to.</p></div>
      </div>
      <div id="warn" aria-live="polite"></div>
      <div class="row">${custom ? '<button type="button" id="custom-done">Done</button>' : `<button type="submit" ${most ? '' : 'disabled'}>Ask for ${cost > 1 ? `${cost} tests` : 'a test'}</button>`}<button type="button" class="secondary" id="preview-test">Preview the test</button>${custom ? '' : '<a href="#/build" class="link">Cancel</a>'}</div>
    </form>
    <aside class="card small stack" ${custom ? 'hidden' : ''}><h3>Before you send it</h3>
      <p><strong>Try it yourself first</strong>, start to finish, as if you'd never seen the app.</p>
      <p><strong>No real details.</strong> If they need to sign in, put a test login in your task.</p>
      <p><strong>A poor test is replaced.</strong> If you rate one 1 or 2 stars, we find you another tester for free, once.</p>
      <img class="mascot" src="jlo-sitting.webp" width="371" height="480" alt="" style="width:90px">
    </aside></div>`;
    const sync = () => {
      s.intro = $('#intro').value; s.final_question = $('#final').value; s.value_question = $('#value').value; s.best_if = $('#bestif').value; price = $('#price').value;
      $$('[data-goal]').forEach((t) => { s.tasks[t.dataset.goal].goal = t.value; });
      $$('[data-ease]').forEach((c) => { s.tasks[c.dataset.ease].ask_ease = c.checked; });
      $('#asks-price').hidden = !s.value_question.trim();
      const w = scriptWarningsLocal(s);
      $('#warn').innerHTML = w.length ? `<div class="note small"><strong>Check before you send:</strong><ul>${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
    };
    const fix = (msg, id) => { const there = !!$(id).closest('#more'); if (there !== custom) { if (!there) { wrongNext = [msg, id]; history.back(); return; } openCustom(); } fieldError($(id), msg); };
    const openCustom = () => { sync(); history.pushState({ custom: true }, ''); custom = true; render(); window.scrollTo(0, 0); main.focus({ preventScroll: true }); };
    redraw = (on) => { sync(); custom = on; render(); if (on) window.scrollTo(0, 0); else if (wrongNext) { const [msg, id] = wrongNext; wrongNext = null; fieldError($(id), msg); } else $('#customise').focus(); };
    form = $('#tf');
    const problem = () => { // the first thing that would stop it being sent, and where to put it right
      const gap = s.tasks.findIndex((t) => /\[.*\]/.test(t.goal));
      return !s.tasks[at].goal.trim() ? ['Give testers one thing to do first.', `#goal${at}`] : !s.intro.trim() ? ['Add the situation: why they\'re here.', '#intro'] : !s.final_question.trim() ? ['Add a last question.', '#final']
        : gap >= 0 ? ['Replace the text in [square brackets] first.', `#goal${gap}`] : /\[.*\]/.test(s.intro) ? ['Replace the text in [square brackets] first.', '#intro'] : /\[.*\]/.test(s.value_question) ? ['Replace the text in [square brackets] first.', '#value'] : null;
    };
    $('#price').addEventListener('input', () => { $('#value').value = payQuestion($('#price').value); }); // before the form's own listener reads it
    $('#tf').addEventListener('input', sync); sync();
    if (custom) { $('#back-test').onclick = () => history.back(); $('#custom-done').onclick = () => history.back(); } else $('#customise').onclick = openCustom;
    $('#tpl').onchange = (e) => { sync(); if (key === 'again' || !kinds[key].tasks[kinds[key].goalAt].goal) mine = s.tasks[at].goal; const keep = s.best_if;
      key = e.target.value; s = start(key, mine); s.best_if = keep; if (key !== 'again' || price !== again.price) s.value_question = payQuestion(price); render(); $('#tpl').focus(); };
    $('#slots').onchange = () => { sync(); render(); $('#slots').focus(); };
    $('#add-task').onclick = () => { sync(); s.tasks.push({ goal: '', ask_ease: true }); render(); $(`#goal${s.tasks.length - 1}`).focus(); };
    $$('[data-del]').forEach((b) => b.onclick = () => { sync(); s.tasks.splice(Number(b.dataset.del), 1); render(); $('#add-task').focus(); });
    $('#preview-test').onclick = () => { sync(); if (!s.tasks[at].goal.trim()) { fix('Give testers one thing to do first.', `#goal${at}`); return; }
      previewTest({ name: app.name, about: `${app.platform_label} · about ${$('#minutes').value} minutes`, link: app.link, script: s }); };
    $('#tf').onsubmit = async (ev) => {
      ev.preventDefault(); if (custom) return; // Enter in a box on the second page mustn't send it
      const f = ev.target; const go = $('button[type=submit]', f); if (go.disabled) return;
      sync(); const wrong = problem(); if (wrong) { fix(...wrong); return; }
      const goal = s.tasks[at].goal.trim(); const label = go.textContent; go.disabled = true; $('#goal-check').innerHTML = '';
      try {
        if (!settled.has(goal) && !state.me.is_owner) {
          go.textContent = 'Checking…';
          const d = await api('/api/apps/check-task', { method: 'POST', body: { name: app.name, category: app.category, tagline: app.tagline || '', link: app.link, goal } }).catch(() => ({ ok: true }));
          if (!f.isConnected) return; // they've left the page, or changed something: nothing is sent
          if (!d.ok) {
            taskAdvice($('#goal-check'), $(`#goal${at}`), d, { button: label, keep: 'Send it as it is', later: 'You can keep yours, but a clear task gets you a more useful test for your credit.',
              settle: (v) => settled.add(v.trim()), send: () => f.requestSubmit() });
            return;
          }
        }
        const script = { intro: s.intro, tasks: s.tasks.filter((t) => t.goal.trim()).map(({ goal, ask_ease }) => ({ goal, ask_ease })), final_question: s.final_question, value_question: s.value_question };
        const d = await api('/api/requests', { method: 'POST', body: { app_id: app.id, slots: Number($('#slots').value), minutes: Number($('#minutes').value), best_if: s.best_if, script } });
        toast(d.owner_check ? 'Sent. We check it before testers see it: usually a few minutes, or up to one working day if a person needs to look.' : d.app_pending ? 'Saved. Testers see it once Indy Vibe approves the app.' : 'Your test is in the queue. We\'ll email you when a recording is ready.');
        location.hash = `#/request/${d.request.id}`;
      } catch (e) { formError(f, e.message); } finally { go.disabled = false; go.textContent = label; }
    };
  };
  if (history.state?.custom) history.replaceState(null, ''); // reloaded on the second page: what was typed has gone, so start on the first
  render();
  const step = (e) => { if (!form.isConnected) { window.removeEventListener('popstate', step); return; } const on = !!e.state?.custom; if (on !== custom) redraw(on); };
  window.addEventListener('popstate', step);
}

function easeOf(markers, task) { const m = markers.find((x) => x.task === task && x.ease); return m ? m.ease : null; }
// While a test waits for its tester: the most useful thing to do next is test someone else's app (owner, 28 Dec 2026).
async function nextStep(box) {
  const devices = state.me.devices || []; const lists = await Promise.all(devices.map((d) => api(`/api/queue?device=${d}`))).catch(() => null);
  if (!lists || !box.isConnected) return;
  const cur = lists.find((l) => l.current)?.current; const n = new Set(lists.flatMap((l) => l.items.map((i) => i.request_id))).size;
  const card = (h, p, href, label) => { box.innerHTML = `<section class="card next-step"><img class="mascot" src="indy-headphones.webp" width="272" height="400" alt=""><div class="stack"><h2>${h}</h2><p>${p}</p><p><a class="btn" href="${href}">${label}</a></p></div></section>`; };
  if (cur) card('While you wait, finish your test', `You've started testing ${esc(cur.app.name)}. ${dueLine(cur)}.`, `#/do/${cur.id}`, 'Carry on');
  else if (n) card('While you wait, test someone else\'s app', `${n === 1 ? '1 app is' : `${n} apps are`} ready to test now. It takes 8 to 20 minutes, and a test rated 3 stars or more earns you 1 credit${isFree() ? ', which we keep for when you become a full member' : ' for another test of your own'}.`, '#/test', 'Choose an app to test');
  else if (devices.length < 3) card('Got another phone or a laptop?', 'There\'s nothing to test on your devices right now. Tell us what else you have, and you may see more tests. Each good one earns you 1 credit.', '#/account', 'Add a device');
  else card('Nothing to test right now', 'New tests arrive as members ask for them. Each good one earns you 1 credit.', '#/build', 'Back to your apps');
}
async function viewResults(m) {
  const d = await api(`/api/requests/${m[1]}`);
  const { request: r, app } = d;
  const tasks = r.script.tasks || [];
  // One recording at a time, starting with the first they haven't watched. The rest are a press away (owner, 28 Dec 2026).
  const held = d.assignments.find((a) => a.held);
  const isNew = (a) => !a.rating && !a.practice;
  const ready = d.assignments.filter((a) => a.recording && ['delivered', 'rated'].includes(a.status)).sort((a, b) => isNew(b) - isNew(a));
  for (const a of ready) a.tell = r.mine !== false && !a.practice; // the tester sees when they first press play, so say so
  const stuckOn = (a) => a.recording.markers.some((x) => x.kind === 'stuck'); const fresh = ready.filter(isNew).length;
  const compare = ready.length > 1 ? easeAcross(tasks, ready) : '';
  const wait = !ready.length && !held && !app.resting && !state.me.is_owner && ['open', 'pending_review'].includes(r.status);
  const reuse = r.mine !== false && !isFree() && ['approved', 'pending'].includes(app.status); // their own test, of an app they still have
  const noReuse = app.resting ? 'Testing is paused. Resume it from Your apps to use this as a template.' : app.status === 'pending' && r.status !== 'cancelled' ? 'You can use this as a template once we\'ve finished checking your app.' : '';
  main.innerHTML = `
  <p><a href="#/build">← Your apps and tests</a></p>
  <div class="row spread"><h1>${esc(app.name)}</h1><div class="row">${chip(held ? 'held' : testStatus(r, app))}${!r.first_test && ['open', 'pending_review'].includes(r.status) && (r.filled ?? 0) < r.slots ? '<button class="link" id="stop-test">Stop this test</button>' : ''}</div></div>
  <p class="test-name">${esc(testName(r))}</p>
  <p class="muted">${esc(app.platform_label)} · ${testerCount(r)} · asked ${fmtDate(r.created_at)}${r.best_if ? ` · best if the tester ${esc(r.best_if)}` : ''}</p>
  ${r.status === 'pending_review' ? '<p class="note small">We check a member\'s first test, and any wording that might put testers at risk, before testers see it. It usually takes a few minutes, or up to one working day if a person needs to look.</p>' : ''}
  ${d.assignments.length ? '' : `<div class="card empty">No tester yet. ${app.resting ? 'Testing is paused, so new testers can\'t see it. Resume it from Your apps.' : r.first_test && !r.owner_backs ? 'We can\'t promise when a member will take it, but we\'ll email you when your test is ready.' : 'We\'ll email you when a recording is ready.'}${r.give ? ' You\'ll need to test someone else\'s app before you can watch it.' : ''} ${app.status === 'pending' ? 'Indy Vibe is still checking your app.' : ''}</div>`}
  ${wait ? '<div id="next-step"></div>' : ''}
  ${fresh ? '' : compare}
  ${ready.length > 1 ? `<section class="card pick" aria-labelledby="pick-h"><h2 id="pick-h">${ready.length} recordings${fresh ? `, ${fresh} to watch` : ''}</h2>
    <div class="row" role="group" aria-labelledby="pick-h">${ready.map((a, i) => `<button type="button" class="secondary" data-pick="${a.id}" aria-pressed="${!i}"><strong>${esc(a.tester_name)}</strong> <span class="small">${isNew(a) ? 'New' : a.rating ? `${a.rating.stars} star${a.rating.stars > 1 ? 's' : ''}` : ''}${stuckOn(a) ? ' · got stuck' : ''}</span></button>`).join('')}</div></section>` : ''}
  ${held ? heldCard(app.name, held.tester_name, held.held, d.request.checking, (state.me.devices || []).length ? '#/test' : '#/ready') : ''}
  ${ready.map((a, i) => resultCard(a, tasks, r.script, r.owner_backs, i > 0)).join('')}
  ${fresh ? compare : ''}
  ${d.assignments.filter((a) => !ready.includes(a) && !a.held).map((a) => resultCard(a, tasks, r.script, r.owner_backs)).join('')}
  ${ready.length && !held ? fiveCard(app.tests_done, app) : ''}
  <section class="card stack"><details><summary><strong>Your test script</strong></summary><p>${esc(r.script.intro)}</p><ol>${tasks.map((t) => `<li>${esc(t.goal)}</li>`).join('')}</ol>
  <p><strong>Last question:</strong> ${esc(r.script.final_question)}</p>${r.script.value_question ? `<p><strong>Would they pay:</strong> ${esc(r.script.value_question)}</p>` : ''}</details>
  <div class="row"><button type="button" class="secondary" id="preview-test">Preview the test</button>${reuse ? (noReuse ? '<button type="button" class="secondary" disabled aria-describedby="reuse-h">Use as a template</button>' : `<a class="btn secondary" href="#/new?app=${app.id}&from=${r.id}" aria-describedby="reuse-h">Use as a template</a>`) : ''}</div>
  ${reuse ? `<p class="hint" id="reuse-h">${noReuse || 'Use as a template starts a new test with all of this filled in. You can change it before you send it.'}</p>` : ''}</section>`;
  $('#preview-test').onclick = () => previewTest({ name: app.name, about: `${app.platform_label} · about ${r.minutes} minutes`, link: app.link, script: r.script, sent: true });
  for (const a of ready) wirePlayer(a, tasks);
  const picks = $$('[data-pick]');
  picks.forEach((b) => b.onclick = () => {
    picks.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    ready.forEach((a) => { const on = a.id === b.dataset.pick; const v = $(`#v-${a.id}`); $(`#res-${a.id}`).hidden = !on; if (on) v.preload = 'metadata'; else v.pause(); });
  });
  if (wait) nextStep($('#next-step'));
  const stop = $('#stop-test');
  if (stop) stop.onclick = async () => {
    if (!confirm('Stop this test? Nobody new can take it. Testers already recording can still send theirs, and every unused credit comes back to you.')) return;
    try { const x = await api(`/api/requests/${r.id}/cancel`, { method: 'POST' }); toast(x.released ? `Stopped. ${x.released} credit${x.released > 1 ? 's' : ''} returned.` : 'Stopped.'); route(); }
    catch (e) { toast(e.message); }
  };
  $$('[data-block]').forEach((b) => b.onclick = () => blockDialog(b.dataset.block, b.dataset.name));
}
const playedLine = (a) => (a.recording.played_at ? `${a.tester_name} can see that you first pressed play on ${fmtDate(a.recording.played_at)}.` : `When you press play, ${a.tester_name} sees that you've started watching.`);
async function blockDialog(assignmentId, name) {
  if (!confirm(`Never match you with ${name} again? Neither of you will see the other's tests. They aren't told.`)) return;
  try { await api('/api/blocks', { method: 'POST', body: { assignment_id: assignmentId } }); toast(`Done. You won't be matched with ${name} again.`); }
  catch (e) { toast(e.message); }
}
// How easy each task was, for every tester. Only tasks where we asked, or someone got stuck: the rest would be empty.
function easeAcross(tasks, ready) {
  const rows = tasks.map((t, i) => [t, i, ready.map((a) => { const mk = a.recording.markers; const e = easeOf(mk, i + 1); const stuck = mk.some((x) => x.task === i + 1 && x.kind === 'stuck');
    return e || stuck ? `<li class="chip ${stuck || (e && e <= 2) ? 'bad' : e >= 4 ? 'ok' : 'info'}">${esc(a.tester_name)}: ${[e && `${e} of 5`, stuck && 'got stuck'].filter(Boolean).join(', ')}</li>` : ''; }).join('')]).filter(([, , x]) => x);
  if (!rows.length) return '';
  return `<section class="card"><h2>How easy it was, across ${ready.length} testers</h2><p class="small muted">5 is very easy, 1 is very hard.${rows.length < tasks.length ? ' Tasks where we didn\'t ask are left out.' : ''}</p>
    <ul class="ease">${rows.map(([t, i, x]) => `<li><p>${i + 1}. ${esc(t.goal)}</p><ul class="row">${x}</ul></li>`).join('')}</ul></section>`;
}
function resultCard(a, tasks, script, r1, folded = false) { // r1: a free first test the owner replaces if it's poor
  if (!a.recording || !['delivered', 'rated'].includes(a.status)) {
    return `<section class="card"><div class="row spread"><h2>${esc(a.tester_name)}</h2>${chip(a.status)}</div>
      <p class="muted small">Took the test ${fmtDate(a.claimed_at)}. ${a.status === 'in_review' ? 'Indy Vibe is giving the recording a quick check before you see it.' : ['released', 'discarded', 'expired'].includes(a.status) ? 'They gave it back, so it\'s open for someone else.' : a.status === 'claimed' ? 'If they don\'t start or send it in time, it goes back on the list.' : 'They\'ve started recording.'}</p></section>`;
  }
  const rec = a.recording; const mk = rec.markers;
  const stuck = mk.filter((x) => x.kind === 'stuck');
  const ans = rec.answers || {};
  return `<section class="card" id="res-${a.id}" aria-labelledby="h-${a.id}" ${folded ? 'hidden' : ''}>
    <div class="row spread"><h2 id="h-${a.id}">${esc(a.tester_name)}'s test</h2>${chip(a.status)}</div>
    ${a.tester_about ? `<p class="small">About ${esc(a.tester_name)}: ${esc(a.tester_about)}</p>` : ''}
    <p class="small muted">${fmtTime(rec.duration_ms)} long · ${esc(madeOn(rec))} · ${stuck.length ? `<strong>got stuck ${stuck.length} time${stuck.length > 1 ? 's' : ''}</strong>` : 'never pressed "I\'m stuck"'}</p>
    <video id="v-${a.id}" controls playsinline preload="${folded ? 'none' : 'metadata'}" src="sample-test.mp4"></video>
    ${a.tell ? `<p class="small" id="pl-${a.id}">${esc(playedLine(a))}</p>` : ''}
    <div class="timeline" id="tl-${a.id}" aria-label="Tasks on the timeline"></div>
    <p class="hint">Each block is a task. Red lines are where they pressed "I'm stuck". Select one to jump there.</p>
    ${fixListHtml(a)}
    <h3 style="margin-top:16px">Task by task</h3><ul class="ease">
      ${tasks.map((t, i) => { const st = mk.find((x) => x.task === i + 1 && x.kind === 'task_start'); const e = easeOf(mk, i + 1);
        return `<li><p>${i + 1}. ${esc(t.goal)}</p><div class="row small">${e ? `<span class="chip ${e <= 2 ? 'bad' : e >= 4 ? 'ok' : 'info'}">${e <= 2 ? 'Hard: ' : e >= 4 ? 'Easy: ' : ''}${e} of 5</span>` : ''}${st ? `<button class="link" data-jump="${a.id}" data-t="${st.t_ms}">Play from ${fmtTime(st.t_ms)}</button>` : ''}${mk.filter((x) => x.task === i + 1 && x.kind === 'stuck').map((x) => `<button class="link" data-jump="${a.id}" data-t="${Math.max(0, x.t_ms - 10000)}">Stuck at ${fmtTime(x.t_ms)}</button>`).join('')}</div></li>`; }).join('')}
    </ul>
    ${(ans.expected_price || ans.value || ans.final) ? `<h3 style="margin-top:16px">In their words</h3>
      ${ans.expected_price ? `<p class="small muted">Before seeing your price, they expected it to cost:</p><p class="quote">${esc(ans.expected_price)}</p>` : ''}
      ${ans.value ? `<p class="small muted">${esc(script.value_question || 'Would they pay?')}</p><p class="quote">${esc(ans.value)}</p>` : ''}
      ${ans.final ? `<p class="small muted">${esc(script.final_question)}</p><p class="quote">${esc(ans.final)}</p>` : ''}
      ${ans.value || ans.expected_price ? '<p class="hint">People say they\'d pay more than they really do. Treat a "yes" as a maybe; a "no, because…" tells you what to fix.</p>' : ''}` : ''}
    ${a.practice ? '' : a.rating ? `<p class="note ok">You rated this ${a.rating.stars} star${a.rating.stars > 1 ? 's' : ''}${a.rating.will_change ? ' and said you\'ll change something' : ''}.${a.rating.stars >= 3 ? ` ${esc(a.tester_name)} earned 1 credit.` : (r1 ? ' Christian will record you a new one.' : ' A test rated 1 or 2 stars is reopened for another tester once, free.')}</p>` : rateForm(a, r1)}
    ${a.practice ? '' : `<p class="row small quiet"><button class="link" data-report="${rec.id}">Report this recording</button><button class="link" data-block="${a.id}" data-name="${esc(a.tester_name)}">Don't match me with ${esc(a.tester_name)} again</button></p>`}
  </section>`;
}
// Owner only: the last recording made while viewing as a free tester, shown the way a builder would see it.
async function viewPractice() {
  const d = await api('/api/practice'); const a = d.run;
  if (!a) { main.innerHTML = '<h1>Practice run</h1><div class="card stack"><p>None yet. View the club as a free tester, take any test and send a short recording. It uploads for real, but only you see it.</p><div><button id="pv-start">View as a free tester</button></div></div>'; return; }
  main.innerHTML = `<h1>${esc(d.app.name)}: practice run</h1><p class="note"><strong>This is what the builder would see.</strong> Below it, they'd also rate the test. Nothing was sent, nobody earned a credit, and it's deleted on ${fmtDate(d.delete_after)}.</p>
    ${resultCard(a, d.script.tasks, d.script)}<p><button class="danger" id="pr-del">Delete this practice run</button></p>`;
  wirePlayer(a, d.script.tasks);
  $('#pr-del').onclick = async () => { if (!confirm('Delete this practice recording?')) return; try { await api(`/api/recordings/${a.id}`, { method: 'DELETE' }); toast('Deleted.'); route(); } catch (e) { toast(e.message); } };
}
function rateForm(a, r1) {
  return `<form class="stack" data-rate="${a.id}" style="margin-top:16px"><h3>Rate ${esc(a.tester_name)}'s test</h3>
    <div class="stars" role="group" aria-label="Stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" aria-pressed="false" data-star="${n}" aria-label="${n} star${n > 1 ? 's' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 2.8 1.1-6.1-4.5-4.3 6.1-.8z"/></svg></button>`).join('')}<span class="stars-n">Choose 1 to 5</span></div>
    <p class="hint" id="star-help-${a.id}">Rate how useful the recording is, not how much they liked your app. 3 stars or more: ${esc(a.tester_name)} earns the credit they worked for. 1 or 2: tell us what went wrong, and ${r1 ? 'Christian records you a new one' : 'we find you another tester for free, once'}.</p>
    <div class="field" data-why hidden><label for="why-${a.id}">What went wrong?</label><select id="why-${a.id}"><option value="" selected disabled>Choose what went wrong</option><option>Couldn't hear them</option><option>Didn't try the tasks</option><option>Too short or rushed</option><option>Didn't think out loud</option><option>Something else</option></select></div>
    <label class="check"><input type="checkbox" data-change> I learned something I'll change</label>
    <div class="field"><label for="note-${a.id}" data-note-label>A note for ${esc(a.tester_name)} (optional, they see it)</label><input id="note-${a.id}" data-note></div>
    <button type="submit" disabled>Send rating</button></form>`;
}
function wirePlayer(a, tasks) {
  const v = $(`#v-${a.id}`); const rec = a.recording; const tl = $(`#tl-${a.id}`);
  const total = rec.duration_ms || 1;
  const starts = rec.markers.filter((x) => x.kind === 'task_start');
  tl.innerHTML = starts.map((st, i) => {
    const end = (rec.markers.find((x) => x.task === st.task && x.kind === 'task_done') || starts[i + 1] || { t_ms: total }).t_ms;
    return `<button class="seg${i % 2 ? ' alt' : ''}" style="left:${(st.t_ms / total) * 100}%;width:${Math.max(1, ((end - st.t_ms) / total) * 100)}%" data-t="${st.t_ms}" aria-label="Task ${st.task}, from ${fmtTime(st.t_ms)}">Task ${st.task}</button>`;
  }).join('') + rec.markers.filter((x) => x.kind === 'stuck').map((x) => `<button class="flag" style="left:${(x.t_ms / total) * 100}%" data-t="${Math.max(0, x.t_ms - 10000)}" aria-label="Stuck on task ${x.task} at ${fmtTime(x.t_ms)}"></button>`).join('') + '<span class="head"></span>';
  const jump = (t) => { v.currentTime = t / 1000; v.play().catch(() => {}); };
  $$('[data-t]', tl).forEach((b) => b.onclick = () => jump(Number(b.dataset.t)));
  const show = (t) => { jump(t); v.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $$(`[data-jump="${a.id}"]`).forEach((b) => b.onclick = () => show(Number(b.dataset.t)));
  wireFixList(a, show);
  v.addEventListener('loadedmetadata', () => { if (rec.start_offset_ms) v.currentTime = rec.start_offset_ms / 1000; }, { once: true });
  if (a.tell) v.addEventListener('play', async () => { // if this fails, the line stays as it was and the next press tries again
    if (rec.played_at) return;
    try { rec.played_at = (await api(`/api/recordings/${rec.id}/played`, { method: 'POST' })).played_at; $(`#pl-${a.id}`).textContent = playedLine(a); } catch { /* nothing to show */ }
  });
  v.addEventListener('timeupdate', () => { $('.head', tl).style.left = `${Math.min(100, (v.currentTime * 1000 / total) * 100)}%`; });
  const f = $(`[data-rate="${a.id}"]`);
  if (f) {
    let stars = 0;
    $$('[data-star]', f).forEach((b) => b.onclick = () => {
      stars = Number(b.dataset.star);
      $$('[data-star]', f).forEach((x) => { const n = Number(x.dataset.star); x.setAttribute('aria-pressed', String(n === stars)); x.classList.toggle('on', n <= stars); }); $('.stars-n', f).textContent = `${stars} of 5`;
      $('[data-why]', f).hidden = stars >= 3; $('button[type=submit]', f).disabled = false;
    });
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      if (stars < 3 && !$('select', f).value) { fieldError($('select', f), 'Choose what went wrong first.'); return; }
      const note = [stars < 3 ? `Problem: ${$('select', f).value}.` : '', $('[data-note]', f).value].filter(Boolean).join(' ');
      try { const r = await api(`/api/assignments/${a.id}/rating`, { method: 'POST', body: { stars, will_change: $('[data-change]', f).checked, note } });
        toast(r.credited ? `Thanks. ${a.tester_name} earned 1 credit.` : r.replaced ? 'Thanks. Christian will record you a new test.' : r.reopened ? 'Thanks. We\'ve reopened your test for another tester, free.' : 'Thanks, your rating is saved.'); await route(); $('.pick')?.scrollIntoView({ block: 'start' }); } // up to the next one to watch
      catch (e) { formError(f, e.message); }
    };
  }
  $$('[data-report]').forEach((b) => b.onclick = () => reportDialog('recording', b.dataset.report));
}
async function reportDialog(type, id) {
  const why = prompt(type === 'recording' ? 'What\'s wrong? (For example: something private on screen, abusive language, not a real test.)'
    : 'What\'s wrong? (For example: it looks like a scam, asks for a real password or card, or wants you to install something.) If it feels unsafe, stop using it.');
  if (!why) return;
  await api('/api/reports', { method: 'POST', body: { target_type: type, target_id: id, reason: 'member_report', details: why } });
  toast('Thanks. Indy Vibe will look at it within 2 working days.');
}

// ---------- test: queue ----------
// iPhone Safari (iOS 27) says it can capture a window, but the page is paused once you switch to the app. iPads say they're Macs.
const HANDHELD = /iPhone|iPad|Android/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const deviceOf = (ua, handheld) => (/Android/.test(ua) ? 'android' : /iPhone/.test(ua) ? 'iphone' : handheld ? '' : 'laptop'); // '' is an iPad: we have no tests for it
// Owner only (29 Dec 2026): members' approved apps, whether or not the owner could test them.
const MEMBER_APP = {
  open: ['ok', 'Open for testing', () => 'Members can take this test now.'],
  yours: ['warn', 'Yours to record', () => 'Record it from <a href="#/free">Free tests</a>.'],
  testing: ['info', 'Being tested', (a) => `${esc(a.tester)} is testing it.`],
  checking: ['info', 'Test being checked', () => 'The test opens to members once it\'s been checked. If it needs you, it\'s in your <a href="#/owner">queue</a>.'],
  locked: ['warn', 'Waiting for its builder', (a) => `Its free test opens once ${esc(a.builder)} has tested someone else's app.`],
  none: ['info', 'No test asked for', (a) => `${esc(a.builder)} hasn't asked for a test yet.`],
  paused: ['info', 'Testing paused', (a) => `${esc(a.builder)} has paused testing.`],
  done: ['info', 'Tested', () => 'No test is open right now.'],
};
const memberApps = (apps) => `<section class="test-sec" id="member-apps"><h2>Members' approved apps</h2><p class="small muted">Only you see this list.</p>${apps.length ? `<ul class="records">${apps.map((a) => { const [cls, label, line] = MEMBER_APP[a.state];
  return `<li class="app-row record"><div class="app-head"><div class="with-icon">${appIcon(a)}<div><strong>${esc(a.name)}</strong>${tagline(a)}<br><span class="small muted">${esc(a.platform_label)} · ${esc(a.category)} · by ${esc(a.builder)}</span></div></div><div class="app-acts"><span class="chip ${cls}">${label}</span></div></div>
    <div class="row spread test-row"><span class="small">${line(a)}${a.not_offered ? ` You can't take it: ${esc(a.not_offered)}.` : ''}</span><a class="small" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(a.name)}">Open the app</a></div></li>`; }).join('')}</ul>` : '<div class="card"><p class="empty">No members\' apps are approved yet.</p></div>'}</section>`;
// Members' apps with no test open right now (owner, 31 Dec 2026). Says why in the app's favour, and never mentions credits.
const people = (n) => `${n} member${n === 1 ? '' : 's'}`;
const CLUB_APP = { tested: 'Tested', closed: 'Not open yet', soon: 'Opens soon', testing: 'Being tested' };
const clubLine = (a) => (a.state === 'testing' ? 'Its test is being done now.' : a.interest ? `<strong>${people(a.interest)} would test it next.</strong>` : a.can_ask ? 'Be the first to say you\'d test it.' : 'No test is open right now.');
const clubApp = (a) => `<li class="app-row record" data-club="${a.id}"><div class="app-head"><div class="with-icon">${appIcon(a)}<div><strong>${esc(a.name)}</strong>${tagline(a)}<br><span class="small muted">${esc(a.platform_label)} · ${esc(a.category)}</span></div></div><div class="app-acts"><span class="chip info">${CLUB_APP[a.state]}</span></div></div>
  <div class="row spread test-row"><span class="small">${clubLine(a)}</span>${a.can_ask ? `<button type="button" class="secondary" data-want="${a.id}" aria-pressed="${a.asked}" aria-label="I'd test ${esc(a.name)}">${a.asked ? '✓ You\'d test this' : 'I\'d test this'}</button>` : ''}</div></li>`;
const clubSection = (apps) => (apps.length ? `<section class="test-sec" id="club-apps"><h2>More apps in the club</h2><p class="small muted">Not open for testing right now. Say you'd test one and we'll tell its builder how many people are waiting.</p><ul class="records">${apps.map(clubApp).join('')}</ul></section>` : '');
function wireClub(apps) {
  $$('[data-want]').forEach((b) => b.onclick = async () => {
    const a = apps.find((x) => x.id === b.dataset.want); b.disabled = true;
    try {
      Object.assign(a, await api(`/api/apps/${a.id}/interest`, { method: a.asked ? 'DELETE' : 'POST' }));
      $(`[data-club="${a.id}"]`).outerHTML = clubApp(a); wireClub(apps); $(`[data-want="${a.id}"]`).focus();
      toast(a.asked ? `We'll tell ${a.name}'s builder. They see the number, not your name.` : 'Taken off.');
    } catch (e) { toast(e.message); b.disabled = false; }
  });
}
// What the tester is told about the builder watching. Null when we can't know: opened before 30 Dec 2026, or in the iPhone app.
function seenBy(t) {
  const r = t.recording; if (!r || r.deleted || !['delivered', 'rated'].includes(t.status)) return null;
  if (r.played_at) return { chip: '<span class="chip ok">Seen</span>', line: `The builder first pressed play on ${fmtDate(r.played_at)}.` };
  if (r.play_unknown || (t.rating && t.rating.source !== 'builder')) return null;
  return t.rating ? { line: 'The builder rated this without playing it here.' }
    : { chip: '<span class="chip info">Not seen yet</span>', line: 'The builder hasn\'t pressed play yet. If your test passed our checks and nobody rates it within 7 days, you still earn your credit.' };
}
async function viewQueue() {
  const [lap, ph, an, { tests }] = await Promise.all([...['laptop', 'iphone', 'android'].map((d) => api(`/api/queue?device=${d}`)), api('/api/assignments/mine')]);
  const theirs = state.me.is_owner ? (await api('/api/admin/member-apps')).apps : null;
  const more = state.me.is_owner ? [] : (await api('/api/club-apps').catch(() => ({ apps: [] }))).apps;
  const has = (d) => (state.me.devices || []).includes(d);
  const cur = lap.current;
  an.items = an.items.filter((i) => !ph.items.some((x) => x.request_id === i.request_id)); // websites work on either phone
  // Each test is a card of its own, like Your apps: the title bar says which app and what it earns, the body what to do (owner, 28 Dec 2026).
  const card = (i) => `<li class="app-row record"><div class="app-head"><div class="with-icon">${appIcon(i.app)}<div><strong>${esc(i.app.name)}</strong>${tagline(i.app)}<br>
    <span class="small muted">${esc(i.app.platform_label)} · ${esc(i.app.category)} · about ${i.minutes} minutes · ${i.task_count} task${i.task_count === 1 ? '' : 's'}${i.house ? ' · Indy Vibe\'s own app: up to 2 credits a month' : ''}</span></div></div><div class="app-acts">${i.best_fit ? '<span class="chip info">Good fit for you</span>' : ''}<span class="chip ok">Earn 1 credit</span></div></div>
    <div class="row spread test-row"><span class="small">${i.task ? `<strong>Your main task:</strong> ${esc(i.task)}${i.intro && i.intro !== TEMPLATES.main.intro ? `<br><span class="muted">${esc(i.intro)}</span>` : ''}` : esc(i.intro)}</span><span class="row test-acts take"><button class="link small" data-report-app="${i.request_id}" aria-label="Report ${esc(i.app.name)}">Report</button><button data-claim="${i.request_id}" aria-label="Take this test: ${esc(i.app.name)}" ${cur ? 'disabled' : ''}>Take this test</button></span></div></li>`;
  // The device they're holding comes first, then their own tests, then their other devices.
  const here = deviceOf(navigator.userAgent, HANDHELD);
  const section = ([d, title, name, tick, items, above]) => `<section class="test-sec"><h2>${title}</h2>${items.length ? `<ul class="records">${items.map(card).join('')}</ul>`
    : above && has(d) ? `<div class="card"><p class="empty">Nothing just for ${name} right now. Websites listed above that say "phone or laptop" work here too.</p></div>`
    : `<div class="card"><p class="empty">${has(d) ? `Nothing for ${name} right now. New tests arrive as members ask for them.` : `Tick "${tick}" on your <a href="#/account/you">Account</a> page to see tests you take on it.`}</p></div>`}</section>`;
  const lists = [['laptop', here === 'laptop' ? 'On this laptop' : 'On a laptop', 'laptops', 'A laptop', lap.items], ['iphone', here === 'iphone' ? 'On this iPhone' : 'On your iPhone', 'iPhone', 'An iPhone', ph.items],
    ['android', here === 'android' ? 'On this Android phone' : 'On your Android phone', 'Android', 'An Android phone', an.items]].filter(([d]) => d !== 'android' || has(d) || here === d);
  if (here !== 'laptop') lists.push(lists.shift()); // on a phone or iPad, laptop tests go last
  const seen = new Set(); // a website for either device is listed once, under the first that suits
  for (const l of lists) { const all = l[4]; l[4] = all.filter((i) => !seen.has(i.request_id)); l[5] = l[4].length < all.length; all.forEach((i) => seen.add(i.request_id)); }
  const first = lists.filter(([d]) => d === here); const others = lists.filter(([d]) => d !== here);
  main.innerHTML = `
  ${state.me.is_owner ? '<p class="note">Your own apps aren\'t listed here. <button class="link" id="pv-start">View as a free tester</button> to see what others see.</p>' : ''}
  <h1>Test an app, earn a credit</h1>
  <p class="muted">Each test takes 8 to 20 minutes, and you have an hour to start once you take it. Think out loud the whole time. If the builder rates it 3 stars or more, you earn 1 credit to spend on a test of your own app.${isFree() ? (await info).open_apps ? ' <strong>If you add an app, your first one also lets you watch its free test.</strong> Spending credits needs full membership; until then we keep them for you.' : ' <strong>If you add an app, your first one also opens its free test.</strong> Spending credits needs full membership; until then we keep them for you.' : ''}</p>
  ${cur ? `<section class="card"><h2>Your test in progress</h2><div class="with-icon" style="margin:12px 0">${appIcon(cur.app)}<p style="margin:0"><strong>${esc(cur.app.name)}</strong><br>${dueLine(cur)}</p></div>
    <div class="row">${onLaptop(cur.app) ? `<a class="btn" href="#/do/${cur.id}">Carry on</a>` : `<a class="btn" href="#/do/${cur.id}">Details and file upload</a>`}<button class="link" id="giveback">Give it back</button></div></section>` : ''}
  ${cur || lap.items.length || ph.items.length || an.items.length ? '' : '<div style="text-align:center"><img class="mascot" src="jlo-box.webp" width="400" height="342" alt="" style="width:170px"></div>'}
  ${theirs ? memberApps(theirs) : ''}
  ${first.map(section).join('')}
  ${tests.length ? '<section class="test-sec"><h2>My tests</h2><div id="mine"></div></section>' : ''}
  ${others.map(section).join('')}
  ${clubSection(more)}`;
  wireClub(more);
  $$('[data-report-app]').forEach((b) => b.onclick = () => reportDialog('request', b.dataset.reportApp));
  $$('[data-claim]').forEach((b) => b.onclick = async () => {
    try { const { assignment } = await api(`/api/queue/${b.dataset.claim}/claim`, { method: 'POST', body: { starts: true } }); location.hash = `#/do/${assignment.id}`; } catch (e) { toast(e.message); route(); }
  });
  if (cur) $('#giveback').onclick = () => giveBackDialog(cur, route);
  if (tests.length) $('#mine').innerHTML = `<ul class="records">${tests.map((t) => { const seen = seenBy(t); const body = `${t.rating && t.rating.stars < 3 ? (t.rating.appeal_status ? `<p class="small muted">${{ open: 'Your appeal is with Indy Vibe (we reply within 5 working days).', upheld: 'Your appeal was upheld: credit added.', declined: 'Your appeal was looked at, and the rating stands.', withdrawn: 'Your appeal closed when you deleted the recording, so the rating stands.' }[t.rating.appeal_status]}</p>`
      : t.recording?.deleted ? '' : `<p class="small"><button class="link" data-appeal="${t.id}">This rating isn't fair: ask Indy Vibe to look</button></p>`) : ''}
    ${['delivered', 'rated'].includes(t.status) ? `<p class="row small quiet"><button class="link" data-block="${t.id}" data-name="this builder">Don't match me with this builder again</button></p>` : ''}
    ${t.recording && t.recording.status === 'complete' && !t.recording.deleted ? `<p class="small"><button class="link" data-delrec="${t.recording.id}" data-appeal-open="${t.rating?.appeal_status === 'open' ? 1 : ''}">Delete my recording</button></p>` : t.recording?.deleted ? '<p class="small muted">Recording deleted.</p>' : ''}`.trim();
    return `<li class="app-row record${body || t.rating?.note ? '' : ' bare'}"><div class="app-head"><div class="with-icon">${appIcon(t.app)}<div><strong>${esc(t.app.name)}</strong><br><span class="small muted">Taken ${fmtDate(t.claimed_at)}</span></div></div><div class="app-acts">${t.rating ? `<span class="chip ${t.rating.stars >= 3 ? 'ok' : 'bad'}">${t.rating.source === 'auto_7_days' ? 'Not rated in 7 days: credit earned' : `${t.rating.stars} star${t.rating.stars > 1 ? 's' : ''}`}</span>` : seen?.chip || chip(t.status)}</div></div>${body || t.rating?.note ? `<div class="mine-body">${seen ? `<p class="small">${seen.line}</p>` : ''}${t.rating?.note ? `<p class="small"><strong>The builder said:</strong> "${esc(t.rating.note)}"</p>` : ''}${body ? `<div class="mine-acts">${body}</div>` : ''}</div>` : ''}</li>`; }).join('')}</ul>`;
  $$('[data-delrec]').forEach((b) => b.onclick = async () => {
    if (!confirm(b.dataset.appealOpen ? 'Your appeal is still open. Without the recording Indy Vibe can\'t check it, so the rating will stand. Delete it anyway? This can\'t be undone.' : 'Delete this recording for good? The builder can no longer watch it, and it can\'t be undone. Any credit you earned stays. If the builder hasn\'t watched it yet, the test no longer counts and earns no credit.')) return;
    try { await api(`/api/recordings/${b.dataset.delrec}`, { method: 'DELETE' }); toast('Recording deleted.'); route(); } catch (e) { toast(e.message); }
  });
  $$('[data-appeal]').forEach((b) => b.onclick = () => {
    const p = b.closest('p');
    p.outerHTML = `<form class="stack" data-appeal-form="${b.dataset.appeal}" novalidate><label class="small" for="ap-${b.dataset.appeal}">What did you do in the test that the rating missed?</label>
      <textarea id="ap-${b.dataset.appeal}" rows="3" maxlength="2000"></textarea><p class="hint">Indy Vibe watches the recording and decides within 5 working days.</p>
      <div class="row"><button type="submit" class="secondary">Send to Indy Vibe</button><button type="button" class="link" data-cancel>Cancel</button></div></form>`;
    const f = $(`[data-appeal-form="${b.dataset.appeal}"]`); autoGrow(f); $('textarea', f).focus();
    $('[data-cancel]', f).onclick = () => route();
    f.onsubmit = async (ev) => {
      ev.preventDefault(); const reason = $('textarea', f).value.trim(); if (!reason) { fieldError($('textarea', f), 'Say what the rating missed first.'); return; }
      try { await api(`/api/assignments/${b.dataset.appeal}/appeal`, { method: 'POST', body: { reason } }); toast('Sent to Indy Vibe.'); route(); } catch (e) { formError(f, e.message); }
    };
  });
  $$('[data-block]').forEach((b) => b.onclick = () => blockDialog(b.dataset.block, b.dataset.name));
}

// ---------- test: briefing → record → check and send ----------
const liveListing = (link) => /^https:\/\/(apps\.apple\.com\/|play\.google\.com\/store\/)/.test(link || '');
// Told while they're testing, without losing their place: the owner or a safety check may pause the app at any moment.
let holdTimer = null;
const heldNote = (a) => `<p class="note bad small" role="alert"><strong>Stop testing ${esc(a.app.name)} and close it.</strong> We've paused it while we check it's safe.</p>`; // in the floating guide
function watchHold(a) {
  const here = location.hash; clearInterval(holdTimer); $('#held')?.remove();
  if (a.on_hold) return;
  const look = async () => {
    if (location.hash !== here) { clearInterval(holdTimer); document.removeEventListener('visibilitychange', look); $('#held')?.remove(); return; }
    if ($('#held')) return;
    try {
      const { assignment } = await api(`/api/assignments/${a.id}`);
      if (!assignment.on_hold || location.hash !== here || $('#held') || !['claimed', 'recording'].includes(assignment.status)) return;
      main.insertAdjacentHTML('beforebegin', `<div id="held" class="note bad" role="alert"><strong>Stop testing ${esc(a.app.name)} and close it.</strong> We've paused it while we check it's safe. If you typed in a password you use anywhere else, change it there. <a href="#/test">Back to tests</a></div>`);
      a.on_hold = true; // the next step shows the paused page
      window.documentPictureInPicture?.window?.document.body.insertAdjacentHTML('afterbegin', heldNote(a));
      window.scrollTo(0, 0);
    } catch { /* offline: look again next time */ }
  };
  holdTimer = setInterval(look, 30000); document.addEventListener('visibilitychange', look);
}
// The taps are timed from "I'm recording", a few seconds after the video starts. Line them up from the end, and if the video
// clearly isn't the one they tapped along to, keep only the ease ratings: a wrong timeline is worse than none.
function alignTaps(run, ms) {
  const marks = run.marks || []; if (!marks.length || !ms || !run.t1) return [];
  const early = ms - (run.t1 - run.t0);
  if (early < -30000 || early > 90000) return marks.filter((x) => x.kind === 'task_done' && x.ease).map((x) => ({ ...x, t_ms: ms }));
  return marks.map((x) => ({ ...x, t_ms: Math.min(ms, Math.max(0, x.t_ms + Math.min(Math.max(early, 0), 15000))) }));
}
const goReady = (done, of) => { $('#go').disabled = done < of; $('#go-text').textContent = done < of ? `Start recording · ${done} of ${of} ready` : 'Start recording'; };
async function viewDoTest(m, params) {
  const { assignment: a } = await api(`/api/assignments/${m[1]}`);
  if (['discarded', 'expired', 'released'].includes(a.status)) { main.innerHTML = `<div class="card stack"><h1>${esc(a.app.name)}</h1><div>${chip(a.status)}</div><p>This test has gone back on the list, so you don't need to do anything. You can take it again if it's still there, or pick another one.</p><div><a class="btn" href="#/test">See apps to test</a></div></div>`; return; }
  if (!['claimed', 'recording'].includes(a.status)) { main.innerHTML = `<div class="card"><h1>${esc(a.app.name)}</h1>${chip(a.status)}<p>This test has been sent. Thank you.</p><a class="btn" href="#/test">Back to tests</a></div>`; return; }
  watchHold(a);
  const tasks = a.script.tasks;
  const simulated = LOCAL && params.get('sim') === '1';
  const step = (n) => `<div class="steps" aria-label="Steps">${['Get ready', 'Record', 'Check and send'].map((s, i) => `<span ${i === n ? 'aria-current="step"' : ''}>${i + 1}. ${s}</span>`).join('')}</div>`;
  const browserOk = simulated || (!HANDHELD && !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder));
  const isLaptopTest = onLaptop(a.app);
  const proto = a.app.platform_label.startsWith('Prototype');

  const uploadBox = `<p class="small">MP4, MOV or WebM, up to 20 minutes, with your voice. It starts uploading when you choose it. The builder only gets it when you press Send.</p>
        <input type="file" id="file" aria-label="Your recording" accept="video/mp4,video/quicktime,video/webm"><p class="small" id="up-state" role="status"></p>`;
  const wireUpload = () => { const file = $('#file'); file.onchange = () => useFile(file.files[0]); };

  // --- phone tests: a website can't record another app, or float over it, so the phone's recorder does the recording and
  // this page shows one task at a time. The place is kept on this device, because the browser may reload the page meanwhile.
  const KEY = `iv-do-${a.id}`;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let run = isLaptopTest ? { draft: load().draft } : load();
  const save = (next) => { run = next; try { if (next.where || next.draft) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY); } catch { /* private browsing */ } };
  const native = ['ios', 'android'].includes(a.app.platform);
  const onAndroid = a.app.platform === 'android' || (a.app.platform !== 'ios' && /Android/.test(navigator.userAgent));
  const go = (change) => {
    save(change ? { ...run, ...change } : {}); window.scrollTo(0, 0);
    document.body.classList.toggle('testing', ['task', 'finish'].includes(run.where));
    if (a.on_hold && !['finish', 'upload'].includes(run.where)) { onHold(); return; } // a finished recording can still be sent
    ({ record: phoneRecord, task: phoneTask, finish: phoneFinish, upload: phoneUpload }[run.where] || brief)();
  };
  const mark = (kind, task, extra = {}) => [...(run.marks || []), { t_ms: Date.now() - run.t0, kind, task, ...extra }];
  // For a phone app the only link we have goes to its store page, so while recording they open the installed app themselves.
  const openApp = (n) => (native ? `<div class="note"><strong>${n === 1 ? `Open ${esc(a.app.name)} from your Home Screen.` : `Go back to ${esc(a.app.name)}.`}</strong><br><span class="small">To switch between the app and this page, swipe left or right along the bottom edge of your screen.${onAndroid ? '' : ' If your iPhone has a Home button, press it twice instead.'}</span></div>`
    : `<div><a class="btn secondary" href="${esc(a.app.link)}" target="_blank" rel="noopener noreferrer">${n === 1 ? 'Open the website' : 'Open the website again'}</a></div><p class="hint">It opens in a new tab. Use your browser's tabs button to switch between it and this page.</p>`);
  const phoneRecord = () => {
    main.innerHTML = `<p><button class="link" id="back">← Get ready</button></p>${step(1)}<h1>Start recording</h1>
    ${native ? `<section class="card stack"><h2>1. Install the app</h2><p>Install it now, but don't open it yet. Already have it? Go to the next step.</p><div><a class="btn secondary" href="${esc(a.app.link)}" rel="noreferrer">Get the app</a></div><p class="hint">Come back to this page afterwards. We'll keep your place.</p></section>` : ''}
    <section class="card stack"><h2>${native ? '2. ' : ''}Turn on your phone's recorder</h2>
      <ol>${(onAndroid ? ['Swipe down twice from the top of the screen.', 'Tap <strong>Screen record</strong>.', 'Choose to record the <strong>microphone</strong>, then start.']
        : ['Swipe down from the top right corner.', '<strong>Touch and hold</strong> the record button (a dot in a circle).', 'Turn the <strong>microphone on</strong>, then tap <strong>Start Recording</strong>.', 'Come back to this page.']).map((x) => `<li>${x}</li>`).join('')}</ol>
      ${onAndroid ? '' : '<p class="hint">No record button? Tap + at the top of Control Centre, then add Screen Recording.</p>'}
      <p class="small muted">Everything on your screen and everything you say is recorded until you stop. Nobody sees it until you send it. Then the builder and Indy Vibe can watch it, we keep it for 90 days, and you can delete it at any time.</p>
      <div><button id="started">I'm recording: show task 1</button></div></section>`;
    $('#back').onclick = () => go(null);
    $('#started').onclick = () => go({ where: 'task', task: 1, t0: Date.now(), t1: null, marks: [{ t_ms: 0, kind: 'task_start', task: 1 }] });
  };
  const phoneTask = () => {
    const n = run.task; const t = tasks[n - 1];
    const stuck = (run.marks || []).some((x) => x.kind === 'stuck' && x.task === n);
    main.innerHTML = `<div class="guide phone-task stack"><div class="guide-top"><span class="guide-step">Task ${n} of ${tasks.length}</span><button class="link small" id="restart">Start again</button></div>
      <div class="task-dots" aria-hidden="true">${tasks.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
      ${n === 1 ? `<p class="small">${esc(a.script.intro)}</p>` : ''}
      <h1>${esc(t.goal)}</h1>
      <p><strong>Read the task out loud first.</strong> Then keep talking as you do it: what you're looking for, and what you expect to happen.</p>
      <div id="doing" class="stack">
        ${openApp(n)}
        ${builderHelp(a.app.note)}
        <div class="row"><button id="done">${n < tasks.length ? 'Done, next task' : 'Done, last question'}</button><button class="secondary" id="stuck">I'm stuck</button></div>
        <p class="note small" id="stuck-note" role="status" ${stuck ? '' : 'hidden'}>Noted for the builder. Say out loud what you expected. Keep trying, or tap "Done" to move on.</p></div>
      <div id="ease" class="stack" hidden><h2 tabindex="-1">How easy was that?</h2><div class="row" role="group" aria-label="How easy, 1 to 5">${[1, 2, 3, 4, 5].map((v) => `<button data-e="${v}" class="secondary">${v}</button>`).join('')}</div><p class="hint">1 is very hard, 5 is very easy</p></div>
      ${n > 1 ? '<p><button class="link small" id="prev">← Back to the last task</button></p>' : ''}
      <p><button class="link small" id="rep">Something suspicious? Report this app</button></p></div>`;
    $('#rep').onclick = () => reportDialog('request', a.request_id);
    const next = (ease) => {
      const marks = mark('task_done', n, ease ? { ease } : {});
      if (n < tasks.length) go({ task: n + 1, marks: [...marks, { t_ms: Date.now() - run.t0, kind: 'task_start', task: n + 1 }] });
      else go({ where: 'finish', marks });
    };
    $('#done').onclick = () => { if (!t.ask_ease) { next(null); return; } $('#doing').hidden = true; $('#ease').hidden = false; $('#ease h2').focus(); };
    $$('[data-e]').forEach((x) => x.onclick = () => next(Number(x.dataset.e)));
    $('#stuck').onclick = () => {
      const last = run.marks.filter((x) => x.kind === 'stuck' && x.task === n).pop();
      if (!last || Date.now() - run.t0 - last.t_ms > 5000) save({ ...run, marks: mark('stuck', n) }); // one marker per moment, not per tap
      $('#stuck-note').hidden = false;
    };
    $('#restart').onclick = () => { if (confirm('Start again from task 1? Stop your phone\'s recorder first, then start a new recording.')) go({ where: 'record', marks: [] }); };
    if (n > 1) $('#prev').onclick = () => reopen(n - 1);
  };
  const reopen = (n) => go({ where: 'task', task: n, marks: run.marks.filter((x) => x.task < n || (x.task === n && x.kind !== 'task_done')) });
  const phoneFinish = () => {
    main.innerHTML = `<div class="guide phone-task stack"><div class="guide-top"><span class="guide-step">Last question</span></div><div class="task-dots" aria-hidden="true">${tasks.map(() => '<i class="on"></i>').join('')}</div>
      <p>Answer this out loud:</p><h1>${esc(a.script.final_question)}</h1>
      <h2>Then stop recording</h2><p>${onAndroid ? 'Swipe down from the top and tap <strong>Stop</strong>. The video saves to your gallery.' : 'Tap the red recording symbol at the top of the screen, then <strong>Stop</strong>. The video saves to Photos.'}</p>
      <div><button id="stopped">I've stopped: upload my video</button></div>
      <p><button class="link small" id="prev">← Back to the last task</button></p></div>`;
    $('#stopped').onclick = () => go({ where: 'upload', t1: Date.now() });
    $('#prev').onclick = () => reopen(tasks.length);
  };
  const phoneUpload = () => {
    main.innerHTML = `<p><button class="link" id="back">← Record again</button></p>${step(2)}<h1>Upload your recording</h1>
    <section class="card stack"><p>Tap the button below, then choose your screen recording${onAndroid ? '' : ' from your photo library'}. While it uploads, you can answer the last few questions.</p>${uploadBox}</section>`;
    $('#back').onclick = () => { if (confirm('Go back and record again from task 1?')) go({ where: 'record', marks: [] }); }; wireUpload();
  };

  const givenBack = () => { save({}); location.hash = '#/test'; };
  const giveBack = () => giveBackDialog(a, givenBack);
  const onHold = () => {
    main.innerHTML = `<p><a href="#/test">← Tests</a></p><section class="card stack"><h1>We've paused ${esc(a.app.name)}</h1>
      <p><strong>Please stop testing it and close it.</strong> We're checking it's safe. This is a precaution, and we may find nothing wrong.</p>
      <p>If you typed in a password you use anywhere else, change it there. If you installed anything from its website, remove it.</p>
      <p>Give the test back to take another one. It won't count against you.</p>
      <div><button id="giveback">Give it back</button></div></section>`;
    $('#giveback').onclick = async () => { // we paused it, so there's nothing to ask
      try { await api(`/api/assignments/${a.id}/release`, { method: 'POST' }); toast('Given back.'); givenBack(); } catch (e) { toast(e.message); }
    };
  };

  // --- step 1: briefing
  const brief = () => {
    main.innerHTML = `<p><a href="#/test">← Tests</a></p>${step(0)}
    <h1>${esc(a.app.name)}</h1><p class="muted">${esc(a.app.platform_label)} · about ${a.minutes} minutes</p><p><strong>${dueLine(a)}.</strong> After that, someone else can take it.</p>
    ${proto ? '<p class="note"><strong>This is a prototype, not a finished app.</strong> Some buttons won\'t do anything. When that happens, say what you expected, then carry on.</p>' : ''}
    ${a.app.language || a.app.note ? '<div class="brief-notes">' : ''}${a.app.language ? `<div class="note"><strong>It's in ${esc(a.app.language)}.</strong> ${proto ? 'If you don\'t read it, go by the layout and pictures, and say what you think each part does.' : `If you don't read it, look for a language button first. If there isn't one, your browser can translate it. ${isLaptopTest ? 'In Chrome or Edge, right-click the page and choose Translate.' : onAndroid ? 'In Chrome, tap the three dots, then Translate.' : 'In Safari, tap the button beside the web address, then Translate.'} Translations can be clumsy, so say when it's the words that stop you.`}</div>` : ''}${builderNote(a.app.note)}${a.app.language || a.app.note ? '</div>' : ''}
    <div class="grid two" style="align-items:start">
    <section class="card stack"><h2>The situation</h2><p>${esc(a.script.intro)}</p>
      <details><summary>See ${tasks.length === 1 ? 'the task' : `all ${tasks.length} tasks`}</summary><ol>${tasks.map((t) => `<li>${esc(t.goal)}</li>`).join('')}</ol></details>
      <p class="hint">You'll see ${tasks.length === 1 ? 'it' : 'them one at a time'} as you go. It works best if you don't read ahead.</p>
      <ul class="small tight"><li><strong>The app is being tested, not you.</strong> Honest is more useful than kind.</li>
        ${isLaptopTest ? '<li><strong>Read each task out loud,</strong> then keep talking as you do it.</li><li>Stuck for two minutes? Press "I\'m stuck", say what you expected and move on.</li>' : ''}
        <li>Stop before paying, and don't name other people.</li></ul>
      <p class="row small quiet"><button class="link" id="giveback">Give this test back</button><button class="link" id="rep">Report this app</button></p></section>
    <section class="card stack"><div class="row" style="flex-wrap:nowrap"><img class="mascot" src="indy-headphones.webp" width="272" height="400" alt="" style="width:48px"><h2 style="margin:0">${isLaptopTest ? 'Before you record' : 'Before you start'}</h2></div>
      <p class="note small"><strong>Its builder gets your screen recording, your voice and your first name,</strong> and sees what type of device you used. Recordings can show personal things on your screen.${a.app.fix_list ? ' AI turns what you say into a list of what to fix.' : ''}</p>
      <div class="note small"><strong>Stay safe</strong><ul class="tight">
        <li>${native ? 'Only install the app from the link we give you. Never install anything else it asks for.' : 'Never install anything from the website, even if it says you need to.'}</li>
        <li>Say no if it asks for your contacts, photos, location, a VPN or device management, unless a task clearly needs it.</li>
        <li>Never type a real password or card number in an app you're testing.</li>
        <li>If something feels wrong, stop and report it.</li></ul></div>
      ${isLaptopTest && !browserOk ? `<p class="note">${a.app.any_device ? '' : '<strong>This test needs a laptop.</strong> '}${HANDHELD ? 'Phones and tablets can\'t record it here. Open club.indyvibe.app on your laptop and sign in: this test is waiting for you there.' : 'This browser can\'t record a window. Use Chrome, Edge, Firefox or Safari on a laptop, or record with your computer\'s own recorder and upload the file below.'}${a.app.any_device ? ' You can also open this test on your phone.' : ''}</p>` : isLaptopTest ? `
      <div class="setup"><label class="check"><input type="checkbox" class="bc"> <span>Open the app in a new window: <a href="${esc(a.app.link)}" target="_blank" rel="noopener noreferrer">${esc(a.app.link)}</a>${window.documentPictureInPicture ? '' : '. Put it beside this window, so you can see your tasks while you record.'}</span></label>
      <label class="check"><input type="checkbox" class="bc"> <span>Hide anything private, such as email and messages, and turn on Do Not Disturb.</span></label>
      <label class="check"><input type="checkbox" class="bc"> <span>If the builder included a test login, use it. If not, use made-up details. Never your own.</span></label></div>
      <div class="row"><button type="button" class="secondary" id="mic">Check my microphone</button><span id="mic-state" class="small" aria-live="polite">Press it, then say your name out loud.</span></div>
      <div class="meter" aria-hidden="true"><i id="mic-level"></i></div>
      <p class="small">Share <strong>only the app's window</strong>, never your whole screen. Everything in it and everything you say is recorded until you stop. The builder and Indy Vibe can watch it. We keep it for 90 days, and you can delete it at any time.</p>
      <div class="setup"><label class="check"><input type="checkbox" class="bc" id="consent"> <span>I agree to record that window and my voice for this test.</span></label></div>
      <button id="go" disabled><span class="rec-dot still" aria-hidden="true"></span><span id="go-text">Start recording</span></button>
      ${LOCAL ? `<p class="hint">Prototype: <a href="#/do/${a.id}?sim=1">use a simulated screen and voice</a> to try the flow without sharing a window.</p>` : ''}`
      : `<ul class="small tight"><li>Turn on Do Not Disturb, so no messages appear.</li><li>If the builder included a test login, use it. If not, use made-up details. Never your own.</li><li>You'll record with your phone's own screen recorder. We'll show you how.</li></ul>
      ${liveListing(a.app.link) ? '<p class="note small">This app is live in the store. <strong>Please don\'t rate or review it there</strong> because of this test: your recording is the feedback, and your credit is for that.</p>' : ''}
      <div><button data-start>Start the test</button></div>`}
      ${isLaptopTest ? `<details><summary>Recorded another way? Upload the file</summary><div class="stack" style="margin-top:10px">${uploadBox}</div></details>` : ''}
    </section></div>`;
    $('#rep').onclick = () => reportDialog('request', a.request_id);
    $('#giveback').onclick = giveBack;
    let micOk = simulated;
    const update = () => { if ($('#go')) goReady($$('.bc:checked').length + (micOk ? 1 : 0), $$('.bc').length + 1); }; // only there if the browser can record
    $$('.bc').forEach((c) => c.onchange = update); update();
    const micBtn = $('#mic');
    if (micBtn) {
      if (simulated) { $('#mic-state').textContent = 'Simulated voice: no microphone needed.'; }
      micBtn.onclick = async () => {
        const mc = new IV.MicCheck();
        try {
          await mc.start((l, peak) => {
            $('#mic-level').style.width = `${Math.round(l * 100)}%`;
            if (peak > 0.25 && !micOk) { micOk = true; $('#mic-state').innerHTML = '<span class="chip ok">✓ We can hear you</span>'; update(); setTimeout(() => mc.stop(), 800); }
          });
          $('#mic-state').textContent = 'Listening… say your name.';
          cleanup = () => mc.stop();
          setTimeout(() => { if (!micOk) { mc.stop(); $('#mic-state').innerHTML = '<span class="chip bad">✗ We couldn\'t hear you</span> Check the microphone is on and not muted, then try again.'; } }, 8000);
        } catch { $('#mic-state').innerHTML = '<span class="chip bad">✗ No microphone access</span> Allow the microphone for this site in your browser, then try again.'; }
      };
    }
    $('#go') && ($('#go').onclick = record);
    if (isLaptopTest) wireUpload();
    $$('[data-start]').forEach((b) => b.onclick = async () => { // tells the club they've started, so it isn't taken back while they record
      b.disabled = true;
      try { Object.assign(a, (await api(`/api/assignments/${a.id}/start`, { method: 'POST' })).assignment); go({ where: 'record' }); } catch (e) { b.disabled = false; toast(e.message); if (e.code === 'gone_back') location.hash = '#/test'; }
    });
  };

  // --- file upload path
  // Shrinking and uploading a phone video takes minutes, so they run while the tester answers the last questions.
  const useFile = async (original) => {
    if (!original) return;
    const input = $('#file'); input.disabled = true; $('#up-state').textContent = 'Opening your video…';
    const ms = await videoDuration(original); // in free.js
    if (!input.isConnected) return; // they left meanwhile
    checkAndSend({ recordingId: null, original, uploader: null, durationMs: ms, voiceShare: null, markers: isLaptopTest ? [] : alignTaps(run, ms), blob: original, path: 'file' });
  };

  // --- step 2: record
  let current = 1; let pip = null;
  const record = async () => {
    let rec;
    const label = () => `Task ${current} of ${tasks.length}: ${tasks[current - 1]?.goal || 'all done'}`;
    try {
      rec = new IV.Recorder({ simulated, getLabel: label, onTick, onStop: () => {} });
      const surface = await rec.capture();
      if (surface === 'monitor') toast('You shared your whole screen. Anything on it will be recorded.');
    } catch (e) { toast(e.name === 'NotAllowedError' ? 'Recording didn\'t start: sharing or the microphone was not allowed.' : e.message); return; }
    let made; // if it can't start, such as when someone else now has the test, stop sharing their window
    try { made = await api('/api/recordings', { method: 'POST', body: { assignment_id: a.id, path: 'browser', mime: rec.mime || 'video/webm' } }); } catch (e) { await rec.stop().catch(() => {}); toast(e.message); if (e.code === 'gone_back') location.hash = '#/test'; return; }
    const { recording_id, part_size } = made;
    window.scrollTo(0, 0);
    const uploader = new IV.PartUploader(recording_id, part_size, (sent) => { const s = $('#sent'); if (s) s.textContent = mb(sent); });
    rec.start(uploader);
    rec.mark('task_start', 1);
    leaving = { hash: location.hash, msg: 'Stop recording and leave this page? The recording will be lost.' };
    document.body.classList.add('testing'); // no menu to press by mistake
    main.innerHTML = `${step(1)}<div class="card stack"><div class="row"><span class="rec"><span class="rec-dot" aria-hidden="true"></span>Recording · <span id="clock">0:00</span></span> <span class="small muted">Saved so far: <span id="sent">0 MB</span>, private until you send it</span></div>
      <p>Switch to the app's window and work through the tasks, talking all the time. ${window.documentPictureInPicture ? 'Your tasks float above your other windows.' : 'Keep this window beside it, so you can see your tasks.'}</p>
      <div class="meter" aria-hidden="true"><i id="lvl"></i></div><p id="silence" class="note small" hidden role="alert">We can't hear you. Keep talking: say what you're looking for and what you expect.</p>
      <p id="resized" class="note bad small" hidden role="alert">The shared window changed size. Put it back to how it was, or the rest of the video may not play.</p>
      <p class="small muted">Keep the app's window the same size while you record.</p>
      <div class="row"><button id="stop" class="danger">Stop recording</button>${window.documentPictureInPicture ? '<button class="secondary" id="reopen">Show the floating guide again</button>' : ''}</div></div>
      <div class="guide" id="guide-home" style="margin-top:24px"></div>`;
    const guideTop = (step) => `<div class="guide-top"><span class="rec"><span class="rec-dot" aria-hidden="true"></span>Recording · <span data-clock>${$('#clock').textContent}</span></span><span class="guide-step">${step}</span></div>`;
    const renderGuide = (root) => {
      const t = tasks[current - 1];
      root.innerHTML = (a.on_hold && root !== $('#guide-home') ? heldNote(a) : '') + (t ? `${guideTop(`Task ${current} of ${tasks.length}`)}${current === 1 ? `<p class="small" style="margin:.4em 0 0">${esc(a.script.intro)}</p>` : ''}<h3 style="margin:.4em 0">${esc(t.goal)}</h3><p class="small" style="margin:0 0 .8em">Read the task out loud first, then keep talking as you do it.</p>${builderHelp(a.app.note)}
        <div id="ease" hidden><p class="small" style="margin:0 0 6px">How easy was that?</p><div class="row" role="group" aria-label="How easy, 1 to 5">${[1, 2, 3, 4, 5].map((n) => `<button data-e="${n}" class="secondary">${n}</button>`).join('')}</div><p class="hint">1 is very hard, 5 is very easy</p></div>
        <div class="row" id="gbtns"><button id="done">${current < tasks.length ? 'Done, next task' : 'Done, last question'}</button><button class="secondary" id="stuck">I'm stuck</button></div>
        <p class="hint" id="stuck-note" hidden role="status">Noted for the builder. Say out loud what you expected. Keep trying, or press "Done" to move on.</p>`
        : guideTop('Last question') + '<h3 style="margin:.4em 0">All tasks done</h3><p class="small">Answer the last question out loud, then stop the recording.</p><p class="small"><strong>' + esc(a.script.final_question) + '</strong></p><button id="stop2" class="danger">Stop recording</button>')
        + `<p class="guide-links">${current > 1 ? '<button class="link small" id="prev">← Back to the last task</button>' : ''}<button class="link small" id="rep">Something suspicious? Report this app</button></p>`;
      const q = (s) => root.querySelector(s);
      if (current > 1) q('#prev').onclick = () => { current--; rec.markers = rec.markers.filter((x) => x.task < current || (x.task === current && x.kind !== 'task_done')); paint(); };
      q('#rep').onclick = () => { window.focus(); reportDialog('request', a.request_id); };
      if (!t) { q('#stop2').onclick = finish; return; }
      q('#stuck').onclick = () => {
        const last = rec.markers.filter((x) => x.kind === 'stuck' && x.task === current).pop();
        if (!last || rec.now() - last.t_ms > 5000) rec.mark('stuck', current); // one marker per moment, not per click
        q('#stuck-note').hidden = false;
      };
      q('#done').onclick = () => {
        if (t.ask_ease) { q('#ease').hidden = false; q('#gbtns').hidden = true; return; }
        advance(null);
      };
      root.querySelectorAll('[data-e]').forEach((b) => b.onclick = () => advance(Number(b.dataset.e)));
    };
    const advance = (ease) => {
      rec.mark('task_done', current, ease ? { ease } : {});
      current++;
      if (current <= tasks.length) rec.mark('task_start', current);
      paint();
    };
    const paint = () => { renderGuide($('#guide-home')); if (pip) renderGuide(pip.document.body); };
    const openPip = async () => {
      if (!window.documentPictureInPicture) return;
      try {
        pip = await documentPictureInPicture.requestWindow({ width: 360, height: 440 });
        [...document.styleSheets].forEach((s) => { try { const st = pip.document.createElement('style'); st.textContent = [...s.cssRules].map((r) => r.cssText).join('\n'); pip.document.head.appendChild(st); } catch { /* cross-origin */ } });
        pip.document.body.className = 'guide';
        pip.addEventListener('pagehide', () => { pip = null; });
        paint();
      } catch { /* needs a user gesture; the in-page guide stays */ }
    };
    paint(); openPip();
    $('#reopen') && ($('#reopen').onclick = openPip);
    function onTick({ ms, level, silentFor, resized }) {
      const c = $('#clock'); if (!c) return;
      c.textContent = fmtTime(ms); [document, pip?.document].forEach((x) => { const k = x?.querySelector('[data-clock]'); if (k) k.textContent = fmtTime(ms); }); $('#lvl').style.width = `${Math.round(level * 100)}%`;
      $('#silence').hidden = silentFor < 20000;
      $('#resized').hidden = !resized;
    }
    const finish = async () => { await rec.stop(); };
    $('#stop').onclick = finish;
    rec.onStop = () => {
      if (pip) { pip.close(); pip = null; }
      if (current <= tasks.length) rec.markers.push({ t_ms: rec.durationMs, kind: 'task_done', task: current });
      checkAndSend({ recordingId: recording_id, uploader, durationMs: rec.durationMs, voiceShare: rec.voiceShare, markers: rec.markers, blob: rec.blob, path: 'browser', mime: rec.mime });
    };
    cleanup = async () => { if (!rec.stopped) { rec.onStop = () => {}; await rec.stop(); } if (pip) pip.close(); };
  };

  // --- step 3: check and send
  const checkAndSend = (r) => {
    cleanup = null; window.scrollTo(0, 0); document.body.classList.remove('testing');
    leaving = { hash: location.hash, msg: r.original ? 'Leave without sending? Your answers are kept, but you\'ll need to upload the video again.' : 'Leave without sending? This recording will be lost.' };
    let stop = () => {}; let ready = !r.original;
    const missingEase = tasks.map((t, i) => ({ t, n: i + 1 })).filter(({ t, n }) => t.ask_ease && !r.markers.some((x) => x.task === n && x.ease));
    const quiet = r.voiceShare !== null && r.voiceShare < 0.3;
    // The sound goes on its own too, for the builder's fix list. If it fails, the test is sent without it.
    const sound = () => { if (a.app.fix_list && !r.sound) r.sound = import('/sound.mjs').then((x) => x.sendSound(r.recordingId, r.blob)).catch(() => 0); };
    if (!r.original) sound();
    main.innerHTML = `${step(2)}<h1>Check and send</h1>
    <div class="grid two" style="align-items:start"><section class="card stack">
      <video id="up-video" controls playsinline preload="metadata"${r.original ? ' style="max-height:320px"' : ''}></video>
      ${r.original ? `<p><strong>Play a few seconds. Can you hear yourself?</strong> If not, the microphone was off.</p><div class="stack" id="up-box"><h2 id="up-title">Uploading your video</h2><p>Answer the questions while it uploads.</p>
        <div class="progress" aria-hidden="true"><i id="up-bar"></i></div><p class="small" id="up-state"></p>
        <p class="row"><button type="button" id="up-again" hidden>Try again</button></p></div>` : ''}
      <p class="small muted" id="up-info">${fmtTime(r.durationMs)} · ${mb(r.blob.size)}${r.voiceShare !== null ? ` · you were talking about ${Math.round(r.voiceShare * 100)}% of the time` : ''}</p>
      ${quiet ? '<p class="note bad small"><strong>The builder may not be able to hear you.</strong> We heard your voice for less than a third of the recording. You can still send it, or record again.</p>' : ''}
      ${r.durationMs < 8 * 60000 ? '<p class="note small">This is shorter than 8 minutes. Real tests are 8 to 20 minutes, so Indy Vibe checks a short one before the builder sees it.</p>' : ''}
      ${r.original ? '<p><button type="button" class="link small" id="up-other">Choose a different video</button></p>' : ''}
    </section>
    <form class="card stack" id="send-form" novalidate>
      ${missingEase.map(({ t, n }) => `<fieldset class="field" style="border:0;padding:0"><legend><strong>Task ${n}: how easy was it?</strong> <span class="small muted">${esc(t.goal)}</span></legend>
        <div class="row">${[1, 2, 3, 4, 5].map((v) => `<label class="check" style="padding:0"><input type="radio" name="ease${n}" value="${v}"> ${v}</label>`).join('')}</div><p class="hint">1 is very hard, 5 is very easy</p></fieldset>`).join('')}
      <div class="field"><label for="exp">${COST_QUESTION}</label><input id="exp" placeholder="For example: free, £1 once, £3 a month"><p class="hint">Answer before you read the next question.</p></div>
      ${a.script.value_question ? `<div class="field" id="vq" hidden><label for="val">${esc(a.script.value_question)}</label><textarea id="val"></textarea></div>` : ''}
      <div class="field"><label for="fin">${esc(a.script.final_question)} <span class="muted small">(optional if you said it out loud)</span></label><textarea id="fin"></textarea></div>
      <p class="small">When you send it, the builder can watch it. If they rate it 3 stars or more, you earn 1 credit.</p>
      <div class="row"><button type="submit" id="send" ${ready ? '' : 'disabled'}>Send to the builder</button><button type="button" class="danger" id="discard">Discard</button></div>
      <div class="progress" aria-hidden="true"><i id="send-bar"></i></div><p class="small" id="send-state" ${ready ? 'aria-live="polite"' : ''}></p>
    </form></div>`;
    $('#up-video').src = `${URL.createObjectURL(r.blob)}#t=0.001`; // the phone's own copy, so it plays before anything is uploaded. The time makes an iPhone show the first picture, not a black box
    const exp = $('#exp'); const vq = $('#vq');
    if (vq) exp.addEventListener('change', () => { vq.hidden = !exp.value.trim(); }) ;
    if (vq) exp.addEventListener('input', () => { if (exp.value.trim().length > 1) vq.hidden = false; });
    // Answers are kept on this device until they're sent, in case the page reloads or they pick another video.
    if (r.original) {
      const d = run.draft; const fields = { exp, fin: $('#fin'), ...(vq ? { val: $('#val') } : {}) };
      if (d) { for (const k in fields) fields[k].value = d[k] || ''; for (const n in d.ease) { const b = $(`input[name=ease${n}][value="${d.ease[n]}"]`); if (b) b.checked = true; } if (vq) vq.hidden = !exp.value.trim(); }
      $('#send-form').addEventListener('input', () => {
        const draft = { ease: {} }; for (const k in fields) draft[k] = fields[k].value;
        missingEase.forEach(({ n }) => { const v = $(`input[name=ease${n}]:checked`); if (v) draft.ease[n] = v.value; });
        save({ ...run, draft });
      });
      const drop = async () => { stop(); if (r.recordingId) await api(`/api/recordings/${r.recordingId}`, { method: 'DELETE' }).catch(() => {}); };
      $('#up-other').onclick = async () => { await drop(); leaving = null; if (isLaptopTest) route(); else go({ where: 'upload' }); };
      const work = async () => {
        const left = new AbortController(); const gone = () => left.signal.aborted; let lock; let up;
        const done = () => lock?.release?.().catch(() => {});
        stop = () => { left.abort(); if (up) up.cancelled = true; done(); cleanup = null; }; cleanup = () => stop();
        const bar = $('#up-bar'); const say = { set textContent(t) { if (!gone()) $('#up-state').textContent = $('#send-state').textContent = t; } }; // also beside Send, where they'll end up
        $('#up-again').hidden = true; r.recordingId = null;
        try {
          lock = await keepAwake(); if (gone()) { done(); return; } // a phone that locks its screen pauses the page
          const f = await smallerVideo(r.original, { bar, text: say, signal: left.signal });
          if (gone()) return;
          const why = fullSize.get(r.original); $('#up-info').textContent = `${fmtTime(r.durationMs)} · ${mb(f.size)}${why ? `. We couldn't make this video smaller, so it's uploading full size (${why}).` : ''}`;
          say.textContent = 'Uploading. Keep this page open.';
          const { recording_id, part_size } = await api('/api/recordings', { method: 'POST', body: { assignment_id: a.id, path: 'file', mime: f.type || (/\.mov$/i.test(f.name || '') ? 'video/quicktime' : 'video/mp4') } });
          r.recordingId = recording_id;
          if (gone()) { api(`/api/recordings/${recording_id}`, { method: 'DELETE' }).catch(() => {}); return; }
          up = new IV.PartUploader(recording_id, part_size, (sent) => { if (gone()) return; bar.style.width = `${(sent / f.size) * 100}%`; say.textContent = `Uploading: ${mb(sent)} of ${mb(f.size)}. Keep this page open.`; });
          for (let off = 0; off < f.size; off += part_size) up.enqueue(f.slice(off, off + part_size));
          await up.finish(); if (gone()) return;
          r.blob = f; done(); cleanup = null; ready = true; sound();
          $('#up-box').innerHTML = '<p class="note ok" role="status"><strong>Your video is uploaded.</strong> Finish the questions, then send it.</p>';
          $('#send').disabled = false; $('#send-state').textContent = 'Your video is uploaded, so you can send it now.'; $('#send-state').setAttribute('aria-live', 'polite');
        } catch (e) { done(); if (gone()) return; if (up) up.cancelled = true; toast(e.message); say.textContent = `The upload stopped: ${String(e.message).replace(/[.\s]+$/, '')}. Your answers are kept.`; $('#up-again').hidden = false; $('#up-box').scrollIntoView({ block: 'center' }); }
      };
      $('#up-again').onclick = work; work();
    }
    $('#discard').onclick = async () => {
      if (!confirm('Discard this recording? It is deleted and the builder never sees it. You can record again.')) return;
      stop(); if (r.recordingId) await api(`/api/recordings/${r.recordingId}`, { method: 'DELETE' }); toast('Discarded.'); save(isLaptopTest ? {} : { where: 'record' }); location.hash = `#/do/${a.id}${simulated ? '?sim=1' : ''}`; route();
    };
    $('#send-form').onsubmit = async (ev) => {
      ev.preventDefault(); if (!ready) return; // Enter in a box also submits
      $('#send').disabled = true; $('#send-state').textContent = 'Sending…';
      try {
        if (r.uploader) { r.uploader.onProgress = (s) => { $('#send-bar').style.width = `${(s / r.blob.size) * 100}%`; }; await r.uploader.finish(); }
        const pieces = r.sound ? await Promise.race([r.sound, new Promise((ok) => setTimeout(() => ok(0), 60000))]) : 0;
        const markers = [...r.markers];
        missingEase.forEach(({ n }) => { const v = $(`input[name=ease${n}]:checked`); if (v) { const m = markers.find((x) => x.task === n && x.kind === 'task_done'); if (m) m.ease = Number(v.value); else markers.push({ t_ms: r.durationMs, kind: 'task_done', task: n, ease: Number(v.value) }); } });
        const ua = navigator.userAgentData?.brands?.find((b) => !/Not|Chromium/.test(b.brand))?.brand || (/Firefox/.test(navigator.userAgent) ? 'Firefox' : /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent) ? 'Safari' : 'Chrome');
        const res = await api(`/api/recordings/${r.recordingId}/complete`, { method: 'POST', body: {
          sound_pieces: pieces, duration_ms: r.durationMs, start_offset_ms: 0, voice_share: r.voiceShare, markers,
          answers: { expected_price: exp.value, value: $('#val')?.value || '', final: $('#fin').value },
          device_info: { os: deviceKind(), browser: `${ua}${simulated ? ' (simulated capture)' : ''}`, format: r.mime || r.blob.type } } });
        if (res.fix_list) stepFixes(r.recordingId);
        window.scrollTo(0, 0);
        leaving = null; save({});
        const practice = res.practice ? '<p class="note"><strong>Practice run: it uploaded, and only you can see it.</strong> A real tester sees the rest of this page.</p><p><a class="btn lime" href="#/practice">See what the builder gets</a></p>' : '';
        main.innerHTML = `${practice}<div class="card stack" style="text-align:center"><img class="mascot" src="jlo-star.webp" width="316" height="400" alt="" style="margin:auto">
          <h1>${res.status === 'delivered' ? 'Sent to the builder' : 'Sent: Indy Vibe will give it a quick check'}</h1>
          ${res.checks.notes.length ? `<ul style="text-align:left;max-width:520px;margin:0 auto">${res.checks.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p>Everything looked good: long enough, we could hear you, and every task was marked.</p>'}
          ${res.given ? `<p class="note ok"><strong>${res.given.request_id ? `Now you can watch your test of ${esc(res.given.app)}.` : `You've done your part for ${esc(res.given.app)}.`}</strong> ${res.given.request_id ? 'Your video is ready.' : 'When someone\'s tested it, we\'ll email you and you can watch it straight away.'}</p>` : ''}
          ${res.opened ? `<p class="note ok"><strong>${esc(res.opened)} is now open for its free test.</strong> We'll email you when your recording is ready.</p>` : ''}
          <p class="muted">You'll get 1 credit when the builder rates it 3 stars or more. If they don't rate it within 7 days, you get it anyway.</p>
          ${r.path === 'file' && res.checks.complete ? `<div class="note" style="text-align:left"><strong>You can delete the video from your ${isLaptopTest ? 'computer' : 'phone'} now.</strong> It's uploaded, so deleting your copy frees up space.${isLaptopTest || onAndroid ? '' : ' To free it straight away, also remove it from Recently Deleted in Photos.'}</div>` : ''}
          <div class="row" style="justify-content:center">${res.given?.request_id ? `<a class="btn" href="#/request/${res.given.request_id}">Watch your test</a>` : '<a class="btn" href="#/test">Find another test</a>'}${isFree() ? '<a class="btn secondary" href="#/build">See my app</a>' : '<a class="btn secondary" href="#/credits">Your credits</a>'}</div></div>`;
      } catch (e) { $('#send').disabled = false; $('#send-state').textContent = `${e.message} Your recording is safe: press Send to try again.`; }
    };
  };
  if (isLaptopTest) (a.on_hold ? onHold : brief)(); else go(run.where ? {} : null);
  if (params.get('back') === '1' && !a.on_hold) giveBack(); // from the email about an unfinished test
}

// ---------- credits ----------
async function viewCredits() {
  const d = await api('/api/credits');
  main.innerHTML = `<h1>Credits</h1>
  <div class="grid two"><div class="card"><p class="muted" style="margin:0">Your balance</p><p style="font:800 2.5rem/1.1 var(--display);margin:0">${d.house ? '∞' : d.balance}</p>
    <p class="small">1 credit = 1 recorded test of your app. Earn one for every test you give that's rated 3 stars or more.</p>
    <div class="row"><a class="btn" href="#/test">Test an app</a>${isFree() ? '<a class="btn secondary" href="#/more">How to spend them</a>' : '<a class="btn secondary" href="#/build">Ask for a test</a>'}</div></div>
  <div class="card small"><h3>How credits work</h3><ul>${isFree() ? '<li><strong>Spending credits needs full membership.</strong> Yours are kept until you upgrade.</li>' : ''}<li>Asking for a test holds 1 credit per tester.</li><li>A test rated 1 or 2 stars: we find you another tester for free, once.</li>
    <li>Unused holds come back if nobody takes the test.</li><li>Testing Indy Vibe's own apps earns up to 2 credits a month.</li></ul></div></div>
  <section class="test-sec"><h2>History</h2>${d.ledger.length ? `<ul class="records">${d.ledger.map((l) => `<li class="record bare"><div class="row spread"><span><strong>${esc(l.label || l.reason)}</strong><br><span class="small muted">${fmtDate(l.created_at)}</span></span><span class="chip ${l.delta > 0 ? 'ok' : 'info'}">${l.delta > 0 ? '+' : '−'}${Math.abs(l.delta)} credit${Math.abs(l.delta) === 1 ? '' : 's'}</span></div></li>`).join('')}</ul>` : '<div class="card"><p class="empty">Nothing yet.</p></div>'}</section>`;
}

// ---------- account ----------
const AGE_BANDS = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];
const REGIONS = ['London', 'South East', 'South West', 'East of England', 'Midlands', 'North West', 'North East', 'Yorkshire', 'Scotland', 'Wales', 'Northern Ireland', 'Outside the UK'];
const INTERESTS = ['Cooking', 'Money', 'Fitness', 'Travel', 'Games', 'Music', 'Parenting', 'Work tools', 'Shopping', 'Learning', 'Health', 'Home and DIY'];
const NEW_APPS = [['every week', 'Every week'], ['every month', 'Every month'], ['a few times a year', 'A few times a year']];
const DEVICE_LABELS = [['iphone', 'An iPhone with iOS 18 or later'], ['android', 'An Android phone'], ['laptop', 'A laptop with Chrome, Edge or Firefox']];
const BUILDER_LABELS = [['builds_apps', 'Build apps yourself'], ['regular_user', 'Use apps, rather than build them']];
// Account shows what's saved. Each thing you can change opens on a page of its own, like Edit details (owner, 28 Dec 2026).
async function viewAccount() {
  const [d, tk] = await Promise.all([api('/api/me'), api('/api/support')]);
  const m = d.member; const p = d.profile || {};
  const label = (list, v) => (list.find(([k]) => k === v) || [])[1];
  const facts = (rows) => `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const answers = [['Age', p.age_band], ['Where you live', p.region], ['Your work', p.work], ['You try new apps', label(NEW_APPS, p.new_apps)],
    ['Interests', (p.interests || []).join(', ')], ['You mostly', label(BUILDER_LABELS, p.builder)]].filter(([, v]) => v).map(([k, v]) => [k, esc(v)]);
  const devices = DEVICE_LABELS.filter(([v]) => m.devices.includes(v)).map(([, l]) => l);
  const head = (id, title, part, text, name) => `<div class="row spread"><h2 id="${id}">${title}</h2><a class="btn secondary compact" href="#/account/${part}" aria-label="${name}">${text}</a></div>`;
  main.innerHTML = `<h1>Your account</h1>
  <section class="card" aria-labelledby="h-you">${head('h-you', 'You', 'you', 'Edit', 'Edit your name and devices')}
    ${facts([['First name', esc(m.first_name)], ['You test on', devices.length ? devices.join('<br>') : 'Nothing chosen yet']])}
    ${devices.length ? '' : '<div class="note"><p><strong>You won\'t see any tests yet.</strong> Tell us what you can test on first.</p><a class="btn" href="#/account/you">Choose your devices</a></div>'}</section>
  <section class="card" aria-labelledby="h-about">${head('h-about', 'About you', 'about', answers.length ? 'Edit' : 'Add your answers', answers.length ? 'Edit your answers about you' : 'Add your answers about you')}
    ${answers.length ? facts(answers) : '<p class="small muted">Nothing added yet. It\'s optional, and helps builders find testers like their users.</p>'}</section>
  <section class="card small"><h2>Membership</h2>
    <p>${m.founding ? 'Founding member: £19.99 a year for as long as you renew without a break.' : m.plan === 'free' ? 'Free member: one app, and one test of it once you\'ve given one. <a href="#/more">See what full membership adds</a>.' : 'Full member.'}${m.membership_ends_at ? ` Your year runs until ${new Date(m.membership_ends_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.` : ''}</p>
    <p>Signed in as ${esc(m.email)}. To change your email, write to <a href="mailto:hello@indyvibe.app">hello@indyvibe.app</a>.</p>
    <p><a href="../terms.html">Terms</a> · <a href="../privacy.html">Privacy</a> · <a href="https://discord.gg/3UTNGKvmZ" target="_blank" rel="noopener">Members' chat on Discord</a></p></section>
  <section class="card" aria-labelledby="h-help">${head('h-help', 'Get help', 'help', 'Ask for help', 'Ask for help from Indy Vibe')}
    <p class="small muted">We reply here and by email, usually within 2 working days.</p>
    <div id="tickets" class="stack"></div></section>
  <section class="card" aria-labelledby="h-del">${head('h-del', 'Delete your account', 'delete', 'Delete account…', 'Delete account')}
    <p class="small muted">You'll see exactly what's deleted before you confirm.</p></section>`;
  $('#tickets').innerHTML = tk.tickets.map((t) => `<details class="note"${t.state === 'replied' ? ' open' : ''}><summary><strong>${esc(t.subject)}</strong> <span class="chip ${t.state === 'replied' ? 'ok' : 'info'}">${t.state === 'replied' ? 'Replied' : t.state === 'done' ? 'Closed' : 'Waiting for a reply'}</span> <span class="muted small">${fmtDate(t.updated_at)}</span></summary>
    ${t.messages.map((x) => `<p class="small"><strong>${esc(x.from)}</strong> · ${fmtDate(x.at)}<br>${esc(x.text).replace(/\n/g, '<br>')}</p>`).join('')}
    ${t.state !== 'done' ? `<form class="stack" data-reply="${t.id}" novalidate><label class="small" for="r-${t.id}">Reply</label><textarea id="r-${t.id}" rows="2" maxlength="5000"></textarea><button type="submit" class="secondary">Send reply</button></form>` : ''}</details>`).join('');
  $$('[data-reply]').forEach((f) => f.onsubmit = async (ev) => {
    ev.preventDefault();
    const text = f.querySelector('textarea').value.trim(); if (!text) { fieldError(f.querySelector('textarea'), 'Write a reply first.'); return; }
    try { await api(`/api/support/${f.dataset.reply}/reply`, { method: 'POST', body: { text } }); toast('Sent.'); route(); } catch (e) { formError(f, e.message); }
  });
}
const backToAccount = '<p><a href="#/account">← Your account</a></p>';
const saveRow = (extra = '') => `<div class="row"><button type="submit">Save</button><a class="btn secondary" href="#/account">Cancel</a>${extra}</div>`;
async function saveMe(body, done, form = $('#acc')) {
  try { await api('/api/me', { method: 'PUT', body }); toast(done); await refreshMe(); location.hash = '#/account'; } catch (e) { formError(form, e.message); }
}
async function viewAccountYou() {
  const { member: m } = await api('/api/me');
  main.innerHTML = `${backToAccount}<h1>Your name and devices</h1>
  <form id="acc" class="card stack" novalidate>
    <div class="field"><label for="fname">First name</label><input id="fname" value="${esc(m.first_name)}" maxlength="40" autocomplete="given-name"><p class="hint">Builders see your first name beside your recordings.</p></div>
    <fieldset class="field" style="border:0;padding:0"><legend><strong>What you can test on</strong></legend>
      ${DEVICE_LABELS.map(([v, l]) => `<label class="check"><input type="checkbox" data-dev="${v}" ${m.devices.includes(v) ? 'checked' : ''}> ${l}</label>`).join('')}
      <p class="hint">You only see tests you can take.</p></fieldset>
    ${saveRow()}
  </form>`;
  $('#acc').onsubmit = (ev) => { ev.preventDefault(); if (showMissing(['fname'], [!$('#fname').value.trim() && ['fname', 'Add your first name.']])) return; saveMe({ first_name: $('#fname').value, devices: $$('[data-dev]:checked').map((c) => c.dataset.dev) }, 'Saved.'); };
}
async function viewAccountAbout() {
  const p = (await api('/api/me')).profile || {}; const ints = new Set(p.interests || []);
  const opt = (list, cur) => `<option value="">Prefer not to say</option>${list.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}`;
  main.innerHTML = `${backToAccount}<h1>About you</h1>
  <form id="acc" class="card stack" novalidate>
    <p class="small"><strong>Every answer is optional.</strong> They help builders find testers like their users. They only change the order of your queue: you're never hidden from a test, and nobody can search members by them. A builder sees a short line of your answers beside your recording of their app. Clear any answer whenever you like.</p>
    <div class="grid two">
      <div class="field"><label for="age">Age</label><select id="age">${opt(AGE_BANDS, p.age_band)}</select></div>
      <div class="field"><label for="region">Where you live</label><select id="region">${opt(REGIONS, p.region)}</select></div>
      <div class="field"><label for="work">Your work, in a few words</label><input id="work" maxlength="60" value="${esc(p.work || '')}" placeholder="for example: nurse, student, plumber"></div>
      <div class="field"><label for="newapps">How often you try new apps</label><select id="newapps">${opt(NEW_APPS, p.new_apps)}</select></div>
    </div>
    <fieldset class="field" style="border:0;padding:0"><legend><strong>Interests</strong> <span class="muted small">(up to 5)</span></legend>
      <div class="row">${INTERESTS.map((x) => `<label class="check small" style="padding:4px 8px 4px 0"><input type="checkbox" data-int="${esc(x)}" ${ints.has(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div></fieldset>
    <fieldset class="field" style="border:0;padding:0"><legend><strong>You mostly…</strong></legend>
      ${[['', 'Prefer not to say'], ...BUILDER_LABELS].map(([v, l]) => `<label class="check"><input type="radio" name="builder" value="${v}" ${(p.builder || '') === v ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
    ${saveRow('<button type="button" class="link" id="clear">Clear all my answers</button>')}
  </form>`;
  $$('[data-int]').forEach((c) => c.onchange = () => { if ($$('[data-int]:checked').length > 5) { c.checked = false; toast('Pick up to 5.'); } });
  $('#acc').onsubmit = (ev) => {
    ev.preventDefault();
    saveMe({ profile: { age_band: $('#age').value, region: $('#region').value, work: $('#work').value, new_apps: $('#newapps').value,
      interests: $$('[data-int]:checked').map((c) => c.dataset.int), builder: $('input[name=builder]:checked')?.value || null } }, 'Saved.');
  };
  $('#clear').onclick = () => saveMe({ profile: { age_band: null, region: null, work: null, new_apps: null, interests: [], builder: null } }, 'Cleared.');
}
async function viewAccountHelp() {
  main.innerHTML = `${backToAccount}<h1>Get help</h1>
  <p class="muted">Ask about swaps, recordings, credits or your membership, or tell us what to build next. We reply on your Account page and by email, usually within 2 working days.</p>
  <form id="help" class="card stack" novalidate>
    <div class="grid two"><div class="field"><label for="h-subj">Subject</label><input id="h-subj" maxlength="120"></div>
    <div class="field"><label for="h-area">About</label><select id="h-area">${[['swaps', 'Swaps and matching'], ['recording', 'Recording a test'], ['credits', 'Credits'], ['account', 'My account'], ['payment', 'Payment or refund'], ['idea', 'An idea for the club'], ['other', 'Something else']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div></div>
    <div class="field"><label for="h-text">Your message</label><textarea id="h-text" rows="4" maxlength="5000"></textarea>
    <p class="hint">Don't include passwords or card numbers.</p></div>
    <div class="row"><button type="submit">Send to Indy Vibe</button><a class="btn secondary" href="#/account">Cancel</a></div></form>`;
  $('#help').onsubmit = async (ev) => {
    ev.preventDefault();
    if (showMissing(['h-subj', 'h-text'], [!$('#h-subj').value.trim() && ['h-subj', 'Add a subject.'], !$('#h-text').value.trim() && ['h-text', 'Write your message first.']])) return;
    try { await api('/api/support', { method: 'POST', body: { subject: $('#h-subj').value, area: $('#h-area').value, text: $('#h-text').value } });
      toast("Sent. We'll reply here and by email."); location.hash = '#/account'; } catch (e) { formError($('#help'), e.message); }
  };
}
async function viewAccountDelete() {
  main.innerHTML = `${backToAccount}<h1>Delete your account</h1>
  <section class="card small">
    <p>This deletes your profile, your apps and your open test requests (unused credits are released), and our copies of every recording you made. We tell the builders who had your recordings, so they can delete theirs. Your credit history and star ratings stay, with your name and email removed. Payment records stay with Stripe for 6 years, as the law requires.</p>
    <p>Deleting your account doesn't refund your membership. To ask about a refund, write to <a href="mailto:hello@indyvibe.app">hello@indyvibe.app</a> first.</p>
    <form id="del" class="stack" novalidate><div class="field"><label for="del-confirm">Type DELETE to confirm</label><input id="del-confirm" autocomplete="off" style="max-width:240px"></div>
    <div class="row"><button type="submit" class="danger">Delete my account</button><a class="btn secondary" href="#/account">Keep my account</a></div></form></section>`;
  $('#del').onsubmit = async (ev) => {
    ev.preventDefault();
    if ($('#del-confirm').value !== 'DELETE') { fieldError($('#del-confirm'), 'Type DELETE in capitals to confirm.'); return; }
    if (!confirm('Delete your Indy Vibe account now? This can\'t be undone.')) return;
    try { await api('/api/me', { method: 'DELETE', body: { confirm: 'DELETE' } }); state.me = null; $('#top').hidden = true; location.hash = '#/signin'; toast('Your account has been deleted.'); }
    catch (e) { toast(e.message); }
  };
}

// Giving a test back, with one optional tap to say why (owner, 2 Jan 2027). Only the owner sees the answer.
const BACK_WHY = { no_time: 'I ran out of time', recording: 'Recording didn\'t work', app: 'The app didn\'t work', words: 'I didn\'t know what to say' };
function giveBackDialog(a, done) {
  const box = document.createElement('dialog'); box.className = 'preview-test give-back'; box.setAttribute('aria-labelledby', 'gb-h'); let why = null;
  const from = document.activeElement;
  box.innerHTML = `<h2 id="gb-h">Give this test back?</h2><p>Someone else can then test ${esc(a.app.name)}. It won't count against you.</p>
    <div class="pick" role="group" aria-labelledby="gb-why"><p id="gb-why"><strong>What got in the way?</strong> <span class="muted">Optional. Only Indy Vibe sees this.</span></p>
      <div class="row">${Object.entries(BACK_WHY).map(([k, label]) => `<button type="button" class="secondary" data-why="${k}" aria-pressed="false">${label}</button>`).join('')}</div></div>
    <div class="row give-back-acts"><button type="button" id="gb-go">Give it back</button><button type="button" class="link" id="gb-keep">Keep it</button></div>`;
  const chips = [...box.querySelectorAll('[data-why]')];
  chips.forEach((b) => b.onclick = () => { why = why === b.dataset.why ? null : b.dataset.why; chips.forEach((x) => x.setAttribute('aria-pressed', x.dataset.why === why)); });
  box.onclose = () => { box.remove(); if (from?.isConnected) from.focus(); };
  box.querySelector('#gb-keep').onclick = () => box.close();
  box.querySelector('#gb-go').onclick = async (ev) => {
    ev.target.disabled = true;
    try { await api(`/api/assignments/${a.id}/release`, { method: 'POST', body: { why } }); box.close(); toast(why ? 'Given back. Thanks for telling us.' : 'Given back.'); done(); }
    catch (e) { toast(e.message); ev.target.disabled = false; }
  };
  main.append(box); box.showModal();
}

// ---------- owner ----------
const KIND_LABEL = {
  new_app: 'New apps', first_request: 'First test requests', script_flag: 'Flagged scripts', recording_sample: 'New testers\' recordings',
  failed_checks: 'Failed automatic checks', recording_spot_check: 'Spot checks (already delivered)', report: 'Reports', rating_appeal: 'Rating appeals',
  removal_review: 'Removal reviews', stuck_request: 'Stuck requests (no taker in 48 hours)', refund: 'Refunds',
  paid_while_barred: 'Paid while suspended or removed', fix_list_failed: 'Fix lists that failed', storage_high: 'Recording storage nearly full',
  email_refused: 'Email not delivered',
};
// Where a new app is: with the owner, with its builder, or still in the automatic check.
const APP_STAGES = { you: ['warn', 'Needs you'], builder: ['info', 'Waiting for its builder'], checking: ['info', 'Not checked yet'] };
const appStage = (a) => (!a.tasks.length || a.url_scan?.asked ? 'builder' : !a.url_scan || a.url_scan.verdict === 'checking' ? 'checking' : 'you');
const ownerShow = { show: '', stage: '' };
async function viewOwner() {
  const [d, pr] = await Promise.all([api('/api/admin/queue'), api('/api/practice').catch(() => null)]);
  const kindOf = (refType, refId) => d.items.find((i) => i.ref_type === refType && i.ref_id === refId)?.kind;
  const other = d.items.filter((i) => ['removal_review', 'refund', 'paid_while_barred', 'storage_high', 'email_refused'].includes(i.kind));
  const untaken = d.items.filter((i) => i.kind === 'stuck_request');
  const lists = [['apps', 'New apps', d.apps], ['requests', 'Test requests', d.requests], ['recordings', 'Recordings', d.recordings], ['reports', 'Reports', d.reports],
    ['appeals', 'Rating appeals', d.appeals], ['untaken', 'Tests nobody has taken', untaken], ['other', 'Other', other]];
  const total = lists.reduce((t, [, , l]) => t + l.length, 0);
  const tabs = [...lists, ['unfinished', 'Not finished', d.unfinished], ['auto', 'Approved automatically', d.auto_approved], ['away', 'Turned away', d.turned_away || []]].filter(([, , l]) => l.length).map(([k, label, l]) => [k, label, l.length]);
  const stages = Object.entries(APP_STAGES).map(([k, [, label]]) => [k, label, d.apps.filter((a) => appStage(a) === k).length]).filter(([, , n]) => n);
  const filters = (id, label, all, list) => (list.length < 2 ? '' : `<div class="filters" role="group" aria-label="${label}">${[['', 'All', all], ...list].map(([k, l, n]) => `<button type="button" data-${id}="${k}" aria-pressed="false">${l} <span class="n">${n}</span></button>`).join('')}</div>`);
  // Empty kinds collapse to one line each, so a quiet day is a short page.
  const sec = (key, title, n, body) => n ? `<section class="owner-sec" data-sec="${key}"><h2>${title} (${n})</h2>${body}</section>` : `<p class="small muted" data-sec="" style="margin:6px 0">${title}: nothing waiting.</p>`;
  main.innerHTML = `<h1>Owner's queue</h1>
  <div class="owner-tools"><button class="secondary" id="pv-start">View as a free tester</button><a class="btn secondary" href="#/free">Free tests</a><a class="btn secondary" href="#/practice">Last practice run</a><a class="btn secondary" href="#/panel">Paid testers${d.samples ? ` (${d.samples} to watch)` : ''}</a></div>
  ${pr?.run ? `<p class="small">Your latest practice run: <a href="#/practice">${esc(pr.app.name)}, sent ${fmtDate(pr.run.recording.delivered_at)}</a></p>` : ''}
  <p class="muted">${total ? `${total} waiting.` : 'Nothing waiting.'} Target: under 30 minutes a day at 100 members.</p>
  ${filters('show', 'Show', total, tabs)}
  ${sec('apps', 'New apps', d.apps.length, `${filters('stage', 'Show new apps by status', d.apps.length, stages)}<ul class="records">${d.apps.map((a) => `<li class="stack record" data-in="${appStage(a)}"><div class="with-icon">${appIcon(a)}<div><strong>${esc(a.name)}</strong> <span class="chip ${APP_STAGES[appStage(a)][0]}">${APP_STAGES[appStage(a)][1]}</span> by ${esc(a.builder)} · ${esc(a.platform_label)} · ${esc(a.category)}${tagline(a)}<br><a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer" class="small">${esc(a.link)}</a></div></div>
    <p class="small muted">Safety check: TestFlight, App Store, Google Play, prototype or https link only · free to download · no files to install · open it for 2 minutes · tasks don't ask for real details.</p>
    ${a.tasks.length ? `<div class="small"><strong>Test tasks</strong><ul>${a.tasks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>${a.entry_note ? `<div class="small"><strong>Note for testers</strong><p class="from-builder">${esc(a.entry_note)}</p></div>` : ''}` : '<p class="note small"><strong>No test tasks yet.</strong> You can approve it once the builder adds some.</p>'}
    ${!a.tasks.length ? '' : a.url_scan && a.url_scan.verdict !== 'checking' ? `<div class="note small"><strong>Automatic check: ${a.url_scan.verdict === 'clear' ? 'looks safe' : 'have a look'}.</strong> ${esc(a.url_scan.about || '')}${a.url_scan.reasons.length ? `<ul>${a.url_scan.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : `<p class="small muted">Automatic check: ${a.url_scan?.again ? `the store page hasn't opened yet (${esc(a.url_scan.trouble.join(', '))}). We're trying again.` : 'not finished yet.'}</p>`}
    <div class="row"><button class="secondary" data-approve="${a.id}" ${a.tasks.length ? '' : 'disabled'}>Approve</button></div>
    ${a.url_scan?.paused_at ? `<div class="note bad small"><strong>Paused by a later check on ${fmtDate(a.url_scan.paused_at)}.</strong> ${a.url_scan.warned ? 'Past testers were emailed.' : `Only people testing it at the time were emailed. If it's unsafe, tell everyone who has tried it.<div style="margin-top:8px"><button class="secondary" data-warn-testers="${a.id}">Warn past testers</button></div>`}</div>` : ''}
    ${a.url_scan?.asked ? `<p class="note small">You messaged ${esc(a.builder)} on ${fmtDate(a.url_scan.asked)}. If they change the link or task, it's checked again automatically.</p>` : ''}
    <details class="look"${a.replies.needs_builder && !a.url_scan?.asked ? ' open' : ''}><summary class="small">Ask ${esc(a.builder)} for a change</summary><form class="stack" data-ask="${a.id}" novalidate>
      <div class="field"><label for="ask-${a.id}">Message</label><textarea id="ask-${a.id}" rows="9" maxlength="5000" aria-describedby="ask-${a.id}-h">${esc(a.replies.ask)}</textarea><p class="hint" id="ask-${a.id}-h">Suggested from the check: edit it as you like. We add "Hi ${esc(a.builder)}," and email it. The app stays hidden until it's approved.</p></div>
      <div><button type="submit" class="secondary">Send to ${esc(a.builder)}</button></div></form></details>
    <details class="look"><summary class="small">Reject this app</summary><form class="stack" data-reject="${a.id}" novalidate>
      <div class="field"><label for="rej-${a.id}">Message</label><textarea id="rej-${a.id}" rows="5" maxlength="300" aria-describedby="rej-${a.id}-h">${esc(a.replies.reject)}</textarea><p class="hint" id="rej-${a.id}-h">Up to 300 characters. ${esc(a.builder)} gets it by email and sees it beside the app.</p></div>
      <div><button type="submit" class="danger">Reject and send</button></div></form></details></li>`).join('')}</ul>`)}
  ${d.unfinished.length ? sec('unfinished', 'Tests people didn\'t finish, last 30 days', d.unfinished.length, `<ul class="records">${d.unfinished.map((u) => `<li class="stack record"><div><strong>${esc(u.tester)}</strong> took ${esc(u.app_name)} · ${esc(u.platform_label)} · ${fmtDate(u.updated_at)}</div>
    <p class="small">${u.status === 'expired' ? 'Time ran out' : 'Gave it back'}, ${u.started ? 'after starting a recording' : 'without recording anything'}. ${u.back_why ? `<strong>Why: ${esc(BACK_WHY[u.back_why] || u.back_why)}</strong>` : u.status === 'expired' ? '' : '<span class="muted">They didn\'t say why.</span>'}</p></li>`).join('')}</ul>`) : ''}
  ${d.auto_approved.length ? sec('auto', 'Approved automatically, last 14 days', d.auto_approved.length, `<ul class="records">${d.auto_approved.map((a) => `<li class="stack record"><div class="with-icon">${appIcon(a)}<div><strong>${esc(a.name)}</strong> by ${esc(a.builder)} · ${fmtDate(a.approved_at)}<br><a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer" class="small">${esc(a.link)}</a>${a.about ? `<br><span class="small muted">${esc(a.about)}</span>` : ''}${a.note ? `<br><span class="small">${esc(a.note)}</span>` : ''}</div></div>
    <div class="row"><button class="secondary" data-hold-app="${a.id}">Hold this app</button></div></li>`).join('')}</ul>`) : ''}
  ${d.turned_away?.length ? sec('away', 'Turned away automatically, last 14 days', d.turned_away.length, `<p class="small muted">Websites to read, not something people can use. Their builders were emailed.</p><ul class="records">${d.turned_away.map((a) => `<li class="stack record"><div class="with-icon">${appIcon(a)}<div><strong>${esc(a.name)}</strong> by ${esc(a.builder)} · ${fmtDate(a.at)}<br><a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer" class="small">${esc(a.link)}</a>${a.about ? `<br><span class="small muted">${esc(a.about)}</span>` : ''}</div></div>
    <div class="row"><button class="secondary" data-approve="${a.id}">Approve it anyway</button></div></li>`).join('')}</ul>`) : ''}
  ${sec('requests', 'Test requests to check', d.requests.length, `<ul class="records">${d.requests.map((r) => `<li class="stack record"><div><strong>${esc(r.app_name)}</strong> by ${esc(r.builder)} · ${fmtDate(r.created_at)}</div>
    ${r.flags.length ? `<div class="note small"><strong>Flagged:</strong><ul>${r.flags.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>` : '<p class="small muted">Their first request: check the tasks are goals, with no real passwords, payments, personal details, downloads or unusual permissions.</p>'}
    <p class="small">${esc(r.script.intro)}</p><ol class="small">${(r.script.tasks || []).map((t) => `<li>${esc(t.goal)}</li>`).join('')}</ol>
    ${r.best_if ? `<p class="small muted">Best if the tester ${esc(r.best_if)}</p>` : ''}
    <div class="row"><button class="secondary" data-req-ok="${r.id}">Approve</button><button class="danger" data-req-no="${r.id}">Reject and return the credits</button></div></li>`).join('')}</ul>`)}
  ${sec('recordings', 'Recordings', d.recordings.length, `<ul class="records">${d.recordings.map((r) => { const k = kindOf('recording', r.id); return `<li class="stack record"><div><strong>${esc(r.tester)}</strong> tested ${esc(r.app_name)} · ${fmtTime(r.duration_ms)} <span class="chip ${k === 'failed_checks' ? 'bad' : 'info'}">${esc(KIND_LABEL[k] || k)}</span></div>
    ${r.checks?.notes?.length ? `<ul class="small">${r.checks.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    <video controls playsinline preload="metadata" src="/api/recordings/${r.id}/video" style="max-height:260px"></video>
    <p class="small muted">Skim it: voice heard, tasks attempted, nothing private on screen.</p>
    <div class="row">${k === 'recording_spot_check' ? `<button class="secondary" data-rec="${r.id}" data-act="ok">Looks fine</button>` : `<button class="secondary" data-rec="${r.id}" data-act="deliver">Deliver to the builder</button><button class="secondary" data-rec="${r.id}" data-act="rerecord">Ask for a re-record</button>`}</div></li>`; }).join('')}</ul>`)}
  ${sec('reports', 'Reports', d.reports.length, `<ul class="records">${d.reports.map((r) => `<li class="stack record"><div><strong>${esc(r.reporter)}</strong> reported ${r.app ? `${r.target_type === 'recording' ? 'a recording of ' : ''}${esc(r.app.name)}` : `a ${esc(r.target_type)} (${esc(r.target_id)})`}: ${esc(r.details || r.reason)} <span class="small muted">${fmtDate(r.created_at)}</span></div>
    <p class="small muted">Act under terms sections 6 and 8. Reply to the member within 2 working days.</p>
    <div class="row">${r.app?.listed ? `<button class="danger" data-hold="${r.id}">Hold this app</button>` : ''}<button class="secondary" data-report-done="${r.id}">Record what I did</button></div></li>`).join('')}</ul>`)}
  ${sec('appeals', 'Rating appeals', d.appeals.length, `<ul class="records">${d.appeals.map((a) => `<li class="stack record"><div><strong>${esc(a.tester)}</strong>'s test of ${esc(a.app_name)} was rated ${a.stars} star${a.stars > 1 ? 's' : ''}.</div>
    ${a.note ? `<p class="small">Builder: ${esc(a.note)}</p>` : ''}${a.reason ? `<p class="small">Tester: ${esc(a.reason)}</p>` : ''}
    <div class="row"><button class="secondary" data-appeal-act="overturn" data-id="${a.assignment_id}">Overturn: give the credit</button><button class="secondary" data-appeal-act="keep" data-id="${a.assignment_id}">Keep the rating</button></div></li>`).join('')}</ul>`)}
  ${sec('untaken', 'Tests nobody has taken', untaken.length, `<p class="small muted">Open for 48 hours or more with no tester. Clearing one only removes it from this page: the test stays open to members.</p><ul class="records">${untaken.map((i) => `<li class="stack record"><div><strong>${esc(i.app_name || 'Removed app')}</strong>${i.builder ? ` by ${esc(i.builder)}` : ''}${i.app_platform_label ? ` · ${esc(i.app_platform_label)}` : ''}${i.asked_at ? ` · <span class="small muted">asked ${fmtDate(i.asked_at)}</span>` : ''}</div>
    <div class="row"><button class="secondary" data-match="${i.ref_id}">Match a member by hand</button><button class="link" data-done="${i.id}" aria-label="Clear ${esc(i.app_name || 'this test')} from this page">Clear from this page</button></div></li>`).join('')}</ul>`)}
  ${sec('other', 'Other', other.length, `<ul class="records">${other.map((i) => `<li class="stack record"><div><span class="chip info">${esc(KIND_LABEL[i.kind])}</span> ${i.member_name ? `<strong>${esc(i.member_name)}</strong> <span class="small muted">${esc(i.ref_id)}</span> · ` : ['storage_high', 'email_refused'].includes(i.kind) ? '' : `${esc(i.ref_type)} ${esc(i.ref_id)} · `}${fmtDate(i.created_at)}</div>
    ${i.kind === 'removal_review' ? `<p class="small muted">3 of this tester's last 5 tests were rated below 3. Warn or remove; refund the unused part of the year in Stripe unless the breach was serious.</p>
      <div class="row"><button class="secondary" data-member="${i.ref_id}" data-act="warn">Warn</button><button class="danger" data-member="${i.ref_id}" data-act="remove">Remove</button></div>`
    : i.kind === 'storage_high' ? `<p class="small muted">${esc(i.note || '')} Recordings are deleted 90 days after delivery, so space frees up on its own. To make room sooner, discard old recordings; to raise the ceiling (R2 then bills about $0.015 per GB a month), change STORAGE_CAP_BYTES in wrangler.jsonc and redeploy.</p>
      <div class="row"><button class="link" data-done="${i.id}">Done</button></div>`
    : i.kind === 'email_refused' ? `<p class="small" style="overflow-wrap:anywhere">${esc(i.note || '')}</p><p class="small muted">We sent it again if that could help. Check the address, or reach them another way.</p>
      <div class="row"><button class="link" data-done="${i.id}">Done</button></div>`
    : i.kind === 'paid_while_barred' ? `<p class="small muted">This member paid while suspended or removed. They're still barred and their year was extended. Reinstate them, or refund them in Stripe.</p>
      <div class="row"><button class="secondary" data-member="${i.ref_id}" data-act="reinstate">Reinstate</button><button class="link" data-done="${i.id}">Refunded in Stripe</button></div>`
    : `<p class="small muted">A full refund ended this membership. Check the reason in Stripe.</p><div class="row"><button class="link" data-done="${i.id}">Done</button></div>`}</li>`).join('')}</ul>`)}
  ${d.storage ? `<p class="small muted">Recording storage: ${esc(d.storage.used_gb)} GB of ${esc(d.storage.cap_gb)} GB (inside R2's free 10 GB).</p>` : ''}
  ${!SHOW_APP_REVIEW ? '' : `<section class="card small"><h2>App Review sign-in</h2>
    <p>Give Apple's reviewers a member account with a fixed code for the review window. The code works for every sign-in until it ends, and setting a new one replaces it. It's an ordinary account, not a bypass.</p>
    <form id="rc" class="row" novalidate><input id="rc-email" type="email" placeholder="reviewer's member email" style="max-width:260px"><input id="rc-code" inputmode="numeric" maxlength="6" placeholder="6-digit code" style="max-width:140px">
    <select id="rc-hours" style="max-width:140px"><option value="72">3 days</option><option value="168">7 days</option><option value="336">14 days</option></select><button type="submit">Set code</button></form></section>`}`;
  // Filters only hide and show, so a half-written message survives. The choice is kept while the page refreshes after each decision.
  const applyFilters = () => {
    if (!tabs.some(([k]) => k === ownerShow.show)) ownerShow.show = '';
    if (!stages.some(([k]) => k === ownerShow.stage)) ownerShow.stage = '';
    $$('[data-sec]').forEach((x) => { x.hidden = !!ownerShow.show && x.dataset.sec !== ownerShow.show; });
    $$('[data-in]').forEach((x) => { x.hidden = !!ownerShow.stage && x.dataset.in !== ownerShow.stage; });
    for (const id of ['show', 'stage']) $$(`[data-${id}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[id] === ownerShow[id])));
  };
  for (const id of ['show', 'stage']) $$(`[data-${id}]`).forEach((b) => b.onclick = () => { ownerShow[id] = b.dataset[id]; applyFilters(); });
  applyFilters();
  const act = async (path, body, msg) => { try { const d = await api(path, { method: 'POST', body }); toast(typeof msg === 'function' ? msg(d) : msg); route(); } catch (e) { toast(e.message); } };
  $$('[data-approve]').forEach((b) => b.onclick = () => act(`/api/admin/apps/${b.dataset.approve}/approve`, {}, (d) => (d.emailed ? 'Approved, and the builder has been emailed.' : 'Approved. No email was sent.')));
  // Messages to a builder: the suggested wording, edited or not. The button locks while it sends, so nobody gets it twice.
  const message = (sel, path, field, done) => $$(sel).forEach((f) => f.onsubmit = async (ev) => {
    ev.preventDefault(); const btn = f.querySelector('button'); btn.disabled = true;
    try { const d = await api(path(f), { method: 'POST', body: field(f.querySelector('textarea').value) }); toast(d.emailed ? done : `${done} The email didn't go, but they'll see it on their Account page.`); route(); }
    catch (e) { toast(e.message); btn.disabled = false; }
  });
  message('[data-ask]', (f) => `/api/admin/apps/${f.dataset.ask}/ask`, (text) => ({ text }), 'Sent.');
  message('[data-reject]', (f) => `/api/admin/apps/${f.dataset.reject}/reject`, (reason) => ({ reason, tell: true }), 'Rejected, and the builder has been told.');
  $$('[data-req-ok]').forEach((b) => b.onclick = () => act(`/api/admin/requests/${b.dataset.reqOk}/approve`, {}, 'Approved: testers can see it now.'));
  $$('[data-req-no]').forEach((b) => b.onclick = () => { if (confirm('Reject this request and return the builder\'s credits?')) act(`/api/admin/requests/${b.dataset.reqNo}/reject`, {}, 'Rejected. Credits returned.'); });
  $$('[data-rec]').forEach((b) => b.onclick = () => act(`/api/admin/recordings/${b.dataset.rec}/${b.dataset.act}`, {}, { deliver: 'Delivered.', rerecord: 'Sent back: the tester has 3 more days.', ok: 'Checked.' }[b.dataset.act]));
  // Holding an app, or warning past testers, emails people: ask first, lock the button, and say how many were told.
  const warnAct = async (b, path, msg) => {
    if (!confirm('This emails people who have tested the app, telling them not to use it for now. Carry on?')) return;
    b.disabled = true;
    try { const d = await api(path, { method: 'POST', body: {} }); toast(`${msg} ${d.warned} ${d.warned === 1 ? 'person' : 'people'} emailed${d.not_warned ? `, ${d.not_warned} not reached` : ''}.`); route(); }
    catch (e) { toast(e.message); b.disabled = false; }
  };
  $$('[data-warn-testers]').forEach((b) => b.onclick = () => warnAct(b, `/api/admin/apps/${b.dataset.warnTesters}/warn-testers`, 'Done.'));
  $$('[data-hold]').forEach((b) => b.onclick = () => warnAct(b, `/api/admin/reports/${b.dataset.hold}/hold`, 'Held. Approve or reject it under New apps.'));
  $$('[data-hold-app]').forEach((b) => b.onclick = () => warnAct(b, `/api/admin/apps/${b.dataset.holdApp}/hold`, 'Held. Approve or reject it under New apps.'));
  $$('[data-report-done]').forEach((b) => b.onclick = () => { const a = prompt('What did you do? (kept in the moderation record for 12 months)'); if (a) act(`/api/admin/reports/${b.dataset.reportDone}/resolve`, { action_taken: a }, 'Recorded.'); });
  $$('[data-appeal-act]').forEach((b) => b.onclick = () => act(`/api/admin/appeals/${b.dataset.id}/${b.dataset.appealAct}`, {}, b.dataset.appealAct === 'overturn' ? 'Credit given.' : 'Rating kept.'));
  $$('[data-member]').forEach((b) => b.onclick = () => { if (confirm(`${{ remove: 'Remove', reinstate: 'Reinstate', warn: 'Warn' }[b.dataset.act]} this member?`)) act(`/api/admin/members/${b.dataset.member}/${b.dataset.act}`, {}, 'Done. Tell them by email.'); });
  $$('[data-match]').forEach((b) => b.onclick = () => { const id = prompt('Member ID to match (from their account):'); if (id) act('/api/admin/match', { request_id: b.dataset.match, member_id: id.trim() }, 'Matched.'); });
  $$('[data-done]').forEach((b) => b.onclick = () => act(`/api/admin/items/${b.dataset.done}/done`, {}, 'Done.'));
  if (SHOW_APP_REVIEW) $('#rc').onsubmit = (ev) => { ev.preventDefault(); act('/api/admin/review-code', { email: $('#rc-email').value, code: $('#rc-code').value, hours: $('#rc-hours').value }, 'Code set.'); };
}

preview.bar();
route();
