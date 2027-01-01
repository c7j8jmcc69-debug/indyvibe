// Paid testers' pages (src/samples.js), the owner's page for them, and "Hear from people outside the club" for members
// (src/paid-tests.js). Uses the helpers in app.js, which loads after this file. All of it is hidden until the server says it's on.
'use strict';

// Who's signed in on the paid tester's side, if anyone. Not api(): being signed out here isn't a reason to send a member to sign in.
async function findTester() {
  if (!(await info).samples) return null;
  const r = await fetch('/api/tester', { credentials: 'same-origin' }).catch(() => null);
  state.tester = r?.ok ? (await r.json()).tester : null;
  return state.tester;
}
// Someone who only tests for pay sees only their own page. The server refuses everything else too.
function testerHeader() {
  const only = !!state.tester && !state.me;
  document.body.classList.toggle('tester-only', only);
  if (!only) return;
  $('#top').hidden = false; $('#who-name').textContent = state.tester.first_name; $('#nav-tester').hidden = false;
}

async function viewTester() {
  const t = await findTester();
  if (!t) { location.hash = '#/signin'; return; }
  if (t.member && !state.me) await refreshMe();
  testerHeader();
  const name = esc(t.first_name);
  const center = (pic, w, h, title, html) => `<section class="card stack" style="text-align:center"><img class="mascot" src="${pic}.webp" width="${w}" height="${h}" alt="" style="margin:auto"><h1>${title}</h1>${html}</section>`;
  const mail = `<section class="card"><label class="check"><input type="checkbox" id="t-mail" ${t.emails ? 'checked' : ''}> <span>Email me when a paid test might suit me</span></label><p class="hint" id="t-mail-said" role="status">There are none yet. You can change this at any time.</p></section>`;
  const leave = '<section class="card"><h2>Your details</h2><p class="small">' + `Signed in as ${esc(t.email)}. To change your answers, <a href="#/testers">fill in the form again</a> with the same email.</p><button class="link" id="t-off">Come off the list and delete my details</button></section>`;
  const wrap = (html) => { main.innerHTML = `<div style="max-width:640px;margin:0 auto">${html}</div>`; };
  if (['invited', 'again'].includes(t.status)) { sampleBrief(t, leave); return; }
  if (t.status === 'waiting') wrap(center('jlo-star', 316, 400, `You're on the list, ${name}`, '<p>Paid tests start when Indy Vibe launches. We\'re working hard to do that as soon as we can, and by 30 April 2027 at the latest. When we\'re ready we\'ll email you a short sample test. Being on the list doesn\'t guarantee you work.</p>') + leave);
  if (t.status === 'sent') wrap(center('jlo-star', 316, 400, 'Got it, thank you', '<p>A person at Indy Vibe will watch your sample. We\'ll email you either way, so there\'s no need to check back here.</p>') + leave);
  if (t.status === 'approved') wrap(center('duo-party', 400, 302, 'You\'re approved', '<p>There are no paid tests yet. When one might suit you, we\'ll email you what it involves and what it pays, and you choose whether to take it. We can\'t promise when, or how many you\'ll get.</p>') + mail + leave);
  if (t.status === 'declined') wrap(`<section class="card stack"><h1>We won't be offering you paid tests</h1><p>Thanks for recording a sample.</p><p class="note">${esc(t.note).replace(/\n/g, '<br>')}</p><p class="small muted">If you think we got this wrong, email <a href="mailto:hello@indyvibe.app">hello@indyvibe.app</a>.</p></section>${leave}`);
  leaveButton();
  if ($('#t-mail')) $('#t-mail').onchange = async (ev) => {
    const on = ev.target.checked;
    try { await api('/api/tester', { method: 'PUT', body: { emails: on } }); $('#t-mail-said').textContent = on ? 'Saved. We\'ll email you when one might suit you.' : 'Saved. We won\'t email you about paid tests.'; } catch (e) { ev.target.checked = !on; toast(e.message); }
  };
}
function leaveButton() {
  $('#t-off').onclick = async () => {
    if (!confirm('Come off the list? This deletes your name, email, answers and any sample recording. It can\'t be undone.')) return;
    try {
      await api('/api/tester', { method: 'DELETE' }); const both = !!state.me; state.tester = null; testerHeader(); if (!both) $('#top').hidden = true; else refreshMe().catch(() => {});
      main.innerHTML = `<div style="max-width:560px;margin:0 auto"><h1>You're off the list</h1><p>We've deleted your details.${both ? ' Your club account stays. <a href="#/build">Go to your apps</a>.' : ' You can <a href="#/testers">join again</a> whenever you like.'}</p></div>`;
    } catch (e) { toast(e.message); }
  };
}

// ---------- the sample: get ready, record, check and send ----------
const SAMPLE_MAX_MS = 15 * 60000;
const SAMPLE_SITE = 'https://indyvibe.app';
const sampleTasks = (t) => [`Say today's words out loud: ${t.words}.`, 'Find out what a free member gets. Say what you\'re looking at and what you expect to happen.', 'Tell us one thing that confused you, and why.'];
const sampleSteps = (n) => `<div class="steps" aria-label="Steps">${['Get ready', 'Record', 'Check and send'].map((s, i) => `<span ${i === n ? 'aria-current="step"' : ''}>${i + 1}. ${s}</span>`).join('')}</div>`;

function sampleBrief(t, leave) {
  const sim = LOCAL && new URLSearchParams(location.hash.split('?')[1] || '').get('sim') === '1';
  const canRecord = sim || (!HANDHELD && !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder));
  const again = t.status === 'again';
  main.innerHTML = `${sampleSteps(0)}<h1>${again ? 'Nearly there: one more go' : `Hi ${esc(t.first_name)}, record a short sample`}</h1>
  ${again ? `<div class="note" style="margin-bottom:20px"><p><strong>What to change</strong></p><p>${esc(t.note).replace(/\n/g, '<br>')}</p></div>` : '<p>We check your sound, and that we can hear you think out loud. It takes about 5 minutes.</p>'}
  ${canRecord ? '' : `<p class="note" style="margin-bottom:20px"><strong>This needs a laptop.</strong> ${HANDHELD ? 'Phones and tablets can\'t record it. Open club.indyvibe.app on your laptop and sign in with the same email: your sample is waiting there.' : 'This browser can\'t record a window. Use Chrome, Edge, Firefox or Safari on a laptop.'}</p>`}
  <p class="note"><strong>The sample isn't paid.</strong> There are no paid tests yet, and being approved doesn't guarantee you any.</p>
  <div class="grid two" style="align-items:start;margin-top:20px">
    <section class="card stack"><h2>What you'll do</h2>
      <ol><li>Say today's words out loud: <strong>${esc(t.words)}</strong>.</li><li>On our website, find out what a free member gets. Say what you're looking at and what you expect to happen.</li><li>Tell us one thing that confused you.</li></ol>
      <p class="hint">Everyone gets different words, so we know the recording is new and it's yours.</p>
      <p class="small"><strong>The website is being tested, not you.</strong> Honest is more useful than kind.</p></section>
    ${!canRecord ? '' : `<section class="card stack"><div class="row" style="flex-wrap:nowrap"><img class="mascot" src="indy-headphones.webp" width="272" height="400" alt="" style="width:48px"><h2 style="margin:0">Before you record</h2></div>
      <div class="setup"><label class="check"><input type="checkbox" class="bc"> <span>Open our website in a new window: <a href="${SAMPLE_SITE}" target="_blank" rel="noopener">indyvibe.app</a>${window.documentPictureInPicture ? '' : '. Put it beside this window, so you can see the steps.'}</span></label>
      <label class="check"><input type="checkbox" class="bc"> <span>Hide anything private, such as email and messages, and turn on Do Not Disturb.</span></label></div>
      <div class="row"><button type="button" class="secondary" id="mic">Check my microphone</button><span id="mic-state" class="small" aria-live="polite">${sim ? 'Simulated voice: no microphone needed.' : 'Press it, then say your name out loud.'}</span></div>
      <div class="meter" aria-hidden="true"><i id="mic-level"></i></div>
      <p class="small">Share <strong>only the website's window</strong>, never your whole screen. We record that window and your voice, never your camera. Only Indy Vibe can watch it. We delete it 30 days after we've decided, or straight away if you come off the list.</p>
      <p class="small">Never type a real password or card number in an app you're testing.</p>
      <div class="setup"><label class="check"><input type="checkbox" class="bc"> <span>I agree to record that window and my voice for this unpaid sample.</span></label></div>
      <button id="go" disabled><span class="rec-dot still" aria-hidden="true"></span><span id="go-text">Start recording</span></button>
      ${LOCAL && !sim ? '<p class="hint">Local copy: <a href="#/tester?sim=1">use a simulated screen and voice</a>.</p>' : ''}</section>`}</div>
  <div style="margin-top:24px">${leave}</div>`;
  leaveButton();
  if (!canRecord) return;
  let mic = sim;
  const update = () => { if ($('#go')) goReady($$('.bc:checked').length + (mic ? 1 : 0), $$('.bc').length + 1); };
  $$('.bc').forEach((c) => c.onchange = update); update();
  $('#mic').onclick = async () => {
    const mc = new IV.MicCheck(); const said = $('#mic-state');
    try {
      await mc.start((l, peak) => {
        if (!said.isConnected) return;
        $('#mic-level').style.width = `${Math.round(l * 100)}%`;
        if (peak > 0.25 && !mic) { mic = true; said.innerHTML = '<span class="chip ok">✓ We can hear you</span>'; update(); setTimeout(() => mc.stop(), 800); }
      });
      said.textContent = 'Listening… say your name.'; cleanup = () => mc.stop();
      setTimeout(() => { if (!mic) { mc.stop(); said.innerHTML = '<span class="chip bad">✗ We couldn\'t hear you</span> Check the microphone is on and not muted, then try again.'; } }, 8000);
    } catch { said.innerHTML = '<span class="chip bad">✗ No microphone access</span> Allow the microphone for this site in your browser, then try again.'; }
  };
  $('#go').onclick = async () => {
    $('#go').disabled = true;
    try { await sampleRecord(t, sim); } catch (e) { toast(e.name === 'NotAllowedError' ? 'Recording didn\'t start: sharing or the microphone was not allowed.' : e.message); update(); }
  };
}

async function sampleRecord(t, sim) {
  const tasks = sampleTasks(t); let current = 1; let pip = null;
  const rec = new IV.Recorder({ simulated: sim, getLabel: () => tasks[current - 1] || 'Done', onTick, onStop: () => {} });
  const surface = await rec.capture();
  if (surface === 'monitor') toast('You shared your whole screen. Anything on it will be recorded.');
  let made;
  try { made = await api('/api/samples', { method: 'POST', body: { mime: rec.mime || 'video/webm' } }); }
  catch (e) { [rec.display, rec.mic].forEach((s) => s?.getTracks().forEach((x) => x.stop())); rec.cleanupSim?.(); rec.ctx?.close(); throw e; } // nothing was recorded, so let go of their screen
  const uploader = new IV.PartUploader(made.recording_id, made.part_size); rec.start(uploader);
  window.scrollTo(0, 0); leaving = { hash: location.hash, msg: 'Stop recording and leave this page? The recording will be lost.' };
  document.body.classList.add('testing');
  main.innerHTML = `${sampleSteps(1)}<section class="card stack"><div class="row"><span class="rec"><span class="rec-dot" aria-hidden="true"></span>Recording · <span data-clock>0:00</span></span> <span class="small muted">Nobody sees it until you send it</span></div>
    <p>Switch to our website's window and keep talking all the time. ${window.documentPictureInPicture ? 'Your steps float above your other windows.' : 'Keep this window beside it, so you can see your steps.'}</p>
    <div class="meter" aria-hidden="true"><i id="lvl"></i></div><p id="silence" class="note small" hidden role="alert">We can't hear you. Keep talking: say what you're looking for and what you expect.</p>
    <p id="resized" class="note bad small" hidden role="alert">The shared window changed size. Put it back to how it was, or the rest of the video may not play.</p>
    <div class="row"><button id="stop" class="danger">Stop recording</button>${window.documentPictureInPicture ? '<button class="secondary" id="reopen">Show the floating guide again</button>' : ''}</div></section>
    <div class="guide" id="guide-home" style="margin-top:24px"></div>`;
  const roots = () => [$('#guide-home'), pip?.document.body].filter(Boolean);
  const paint = () => roots().forEach((root) => {
    const last = current === tasks.length;
    root.innerHTML = `<div class="guide-top"><span class="rec"><span class="rec-dot" aria-hidden="true"></span>Recording · <span data-clock>${fmtTime(rec.now())}</span></span><span class="guide-step">Step ${current} of ${tasks.length}</span></div>
      <h3 style="margin:.4em 0">${esc(tasks[current - 1])}</h3>${current === 2 ? '<p class="small">Keep talking as you go, even when it\'s easy.</p>' : ''}
      <div class="row"><button data-next>${last ? 'Done, stop recording' : 'Done, next step'}</button></div>
      ${current > 1 ? '<p class="guide-links"><button class="link small" data-prev>← Back to the last step</button></p>' : ''}`;
    $('[data-next]', root).onclick = () => { if (last) rec.stop(); else { current++; paint(); } };
    if (current > 1) $('[data-prev]', root).onclick = () => { current--; paint(); };
  });
  const float = async () => {
    if (!window.documentPictureInPicture) return;
    try {
      pip = await documentPictureInPicture.requestWindow({ width: 360, height: 380 });
      [...document.styleSheets].forEach((s) => { try { const st = pip.document.createElement('style'); st.textContent = [...s.cssRules].map((r) => r.cssText).join('\n'); pip.document.head.appendChild(st); } catch { /* cross-origin */ } });
      pip.document.body.className = 'guide'; pip.addEventListener('pagehide', () => { pip = null; }); paint();
    } catch { /* needs a press first; the guide on this page stays */ }
  };
  paint(); float(); if ($('#reopen')) $('#reopen').onclick = float;
  function onTick({ ms, level, silentFor, resized }) {
    if (!$('#lvl')) return;
    [document, pip?.document].forEach((d) => d?.querySelectorAll('[data-clock]').forEach((c) => { c.textContent = fmtTime(ms); }));
    $('#lvl').style.width = `${Math.round(level * 100)}%`; $('#silence').hidden = silentFor < 20000; $('#resized').hidden = !resized;
    if (ms > SAMPLE_MAX_MS) rec.stop();
  }
  $('#stop').onclick = () => rec.stop();
  const closeGuide = () => { if (pip) { pip.close(); pip = null; } };
  rec.onStop = () => { closeGuide(); sampleSend(rec, uploader, made.recording_id); };
  cleanup = async () => { if (!rec.stopped) { rec.onStop = () => {}; await rec.stop(); uploader.cancelled = true; api(`/api/recordings/${made.recording_id}`, { method: 'DELETE' }).catch(() => {}); } closeGuide(); };
}

function sampleSend(rec, uploader, id) {
  cleanup = null; window.scrollTo(0, 0); document.body.classList.remove('testing');
  leaving = { hash: location.hash, msg: 'Leave without sending? This recording will be lost.' };
  const quiet = rec.voiceShare < 0.3; const short = rec.durationMs < 120000;
  main.innerHTML = `${sampleSteps(2)}<h1>Check and send</h1><div class="grid two" style="align-items:start">
    <section class="card stack"><video controls playsinline src="${URL.createObjectURL(rec.blob)}"></video>
      <p class="small muted">${fmtTime(rec.durationMs)} · ${mb(rec.blob.size)} · you were talking about ${Math.round(rec.voiceShare * 100)}% of the time</p>
      ${quiet ? '<p class="note bad small"><strong>We may not be able to hear you.</strong> We heard your voice for less than a third of it. You can still send it, or record again.</p>' : ''}
      ${short ? '<p class="note small">This is quite short. A sample usually takes about 5 minutes.</p>' : ''}</section>
    <form class="card stack" id="sm" novalidate><div class="field"><label for="sm-c">One thing that confused you <span class="muted small">(optional if you said it out loud)</span></label><textarea id="sm-c" maxlength="1000"></textarea></div>
      <p class="small">When you send it, a person at Indy Vibe watches it. Nobody else can.</p>
      <div class="row"><button type="submit">Send my sample</button><button type="button" class="danger" id="sm-x">Discard</button></div><p class="small" id="sm-s" aria-live="polite"></p></form></div>`;
  $('#sm-x').onclick = async () => {
    if (!confirm('Discard this recording? It\'s deleted, and you can record again.')) return;
    uploader.cancelled = true; await api(`/api/recordings/${id}`, { method: 'DELETE' }).catch(() => {}); leaving = null; toast('Discarded.'); route();
  };
  $('#sm').onsubmit = async (ev) => {
    ev.preventDefault(); const b = $('button[type=submit]', ev.target); if (b.disabled) return; b.disabled = $('#sm-x').disabled = true; $('#sm-s').textContent = 'Sending. Keep this page open.';
    try { uploader.onProgress = (n) => { if ($('#sm-s')) $('#sm-s').textContent = `Sending: ${mb(n)} of ${mb(rec.blob.size)}. Keep this page open.`; };
      if (uploader.failed) { uploader = resend(uploader, rec.blob); }
      await uploader.finish(); await api(`/api/recordings/${id}/complete`, { method: 'POST', body: { duration_ms: rec.durationMs, voice_share: rec.voiceShare, confused: $('#sm-c').value } });
      leaving = null; route();
    } catch (e) { b.disabled = $('#sm-x').disabled = false; $('#sm-s').textContent = `${String(e.message).replace(/[.\s]+$/, '')}. Your recording is safe: press Send to try again.`; }
  };
}
// After a lost connection the old queue stays broken, so send the whole recording again from the copy in this page.
function resend(old, blob) {
  const up = new IV.PartUploader(old.id, old.size, old.onProgress);
  for (let off = 0; off < blob.size; off += old.size) up.enqueue(blob.slice(off, off + old.size));
  return up;
}

// ---------- owner ----------
const PANEL_STATE = { waiting: ['info', 'Waiting'], invited: ['warn', 'Invited, not recorded yet'], again: ['warn', 'Recording again'], sent: ['ok', 'Sample to watch'], approved: ['ok', 'Approved'], declined: ['info', 'Turned down'] };
// Members who said they'd use paid testers. Also on the waiting-list page while samples are off (app.js).
const demandList = (d) => { const want = d.demand || []; return d.demand ? `<section class="owner-sec"><h2>Members who'd use paid testers (${want.length})</h2>${want.length ? `<ul class="records">${want.map((x) => `<li class="record bare"><div><strong>${esc(x.first_name)}</strong> · ${x.plan === 'free' ? 'free member' : 'full member'} · ${x.testers} tester${x.testers === 1 ? '' : 's'} at £${x.price} a test</div></li>`).join('')}</ul>` : '<p class="empty">Nobody has said so yet.</p>'}</section>` : ''; };
function ownerPanel(d) {
  const names = { iphone: 'iPhone', android: 'Android', laptop: 'Laptop' };
  const busy = d.testers.filter((t) => ['invited', 'again', 'sent'].includes(t.status)).length; const full = busy >= d.at_once;
  const about = (t) => [t.devices.map((x) => names[x]).join(', '), t.age_band, t.region, t.work, t.new_apps && `new apps ${t.new_apps}`, t.interests.join(', ')].filter(Boolean).map(esc).join(' · ');
  const tell = (s, act, label, title, text) => `<details class="look"><summary class="small">${label}</summary><form class="stack" data-tell="${act}" data-id="${s.id}" novalidate>
    <div class="field"><label for="${act}-${s.id}">Message to ${esc(s.first_name)}</label><textarea id="${act}-${s.id}" rows="4" maxlength="500">${esc(text)}</textarea><p class="hint">${title}</p></div><div><button type="submit" class="${act === 'decline' ? 'danger' : 'secondary'}">${act === 'decline' ? 'Turn down and send' : 'Ask and send'}</button></div></form></details>`;
  const share = (s) => (s.voice_share == null ? 'Talking not measured' : `Talking ${Math.round(s.voice_share * 100)}% of the time`);
  main.innerHTML = `<p><a href="#/owner">← Owner's queue</a></p><h1>Paid testers</h1><p class="muted">Nobody is approved or turned down automatically.</p>
  <section class="owner-sec"><h2>Samples to watch (${d.samples.length})</h2>${d.samples.length ? `<ul class="records">${d.samples.map((s) => `<li class="stack record"><div><strong>${esc(s.first_name)}</strong> · ${fmtTime(s.duration_ms)} · sent ${fmtDate(s.sent_at)}${s.tries_left ? '' : ' · second go'}</div>
    <p><strong>Listen for:</strong> ${esc(s.words)}</p><video controls playsinline preload="metadata" src="api/recordings/${s.id}/video" style="max-height:320px"></video>
    <p class="small">${share(s)}${s.voice_share != null && s.voice_share < 0.3 ? ' <span class="chip warn">Quiet: we look for 30%</span>' : ''}</p>${s.confused ? `<p class="small"><strong>What confused them:</strong> ${esc(s.confused)}</p>` : ''}
    <div class="row"><button class="secondary" data-ok="${s.id}" data-name="${esc(s.first_name)}">Approve</button></div>
    ${s.tries_left ? tell(s, 'again', 'Ask for another go', 'They get this by email and see it on their page, with new words to say.', 'We couldn\'t hear you for most of it. Please check your microphone, and keep talking about what you\'re looking at and what you expect to happen.') : ''}
    ${tell(s, 'decline', 'Turn down', 'They get this by email. Say what was missing, kindly.', '')}</li>`).join('')}</ul>` : '<p class="empty">Nothing to watch.</p>'}</section>
  ${demandList(d)}
  <section class="owner-sec"><h2>People (${d.testers.length})</h2><p class="small muted">Each invited person records about 5 unpaid minutes for you to watch. ${d.at_once} at a time: ${busy} now.${d.open ? '' : ' The list is closed: nobody new can join.'}</p>
  ${d.testers.length ? `<ul class="records">${d.testers.map((t) => { const [k, l] = PANEL_STATE[t.status]; const lap = t.devices.includes('laptop'); return `<li class="stack record"><div><strong>${esc(t.first_name)}</strong> <span class="chip ${k}">${l}</span><br><span class="small"><a href="mailto:${esc(t.email)}">${esc(t.email)}</a> · joined ${fmtDate(t.joined_at)}</span></div>
    <p class="small">${about(t)}</p><div class="row">${t.status === 'waiting' ? `<button class="secondary" data-inv="${t.id}" data-name="${esc(t.first_name)}" ${lap && !full ? '' : 'disabled'}>Invite to record a sample</button>${lap ? full ? '<span class="small muted">Decide on one first.</span>' : '' : '<span class="small muted">Needs a laptop, and they didn\'t say they have one.</span>'}` : ''}<button class="link" data-panel-rm="${t.id}" aria-label="Remove ${esc(t.first_name)}">Remove</button></div></li>`; }).join('')}</ul>` : '<p class="empty">Nobody yet.</p>'}</section>`;
  const act = (b, ask, path, body, said) => async () => {
    if (ask && !confirm(ask)) return; b.disabled = true;
    try { const r = await api(path, body); toast(r.emailed === false ? 'Saved, but the email didn\'t send. Tell them yourself.' : said); route(); } catch (e) { toast(e.message); b.disabled = false; }
  };
  $$('[data-inv]').forEach((b) => b.onclick = act(b, `Invite ${b.dataset.name}? We email them now.`, `/api/admin/panel/${b.dataset.inv}/invite`, { method: 'POST' }, 'Invited.'));
  $$('[data-ok]').forEach((b) => b.onclick = act(b, `Approve ${b.dataset.name}? We email them now.`, `/api/admin/samples/${b.dataset.ok}/approve`, { method: 'POST' }, 'Approved.'));
  $$('[data-panel-rm]').forEach((b) => b.onclick = act(b, 'Remove this person and delete their details and sample? They aren\'t told.', `/api/admin/panel/${b.dataset.panelRm}`, { method: 'DELETE' }, 'Removed.'));
  $$('[data-tell]').forEach((f) => f.onsubmit = (ev) => {
    ev.preventDefault(); const box = $('textarea', f); if (!box.value.trim()) { fieldError(box, 'Tell them why, in a sentence or two.'); return; }
    act($('button', f), '', `/api/admin/samples/${f.dataset.id}/${f.dataset.tell}`, { method: 'POST', body: { note: box.value } }, 'Sent.')();
  });
}

// ---------- members: would you use paid testers? ----------
const outsideCard = () => `<section class="card" style="margin-top:24px"><h2>Hear from people outside the club</h2><p>We're planning paid UK testers, from £15 a test. Would you use them?</p><a class="btn secondary" href="#/outside">See how it would work</a></section>`;
async function viewOutside() {
  if (!(await info).paid_tests) { location.hash = '#/build'; return; }
  const [d] = await Promise.all([api('/api/paid-tests'), state.me ? null : refreshMe()]);
  const pounds = (p) => { const n = p * 0.4; return Number.isInteger(n) ? `£${n}` : `£${n.toFixed(2)}`; };
  const draw = (cur, edit) => {
    const counts = [1, 3, 5, 10]; const prices = [15, 20, 30]; let testers = cur?.testers || 0; let price = cur?.price || 0;
    main.innerHTML = `<p><a href="#/build">← Your apps</a></p><div style="max-width:680px"><h1>Hear from people outside the club</h1>
    <p class="note"><strong>Not open yet.</strong> We're finding out who'd use this before we build it. There's nothing to buy, and we don't have a date.</p>
    <section class="card stack" style="margin-top:20px"><h2>How it would work</h2><ul class="tight">
      <li><strong>UK testers, aged 18 or over, paid by us.</strong> You'd say who your app is for, and we'd look for people like them.</li>
      <li><strong>You'd choose the price, from £15 a test.</strong> 40% goes to the tester. The rest covers finding them, checking the recording and payment fees.</li>
      <li><strong>Pay as you go.</strong> On top of full membership, with no second subscription.</li>
      <li><strong>Swaps stay as they are.</strong> You'd still earn credits and spend them on tests from other members.</li></ul></section>
    ${cur && !edit ? `<section class="card stack"><h2>Thanks, that helps</h2><p>You'd use <strong>${cur.testers} tester${cur.testers === 1 ? '' : 's'} at £${cur.price} a test</strong>. This isn't an order, and we won't charge you.</p><div class="row"><button class="secondary" id="o-edit">Change it</button><button class="link" id="o-off">I wouldn't use it</button></div></section>`
    : `<form class="card stack" id="o" novalidate><h2>Would you use it?</h2>
      ${isFree() ? '<p class="small muted">It would be for full members. You can still tell us you\'d use it.</p>' : ''}
      <fieldset class="pick" style="border:0;padding:0;margin:0"><legend><strong>How many testers at a time?</strong></legend><div class="row" id="o-n" tabindex="-1">${counts.map((n) => `<button type="button" data-n="${n}" aria-pressed="${n === testers}">${n}</button>`).join('')}</div></fieldset>
      <fieldset class="pick" style="border:0;padding:0;margin:12px 0 0"><legend><strong>What would you pay for each test?</strong></legend><div class="row">${prices.map((n) => `<button type="button" data-p="${n}" aria-pressed="${n === price}">£${n}</button>`).join('')}</div></fieldset>
      <div class="field"><label for="o-p">Or any amount, in pounds</label><input id="o-p" class="short" inputmode="numeric" maxlength="5" value="${price && !prices.includes(price) ? price : ''}" aria-describedby="o-h"><p class="hint" id="o-h" aria-live="polite"></p></div>
      <div class="row"><button type="submit">I'd use this</button></div><p class="hint">This isn't an order, and we won't charge you.</p></form>`}</div>`;
    if ($('#o-edit')) {
      $('#o-edit').onclick = () => draw(cur, true);
      $('#o-off').onclick = async () => { try { await api('/api/paid-tests', { method: 'DELETE' }); toast('Removed.'); draw(null); } catch (e) { toast(e.message); } };
      return;
    }
    const show = () => {
      $$('[data-n]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.n) === testers)); $$('[data-p]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.p) === price));
      $('#o-h').textContent = price >= d.min_price ? `Each tester would get ${pounds(price)}.` : `The least is £${d.min_price} a test.`;
    };
    $$('[data-n]').forEach((b) => b.onclick = () => { testers = Number(b.dataset.n); clearError($('#o-n')); show(); });
    $$('[data-p]').forEach((b) => b.onclick = () => { price = Number(b.dataset.p); $('#o-p').value = ''; clearError($('#o-p')); show(); });
    $('#o-p').oninput = () => { price = /^\d+$/.test($('#o-p').value.trim().replace(/^£/, '')) ? Number($('#o-p').value.trim().replace(/^£/, '')) : 0; show(); };
    show();
    $('#o').onsubmit = async (ev) => {
      ev.preventDefault();
      if (showMissing(['o-n', 'o-p'], [!testers && ['o-n', 'Choose how many testers.'], price < d.min_price && ['o-p', price || $('#o-p').value.trim() ? `Type a whole number of pounds, ${d.min_price} or more.` : 'Choose a price, or type one.']])) return;
      try { const r = await api('/api/paid-tests', { method: 'PUT', body: { testers, price } }); draw(r.interest); window.scrollTo(0, 0); } catch (e) { formError($('#o'), e.message); }
    };
  };
  draw(d.interest);
}
