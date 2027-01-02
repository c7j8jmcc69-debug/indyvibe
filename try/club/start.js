// New onboarding (owner, 31 Dec 2026): find the app, say what it does in one line, see the test we wrote, then make a free
// account to save it. Prototype: the "New onboarding" page on the canvas. Server: src/start.js. Loaded before app.js.
// Each step has its own address, so the browser's Back button works. What they've typed stays in this tab until it's saved.
'use strict';

const START_KEY = 'iv_start';
const started = { get: () => { try { return JSON.parse(sessionStorage.getItem(START_KEY)) || {}; } catch { return {}; } },
  set: (x) => { try { sessionStorage.setItem(START_KEY, JSON.stringify(x)); } catch { /* private browsing: a reload starts again */ } started.now = x; }, clear: () => { sessionStorage.removeItem(START_KEY); started.now = null; }, now: null };
const RECORDING_NOTICE = '<p class="note info"><strong>When you test an app, its builder gets your screen recording, your voice and your first name.</strong> Recordings can show personal things on your screen, so turn on Do Not Disturb first.</p>';
const EXAMPLE_LINES = ['Tells you which song is playing.', 'Teaches you a language in a few minutes a day.', 'Gets you leftover food from cafés for less.', 'Finds you the quickest way across the city.',
  'Turns clothes you don\'t wear into money.', 'Records your runs and shows you getting fitter.', 'Helps you calm down and sleep better.'];
const STORE_LINK = /^https:\/\/apps\.apple\.com\/\S+\/id\d+$/;
const NO_SEARCH = 'We can\'t search the App Store just now. Paste your app\'s link instead, and we\'ll take it from there.';
const EXTRA_STEPS = 3; const START_GOAL_MAX = 280;
const looksLikeLink = (q) => /^https?:\/\//i.test(q) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q);
const goodIcon = (s) => (/^https:\/\/[\w-]+\.mzstatic\.com\/image\/[\w%~.,:()\/-]+$/.test(s || '') ? s : null); // only Apple's own pictures

// The App Store search runs from this browser (owner, 31 Dec 2026): Apple refuses most searches from Cloudflare, whose
// addresses are shared. So Apple sees their IP address, as the privacy policy says. site/find.js does the same on our website.
// Only the App Store: Google Play has no search we may use (DECISIONS.md, 31 Dec 2026). Apple's genres, as our categories.
const GENRES = { Productivity: 'Productivity', Business: 'Productivity', Finance: 'Finance', 'Health & Fitness': 'Health & Fitness', Medical: 'Health & Fitness', Lifestyle: 'Lifestyle',
  'Food & Drink': 'Lifestyle', Travel: 'Lifestyle', Shopping: 'Lifestyle', Education: 'Education', Games: 'Games', Utilities: 'Utilities', Weather: 'Utilities', 'Social Networking': 'Social', 'Developer Tools': 'Developer tools' };
async function searchStore(q) {
  for (const country of ['gb', 'us']) {
    const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=software&country=${country}&limit=3`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`search ${r.status}`);
    const apps = ((await r.json()).results || []).map((a) => ({ name: String(a.trackName || '').slice(0, 80), maker: String(a.artistName || '').slice(0, 80), link: String(a.trackViewUrl || '').split('?')[0], genre: a.primaryGenreName, paid: a.price > 0, icon: a.artworkUrl60 })).filter((a) => a.name && STORE_LINK.test(a.link));
    if (apps.length) return apps;
  }
  return [];
}

// What kind of thing a link opens. Websites and prototypes could be for a phone or a laptop, so we ask.
function linkKind(link) {
  let u; try { u = new URL(withHttps(link)); } catch { return ''; }
  return /^(testflight|apps)\.apple\.com$/.test(u.hostname) ? 'ios' : u.hostname === 'play.google.com' ? 'android' : '';
}
const isProtoLink = (link) => /^https:\/\/((www\.|embed\.)?figma\.com\/proto\/|(www\.)?marvelapp\.com\/|cloud\.protopie\.io\/p\/|xd\.adobe\.com\/view\/|[\w-]+\.axshare\.com\/|preview\.uxpin\.com\/|design\.penpot\.app\/)/.test(link);
const kindLabel = (a) => (a.platform === 'ios' ? (/^https:\/\/apps\.apple\.com/.test(a.link) ? 'iPhone app, from the App Store' : 'iPhone app') : a.platform === 'android' ? 'Android app'
  : `${isProtoLink(a.link) ? 'Prototype' : 'Website'}, on a ${a.any_device ? 'phone or laptop' : a.platform === 'web_mobile' ? 'phone' : 'laptop'}${a.language ? `, in ${LANGS[a.language]}` : ''}`);

// ---------- a website's language and sign-in (owner, 2 Jan 2027) ----------
// We look at the page (src/look.js) and fill in its name, language and whether people sign in, so nobody has to be asked (owner,
// 2 Jan 2027). Used here and on the members' "Add an app" form. It's help, not a gate. x keeps what we found and what they changed.
const LANGS = { ar: 'Arabic', zh: 'Chinese', cs: 'Czech', da: 'Danish', nl: 'Dutch', fi: 'Finnish', fr: 'French', de: 'German', el: 'Greek', he: 'Hebrew', hi: 'Hindi', it: 'Italian', ja: 'Japanese', ko: 'Korean', no: 'Norwegian', pl: 'Polish', pt: 'Portuguese', ro: 'Romanian', ru: 'Russian', es: 'Spanish', sv: 'Swedish', th: 'Thai', tr: 'Turkish', xx: 'another language' }; // as in src/rules.js
const FULL_LINK = /^https:\/\/[^\s./]+(\.[^\s./]+)*\.[^\s./]{2,}(\/\S*)?$/i;
const webLink = (v) => { const l = withHttps(v).replace(/^http:/i, 'https:'); return FULL_LINK.test(l) && !linkKind(l) && !isProtoLink(l) ? l : ''; };
const lookAt = (url) => api('/api/start/look', { method: 'POST', body: { link: url } }).catch(() => ({ name: '', language: null, sign_in: 'ask' }));
// With an English version, testers are asked to switch to it, so the app isn't labelled as being in another language.
const keepLook = (x, url, d) => { const lang = Object.hasOwn(LANGS, d.language || '') ? d.language : ''; const other = lang && d.english ? LANGS[lang] : '';
  return Object.assign(x, { link: url, lang: other ? '' : lang, found: other ? '' : lang, other, sign: d.sign_in, note: other ? `It may open in ${other}. If it does, switch it to English first.` : '' }); };
const lookAnswers = (x, link) => (x?.link !== link ? {} : { ...(x.lang ? { language: x.lang } : {}), ...(x.note?.trim() ? { entry_note: x.note.trim() } : {}) });
const NOTE_HINT = 'Give a test login, never a real one, or another way in, such as "Continue as a guest". Leave it empty if they can sign up with made-up details. Only people who take your test see this.';
const noteProblem = (v) => (/https?:|www\./i.test(v) ? 'Leave links out of this. Testers open your app from its own link.' : /\b(your|real|own)\s+(password|card|bank|address|phone number)/i.test(v) ? 'Give testers a test login, never anyone\'s real details.' : '');
const WHERE = [['any', 'Phone or laptop'], ['web_mobile', 'Phone only'], ['web_desktop', 'Laptop only']];
function wireLook({ box, link, name, x, askNote = false, save = () => {} }) {
  let busy = null; let busyFor = '';
  const draw = () => {
    if (x.link !== webLink(link.value)) { box.innerHTML = ''; return; }
    box.innerHTML = (x.found ? `<div class="field"><label for="look-lang">What language will testers see?</label><select id="look-lang" aria-describedby="look-lang-h"><option value="">English</option>${Object.entries(LANGS).map(([v, l]) => `<option value="${v}" ${v === x.lang ? 'selected' : ''}>${v === 'xx' ? 'Another language' : l}</option>`).join('')}</select><p class="hint" id="look-lang-h">We found this on your website. We'll tell testers, and show them how to translate it.</p></div>` : '')
      + (askNote && (x.sign === 'yes' || x.other) ? `<div class="field"><label for="look-note">${x.sign === 'yes' ? 'It looks like people have to sign in. How do testers get in?' : 'Help testers get started (optional)'}</label><textarea id="look-note" rows="2" maxlength="300" autocapitalize="off" spellcheck="false" aria-describedby="look-note-h">${esc(x.note || '')}</textarea><p class="hint" id="look-note-h">${NOTE_HINT}</p></div>` : '');
    const lang = $('#look-lang', box); if (lang) lang.onchange = () => { x.lang = lang.value; save(); };
    const note = $('#look-note', box); if (note) note.oninput = () => { x.note = note.value; save(); };
  };
  const run = (url) => {
    busyFor = url; box.innerHTML = '<p class="muted">Having a look at your website…</p>';
    busy = lookAt(url).then((d) => {
      if (busyFor !== url) return; busy = null; busyFor = ''; keepLook(x, url, d);
      if (!box.isConnected) return;
      if (d.name && (!name.value.trim() || name.value === x.named)) { name.value = x.named = d.name; name.dispatchEvent(new Event('input', { bubbles: true })); }
      save(); draw();
    });
    return busy;
  };
  const check = () => { const url = webLink(link.value); if (!url || x.link === url) { busyFor = ''; busy = null; draw(); return null; } return busyFor === url ? busy : run(url); };
  link.addEventListener('change', check); link.addEventListener('input', () => { if (box.innerHTML && webLink(link.value) !== (busyFor || x.link)) box.innerHTML = ''; });
  check();
  // Before the form goes: waits for the look, so a name we find counts. True if their note needs changing.
  return { settle: async () => { await check(); const n = $('#look-note', box); const bad = n && noteProblem(n.value); if (bad) fieldError(n, bad); return !!bad; } };
}

// The test as testers will get it, from what they've got so far.
const startGoal = (s) => (s.task ?? s.ideas?.[s.idea || 0] ?? '').trim();
const startSteps = (s) => (s.steps || []).map((x) => x.trim()).filter(Boolean);
const startCategory = (s) => s.cat || s.app?.category || s.guess || '';
const tooManySteps = (n) => (n < 2 ? '' : `<p class="note"><strong>That's a lot for one test.</strong> ${n === 2 ? 'Five' : 'Six'} steps rarely fit in 15 minutes, so testers may rush or stop early. Keep the ones you most want to see.${n >= EXTRA_STEPS ? ' You can\'t add any more.' : ''}</p>`);
function startPayload(s) {
  const goal = startGoal(s); const login = (s.login || '').trim();
  return { name: s.app.name, platform: s.app.platform, prototype: isProtoLink(s.app.link), category: startCategory(s), link: s.app.link, tagline: (s.line || '').trim(),
    goal: login ? `${goal}${/[.!?]$/.test(goal) ? '' : '.'} If you need to sign in, use ${login}` : goal, steps: startSteps(s), price: (s.price || '').trim(), listed: s.listed !== false, ...(openCats ? { hide_same: !!s.same } : {}), ...(siteOn ? { on_site: !s.offSite && !s.same } : {}),
    ...(s.app.any_device ? { any_device: true } : {}), ...(s.app.language ? { language: s.app.language } : {}), ...(s.app.platform.startsWith('web_') && s.entry?.trim() ? { entry_note: s.entry.trim() } : {}) };
}

async function viewStart(m, params) {
  const i = await info;
  if (!i.start) { location.replace('#/join'); return; }
  // Members can use it too: they skip the account step. A plain fetch, because api() sends visitors to the sign-in page.
  if (!state.me && (await fetch('/api/me', { credentials: 'same-origin' }).catch(() => ({ ok: false }))).ok) await refreshMe().catch(() => {});
  const inside = !!state.me; if (!inside) $('#top').hidden = true;
  if (inside && isFree()) { const has = (await api('/api/apps')).apps.find((a) => a.status !== 'rejected'); if (has) { oneAppOnly(has); return; } }
  const s = started.now || started.get(); started.now = s; const save = () => started.set(s);
  const step = m[1] || 'find'; const go = (x) => { save(); location.hash = `#/start${x === 'find' ? '' : `/${x}`}`; };
  const at = { find: 1, add: 1, what: 2, test: 3, join: 4 }[step];
  const page = (html) => { main.innerHTML = `<div class="start">${inside ? '' : '<p class="start-brand"><img src="favicon.svg" alt="" width="28" height="28"> Indy Vibe</p>'}
    <div class="start-steps"><span class="small muted"><strong>Step ${at} of ${inside ? 3 : 4}</strong></span><div class="task-dots" aria-hidden="true">${(inside ? [1, 2, 3] : [1, 2, 3, 4]).map((k) => `<i class="${k <= at ? 'on' : ''}"></i>`).join('')}</div></div>${html}</div>`; };
  const setApp = (app) => { // a different app starts a new test
    if (s.app?.link !== app.link) for (const k of ['line', 'entry']) delete s[k]; // a new name keeps their line
    if (s.app?.name !== app.name || s.app?.link !== app.link) for (const k of ['ideas', 'idea', 'task', 'plain', 'guess', 'steps', 'price', 'cat', 'login', 'lineFor']) delete s[k];
    s.app = app; delete s.note; };
  const pick = (a) => {
    if (a.paid) { s.name = a.name; s.link = ''; s.note = `${a.name} costs money to download, and testers never pay. Paste a TestFlight link instead.`; go('add'); return; }
    setApp({ name: a.name, link: a.link, platform: 'ios', category: GENRES[a.genre] || '', icon: goodIcon(a.icon) }); s.manual = false;
    go('what');
  };
  // A web address is all we need: we read the rest from the page. Only asks for a name if the page doesn't give one.
  const addSite = async (q) => {
    const url = webLink(q); s.link = q; s.name = ''; delete s.note; delete s.q;
    if (!url) { go('add'); return; }
    page('<section class="card start-wait" role="status"><img class="mascot" src="indy-sniffing.webp" width="480" height="341" alt=""><h1>Having a look at your website…</h1><p class="muted">This takes a few seconds.</p></section>');
    const wait = $('.start-wait'); const d = await lookAt(url); if (!wait.isConnected) return;
    s.link = url; keepLook(s.look = {}, url, d); delete s.where;
    if (!d.name) { s.note = 'We couldn\'t find your app\'s name on its website, so please add it.'; go('add'); return; }
    s.name = s.look.named = d.name; setApp({ name: d.name, link: url, platform: 'web_mobile', any_device: true, category: '', icon: null, ...lookAnswers(s.look, url) }); s.entry = s.look.note; s.manual = false;
    go('what');
  };
  // Arriving from our website, with the app already chosen or its name typed.
  if (step === 'find' && [...params.keys()].length) {
    const q = (params.get('q') || '').trim().slice(0, 200); const link = params.get('link') || '';
    history.replaceState(null, '', '#/start');
    if (STORE_LINK.test(link) && params.get('name')) { pick({ name: params.get('name').slice(0, 80), link, genre: params.get('genre'), icon: params.get('icon'), paid: params.get('paid') === '1' }); return; }
    if (params.get('add') || looksLikeLink(q)) { if (looksLikeLink(q)) { await addSite(q); return; } s.name = q; s.link = ''; if (params.get('down')) s.note = NO_SEARCH; else delete s.note; go('add'); return; }
    s.q = q;
  }
  // Someone opening a later step without the earlier ones starts at the first one they're missing.
  if (step !== 'find' && step !== 'add' && !s.app) { location.replace('#/start'); return; }
  if (['test', 'join'].includes(step) && !s.ideas) { location.replace('#/start/what'); return; }
  if (step === 'join' && (inside || !startCategory(s))) { location.replace('#/start/test'); return; }
  window.scrollTo(0, 0);
  await { find: startFind, add: startAdd, what: startWhat, test: startTest, join: startJoin }[step]({ s, save, go, page, pick, addSite, setApp, inside, key: i.bot_key });
}

function startFind({ s, save, go, page, pick, addSite, inside }) {
  page(`<h1>Which app do you want tested?</h1>
    <form id="s-find" novalidate><label for="s-q">App name or web address</label><div class="start-search"><input id="s-q" maxlength="200" value="${esc(s.q || (s.app?.platform.startsWith('web_') ? s.app.link : ''))}" autocomplete="off" spellcheck="false"><button type="submit">Find it</button></div></form>
    <div id="s-found" role="status"></div>
    <div class="row"><span>Android app, or not there?</span><button type="button" class="secondary" id="s-add">Add it yourself</button></div>
    ${inside ? '' : '<p class="small muted">Already a member? <a href="#/signin">Sign in</a>. Just here to test? <a href="#/join">Join free</a>.</p>'}`);
  const box = $('#s-found');
  const find = async () => {
    const q = $('#s-q').value.trim(); if (!q) { fieldError($('#s-q'), 'Type your app\'s name or web address first.'); return; }
    if (looksLikeLink(q)) { addSite(q); return; }
    s.q = q; save(); box.innerHTML = '<p class="muted">Searching the App Store…</p>';
    let apps = null; try { apps = await searchStore(q); } catch { /* offline, or a blocker stopped it: they add it themselves */ }
    if (!box.isConnected || s.q !== q) return;
    if (!apps) { s.name = q; s.q = ''; s.link = ''; /* no q, or "Back to search" would search again and land here */ s.note = NO_SEARCH; go('add'); return; }
    box.innerHTML = apps.length ? `<h2 class="start-h">Is it one of these?</h2><ul class="start-found">${apps.map((a, k) => `<li><button type="button" data-pick="${k}">${appIcon({ ...a, icon: goodIcon(a.icon) })}<span class="grow"><strong>${esc(a.name)}</strong><br><span class="small muted">${esc(a.maker)}</span></span><span class="small muted">App Store</span></button></li>`).join('')}</ul>`
      : `<p class="note">We couldn't find "${esc(q)}" in the App Store. You can add it yourself.</p>`;
    $$('[data-pick]', box).forEach((b) => b.onclick = () => pick(apps[b.dataset.pick]));
  };
  $('#s-find').onsubmit = (ev) => { ev.preventDefault(); find(); };
  $('#s-add').onclick = () => { const q = $('#s-q').value.trim(); if (looksLikeLink(q)) { addSite(q); return; } if (q) { s.name = q; s.link = ''; } delete s.note; go('add'); };
  if (s.q) find();
}

function startAdd({ s, save, go, page, setApp }) {
  page(`<h1>${webLink(s.link || '') ? 'Add your website' : 'Add it yourself'}</h1>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
    <form id="s-manual" novalidate><section class="card">
      <div class="field"><label for="s-link">Link</label><input id="s-link" maxlength="500" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="yourapp.com" value="${esc(s.link || '')}" aria-describedby="s-link-h"><p class="hint" id="s-link-h">Its App Store, Google Play or TestFlight page, your web app or a prototype. It needs to be something people can use, not a portfolio or blog.</p></div>
      <div class="field"><label for="s-name">App name</label><input id="s-name" maxlength="80" autocomplete="off" value="${esc(s.name || '')}"></div>
      <p id="s-kind" role="status"></p>
      <div class="pick" id="s-where" role="group" aria-labelledby="s-where-h"><strong id="s-where-h">Where should people try it?</strong><div class="row">${WHERE.map(([v, l]) => `<button type="button" class="secondary" data-where="${v}" aria-pressed="${(s.where || 'any') === v}">${l}</button>`).join('')}</div><p class="hint">"Phone or laptop" gets you more testers: they use whichever they have.</p></div>
      <div id="s-look" class="start-look" aria-live="polite"></div></section>
      <div class="row start-go"><button type="submit">Add this app</button><button type="button" class="link" id="s-back">Back to search</button></div></form>`);
  const kind = () => { const k = linkKind($('#s-link').value.trim()); $('#s-kind').innerHTML = k ? `We'll test it as an <strong>${k === 'ios' ? 'iPhone app' : 'Android app'}</strong>.` : ''; $('#s-kind').hidden = !k; $('#s-where').hidden = !!k; return k; };
  $('#s-link').oninput = () => { s.link = $('#s-link').value; kind(); }; $('#s-name').oninput = () => { s.name = $('#s-name').value; }; kind();
  $$('[data-where]').forEach((b) => b.onclick = () => { s.where = b.dataset.where; $$('[data-where]').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  $('#s-back').onclick = () => go('find');
  const look = wireLook({ box: $('#s-look'), link: $('#s-link'), name: $('#s-name'), x: s.look ||= {}, save });
  $('#s-manual').onsubmit = async (ev) => {
    ev.preventDefault(); const b = $('#s-manual [type=submit]'); if (b.disabled) return;
    b.disabled = true; await look.settle(); if (!b.isConnected) return; b.disabled = false;
    const name = $('#s-name').value.trim(); const link = withHttps($('#s-link').value).replace(/^http:/i, 'https:');
    [$('#s-name'), $('#s-link')].forEach(clearError);
    if (!FULL_LINK.test(link)) fieldError($('#s-link'), 'Add a link to your app, such as yourapp.com.');
    if (!name) fieldError($('#s-name'), 'Give your app a name.');
    if ($('.err')) return;
    const where = s.where || 'any'; const store = kind();
    setApp({ name, link, platform: store || (where === 'any' ? 'web_mobile' : where), category: '', icon: null, ...(!store && where === 'any' ? { any_device: true } : {}), ...lookAnswers(s.look, link) }); if (!store && s.entry === undefined && s.look.link === link) s.entry = s.look.note; s.manual = true; go('what');
  };
  if (s.linkErr) { fieldError($('#s-link'), s.linkErr); delete s.linkErr; }
}

function startWhat({ s, save, go, page, inside, key }) {
  const card = (t) => `<li class="t${t % 3}">${esc(EXAMPLE_LINES[t])}</li>`;
  page(`<section class="card start-app">${appIcon(s.app)}<div class="grow"><strong>${esc(s.app.name)}</strong><br><span class="small muted">${esc(kindLabel(s.app))}</span></div><button type="button" class="link" id="s-change" aria-label="Change app">Change</button></section>
    <h1>What does it do for people?</h1>
    <form id="s-what" novalidate><div class="field"><label for="s-line">One line is enough. Say it like you'd tell a friend.</label><textarea id="s-line" rows="2" maxlength="120">${esc(s.line || '')}</textarea></div>
      <section aria-labelledby="s-eg-h"><h2 class="start-h" id="s-eg-h">Examples of a good line</h2><div class="start-eg" tabindex="0" role="group" aria-label="Example lines"><div class="run"><ul>${EXAMPLE_LINES.map((_, k) => card(k)).join('')}</ul><ul aria-hidden="true">${EXAMPLE_LINES.map((_, k) => card(k)).join('')}</ul></div></div></section>
      <div class="row start-go"><button type="submit">Write my test</button><button type="button" class="link" id="s-back">Back</button></div></form>`);
  const pass = botCheck($('#s-what'), 'start', inside ? null : key, true);
  if (!inside && key) $('#s-what').insertAdjacentHTML('beforeend', '<p class="small muted">Our AI writes the test, and Cloudflare checks that you\'re a person, not a bot. <a href="../privacy.html#bot-check">How it works</a></p>');
  $('#s-change').onclick = () => go(s.app.platform.startsWith('web_') ? 'add' : 'find'); $('#s-back').onclick = () => go(s.manual ? 'add' : 'find');
  $('#s-line').oninput = () => { s.line = $('#s-line').value; save(); };
  $('#s-what').onsubmit = async (ev) => {
    ev.preventDefault(); const b = $('#s-what [type=submit]'); if (b.disabled) return;
    const line = $('#s-line').value.replace(/\s+/g, ' ').trim(); if (!line) { fieldError($('#s-line'), 'Write one line first. It doesn\'t have to be perfect.'); return; }
    s.line = line; if (s.ideas && s.lineFor === line) { go('test'); return; } // nothing's changed, so the test is still right
    b.disabled = true; let moved = false; const here = location.hash;
    try {
      const bot = await pass(); if (location.hash !== here) return;
      page('<section class="card start-wait" role="status"><img class="mascot" src="indy-sniffing.webp" width="480" height="341" alt=""><h1>Writing your test…</h1><p class="muted">This takes a few seconds.</p></section>'); moved = true;
      const d = await api('/api/start/draft', { method: 'POST', body: { name: s.app.name, link: s.app.link, platform: s.app.platform, line, bot } });
      Object.assign(s, { ideas: d.ideas, idea: 0, plain: !!d.plain, guess: d.category || '', lineFor: line }); delete s.task; save();
      if (location.hash === here) go('test');
    } catch (e) {
      save(); if (location.hash !== here) return;
      if (e.code === 'bad_app') { Object.assign(s, { name: s.app.name, link: s.app.link, linkErr: e.message }); go('add'); return; }
      if (moved) { startWhat({ s, save, go, page, inside, key }); }
      if ($('#s-what [type=submit]')) $('#s-what [type=submit]').disabled = false;
      fieldError($('#s-line'), e.message);
    }
  };
}

function startTest(ctx, editing = false, focus = '') {
  const { s, save, go, page, inside, key } = ctx; s.steps ||= []; const name = s.app.name; const goal = startGoal(s);
  const script = freeScript(name, goal, [], s.price || ''); const n = s.steps.length; const cat = startCategory(s);
  const li = (num, title, html, cls = '') => `<li class="${cls}"><span class="num${num ? '' : ' none'}" aria-hidden="true">${num || ''}</span><div>${title ? `<span class="small muted"><strong>${title}</strong></span>` : ''}${html}</div></li>`;
  page(`<div><h1>Here's your first test</h1><p>We wrote it for you. Someone who's never seen ${esc(name)} will follow this script, saying what they think out loud. You get the video.</p>${s.app.language ? `<p class="note start-lang"><span class="grow">Your website opens in ${LANGS[s.app.language]}. We'll tell testers before they start, and show them how to translate it.</span><button type="button" class="link" id="s-lang" aria-label="Change the language">Change</button></p>` : s.look?.other && s.look.link === s.app.link && s.entry === s.look.note ? `<p class="note start-lang">Your website opens in ${s.look.other} and has an English version, so we've added a note asking testers to switch. It's near the end of this page.</p>` : ''}</div>
    <section class="card start-script" aria-labelledby="s-script"><div class="row spread"><h2 id="s-script">The whole script</h2><button type="button" class="secondary" id="preview-test">Preview the test</button></div><ol>
      ${li('', 'To set the scene', `<p>${esc(script.intro)}</p>`)}${li(1, 'First look', `<p>${esc(script.tasks[0].goal)}</p>`)}${li(2, 'Their last time', `<p>${esc(script.tasks[1].goal)}</p>`)}
      ${li(3, '', `<span class="small"><strong>${s.plain && s.task == null ? 'The main job' : 'The main job, written for your app'}</strong></span>${editing ? `<form id="s-edit" class="stack" novalidate><textarea id="s-goal" rows="3" maxlength="${START_GOAL_MAX}" aria-label="The main job" aria-describedby="s-goal-h">${esc(goal)}</textarea>
          <p class="hint" id="s-goal-h">Say the goal, not the buttons to press.</p><div id="s-goal-check" aria-live="polite"></div><div><button type="submit" class="secondary">Done</button></div></form>`
    : `<p class="start-goal">${esc(goal)}</p>${s.plain && s.task == null ? '<p class="small">This one would suit any app. For a more useful test, change the words to name one thing people do in yours.</p>' : ''}
          <div class="row">${s.ideas.length > 1 ? '<button type="button" class="secondary" id="s-another">Try another idea</button>' : ''}<button type="button" class="link" id="s-change-words">Change the words</button></div>`}
        <span class="small muted">Then they rate how easy it was, from 1 to 5.</span>`, 'main')}
      ${s.steps.map((t, k) => li(k + 4, '', `<div class="row spread"><label class="small" for="s-step${k}">Step ${k + 4}, added by you</label><button type="button" class="link" data-rm="${k}" aria-label="Remove step ${k + 4}">Remove</button></div>
        <textarea id="s-step${k}" data-step="${k}" rows="2" maxlength="400" placeholder="What should they try next?" aria-describedby="s-step${k}-h">${esc(t)}</textarea><p class="hint" id="s-step${k}-h">Say the goal, not the buttons to press. They rate how easy this was too.</p>`, 'added')).join('')}
      ${li('', '', `<div class="row">${n < EXTRA_STEPS ? '<button type="button" class="secondary" id="s-more">Add a step</button>' : ''}${n < 2 ? `<span class="small muted">${n ? 'You can add 2 more.' : 'Optional. This test is ready to use as it is.'}</span>` : ''}</div><div role="status">${tooManySteps(n)}</div>`)}
      ${li('', 'Last question, out loud', `<p>${esc(script.final_question)}</p>`)}
      ${li('', 'After recording, they type answers to these', `<p>${esc(COST_QUESTION)}</p><p id="s-pay" ${script.value_question ? '' : 'hidden'}>${esc(script.value_question)}</p>`)}</ol></section>
    <form id="s-use" novalidate><section class="card">
      <div class="field"><label for="s-price">Your price (optional)</label><input id="s-price" class="short" maxlength="40" autocomplete="off" placeholder="£4.99 a month" value="${esc(s.price || '')}" aria-describedby="s-price-h"><p class="hint" id="s-price-h">Testers say what they'd expect to pay first, then whether they'd pay this. No price yet? Leave it empty.</p></div>
      <div class="field"><label for="s-cat">Category</label><select id="s-cat" aria-describedby="s-cat-h">${cat ? '' : '<option value="" selected disabled>Choose a category</option>'}${CATEGORIES.map((c) => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <p class="hint" id="s-cat-h">${s.cat ? '' : cat ? 'We picked this for you. ' : 'We couldn\'t tell from your line, so please choose one. '}${openCats ? '' : 'People who build in the same category never test your app.'}</p>${openCats ? sameField('s', !!s.same) : ''}</div>
      ${listedField('s', s.listed !== false)}${siteField('s', !!s.offSite, !!s.same)}
      ${s.app.platform.startsWith('web_') ? `<details ${s.entry || s.look?.sign === 'yes' ? 'open' : ''}><summary><strong>Help testers get started (optional)</strong></summary><div class="field"><label for="s-entry">${s.look?.sign === 'yes' ? 'It looks like people have to sign in. How do testers get in?' : 'Is there anything they need to get in?'}</label><textarea id="s-entry" rows="2" maxlength="300" autocapitalize="off" spellcheck="false" aria-describedby="s-entry-h">${esc(s.entry || '')}</textarea><p class="hint" id="s-entry-h">${NOTE_HINT}</p></div></details>` : `<details ${s.login ? 'open' : ''}><summary><strong>Does it need a login?</strong></summary><div class="field"><label for="s-login">A test login, never a real one</label><input id="s-login" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="test@example.com / a made-up password" value="${esc(s.login || '')}"><p class="hint">Testers see it with the main job.</p></div></details>`}</section>
      <div id="s-warn" aria-live="polite"></div>
      <div class="row start-go"><button type="submit">Use this test</button><button type="button" class="link" id="s-back">Back</button></div></form>`);
  autoGrow(main);
  const again = (e, f) => { save(); const y = window.scrollY; startTest(ctx, e, f); window.scrollTo(0, y); if (f && $(f)) $(f).focus(); };
  const warn = () => { const w = scriptWarningsLocal({ intro: '', tasks: [startGoal(s), ...startSteps(s)].map((g) => ({ goal: g })), value_question: '' });
    $('#s-warn').innerHTML = w.length ? `<div class="note small"><strong>Check before you use it:</strong><ul>${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''; };
  warn();
  if ($('#s-another')) $('#s-another').onclick = () => { s.idea = ((s.idea || 0) + 1) % s.ideas.length; delete s.task; again(false, '#s-another'); };
  if ($('#s-change-words')) $('#s-change-words').onclick = () => again(true, '#s-goal');
  $$('[data-step]').forEach((t) => t.oninput = () => { s.steps[t.dataset.step] = t.value; save(); warn(); });
  $$('[data-rm]').forEach((b) => b.onclick = () => { s.steps.splice(Number(b.dataset.rm), 1); again(editing, '#s-more'); });
  if ($('#s-more')) $('#s-more').onclick = () => { s.steps.push(''); again(editing, `#s-step${s.steps.length - 1}`); };
  $('#s-price').oninput = () => { s.price = $('#s-price').value; save(); const q = freeScript(name, goal, [], s.price).value_question; $('#s-pay').textContent = q; $('#s-pay').hidden = !q; };
  $('#s-cat').onchange = () => { s.cat = $('#s-cat').value; save(); $('#s-cat-h').textContent = openCats ? '' : 'People who build in the same category never test your app.'; };
  if ($('#s-same')) $('#s-same').onchange = () => { s.same = $('#s-same').checked; save(); };
  wireSite('s', (off) => { s.offSite = off; save(); });
  $('#s-listed').onchange = () => { s.listed = $('#s-listed').checked; save(); };
  if ($('#s-lang')) $('#s-lang').onclick = () => go('add');
  if ($('#s-entry')) $('#s-entry').oninput = () => { s.entry = $('#s-entry').value; save(); };
  if ($('#s-login')) $('#s-login').oninput = () => { s.login = $('#s-login').value; save(); };
  // Screen by screen, as testers get it: with the added steps, the price and any test login as they stand now.
  $('#preview-test').onclick = () => previewTest({ name, about: `${kindLabel(s.app)} · about 15 minutes`, link: s.app.link, note: startPayload(s).entry_note, script: freeScript(name, startPayload(s).goal, startSteps(s), s.price || '') });
  $('#s-back').onclick = () => go('what');
  if (editing) {
    const input = $('#s-goal'); const pass = botCheck($('#s-edit'), 'start', inside ? null : key, true); const settled = new Set([goal]);
    input.oninput = () => { s.task = input.value; if (!s.task.trim()) delete s.task; save(); warn(); };
    // Told at once if it's too vague, with a clearer one to use. It never stops them.
    $('#s-edit').onsubmit = async (ev) => {
      ev.preventDefault(); const b = $('#s-edit [type=submit]'); if (b.disabled) return; const mine = input.value.trim();
      if (!mine) { delete s.task; again(false, '#s-change-words'); return; }
      if (!settled.has(mine)) {
        b.disabled = true; b.textContent = 'Checking…';
        const d = await pass().then((bot) => api('/api/start/check-task', { method: 'POST', body: { name, category: cat, tagline: s.line, link: s.app.link, goal: mine, bot } })).catch(() => ({ ok: true }));
        if (!input.isConnected) return;
        b.disabled = false; b.textContent = 'Done';
        if (!d.ok) { taskAdvice($('#s-goal-check'), input, d, { button: 'Done', examples: false, keep: 'Keep mine', later: 'You can keep yours, but a clear task gets you a more useful test.', settle: (v) => settled.add(v.trim()), send: () => $('#s-edit').requestSubmit() }); return; }
      }
      again(false, '#s-change-words');
    };
  }
  $('#s-use').onsubmit = async (ev) => {
    ev.preventDefault(); if (!startCategory(s)) { fieldError($('#s-cat'), openCats ? 'Choose a category.' : 'Choose a category: it decides who tests your app.'); return; }
    const bad = $('#s-entry') && noteProblem($('#s-entry').value); if (bad) { fieldError($('#s-entry'), bad); return; }
    s.steps = startSteps(s); save(); if (!inside) { go('join'); return; }
    const b = $('#s-use [type=submit]'); b.disabled = true; await startFinish(s).catch((e) => formError($('#s-use'), e.message)); b.disabled = false;
  };
  if (focus && $(focus)) $(focus).focus();
}

function startJoin({ s, go, page, key }) {
  const name = s.app.name;
  page(`<div id="s-joining" class="start-sec"><div><h1>Where should we send your video?</h1><p>You'll be a free member, and we'll save ${esc(name)} and its test.</p></div>
    <form id="j" novalidate><section class="card">
      <div class="field"><label for="j-name">First name</label><input id="j-name" maxlength="40" autocomplete="given-name"></div>
      <div class="field"><label for="j-email">Email</label><input id="j-email" type="email" autocomplete="email"></div>
      <div class="field"><label for="j-country">Where do you live?</label><select id="j-country"><option value="" selected disabled>Choose</option>${JOIN_COUNTRIES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
        <p class="note small" id="j-qc" role="status" hidden>Sorry, we can't offer membership in Quebec yet. We haven't saved your details.</p></div>
      <label class="check"><input type="checkbox" id="j-ok"> <span>I'm 18 or over, and I agree to the <a href="../terms.html">terms</a>. The <a href="../privacy.html">privacy policy</a> says how we use your details.</span></label><p class="err" id="j-terms-err" role="alert" hidden>Tick the box to accept the terms.</p>
      <label class="check"><input type="checkbox" id="j-tips"> <span>Don't email me about getting more tests.</span></label></section>
      <div class="row start-go"><button type="submit" id="j-go">Email me a code</button><button type="button" class="link" id="s-back">Back</button></div></form>
    <p class="small muted">No card needed. Nothing starts charging later. We're based in the UK and use services in the EU and US.</p></div>
    <form id="jc" class="card start-wait" hidden novalidate><img class="mascot" src="indy-envelope.webp" width="400" height="341" alt=""><h1>Check your email</h1><p>We've sent a 6-digit code to <strong id="j-to"></strong>. It works for 15 minutes.</p>
      <div class="field"><label for="j-code">Code</label><input id="j-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><p class="hint" id="j-dev"></p></div>
      <button type="submit">Save my app</button><button type="button" class="link" id="j-back">Change my details</button>${againHtml}</form>`);
  let email = ''; const pass = botCheck($('#j'), 'join', key, true); const qc = () => $('#j-country').value === 'QC';
  const termsErr = (on) => { $('#j-terms-err').hidden = !on; for (const [k, v] of [['aria-invalid', 'true'], ['aria-describedby', 'j-terms-err']]) if (on) $('#j-ok').setAttribute(k, v); else $('#j-ok').removeAttribute(k); };
  $('#j-ok').onchange = () => termsErr(false);
  $('#s-back').onclick = () => go('test');
  $('#j-country').onchange = () => { $('#j-qc').hidden = !qc(); $('#j-go').disabled = qc(); };
  $('#j').onsubmit = async (ev) => {
    ev.preventDefault(); email = $('#j-email').value.trim(); ['j-name', 'j-email', 'j-country', 'j-ok'].forEach((id) => clearError($(`#${id}`)));
    const missing = [!$('#j-name').value.trim() && ['j-name', 'Add your first name.'], !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && ['j-email', 'Add your email address.'], !$('#j-country').value && ['j-country', 'Choose where you live.']].filter(Boolean);
    if (missing.length) { termsErr(!$('#j-ok').checked); missing.reverse().forEach(([id, msg], k) => fieldError($(`#${id}`), msg, k === missing.length - 1)); return; }
    if (!$('#j-ok').checked) { termsErr(true); $('#j-ok').focus(); return; }
    const signup = { first_name: $('#j-name').value, devices: [], country: $('#j-country').value, agree: true, tips: !$('#j-tips').checked, app: startPayload(s) };
    const send = async () => {
      const d = await api('/api/auth/start', { method: 'POST', body: { email, signup, bot: await pass() } });
      $('#s-joining').hidden = true; $('#jc').hidden = false; $('#j-to').textContent = email; if (d.dev_code) $('#j-dev').textContent = `Development only: ${d.dev_code}`; $('#j-code').focus();
    };
    $('#j-go').disabled = true;
    try { await send(); offerAgain($('#jc'), send); } catch (e) { if (['email_failed', 'bad_email'].includes(e.code)) fieldError($('#j-email'), e.message); else formError($('#j'), e.message); }
    if ($('#j-go')) $('#j-go').disabled = qc();
  };
  $('#jc').onsubmit = async (ev) => {
    ev.preventDefault(); const b = $('#jc [type=submit]'); if (b.disabled) return; b.disabled = true;
    try { await api('/api/auth/verify', { method: 'POST', body: { email, code: $('#j-code').value, kind: 'web' } }); await refreshMe(); await startFinish(s); }
    catch (e) { if ($('#j-code') && ['bad_code', 'code_expired'].includes(e.code)) fieldError($('#j-code'), e.message); else if ($('#jc')) formError($('#jc'), e.message); else toast(e.message); }
    if (b.isConnected) b.disabled = false;
  };
  $('#j-back').onclick = () => { $('#s-joining').hidden = false; $('#jc').hidden = true; };
}

function oneAppOnly(has, name) {
  started.clear();
  main.innerHTML = `<div class="start"><section class="card stack"><h1>You already have an app here</h1><p>Free membership includes one app, and yours is ${esc(has?.name || 'already added')}.${name ? ` We haven't added ${esc(name)}.` : ''}</p><div><a class="btn" href="#/build">Go to your apps</a></div></section></div>`;
}
// Signed in. A new account's app is already there: it came with the sign-up. Someone who was a member before adds theirs now.
async function startFinish(s) {
  const p = startPayload(s); const { apps } = await api('/api/apps'); let app = apps.find((a) => a.link === p.link && a.name === p.name && a.status !== 'rejected');
  if (!app) try { ({ app } = await api('/api/apps', { method: 'POST', body: p })); } catch (e) {
    if (e.code !== 'one_app') throw e;
    oneAppOnly(apps.find((a) => a.status !== 'rejected'), p.name); return;
  }
  started.clear(); location.hash = isFree() ? '#/ready' : `#/new?app=${app.id}`;
}

// One thing left. Only while their app is waiting for them to give a test; otherwise Your apps says what's happening.
async function viewReady() {
  if (!state.me) await refreshMe();
  const { apps } = await api('/api/apps'); const a = apps.find((x) => (x.first_test?.status === 'locked' || (x.first_test?.give && x.status !== 'rejected')) && !x.first_test.checking);
  if (!a) { location.replace('#/build'); return; }
  const tick = '<span class="num done" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="#D4F75A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path></svg></span>';
  const open = !!a.first_test.give; const held = a.first_test.held; // open: testers can already take it (OPEN_APPS)
  const n = (a.steps || []).length; const mine = new Set(state.me.devices || []);
  main.innerHTML = `<div class="start"><div class="start-wait"><img class="mascot" src="duo-high-five.webp" width="440" height="279" alt=""><h1>${held ? `Your test of ${esc(a.name)} is in` : `${esc(a.name)} is ready to go`}</h1><p>${held ? 'One thing left: test someone else\'s app, then watch yours.' : open ? 'While you wait for a tester, test someone else\'s app. Then you can watch your video as soon as it\'s in.' : 'One thing left: test someone else\'s app, and yours gets its free test.'}</p></div>
    <section class="card start-script"><ol>
      <li>${tick}<div><strong>App added</strong><span class="small muted">${a.status === 'approved' ? 'We\'ve checked it, and it\'s approved.' : 'We check it\'s safe first. Most pass within a few minutes.'}</span></div></li>
      <li>${tick}<div><strong>First test written</strong><span class="small muted">${n ? `One main job, plus ${n === 1 ? 'a step' : `${n} steps`} you added.` : 'One clear job for a stranger to do.'}</span></div></li>
      <li><span class="num lime" aria-hidden="true">3</span><div class="stack"><div><strong>Test someone else's app</strong><br><span class="small muted">${open ? 'About 15 minutes. You need to do this before you can watch yours.' : 'About 15 minutes. Yours opens as soon as you send it.'}</span></div>
        <div class="pick" role="group" aria-labelledby="r-dev"><strong id="r-dev">What can you test on?</strong><div class="row">${[['iphone', 'iPhone'], ['android', 'Android phone'], ['laptop', 'Laptop']].map(([v, l]) => `<button type="button" class="secondary" data-dev="${v}" aria-pressed="${mine.has(v)}">${l}</button>`).join('')}</div><p class="err" id="r-err" role="alert" hidden>Choose at least one.</p></div>
        ${RECORDING_NOTICE}<div><button type="button" id="r-go">Choose an app to test</button></div></div></li></ol></section>
    <p style="text-align:center"><a class="btn link" href="#/build">I'll do this later</a></p></div>`;
  const keep = () => api('/api/me', { method: 'PUT', body: { devices: [...mine] } });
  $$('[data-dev]').forEach((b) => b.onclick = () => { const d = b.dataset.dev; if (!mine.delete(d)) mine.add(d); b.setAttribute('aria-pressed', mine.has(d)); $('#r-err').hidden = true; });
  $('#r-go').onclick = async () => {
    if (!mine.size) { $('#r-err').hidden = false; return; }
    $('#r-go').disabled = true; try { await keep(); await refreshMe(); location.hash = '#/test'; } catch (e) { toast(e.message); $('#r-go').disabled = false; }
  };
}
