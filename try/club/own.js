// Private test links (src/own.js): the builder's pages, and the pages of someone who was sent a link and has no account.
// Loaded before app.js, which has esc, api, $, route and the rest. Screens: "Private test link" page of the designs canvas.
'use strict';
// A link people can read and trust: club.indyvibe.app/go/…, moved to the page's own address before anything else runs.
{ const g = /^\/go\/(\w+)\/?$/.exec(location.pathname); if (g) history.replaceState(null, '', `/#/go/${g[1]}`); }
const shortDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const longish = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; };
const quoted = (t) => `"${t.length > 80 ? `${t.slice(0, 80).replace(/[\s,.;:]+\S*$/, '')}…` : t}"`;
const nameChip = (t) => (t.status !== 'sent' ? '<span class="chip warn">Started, not sent</span>' : t.watched_at ? '<span class="chip info">Watched</span>' : '<span class="chip ok">Ready to watch</span>');
async function copyText(text, said) { try { await navigator.clipboard.writeText(text); toast(said); } catch { toast('Your browser blocked copying. Select the text and copy it yourself.'); } }

// ---------- the builder ----------
// On the app's card. Free members see the offer too, and the page says what it's part of.
function ownRow(a) {
  const o = a.own; if (!o) return '';
  if (o.task) return `<div class="row spread test-row"><span class="small"><strong class="test-name">${esc(quoted(o.task))}</strong> <span class="chip ${!o.on || a.resting || isFree() ? 'warn">Link off' : o.kept >= o.keep ? 'warn">Link paused' : 'ok">Link on'}</span><br>Your own testers · ${o.kept} of ${o.keep} recordings${o.fresh ? `<br><strong>${o.fresh} not watched yet</strong>` : ''}</span>
    <span class="row test-acts"><a class="btn secondary" href="#/own/${a.id}" aria-label="See your link for ${esc(a.name)}">See your link</a>${o.kept ? `<a class="btn ${o.fresh ? 'lime' : 'secondary'}" href="#/own/${a.id}/watch" aria-label="Watch your own testers of ${esc(a.name)}">Watch${o.fresh ? '' : ' again'}</a>` : ''}</span></div>`;
  return a.status !== 'approved' || a.resting ? '' : `<div class="row ask-more"><a class="btn secondary" href="#/own/${a.id}" aria-label="Invite your own testers to try ${esc(a.name)}">+ Invite your own testers</a><span class="small muted">${isFree() ? 'Send a private link to people you know. Part of full membership.' : 'Send a private link to people you know. No credits needed.'}</span></div>`;
}
const builderScript = (d, task) => ({ ...d.script, tasks: [d.script.tasks[0], { goal: task }], value_question: `Anything else you'd like ${state.me.first_name} to know? (optional)` });
const previewOwn = (d, task, sent) => previewTest({ name: d.app.name, about: `${d.app.platform_label} · about 5 minutes`, link: d.app.link, note: d.app.entry_note, script: builderScript(d, task), sent });

async function viewOwn(m) {
  const id = m[1]; const d = await api(`/api/own/${id}`);
  if (d.blocked === 'free' && !d.link) { ownFree(); return; }
  if (!d.link && d.blocked) {
    main.innerHTML = `<p><a href="#/build">← Your apps</a></p><h1>Invite your own testers</h1><section class="card stack"><p>${{ checking: `You can make a link once we've finished checking ${esc(d.app.name)}. Most apps pass within a few minutes.`, rejected: `${esc(d.app.name)} wasn't approved, so it can't have a link.`, resting: `Testing of ${esc(d.app.name)} is paused. Resume it from Your apps first.` }[d.blocked]}</p><div><a class="btn" href="#/build">Your apps</a></div></section>`; return;
  }
  if (!d.link || m[2] === 'setup') { ownSetup(id, d); return; }
  ownLink(id, d);
}
function ownFree() {
  main.innerHTML = `<p><a href="#/build">← Your apps</a></p><div style="max-width:680px"><h1>Invite your own testers</h1><section class="card stack">
    <p>Get a private link to send to your users, your waiting list or people you know. They record themselves trying your app, and you get the video here.</p>
    <ul class="tight"><li><strong>You don't wait for another member.</strong> Send it to someone tonight.</li><li><strong>They don't need an account.</strong> It takes them about 5 minutes.</li><li><strong>No credits needed.</strong> Keep up to 10 recordings at a time.</li></ul>
    <div class="note"><p><strong>This is part of full membership.</strong></p><p>Founding members pay £19.99 for their first year, which starts when the club opens, by 30 April 2027. You can use your link before then. One payment, and it never renews by itself.</p></div>
    <div class="row full"><a class="btn" href="../index.html#price">Become a founding member</a></div></section>
    <p class="small muted" style="margin-top:16px">Your free test from another member isn't affected.</p></div>`;
}
function ownSetup(id, d) {
  const name = esc(d.app.name); const change = !!d.link; const back = change ? `#/own/${id}` : '#/build';
  const from = change ? 'People who\'ve already started keep the task they were given.' : { test: `Copied from your last test of ${name}. Change it if you like.`, app: `This is the task you gave when you added ${name}. Change it if you like.` }[d.suggest.from] || 'Something a stranger can finish, so they know when they\'re done. Say the goal, not the buttons to press.';
  main.innerHTML = `<p><a href="${back}">← ${change ? `Your private link for ${name}` : 'Your apps'}</a></p><h1>${change ? 'Change what your testers do' : `Invite your own testers to try ${name}`}</h1>
    <div class="grid side"><form class="card stack" id="own-form" novalidate><h2>What they'll do</h2>
      <div class="field"><label for="task">Give them one thing to do</label><textarea id="task" rows="3" maxlength="400" aria-describedby="task-h">${esc(change ? d.link.task : d.suggest.task)}</textarea><p class="hint" id="task-h">${from}</p></div>
      <div class="plan small"><p><strong>The whole test, in order</strong> <span class="muted">About 5 minutes.</span></p><ol><li>${esc(d.script.tasks[0].goal)}</li><li><strong>Your task, from the box above</strong></li><li>${esc(d.script.final_question)}</li></ol>
        <p>It's shorter than a club test on purpose. A 5-minute favour is easier to say yes to.</p></div>
      <div class="row"><button type="submit">${change ? 'Save' : 'Make my link'}</button><button type="button" class="secondary" id="preview-test">Preview the test</button><a class="btn link" href="${back}">Cancel</a></div></form>
    <aside class="card small stack"><h3>How it works</h3><p><strong>You send the link</strong> to your users, your waiting list or people you know.</p><p><strong>They record a test.</strong> They don't need an account.</p><p><strong>You get the video here${d.app.fix_list ? ',</strong> with your fix list' : '</strong>'}. We email you when one arrives.</p><p><strong>No credits needed.</strong> It's part of full membership.</p><img class="mascot" src="indy-headphones.webp" width="272" height="400" alt="" style="width:64px"></aside></div>`;
  const box = $('#task'); const given = () => { if (box.value.trim()) return true; fieldError(box, 'Give them one thing to do.'); return false; };
  $('#preview-test').onclick = () => { if (given()) previewOwn(d, box.value.trim()); };
  $('#own-form').onsubmit = async (ev) => {
    ev.preventDefault(); if (!given()) return; const go = $('#own-form button[type=submit]'); go.disabled = true;
    try { await api(`/api/own/${id}`, { method: 'PUT', body: { task: box.value } }); window.scrollTo(0, 0); if (change) toast('Saved.'); if (location.hash === `#/own/${id}`) route(); else location.hash = `#/own/${id}`; }
    catch (e) { if (['need_task', 'risky_task'].includes(e.code)) fieldError(box, e.message); else formError($('#own-form'), e.message); go.disabled = false; }
  };
}
function ownLink(id, d) {
  const name = esc(d.app.name); const sent = d.tests.filter((t) => t.status === 'sent'); const url = `${location.href.split('#')[0]}#/go/${d.link.token}`; const on = d.link.on && !d.blocked;
  const why = d.blocked ? { free: 'Your link is off, because it\'s part of full membership. Your recordings are still here.', resting: `Your link is off while testing of ${name} is paused. Resume it from Your apps.`, checking: `Your link is off while we check ${name}.`, rejected: `Your link is off, because ${name} wasn't approved.` }[d.blocked]
    : d.link.on && sent.length >= d.keep ? `<strong>Your link has paused.</strong> You have ${d.keep} recordings, the most we keep at once. Delete one to open it again.` : '';
  const people = `<section class="card stack"><h2>Your testers</h2>${d.tests.length ? `<p class="small muted">Opened ${d.link.opened} time${d.link.opened === 1 ? '' : 's'} · ${d.tests.length} ${d.tests.length === 1 ? 'person' : 'people'} started · ${sent.length} sent a test</p>
    <ul class="people">${d.tests.map((t) => `<li><span><strong>${esc(t.first_name)}</strong> ${nameChip(t)}<br><span class="small muted">${t.status === 'sent' ? `Sent ${fmtDate(t.sent_at)}${t.recording.duration_ms ? ` · ${longish(t.recording.duration_ms)}` : ''}` : `Started ${fmtDate(t.created_at)}. A friendly nudge might help.`}</span></span>${t.status === 'sent' ? `<a class="btn ${t.watched_at ? 'secondary' : 'lime'}" href="#/own/${id}/watch?t=${t.id}" aria-label="Watch ${esc(t.first_name)}'s test${t.watched_at ? ' again' : ''}">Watch${t.watched_at ? ' again' : ''}</a>` : ''}</li>`).join('')}</ul>`
    : `<p>${d.link.opened ? `Opened ${d.link.opened} time${d.link.opened === 1 ? '' : 's'}, but nobody has started a test yet.` : 'Nobody has opened it yet.'} We'll email you when a test arrives.</p>`}</section>`;
  const msg = `Hey! I've built an app called ${d.app.name} and I'd love to watch you try it. It takes about 5 minutes: you record your screen and say what you're thinking. Be blunt, that's what helps me. You don't need an account: ${url}`;
  main.innerHTML = `<p><a href="#/build">← Your apps</a></p><div class="row spread"><h1>Your private link for ${name}</h1><span class="chip ${on && sent.length >= d.keep ? 'warn">Link paused' : on ? 'ok">Link on' : 'warn">Link off'}</span></div>${why ? `<p class="note">${why}</p>` : ''}
    <div class="grid side"><div class="col">${d.tests.length ? people : ''}
      <section class="card stack"><h2>Send it to people</h2><div class="field"><label for="lk">Your link</label><div class="linkrow"><input id="lk" readonly value="${esc(url)}"><button type="button" class="${d.tests.length ? 'secondary' : ''}" id="copy-link">Copy link</button></div><p class="hint">Anyone with this link can record a test and open your app, so send it to people, don't post it publicly.</p></div>
        <div class="field"><label for="msg">A message to go with it</label><textarea id="msg" rows="5">${esc(msg)}</textarea></div>
        <div class="row"><button type="button" class="secondary" id="copy-msg">Copy message</button><a class="btn link" href="#/go/${d.link.token}">See what they'll see</a></div></section>${d.tests.length ? '' : people}</div>
    <div class="col"><section class="card stack"><h2>Settings</h2><button type="button" class="switch" role="switch" aria-checked="${d.link.on}" id="flip" ${d.blocked ? 'disabled' : ''}><span><b>Link on</b><span class="small muted">Turn it off to stop new tests. Anyone who's started can still send theirs.</span></span><span class="track" aria-hidden="true"><i></i></span></button>
        <p class="small"><strong>${sent.length} of ${d.keep} recordings kept.</strong> At ${d.keep}, the link pauses until you delete one. We delete each one after 90 days.</p>
        <p class="small"><strong>Their task:</strong> ${esc(d.link.task)} ${d.blocked === 'free' ? '' : `<a href="#/own/${id}/setup">Change it</a>`}</p></section>
      <section class="card small stack"><h3>Who to ask</h3><p><strong>Best:</strong> people who have the problem your app solves, like your users or your waiting list.</p><p><strong>Careful:</strong> close friends can be too kind. Ask them to be blunt.</p></section></div></div>`;
  $('#copy-link').onclick = () => copyText(url, 'Link copied.'); $('#copy-msg').onclick = () => copyText($('#msg').value, 'Message copied. Paste it into an email or a chat.'); $('#lk').onfocus = (e) => e.target.select();
  $('#flip').onclick = async () => { const b = $('#flip'); b.disabled = true; try { const next = await api(`/api/own/${id}`, { method: 'PUT', body: { on: !d.link.on } }); toast(next.link.on ? 'Your link is on.' : 'Your link is off.'); ownLink(id, next); $('#flip').focus(); } catch (e) { toast(e.message); b.disabled = false; } };
}
async function viewOwnWatch(m, params) {
  const id = m[1]; const d = await api(`/api/own/${id}`); const name = esc(d.app.name);
  const list = d.tests.filter((t) => t.status === 'sent').map((t) => ({ id: t.id, tester_name: t.first_name, own: true, t, recording: t.recording, fix_list: t.fix_list }));
  if (!list.length) { main.innerHTML = `<p><a href="#/own/${id}">← Your private link for ${name}</a></p><h1>${name}</h1><div class="card empty">No recordings to watch. We'll email you when one arrives.</div>`; return; }
  const first = list.find((a) => a.id === params.get('t')) || list.find((a) => !a.t.watched_at) || list[0];
  const card = (a) => { const rec = a.recording; const stuck = rec.markers.filter((x) => x.kind === 'stuck').length; const ans = rec.answers; const who = esc(a.tester_name);
    return `<section class="card" id="res-${a.id}" aria-labelledby="h-${a.id}" ${a === first ? '' : 'hidden'}><div class="row spread"><h2 id="h-${a.id}">${who}'s test</h2><span id="st-${a.id}">${nameChip(a.t)}</span></div>
      <p class="small muted">${[rec.duration_ms ? `${fmtTime(rec.duration_ms)} long` : '', esc(madeOn(rec)), stuck ? `<strong>got stuck ${stuck} time${stuck > 1 ? 's' : ''}</strong>` : rec.markers.length ? 'never pressed "I\'m stuck"' : ''].filter(Boolean).join(' · ')}</p>
      <video id="v-${a.id}" controls playsinline preload="${a === first ? 'metadata' : 'none'}" src="api/recordings/${a.id}/video"></video>
      <div class="timeline" id="tl-${a.id}" aria-label="Tasks on the timeline" ${rec.markers.length ? '' : 'hidden'}></div>${rec.markers.length ? '<p class="hint">Each block is a task. Red lines are where they pressed "I\'m stuck". Select one to jump there.</p>' : ''}
      <details class="small"><summary>What they were asked to do</summary><ol>${a.t.script.tasks.map((t) => `<li>${esc(t.goal)}</li>`).join('')}<li>${esc(a.t.script.final_question)}</li></ol></details>
      ${fixListHtml(a)}
      ${ans.expected_price || ans.value ? `<h3 style="margin-top:16px">In their words</h3>${ans.expected_price ? `<p class="small muted">What they'd expect it to cost:</p><p class="quote">${esc(ans.expected_price)}</p>` : ''}${ans.value ? `<p class="small muted">Anything else they wanted to say:</p><p class="quote">${esc(ans.value)}</p>` : ''}` : ''}
      <div class="note small">There's nothing to rate. ${who} isn't here as a club member, so there's no credit to give. We'll delete this recording on ${shortDate(a.t.delete_after)}.</div>
      <p class="row small quiet" style="margin-top:12px"><button type="button" class="link" data-del="${a.id}">Delete this recording</button><button type="button" class="link" data-report="${a.id}">Report this recording</button></p></section>`; };
  main.innerHTML = `<p><a href="#/own/${id}">← Your private link for ${name}</a></p><h1>${name}</h1><p class="test-name">${esc(quoted(d.link.task))}</p><p class="muted">${esc(d.app.platform_label)} · your own testers · ${list.length} recording${list.length === 1 ? '' : 's'}</p>
    ${list.length > 1 ? `<div class="filters" role="group" aria-label="Choose a recording">${list.map((a) => `<button type="button" data-pick="${a.id}" aria-pressed="${a === first}">${esc(a.tester_name)}${a.t.watched_at ? '' : ' <span class="n">new</span>'}</button>`).join('')}</div>` : ''}${list.map(card).join('')}`;
  for (const a of list) {
    wirePlayer(a, a.t.script.tasks);
    $(`#v-${a.id}`).addEventListener('play', () => { if (a.t.watched_at) return; a.t.watched_at = new Date().toISOString(); $(`#st-${a.id}`).innerHTML = nameChip(a.t); $(`[data-pick="${a.id}"] .n`)?.remove(); api(`/api/recordings/${a.id}/played`, { method: 'POST' }).catch(() => { a.t.watched_at = null; }); });
  }
  $$('[data-pick]').forEach((b) => b.onclick = () => { $$('[data-pick]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    list.forEach((a) => { const on = a.id === b.dataset.pick; const v = $(`#v-${a.id}`); $(`#res-${a.id}`).hidden = !on; if (on) v.preload = 'metadata'; else v.pause(); }); });
  $$('[data-del]').forEach((b) => b.onclick = async () => { const a = list.find((x) => x.id === b.dataset.del);
    if (!confirm(`Delete ${a.tester_name}'s recording? Nobody can get it back.`)) return;
    try { await api(`/api/recordings/${a.id}`, { method: 'DELETE' }); toast('Deleted.'); location.hash = `#/own/${id}`; } catch (e) { toast(e.message); } });
}

// ---------- the person with the link ----------
const GUEST = /^#\/(go|my-test)\//;
const guestPage = (html, wide = false) => { document.body.classList.toggle('wide', wide); document.body.classList.remove('testing'); main.innerHTML = `${html}<p class="foot">Indy Vibe helps people who build apps see where others get stuck. <a href="../privacy.html">Privacy policy</a></p>`; window.scrollTo(0, 0); };
const guestSteps = (names, n) => `<div class="steps" aria-label="Steps">${names.map((s, i) => `<span ${i === n ? 'aria-current="step"' : ''}>${i + 1}. ${s}</span>`).join('')}</div>`;
const onApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (HANDHELD && /Macintosh/.test(navigator.userAgent));
// What they'd need instead, or null if this device will do.
function needs(app) {
  if (app.platform === 'ios') return onApple() ? null : ['an iPhone', 'an iPhone app', 'an iPhone'];
  if (app.platform === 'android') return /Android/.test(navigator.userAgent) ? null : ['an Android phone', 'an Android app', 'an Android phone'];
  if (app.any_device) return null;
  if (app.platform === 'web_desktop') return HANDHELD ? ['a laptop', 'a website that\'s made for bigger screens', 'a laptop'] : null;
  return HANDHELD ? null : ['a phone', 'a website that\'s made for phones', 'your phone'];
}

async function viewGo(m, params) {
  const token = m[1]; const KEY = `iv-go-${token}`; const simulated = LOCAL && params.get('sim') === '1'; const link = `${location.href.split('#')[0]}#/go/${token}`;
  // Their place is kept in this browser, because a phone may reload the page while they're in the app.
  let run = {}; try { run = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private browsing */ }
  const save = (change) => { run = { ...run, ...change, at: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { /* private browsing */ } };
  const forget = () => { run = { seen: true }; try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { /* private browsing */ } };
  let t = null;
  if (run.id) { try { t = (await api(`/api/recordings/${run.id}`)).test; } catch (e) { if (e.code !== 'not_found') throw e; forget(); } }
  const d = t ? { open: true, builder: t.builder, app: t.app, script: t.script } : await api(`/api/go/${token}`);
  const who = esc(d.builder); const app = d.app; const name = esc(app.name); const at = () => `/api/recordings/${run.id}`;
  if (!t && !run.seen && !d.mine) { save({ seen: true }); api(`/api/go/${token}/opened`, { method: 'POST' }).catch(() => {}); }
  const report = async () => { window.focus(); const why = prompt('What\'s wrong? (For example: it looks like a scam, asks for a real password or card, or wants you to install something.) If it feels unsafe, stop using it.'); if (!why) return;
    try { await api(`${at()}/report`, { method: 'POST', body: { details: why } }); toast('Thanks. Indy Vibe will look at it within 2 working days.'); } catch (e) { toast(e.message); } };

  const heldPage = () => guestPage(`<h1>We've paused ${name}</h1><section class="card stack"><p><strong>Please stop testing it and close it.</strong> We're checking it's safe. This is a precaution, and we may find nothing wrong.</p><p>If you typed in a password you use anywhere else, change it there. If you installed anything from its website, remove it.</p></section>`);
  const sentPage = (path) => {
    const del = `${location.origin}/#/my-test/${run.key}`;
    guestPage(`<section class="card stack" style="text-align:center"><img class="mascot" src="jlo-star.webp" width="316" height="400" alt="" style="width:100px;margin:auto"><h1>Sent to ${who}</h1><p>Thanks, ${esc(run.name || t?.first_name || '')}. ${who} can watch it now and see what to fix.</p>
      ${path === 'file' ? `<div class="note small" style="text-align:left"><strong>You can delete the video from your phone now.</strong>${onApple() ? ' To free the space straight away, also remove it from Recently Deleted in Photos.' : ''}</div>` : ''}</section>
      <section class="card stack"><h2>Built something too?</h2><p>Another builder tries your app on video, and you see where people get stuck. You test someone else's app in return. Free, no card needed.</p><div class="row full"><a class="btn" href="../index.html">Add your app, free</a></div></section>
      <section class="card stack"><h2>Changed your mind?</h2><p>You can delete your recording at any time. Keep this private link, because you don't have an account.</p><div class="row full"><button type="button" class="secondary" id="copy-del">Copy my delete link</button><a class="btn link" href="#/my-test/${run.key}">Open it</a></div></section>`);
    $('#copy-del').onclick = () => copyText(del, 'Copied. Save it somewhere safe.');
  };
  if (t?.status === 'sent') { sentPage(run.path); return; }
  if (t?.held) { heldPage(); return; }
  if (!d.open) { guestPage(`<section class="card stack" style="text-align:center"><img class="mascot" src="indy-headphones.webp" width="272" height="400" alt="" style="width:84px;margin:auto"><h1>This link isn't taking tests right now</h1><p>${who} has switched it off, or already has enough recordings. Ask ${who} to open it again.</p></section>`); return; }
  const wrong = needs(app);
  if (wrong && !d.mine) {
    guestPage(`<h1>${name} needs ${wrong[0]}</h1><section class="card stack"><p>${who} would like you to try ${wrong[1]}. Open this same link on ${wrong[2]}.</p><div class="row full"><button type="button" id="copy-go">Copy the link</button><a class="btn secondary" href="mailto:?subject=${encodeURIComponent(`Try ${app.name}`)}&body=${encodeURIComponent(link)}">Email it to myself</a></div></section>`);
    $('#copy-go').onclick = () => copyText(link, 'Link copied.'); return;
  }
  const laptop = onLaptop(app); const native = ['ios', 'android'].includes(app.platform); const droid = !onApple(); const tasks = d.script.tasks;
  const canRecord = simulated || !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder);

  // While they test, the owner or a safety check may pause the app.
  let timer = null; const stopWatch = () => clearInterval(timer);
  const watch = (onHeld) => { stopWatch(); const here = location.hash; timer = setInterval(async () => { if (location.hash !== here) { stopWatch(); return; } const x = await api(at()).catch(() => null); if (x?.test.held && location.hash === here) { stopWatch(); app.held = true; onHeld(); } }, 30000); };
  const begin = async () => { // started once, however many times they record
    if (run.id) return true;
    const s = await api(`/api/go/${token}/start`, { method: 'POST', body: { first_name: $('#fn').value, adult: $('#adult').checked, agree: $('#agree').checked } });
    save({ id: s.id, key: s.key, name: $('#fn').value.trim() }); return true;
  };

  // ---------- the first page ----------
  const open = () => {
    const safe = `<div class="note small"><strong>Stay safe</strong><ul class="tight"><li>${native ? 'Only install the app from the link we give you.' : 'Never install anything from the website, even if it says you need to.'}</li><li>Never type a real password or card number in an app you're testing. Use made-up details.</li><li>Turn on Do Not Disturb, so no messages appear.</li></ul></div>`;
    const gets = `<div class="note small"><p><strong>Who gets what</strong></p><p>${who} gets your screen recording, your voice and your first name, and sees what type of device you used. Indy Vibe stores the video and can watch it.${app.fix_list ? ` AI turns what you say into a list of things for ${who} to fix.` : ''} We delete the video after 90 days, and you can delete it sooner.</p></div>`;
    const nameBox = `<div class="field"><label for="fn">Your first name</label><input id="fn" autocomplete="given-name" maxlength="40" value="${esc(run.name || '')}"></div>`;
    const ticks = '<div><label class="check"><input type="checkbox" id="adult"> <span>I\'m 18 or over.</span></label><label class="check"><input type="checkbox" id="agree"> <span>I agree to record my screen and voice for this test.</span></label></div>';
    const extra = `${app.prototype ? '<p class="note"><strong>This is a prototype, not a finished app.</strong> Some buttons won\'t do anything. When that happens, say what you expected, then carry on.</p>' : ''}${app.language ? '<p class="note"><strong>It may not be in English.</strong> Your browser can translate it. Say when it\'s the words that stop you.</p>' : ''}${builderNote(app.note)}`;
    const mine = d.mine ? `<p class="note"><strong>This is what your testers see.</strong> It's your own link, so you can't start a test from here. <button type="button" class="link" id="preview-test">See the tasks</button></p>` : '';
    const top = `${mine}<div class="with-icon guest-h">${appIcon(app)}<h1>${who} would like you to try ${name}</h1></div><p>It takes about 5 minutes. You try the ${native ? 'app' : 'website'} and say what you think, and ${who} watches the video to see what to fix.</p>${extra}`;
    const blunt = '<p><strong>Be blunt.</strong> The app is being tested, not you. "This confused me" helps more than "looks great".</p>';
    if (!laptop) {
      guestPage(`${top}<section class="card stack"><h2>What you'll do</h2><ol class="how"><li>Turn on your phone's screen recorder.</li><li>Try two things in the ${native ? 'app' : 'website'}, talking as you go.</li><li>Upload the video here.</li></ol>${blunt}</section>
        <section class="card stack"><h2>Before you start</h2>${nameBox}${gets}${safe}${ticks}<div class="row full"><button type="button" id="start" disabled aria-describedby="why">Start</button></div><p class="hint" id="why">Add your name and tick both boxes first.</p></section>`);
    } else {
      guestPage(`${top}<div class="grid two" style="align-items:start"><section class="card stack"><h2>What you'll do</h2><ol class="how"><li>Share the website's window and your microphone. It records here, with nothing to install.</li><li>Try two things, talking as you go.</li><li>Check the video, then send it.</li></ol>${blunt}${gets}${safe}</section>
        <section class="card stack"><div class="row" style="flex-wrap:nowrap"><img class="mascot" src="indy-headphones.webp" width="272" height="400" alt="" style="width:48px"><h2 style="margin:0">Before you record</h2></div>
        ${canRecord ? `${nameBox}<div class="setup"><label class="check"><input type="checkbox" id="opened"> <span>Open ${name} in a new window: <a href="${esc(app.link)}" target="_blank" rel="noopener noreferrer">${esc(app.link.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>${window.documentPictureInPicture ? '' : '. Put it beside this window, so you can see your tasks while you record.'}</span></label></div>
          <div class="row"><button type="button" class="secondary" id="mic">Check my microphone</button><span id="mic-state" class="small" aria-live="polite">${simulated ? 'Simulated voice: no microphone needed.' : 'Press it, then say your name out loud.'}</span></div><div class="meter" aria-hidden="true"><i id="mic-level"></i></div>
          ${ticks}<p class="small">When your browser asks, share <strong>only ${name}'s window</strong>, never your whole screen.</p>
          <button type="button" id="go" disabled><span class="rec-dot still" aria-hidden="true"></span><span id="go-text">Start recording</span></button>${LOCAL ? `<p class="hint">Local copy only: <a href="#/go/${token}?sim=1">use a simulated screen and voice</a>.</p>` : ''}` : `<p class="note">This browser can't record a window. Open this same link in Chrome, Edge, Firefox or Safari on a laptop.</p><div><button type="button" class="secondary" id="copy-go">Copy the link</button></div>`}</section></div>`, true);
    }
    if ($('#copy-go')) $('#copy-go').onclick = () => copyText(link, 'Link copied.');
    if (d.mine) { $('#preview-test').onclick = () => previewTest({ name: app.name, about: `${app.platform_label} · about 5 minutes`, link: app.link, note: app.note, script: { ...d.script, value_question: `Anything else you'd like ${d.builder} to know? (optional)` }, sent: true }); return; }
    if (!$('#fn')) return;
    let heard = simulated;
    const ready = () => { const has = [!!$('#fn').value.trim(), $('#adult').checked, $('#agree').checked];
      if (laptop) { has.push($('#opened').checked, heard); goReady(has.filter(Boolean).length, 5); } else { const ok = has.every(Boolean); $('#start').disabled = !ok; $('#why').hidden = ok; } };
    ['fn', 'adult', 'agree', 'opened'].forEach((x) => { if ($(`#${x}`)) $(`#${x}`).oninput = ready; }); ready();
    if (!laptop) { $('#start').onclick = async () => { const b = $('#start'); b.disabled = true; try { await begin(); go({ where: 'record', marks: [] }); } catch (e) { b.disabled = false; toast(e.message); if (e.code === 'link_off') route(); } }; return; }
    $('#mic').onclick = async () => { const mc = new IV.MicCheck(); const state = $('#mic-state');
      try { await mc.start((l, peak) => { if (!$('#mic-level')) return; $('#mic-level').style.width = `${Math.round(l * 100)}%`; if (peak > 0.25 && !heard) { heard = true; state.innerHTML = '<span class="chip ok">✓ We can hear you</span>'; ready(); setTimeout(() => mc.stop(), 800); } });
        state.textContent = 'Listening… say your name.'; cleanup = () => mc.stop();
        setTimeout(() => { if (!heard) { mc.stop(); state.innerHTML = '<span class="chip bad">✗ We couldn\'t hear you</span> Check the microphone is on and not muted, then try again.'; } }, 8000);
      } catch { state.innerHTML = '<span class="chip bad">✗ No microphone access</span> Allow the microphone for this site in your browser, then try again.'; } };
    $('#go').onclick = record;
  };

  // ---------- on a phone: its own recorder records, and this page shows one task at a time ----------
  const PHONE = ['Record', 'Upload', 'Send'];
  const go = (change) => { save(change); window.scrollTo(0, 0); ({ record: phoneRecord, task: phoneTask, finish: phoneFinish, upload: phoneUpload }[run.where] || open)(); if (['task', 'record'].includes(run.where)) watch(heldPage); else stopWatch(); };
  const mark = (kind, task) => [...(run.marks || []), { t_ms: Date.now() - run.t0, kind, task }];
  const reopen = (n) => go({ where: 'task', task: n, marks: run.marks.filter((x) => x.task < n || (x.task === n && x.kind !== 'task_done')) });
  const HOLD = '<div class="hold"><figure><svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="28" fill="#fff" stroke="#16130F" stroke-width="2"/><circle cx="32" cy="32" r="15" fill="none" stroke="#16130F" stroke-width="3"/><circle cx="32" cy="32" r="8" fill="#16130F"/></svg><figcaption><strong>Touch and hold</strong> this button</figcaption></figure><figure><svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="28" fill="#D4F75A" stroke="#16130F" stroke-width="2"/><rect x="26" y="15" width="12" height="21" rx="6" fill="#16130F"/><path d="M20 30a12 12 0 0 0 24 0M32 42v7M26 49h12" fill="none" stroke="#16130F" stroke-width="3" stroke-linecap="round"/></svg><figcaption>Turn the <strong>microphone on</strong></figcaption></figure></div>';
  const phoneRecord = () => {
    guestPage(`<p><button type="button" class="link" id="back">← Back</button></p>${guestSteps(PHONE, 0)}<h1>Get recording</h1>
      ${native ? `<section class="card stack"><h2>1. Install ${name}</h2><p>Install it now, but don't open it yet.</p><div class="row full"><a class="btn secondary" href="${esc(app.link)}" rel="noreferrer">Get the app</a></div><p class="hint">Then come back to this page. We'll keep your place.</p></section>` : ''}
      <section class="card stack"><h2>${native ? '2. ' : ''}Turn on your phone's recorder</h2><ol class="how">${(droid ? ['Swipe down twice from the top of the screen.', 'Tap <strong>Screen record</strong>.', 'Choose to record the <strong>microphone</strong>, then start.', 'Come back to this page.'] : ['Swipe down from the top right corner.', '<strong>Touch and hold</strong> the record button.', 'Turn the <strong>microphone on</strong>, then tap <strong>Start Recording</strong>.', 'Come back to this page.']).map((x) => `<li>${x}</li>`).join('')}</ol>${droid ? '' : `${HOLD}<p class="hint">No record button? Tap + at the top of Control Centre, then add Screen Recording.</p>`}
      <p class="small muted">Your phone records everything on your screen and everything you say until you stop. Nobody sees it until you send it.</p><div class="row full"><button type="button" id="started">I'm recording: show task 1</button></div></section>`);
    $('#back').onclick = () => go({ where: null }); $('#started').onclick = () => go({ where: 'task', task: 1, t0: Date.now(), t1: null, marks: [{ t_ms: 0, kind: 'task_start', task: 1 }] });
  };
  const guideTop = (step, again = '') => `<div class="guide-top"><span class="guide-step">${step}</span>${again}</div><div class="task-dots" aria-hidden="true">${tasks.map((_, i) => `<i class="${run.where === 'finish' || i < run.task ? 'on' : ''}"></i>`).join('')}</div>`;
  const phoneTask = () => {
    const n = run.task; const stuck = run.marks.some((x) => x.kind === 'stuck' && x.task === n);
    guestPage(`<div class="guide phone-task stack">${guideTop(`Task ${n} of ${tasks.length}`, '<button type="button" class="link small" id="restart">Start again</button>')}<h1>${esc(tasks[n - 1].goal)}</h1>
      <p><strong>Read it out loud first.</strong> Then keep talking: what you're looking for, and what you expect to happen.</p>
      ${native ? `<div class="note"><strong>${n === 1 ? `Open ${name} from your Home Screen.` : `Go back to ${name}.`}</strong><br><span class="small">To switch between the app and this page, swipe left or right along the bottom edge of your screen.${droid ? '' : ' If your iPhone has a Home button, press it twice instead.'}</span></div>` : `<div><a class="btn secondary" href="${esc(app.link)}" target="_blank" rel="noopener noreferrer">${n === 1 ? 'Open the website' : 'Open the website again'}</a></div><p class="hint">It opens in a new tab. Use your browser's tabs button to switch between it and this page.</p>`}${builderHelp(app.note)}
      <div class="row"><button type="button" id="done">${n < tasks.length ? 'Done, next task' : 'Done, last question'}</button><button type="button" class="secondary" id="stuck">I'm stuck</button></div><p class="note small" id="stuck-note" role="status" ${stuck ? '' : 'hidden'}>Noted for ${who}. Say out loud what you expected. Keep trying, or tap "Done" to move on.</p>
      ${n > 1 ? '<p><button type="button" class="link small" id="prev">← Back to the last task</button></p>' : ''}<p><button type="button" class="link small" id="rep">Something suspicious? Report this app</button></p></div>`);
    document.body.classList.add('testing');
    $('#done').onclick = () => { const marks = mark('task_done', n); if (n < tasks.length) go({ task: n + 1, marks: [...marks, { t_ms: Date.now() - run.t0, kind: 'task_start', task: n + 1 }] }); else go({ where: 'finish', marks }); };
    $('#stuck').onclick = () => { const last = run.marks.filter((x) => x.kind === 'stuck' && x.task === n).pop(); if (!last || Date.now() - run.t0 - last.t_ms > 5000) save({ marks: mark('stuck', n) }); $('#stuck-note').hidden = false; };
    $('#restart').onclick = () => { if (confirm('Start again from task 1? Stop your phone\'s recorder first, then start a new recording.')) go({ where: 'record', marks: [] }); };
    $('#rep').onclick = report; if (n > 1) $('#prev').onclick = () => reopen(n - 1);
  };
  const phoneFinish = () => {
    guestPage(`<div class="guide phone-task stack">${guideTop('Last question')}<p>Answer this out loud:</p><h1>${esc(d.script.final_question)}</h1><h2>Then stop recording</h2><p>${droid ? 'Swipe down from the top and tap <strong>Stop</strong>. The video saves to your gallery.' : 'Tap the red recording symbol at the top of the screen, then <strong>Stop</strong>. The video saves to Photos.'}</p>
      <div class="row full"><button type="button" id="stopped">I've stopped: upload my video</button></div><p><button type="button" class="link small" id="prev">← Back to the last task</button></p></div>`);
    document.body.classList.add('testing'); $('#stopped').onclick = () => go({ where: 'upload', t1: Date.now() }); $('#prev').onclick = () => reopen(tasks.length);
  };
  const again = () => { if (confirm('Go back and record again from task 1?')) { leaving = null; go({ where: 'record', marks: [] }); return true; } return false; };
  const phoneUpload = () => {
    guestPage(`<p><button type="button" class="link" id="back">← Record again</button></p>${guestSteps(PHONE, 1)}<h1>Upload your video</h1><section class="card stack"><p>Tap the button, then choose your screen recording${droid ? '' : ' from Photos'}. It's the newest video.</p>
      <div class="row full"><label class="btn file-btn" for="file">Choose my video</label><input type="file" id="file" class="sr-file" accept="video/mp4,video/quicktime,video/webm"></div><p class="small" id="up-state" role="status"></p><p class="hint">It starts uploading when you choose it. ${who} only gets it when you press Send.</p></section>`);
    $('#back').onclick = again;
    $('#file').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; $('#up-state').textContent = 'Opening your video…'; const ms = await videoDuration(f); if ($('#up-state')) sendPage({ original: f, blob: f, durationMs: ms, voiceShare: null, markers: alignTaps(run, ms), path: 'file' }); };
  };
  const welcome = () => {
    guestPage(`<h1>Welcome back${run.name ? `, ${esc(run.name)}` : ''}</h1><section class="card stack"><p>You started a test of ${name} for ${who}, but haven't sent it yet.</p><div class="row full"><button type="button" id="up">Upload my video</button><button type="button" class="secondary" id="anew">Start again</button></div></section>`);
    $('#up').onclick = () => go({ where: 'upload' }); $('#anew').onclick = () => go({ where: 'record', marks: [] });
  };

  // ---------- on a laptop: recorded here, with the tasks floating over the website ----------
  const LAPTOP = ['Get ready', 'Record', 'Send'];
  const record = async () => {
    let rec; let current = 1; let pip = null; const btn = $('#go'); btn.disabled = true;
    try { rec = new IV.Recorder({ simulated, getLabel: () => `Task ${current} of ${tasks.length}`, onTick });
      if (await rec.capture() === 'monitor') toast('You shared your whole screen. Anything on it will be recorded.');
    } catch (e) { btn.disabled = false; toast(e.name === 'NotAllowedError' ? 'Recording didn\'t start: sharing or the microphone was not allowed.' : e.message); return; }
    let up;
    try { await begin(); up = await api(`${at()}/upload`, { method: 'POST', body: { path: 'browser', mime: rec.mime || 'video/webm' } }); }
    catch (e) { await dropCapture(rec); btn.disabled = false; toast(e.message); if (e.code === 'link_off') route(); return; }
    const uploader = new IV.PartUploader(up.recording_id, up.part_size, (sent) => { const s = $('#sent'); if (s) s.textContent = mb(sent); });
    rec.start(uploader); rec.mark('task_start', 1);
    leaving = { hash: location.hash, msg: 'Stop recording and leave this page? The recording will be lost.' };
    guestPage(`${guestSteps(LAPTOP, 1)}<div class="card stack"><div class="row"><span class="rec"><span class="rec-dot" aria-hidden="true"></span>Recording · <span id="clock">0:00</span></span> <span class="small muted">Saved so far: <span id="sent">0 MB</span>, private until you send it</span></div>
      <p>Switch to ${name}'s window and work through the tasks, talking all the time. ${window.documentPictureInPicture ? 'Your tasks float above your other windows.' : 'Keep this window beside it, so you can see your tasks.'}</p><div class="meter" aria-hidden="true"><i id="lvl"></i></div>
      <p id="silence" class="note small" hidden role="alert">We can't hear you. Keep talking: say what you're looking for and what you expect.</p><p id="resized" class="note bad small" hidden role="alert">The shared window changed size. Put it back to how it was, or the rest of the video may not play.</p><p class="small muted">Keep that window the same size while you record.</p>
      <div class="row"><button type="button" id="stop" class="danger">Stop recording</button>${window.documentPictureInPicture ? '<button type="button" class="secondary" id="reopen">Show the floating guide again</button>' : ''}</div></div><div class="guide" id="guide-home" style="margin-top:24px"></div>`, true);
    const clock = () => `<span class="rec"><span class="rec-dot" aria-hidden="true"></span>Recording · <span data-clock>${$('#clock').textContent}</span></span>`;
    const draw = (root) => { const task = tasks[current - 1]; const q = (s) => root.querySelector(s);
      root.innerHTML = `${app.held ? heldNote({ app }) : ''}<div class="guide-top">${clock()}<span class="guide-step">${task ? `Task ${current} of ${tasks.length}` : 'Last question'}</span></div>${task ? `<h3 style="margin:.4em 0">${esc(task.goal)}</h3><p class="small" style="margin:0 0 .8em">Read the task out loud first, then keep talking as you do it.</p>${builderHelp(app.note)}
        <div class="row"><button type="button" id="done">${current < tasks.length ? 'Done, next task' : 'Done, last question'}</button><button type="button" class="secondary" id="stuck">I'm stuck</button></div><p class="hint" id="stuck-note" hidden role="status">Noted for ${who}. Say out loud what you expected. Keep trying, or press "Done" to move on.</p>`
        : `<h3 style="margin:.4em 0">All tasks done</h3><p class="small">Answer the last question out loud, then stop the recording.</p><p class="small"><strong>${esc(d.script.final_question)}</strong></p><button type="button" id="stop2" class="danger">Stop recording</button>`}
        <p class="guide-links">${current > 1 ? '<button type="button" class="link small" id="prev">← Back to the last task</button>' : ''}<button type="button" class="link small" id="rep">Something suspicious? Report this app</button></p>`;
      if (current > 1) q('#prev').onclick = () => { current--; rec.markers = rec.markers.filter((x) => x.task < current || (x.task === current && x.kind !== 'task_done')); paint(); };
      q('#rep').onclick = report; if (!task) { q('#stop2').onclick = () => rec.stop(); return; }
      q('#stuck').onclick = () => { const last = rec.markers.filter((x) => x.kind === 'stuck' && x.task === current).pop(); if (!last || rec.now() - last.t_ms > 5000) rec.mark('stuck', current); q('#stuck-note').hidden = false; };
      q('#done').onclick = () => { rec.mark('task_done', current); current++; if (current <= tasks.length) rec.mark('task_start', current); paint(); }; };
    const paint = () => { if (!$('#guide-home')) return; draw($('#guide-home')); if (pip) draw(pip.document.body); };
    const float = async () => { if (!window.documentPictureInPicture) return;
      try { pip = await documentPictureInPicture.requestWindow({ width: 360, height: 440 });
        [...document.styleSheets].forEach((s) => { try { const st = pip.document.createElement('style'); st.textContent = [...s.cssRules].map((r) => r.cssText).join('\n'); pip.document.head.appendChild(st); } catch { /* another site's */ } });
        pip.document.body.className = 'guide'; pip.addEventListener('pagehide', () => { pip = null; }); paint();
      } catch { /* needs a click: the guide on this page stays */ } };
    paint(); float(); watch(paint); if ($('#reopen')) $('#reopen').onclick = float; $('#stop').onclick = () => rec.stop();
    function onTick({ ms, level, silentFor, resized }) { if (!$('#clock')) return; $('#clock').textContent = fmtTime(ms); [document, pip?.document].forEach((x) => { const k = x?.querySelector('[data-clock]'); if (k) k.textContent = fmtTime(ms); }); $('#lvl').style.width = `${Math.round(level * 100)}%`; $('#silence').hidden = silentFor < 20000; $('#resized').hidden = !resized; }
    rec.onStop = () => { stopWatch(); if (pip) { pip.close(); pip = null; } if (current <= tasks.length) rec.markers.push({ t_ms: rec.durationMs, kind: 'task_done', task: current });
      sendPage({ uploader, durationMs: rec.durationMs, voiceShare: rec.voiceShare, markers: rec.markers, blob: rec.blob, path: 'browser', mime: rec.mime }); };
    cleanup = async () => { stopWatch(); if (!rec.stopped) { rec.onStop = () => {}; await rec.stop(); } if (pip) pip.close(); };
  };
  const dropCapture = async (rec) => { rec.display?.getTracks().forEach((x) => x.stop()); rec.mic?.getTracks().forEach((x) => x.stop()); rec.cleanupSim?.(); await rec.ctx?.close().catch(() => {}); };

  // ---------- check and send ----------
  const sendPage = (r) => {
    stopWatch(); cleanup = null; const file = !!r.original; let ready = !file; let stop = () => {}; const draft = run.draft || {};
    leaving = { hash: location.hash, msg: file ? 'Leave without sending? Your answers are kept, but you\'ll need to upload the video again.' : 'Leave without sending? This recording will be lost.' };
    const sound = () => { if (app.fix_list && !r.sound) r.sound = import('/sound.mjs').then((x) => x.sendSound(run.id, r.blob)).catch(() => 0); };
    if (!file) sound();
    const quiet = r.voiceShare !== null && r.voiceShare < 0.3;
    guestPage(`${guestSteps(file ? PHONE : LAPTOP, 2)}<h1>Check and send</h1><div class="${file ? '' : 'grid two'}" style="align-items:start"><section class="card stack"><video id="own-v" controls playsinline preload="metadata"></video>
      ${file ? `<p><strong>Play a few seconds. Can you hear yourself?</strong> If not, the microphone was off. <button type="button" class="link" id="redo">Record it again</button></p>
        <div id="up-box"><div class="row spread small" style="margin-bottom:8px"><strong>Uploading your video</strong><span id="up-pc"></span></div><div class="progress" aria-hidden="true"><i id="up-bar"></i></div><p class="hint" id="up-state" role="status">Keep this page open. Answer the questions while you wait.</p><p class="row"><button type="button" class="secondary" id="up-again" hidden>Try again</button></p></div>
        <p><button type="button" class="link small" id="up-other">Choose a different video</button></p>`
    : `<p class="small muted">${fmtTime(r.durationMs)}${quiet ? '' : ' · we could hear you talking'}</p>${quiet ? `<p class="note bad small"><strong>${who} may not be able to hear you.</strong> We heard your voice for less than a third of the recording. You can still send it, or record again.</p>` : ''}<p><button type="button" class="link small" id="redo">Record it again</button></p>`}</section>
      <form class="card stack" id="own-send" novalidate><div class="field"><label for="cost">${COST_QUESTION}</label><input id="cost" maxlength="200" placeholder="For example: free, £1 once, £3 a month" value="${esc(draft.cost || '')}"></div><div class="field"><label for="more">Anything else you'd like ${who} to know? (optional)</label><textarea id="more" maxlength="2000">${esc(draft.more || '')}</textarea></div>
      <p class="small">${who} can watch it once you press Send.</p><div class="row full"><button type="submit" id="send" ${ready ? '' : 'disabled'}>Send to ${who}</button><button type="button" class="danger" id="drop">Delete it instead</button></div><p class="small" id="send-state" aria-live="polite"></p></form></div>`, !file);
    $('#own-v').src = URL.createObjectURL(r.blob); autoGrow(main);
    $('#own-send').addEventListener('input', () => save({ draft: { cost: $('#cost').value, more: $('#more').value } }));
    const leave = async () => { stop(); if (r.uploader) r.uploader.cancelled = true; await api(`${at()}/upload`, { method: 'DELETE' }).catch(() => {}); };
    $('#redo').onclick = async () => { if (!confirm(file ? 'Go back and record again from task 1?' : 'Record it again? This recording will be deleted.')) return; await leave(); leaving = null; if (file) go({ where: 'record', marks: [] }); else open(); };
    $('#drop').onclick = async () => { if (!confirm(`Delete this recording? ${d.builder} never sees it, and nobody can get it back.`)) return; stop(); leaving = null;
      try { await api(at(), { method: 'DELETE' }); forget(); guestPage(`<h1>Deleted</h1><section class="card stack"><p>Your recording and your answers are gone from Indy Vibe.${file ? ' The video on your phone is still there, so delete that too if you don\'t want it.' : ''}</p></section>`); } catch (e) { toast(e.message); } };
    if (file) {
      const work = async () => {
        const left = new AbortController(); const gone = () => left.signal.aborted || !$('#up-box'); let lock; let up; const done = () => lock?.release?.().catch(() => {});
        stop = () => { left.abort(); if (up) up.cancelled = true; done(); cleanup = null; }; cleanup = () => stop();
        const bar = $('#up-bar'); const say = { set textContent(x) { if (!gone()) $('#up-state').textContent = x; } }; $('#up-again').hidden = true;
        try {
          lock = await navigator.wakeLock?.request('screen').catch(() => null); if (gone()) { done(); return; } // a phone that locks its screen pauses the page
          const f = await smallerVideo(r.original, { bar, text: say, signal: left.signal }); if (gone()) return;
          const { part_size } = await api(`${at()}/upload`, { method: 'POST', body: { path: 'file', mime: f.type || (/\.mov$/i.test(f.name || '') ? 'video/quicktime' : 'video/mp4') } }); if (gone()) return;
          say.textContent = 'Keep this page open. Answer the questions while you wait.';
          up = new IV.PartUploader(run.id, part_size, (sent) => { if (gone()) return; bar.style.width = `${(sent / f.size) * 100}%`; $('#up-pc').textContent = `${Math.round((sent / f.size) * 100)}%`; });
          for (let off = 0; off < f.size; off += part_size) up.enqueue(f.slice(off, off + part_size));
          await up.finish(); if (gone()) return;
          r.blob = f; done(); cleanup = null; ready = true; sound(); $('#up-box').innerHTML = '<p class="note ok" role="status"><strong>Your video is uploaded.</strong> You can send it now.</p>'; $('#send').disabled = false;
        } catch (e) { done(); if (gone()) return; if (up) up.cancelled = true; say.textContent = `The upload stopped: ${String(e.message).replace(/[.\s]+$/, '')}.`; $('#up-again').hidden = false; }
      };
      $('#up-again').onclick = work; $('#up-other').onclick = async () => { await leave(); leaving = null; go({ where: 'upload' }); }; work();
    }
    $('#own-send').onsubmit = async (ev) => {
      ev.preventDefault(); if (!ready) return; $('#send').disabled = $('#drop').disabled = true; $('#send-state').textContent = 'Sending…';
      try {
        if (r.uploader) { r.uploader.onProgress = (s) => { const x = $('#send-state'); if (x) x.textContent = `Sending: ${Math.round((s / r.blob.size) * 100)}%. Keep this page open.`; }; await r.uploader.finish(); }
        const pieces = r.sound ? await Promise.race([r.sound, new Promise((ok) => setTimeout(() => ok(0), 60000))]) : 0;
        const browser = navigator.userAgentData?.brands?.find((b) => !/Not|Chromium/.test(b.brand))?.brand || (/Firefox/.test(navigator.userAgent) ? 'Firefox' : /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent) ? 'Safari' : 'Chrome');
        const res = await api(`${at()}/complete`, { method: 'POST', body: { sound_pieces: pieces, duration_ms: r.durationMs, voice_share: r.voiceShare, markers: r.markers, answers: { expected_price: $('#cost').value, value: $('#more').value }, device_info: { os: deviceKind(), browser } } });
        if (res.fix_list) stepFixes(run.id);
        leaving = null; save({ where: 'sent', path: r.path, draft: null, marks: null }); sentPage(r.path);
      } catch (e) {
        if (r.uploader?.failed) { $('#send-state').textContent = `${e.message} This recording couldn't be saved. Check your connection, then record it again.`; $('#drop').disabled = false; return; }
        $('#send').disabled = $('#drop').disabled = false; $('#send-state').textContent = `${e.message} Your recording is safe: press Send to try again.`;
      }
    };
  };

  if (laptop || !run.id || !run.where) { open(); return; }
  if (Date.now() - run.at > 30 * 60000 && ['task', 'finish', 'upload'].includes(run.where)) welcome(); else go({});
}

// Their private delete link. They have no account, so this address is the only way back to it.
async function viewMyTest(m) {
  const gone = (html) => guestPage(`<h1>${html[0]}</h1><section class="card stack"><p>${html[1]}</p></section>`); let t;
  try { t = (await api('/api/my-test', { method: 'POST', body: { key: m[1] } })).test; } catch (e) { if (e.code !== 'not_found') throw e; gone(['Nothing to delete', 'This recording isn\'t on Indy Vibe. It may have been deleted already, or reached its 90 days.']); return; }
  const who = esc(t.builder); const name = esc(t.app.name);
  guestPage(`<h1>Your test of ${name}</h1><section class="card stack"><p>${t.status === 'sent' ? `You sent it to ${who} on ${shortDate(t.sent_at)}. We'll delete it by ${shortDate(t.delete_after)}.` : `You started it for ${who}, but haven't sent it.`}</p><p>If you delete it now, ${t.status === 'sent' ? `${who} can't watch it any more, and nobody can get it back` : 'nobody can get it back'}.</p><div class="row full"><button type="button" class="danger" id="del">Delete my recording</button></div></section>`);
  $('#del').onclick = async () => { if (!confirm('Delete your recording? Nobody can get it back.')) return; $('#del').disabled = true;
    try { await api('/api/my-test/delete', { method: 'POST', body: { key: m[1] } }); gone(['Deleted', 'Your video, your name and your answers are gone from Indy Vibe. Copies of your name and answers in our backups go within 30 days.']); } catch (e) { $('#del').disabled = false; toast(e.message); } };
}
