// Free first tests (owner only). Works alongside the iPhone's own screen recorder: this page shows the tasks and
// notes the time of each tap; the video is uploaded afterwards. Loaded before app.js, which owns the router and helpers.
'use strict';

const FREE_CHIP = { ready: ['info', 'To record'], uploading: ['warn', 'Upload not finished'], uploaded: ['warn', 'Write it up'], shared: ['ok', 'Link ready'], done: ['ok', 'Tested by a member'], expired: ['info', 'Deleted after 90 days'], resting: ['info', 'Paused by builder'] };
const freeChip = (s) => `<span class="chip ${FREE_CHIP[s][0]}">${FREE_CHIP[s][1]}</span>`;
// A link that's been sent says whether anyone has pressed play. Unknown for links sent before 30 Dec 2026, until someone does.
const sharedChip = (t) => (t.status !== 'shared' || (!t.played_at && t.play_unknown) ? freeChip(t.status) : t.played_at ? '<span class="chip ok">Seen</span>' : '<span class="chip info">Not seen yet</span>');
// Taps live on this device while recording, so a Safari tab that iOS closes and reopens carries on where it was.
const freeRun = {
  key: (id) => `iv-free-${id}`,
  load(id) { try { return JSON.parse(localStorage.getItem(this.key(id))); } catch { return null; } },
  save(id, r) { localStorage.setItem(this.key(id), JSON.stringify(r)); },
  clear(id) { localStorage.removeItem(this.key(id)); },
};

async function viewFreeList() {
  const { tests, week } = await api('/api/free');
  const waiting = tests.filter((t) => t.place).sort((a, b) => a.place - b.place); const queue = waiting.filter((t) => t.stage === 'owner'); const others = waiting.filter((t) => t.stage !== 'owner');
  const STAGE = { open: ['info', 'Open to members'], taken: ['ok', 'Being tested'], locked: ['info', 'Hasn\'t given a test'], refused: ['warn', 'Task turned down'] }; const rest = tests.filter((t) => !t.place);
  main.innerHTML = `<h1>Free tests</h1>
  <section class="test-sec"><h2>Yours to record (${queue.length})</h2><p class="muted">${week.done} sent this week. Only members who joined before the change on 27 December 2026 can end up here, unless you choose to record one yourself.</p>
    ${queue.length ? `<ul class="records">${queue.map((t) => `<li class="app-row record bare"><div class="app-head"><div><a href="#/free/${t.id}"><strong>${esc(t.app_name)}</strong></a><div class="small muted">For ${esc(t.builder)} · promised by ${byDate(t.due)}${t.replacement ? ' · replaces a poor test' : ''}</div></div><div class="app-acts">${freeChip(t.status)}</div></div></li>`).join('')}</ul>` : '<p class="muted" style="margin:0">Nothing to do.</p>'}</section>
  ${others.length ? `<section class="test-sec"><h2>With members (${others.length})</h2><p class="muted">You only step in for one with a date, if nobody finishes it by the Friday before.</p><ul class="records">${others.map((t) => `<li class="app-row record bare"><div class="app-head"><div><a href="#/free/${t.id}"><strong>${esc(t.app_name)}</strong></a><div class="small muted">For ${esc(t.builder)}${t.due ? ` · promised by ${byDate(t.due)}` : ''}</div></div><div class="app-acts"><span class="chip ${STAGE[t.stage][0]}">${STAGE[t.stage][1]}</span></div></div></li>`).join('')}</ul></section>` : ''}
  <form id="ff" class="card" novalidate><h2>Add one yourself</h2><p class="muted small">For someone without an account.</p>
    <div class="field"><label for="f-name">App name</label><input id="f-name" maxlength="80" autocomplete="off"></div>
    <div class="field"><label for="f-link">Link to the app</label><input id="f-link" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="https://"><p class="hint">TestFlight, App Store, Google Play (testing or live) or website.</p></div>
    <div class="field"><label for="f-goal">What should someone new manage to do?</label><textarea id="f-goal" maxlength="400" aria-describedby="f-goal-h"></textarea><p class="hint" id="f-goal-h">A goal, not the buttons to press. For example: "Set up a reminder to water a basil plant every 3 days."</p></div>
    <button type="submit">Add test</button></form>
  <section class="test-sec"><h2>Other tests (${rest.length})</h2>${rest.length ? `<ul class="records">${rest.map((t) => `<li class="app-row record bare"><div class="app-head"><div><a href="#/free/${t.id}"><strong>${esc(t.app_name)}</strong></a><div class="small muted">Added ${fmtDate(t.created_at)}${t.played_at ? ` · first played ${fmtDate(t.played_at)}` : ''}</div></div><div class="app-acts">${sharedChip(t)}</div></div></li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}</section>`;
  $('#ff').onsubmit = async (ev) => {
    ev.preventDefault();
    try { const { test } = await api('/api/free', { method: 'POST', body: { app_name: $('#f-name').value, link: $('#f-link').value, goal: $('#f-goal').value } }); location.hash = `#/free/${test.id}`; }
    catch (e) { toast(e.message); }
  };
}

async function viewFree(m) {
  const { test: t } = await api(`/api/free/${m[1]}`);
  const r = freeRun.load(t.id);
  if ((t.resting && t.stage !== 'done') || ['locked', 'open', 'taken'].includes(t.stage) || (t.stage === 'done' && t.tester)) return freeWithMembers(t);
  if (t.status === 'uploaded' || t.status === 'shared') return freeReview(t);
  if (t.status === 'expired') { main.innerHTML = freeHead(t) + '<p class="note">The recording was deleted after 90 days.</p>'; return wireFreeDelete(t); }
  if (r && !r.finished) return freeRunning(t, r);
  if (r?.finished || t.status === 'uploading' || t.marks.length) return freeUpload(t, r);
  freeReady(t);
}

function freeWithMembers(t) {
  const say = { locked: `${esc(t.builder)} hasn't given a test yet, so this isn't open.`, open: t.due ? `Open to members. If nobody finishes it by the Friday before ${byDate(t.due)}, it becomes yours to record.` : 'Open to members. It stays open until one of them tests it, so there\'s nothing for you to do.', refused: 'You turned down its task, so it isn\'t open. Its builder can add the app again.',
    taken: 'A member is testing it now.', done: `${esc(t.tester)} tested it, so there's nothing for you to do.` }[t.stage];
  const paused = t.resting && !['done', 'taken'].includes(t.stage);
  const act = `<p style="margin:0">${paused ? `${esc(t.builder)} has paused testing, so there's nothing to do unless they resume it.` : say}</p>${!paused && ['locked', 'open'].includes(t.stage) ? '<div><button class="secondary" id="ftake">Record it myself instead</button></div>' : ''}`;
  main.innerHTML = t.app ? `${freeHead(t)}${freeApp(t, `${act}${freeTasks(t)}`)}` : `${freeHead(t)}<section class="card stack">${act}</section>`;
  if ($('#ftake')) $('#ftake').onclick = async () => { try { await api(`/api/free/${t.id}/take`, { method: 'POST' }); route(); } catch (e) { toast(e.message); } };
}
// The app's details, in the same card as the Test page (owner, 29 Dec 2026). `t.app` is empty for someone without an account.
const FREE_APP = { pending: ['warn', 'Not approved yet'], approved: ['ok', 'Approved'], rejected: ['bad', 'Rejected'], paused: ['info', 'Removed by its builder'] };
const freeApp = (t, more = '') => { const a = t.app; if (!a) return ''; const [cls, label] = FREE_APP[a.status];
  return `<ul class="records"><li class="app-row record"><div class="app-head"><div class="with-icon">${appIcon(a)}<div><strong>${esc(a.name)}</strong>${tagline(a)}<br><span class="small muted">${esc(a.platform_label)} · ${esc(a.category)} · by ${esc(t.builder)}</span></div></div><div class="app-acts"><span class="chip ${cls}">${label}</span></div></div>
    <div style="display:grid;gap:14px;padding-top:14px"><p style="margin:0"><strong>Main task:</strong> ${esc(t.goal)}</p>
    <p class="small muted" style="margin:0">Added ${fmtDate(a.added_at)}${a.approved_at ? ` · approved ${fmtDate(a.approved_at)}` : ''} · <a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">Open the app</a></p>${more}</div></li></ul>`; };
const freeTasks = (t) => `<details class="look" style="margin:0"><summary class="small">All ${t.tasks.length} tasks testers get</summary><ol>${t.tasks.map((g) => `<li>${esc(g)}</li>`).join('')}</ol></details>`;
const freeHead = (t) => `<p><a href="#/free">All free tests</a></p><h1>${esc(t.app_name)}</h1>`;
const freeOpen = (t, cls = 'secondary') => `<a class="btn ${cls}" href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">Open ${esc(t.app_name)}</a>`;
const FREE_DELETE = '<p style="margin-top:24px"><button class="danger" id="fdel">Delete this test</button></p>';
function wireFreeDelete(t) {
  if (!$('#fdel')) $('#main').insertAdjacentHTML('beforeend', FREE_DELETE);
  $('#fdel').onclick = async () => {
    if (!confirm(`Delete the test of ${t.app_name}? The recording and any link you've sent stop working. You can't undo this.`)) return;
    try { await api(`/api/free/${t.id}`, { method: 'DELETE' }); freeRun.clear(t.id); toast('Deleted.'); location.hash = '#/free'; } catch (e) { toast(e.message); }
  };
}

function freeReady(t) {
  main.innerHTML = `${freeHead(t)}${freeApp(t)}
  <section class="card"><h2>Before you record</h2><ol>
    <li>Install the app if it needs it, but <strong>don't open it yet</strong>.</li>
    <li>Turn on Do Not Disturb.</li>
    <li>Open Control Centre, <strong>touch and hold</strong> the record button, and turn the <strong>microphone on</strong>.</li>
    <li>Start recording, come back here and tap Start.</li></ol>
    <button id="fstart">I'm recording: start</button></section>
  <section class="card"><h2>The tasks</h2><ol>${t.tasks.map((g) => `<li>${esc(g)}</li>`).join('')}</ol></section>
  <p style="margin-top:16px"><button class="link" id="fskip">I've already recorded it: upload the video</button></p>`;
  $('#fstart').onclick = () => { freeRun.save(t.id, { start: Date.now(), task: 1, marks: [] }); route(); };
  $('#fskip').onclick = () => freeUpload(t, null);
  wireFreeDelete(t);
}

function freeRunning(t, r) {
  const last = r.task === t.tasks.length;
  main.innerHTML = `<p class="row spread"><strong>Task ${r.task} of ${t.tasks.length}</strong><span class="row"><span class="rec"><i class="rec-dot" aria-hidden="true"></i>Recording · <span id="fclock"></span></span></span></p>
  <section class="card stack"><h1>${esc(t.tasks[r.task - 1])}</h1><p class="muted"><strong>Read the task out loud first.</strong> Then say what you're looking for, what you expect and what surprises you.</p>${freeOpen(t)}</section>
  <section class="card stack"><button class="secondary" id="fstuck" style="width:100%;justify-content:center">I got stuck just now</button>
    <button id="fnext" style="width:100%;justify-content:center">${last ? 'Finished' : 'Done: next task'}</button>
    <p class="small muted" id="fcount" aria-live="polite"></p></section>
  <p style="margin-top:16px"><button class="link" id="frestart">Start again</button></p>`;
  const count = () => { const n = r.marks.filter((x) => x.kind === 'stuck').length; $('#fcount').textContent = n ? `Stuck ${n} ${n === 1 ? 'time' : 'times'} so far.` : ''; };
  const tick = () => { $('#fclock').textContent = fmtTime(Date.now() - r.start); };
  const timer = setInterval(tick, 1000); cleanup = () => clearInterval(timer); tick(); count();
  const mark = (kind) => { r.marks.push({ kind, task: r.task, t_ms: Date.now() - r.start }); freeRun.save(t.id, r); };
  $('#fstuck').onclick = () => { mark('stuck'); count(); toast('Noted. Carry on.'); };
  $('#fnext').onclick = () => {
    mark('task_done');
    if (last) { mark('finish'); r.finished = true; } else r.task++;
    freeRun.save(t.id, r); window.scrollTo(0, 0); route();
  };
  $('#frestart').onclick = () => { if (confirm('Start again? Stop your recording too, and make a new one.')) { freeRun.clear(t.id); route(); } };
}

function videoDuration(file) {
  return new Promise((res) => {
    const v = document.createElement('video'); const url = URL.createObjectURL(file);
    const done = (d) => { clearTimeout(timer); URL.revokeObjectURL(url); res(Number.isFinite(d) ? Math.round(d * 1000) : 0); };
    const timer = setTimeout(() => done(0), 10000);
    v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => done(v.duration); v.onerror = () => done(0); v.src = url;
  });
}

function freeUpload(t, r) {
  main.innerHTML = `${freeHead(t)}
  <section class="card stack"><h2>${r?.finished ? 'Stop recording, then upload' : 'Upload the recording'}</h2>
    ${r?.finished ? '<p>Tap the red recording indicator at the top of the screen and stop. The video saves to Photos.</p>' : ''}
    ${t.status === 'uploading' ? '<p class="note">The last upload didn\'t finish. Choose the same video and it carries on.</p>' : ''}
    <div><label for="ffile">Your screen recording</label><input type="file" id="ffile" accept="video/mp4,video/quicktime,video/webm"><p class="hint">Your iPhone may take a minute to prepare a long video. Use Wi-Fi.</p></div>
    <button id="fup" disabled>Upload</button>
    <div id="fprog" hidden><div class="progress" role="progressbar" aria-label="Upload" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="small muted" id="fptext" style="margin-top:6px"></p></div></section>
  ${r ? '<p style="margin-top:16px"><button class="link" id="fagain">Record it again instead</button></p>' : ''}`;
  const file = $('#ffile'); const up = $('#fup');
  file.onchange = () => { up.disabled = !file.files[0]; };
  if (r) $('#fagain').onclick = () => { if (confirm('Record it again? The times from this run are cleared.')) { freeRun.clear(t.id); api(`/api/free/${t.id}`, { method: 'PUT', body: { marks: [] } }).then(() => freeReady(t), (e) => toast(e.message)); } };
  up.onclick = async () => {
    const original = file.files[0]; let f = original; up.disabled = file.disabled = true; $('#fprog').hidden = false;
    const base = `/api/free/${t.id}`; let lock; let gone = false;
    const left = new AbortController(); cleanup = () => { gone = true; left.abort(); lock?.release?.().catch(() => {}); };
    const show = (n) => { const p = Math.min(100, Math.round((n / f.size) * 100)); if (gone) return; $('#fprog i').style.width = `${p}%`; $('.progress').setAttribute('aria-valuenow', p); $('#fptext').textContent = `${p}% of ${mb(f.size)}. Keep this page open.`; };
    try {
      show(0);
      lock = await navigator.wakeLock?.request('screen').catch(() => null);
      if (r) await api(base, { method: 'PUT', body: { marks: r.marks } });
      f = await smallerVideo(original, { bar: $('#fprog i'), text: $('#fptext'), signal: left.signal }); if (gone) return;
      const duration = await videoDuration(f);
      const mime = f.type || (/\.mov$/i.test(f.name) ? 'video/quicktime' : 'video/mp4');
      const { part_size: size, have } = await api(`${base}/upload`, { method: 'POST', body: { mime, bytes: f.size } });
      const got = new Set(have);
      for (let n = 1; (n - 1) * size < f.size; n++) {
        if (gone) return;
        if (!got.has(n)) await freePart(`${base}/parts/${n}`, f.slice((n - 1) * size, n * size));
        show(n * size);
      }
      await api(`${base}/complete`, { method: 'POST', body: { duration_ms: duration } });
      freeRun.clear(t.id);
      // The video is safe now, so a failure here only means pressing the button on the next page.
      if (!gone) try { await freeWriteUp(t.id, FreeAudio.fromFile(f), (s) => { if (!gone) $('#fptext').textContent = `Uploaded. ${s} Keep this page open.`; }, () => gone); } catch (e) { if (!gone) toast(e.message); }
      lock?.release?.().catch(() => {}); if (!gone) route();
    } catch (e) {
      lock?.release?.().catch(() => {}); if (gone) return;
      $('#fptext').textContent = `${e.message} Tap Upload to carry on from here.`; up.disabled = file.disabled = false;
    }
  };
  wireFreeDelete(t);
}
// Sound out of the video, transcribed a minute at a time (three at once), then the draft summary.
async function freeWriteUp(id, src, say, stopped = () => false) {
  say('Reading the sound.');
  const audio = await FreeAudio.open(src);
  if (!audio) throw new Error('There\'s no sound in this video, so there\'s no transcript. Was the microphone on?');
  for (let n = 0; n < audio.pieces; n += 3) {
    if (stopped()) return;
    say(`Making the transcript: ${Math.round((n / audio.pieces) * 100)}%.`);
    const jobs = [];
    for (let k = n; k < Math.min(n + 3, audio.pieces); k++) {
      const p = await audio.piece(k);
      const body = JSON.stringify({ audio: await FreeAudio.base64(p.bytes), start_ms: p.start_ms });
      jobs.push(freeRetry(() => api(`/api/free/${id}/pieces/${k}`, { method: 'PUT', body })));
    }
    await Promise.all(jobs);
  }
  if (stopped()) return;
  say('Writing the summary.');
  await freeRetry(() => api(`/api/free/${id}/write-up`, { method: 'POST', body: { pieces: audio.pieces } }));
}
const freePart = (path, blob) => freeRetry(() => api(path, { method: 'PUT', body: blob, headers: { 'content-type': 'application/octet-stream' } }));
// Phones drop the odd request, so try again a few times. Safe: the server keeps each part or piece it already has.
async function freeRetry(send) {
  for (let attempt = 1; ; attempt++) {
    try { return await send(); }
    catch (e) {
      if (attempt >= 4 || ['upload_limit', 'storage_full', 'bad_part_size', 'not_uploading', 'signed_out', 'ai_limit', 'has_transcript', 'bad_audio', 'too_long', 'incomplete'].includes(e.code)) throw e;
      await new Promise((res) => setTimeout(res, 1000 * attempt * attempt));
    }
  }
}

function freeAiCard(t) {
  if (!t.transcript) return `<section class="card stack"><h2>Transcript and summary</h2><p class="muted">Made by AI from the sound in the video. Takes a minute or two, and re-downloads the video, so use Wi-Fi.</p>
    <button class="secondary" id="fai">Make them</button><p class="small muted" id="faitext" role="status"></p></section>`;
  if (!t.transcript.length) return '<section class="card"><h2>Transcript and summary</h2><p class="note">No speech was found in this recording. Was the microphone on?</p></section>';
  const lines = `<details><summary><strong>Transcript</strong></summary><ul class="lines">${t.transcript.map((l) => `<li><button class="link" data-line="${l.t_ms}" aria-label="Play from ${fmtTime(l.t_ms)}">${fmtTime(l.t_ms)}</button><span>${esc(l.text)}</span></li>`).join('')}</ul></details>`;
  if (!t.ai) return `<section class="card stack"><h2>Transcript and summary</h2>${lines}<button class="secondary" id="fai">Write the summary</button><p class="small muted" id="faitext" role="status"></p></section>`;
  return `<section class="card stack"><h2>AI draft: check it against the video</h2>
    <div><label for="fsum">Summary</label><textarea id="fsum" maxlength="1500">${esc(t.summary)}</textarea></div>
    ${t.ai.price ? `<p class="small"><strong>On price:</strong> ${esc(t.ai.price)}</p>` : ''}
    ${t.ai.worked ? `<p class="small"><strong>What worked:</strong> ${esc(t.ai.worked)} <button class="link" id="fuse">Use this</button></p>` : ''}
    <div><h3>Places it thinks you got stuck</h3>${t.ai.stuck.length ? `<ul class="list">${t.ai.stuck.map((s, i) => `<li><div class="row spread"><button class="secondary" data-line="${s.t_ms}" aria-label="Play from ${fmtTime(s.t_ms)}">${fmtTime(s.t_ms)}</button><button class="link" data-take="${i}">Add to my list</button></div><p style="margin:8px 0 0">${esc(s.text)}</p></li>`).join('')}</ul>` : '<p class="muted">None found.</p>'}</div>
    ${lines}
    <label class="check"><input type="checkbox" id="fshow" ${t.show_ai ? 'checked' : ''}> I've read the summary and transcript: include them on the builder's page</label></section>`;
}

function freeReview(t) {
  let points = t.points; let offset = t.start_offset_ms; let saving = Promise.resolve();
  const shared = t.status === 'shared';
  main.innerHTML = `${freeHead(t)}<p>${sharedChip(t)}</p>
  <video id="fv" controls playsinline preload="metadata" src="/api/free/${t.id}/video"></video>
  ${t.marks.length ? '<p class="small muted" style="margin-top:8px">Times off? Pause where you tapped Start, then <button class="link" id="fsync">line them up from here</button></p>' : ''}
  <section class="card" style="margin-top:16px"><div class="row spread"><h2>Where you got stuck</h2><button class="secondary" id="fadd">Add one here</button></div>
    <p class="hint">"Add one here" uses the video's current time. Aim for three. Empty ones aren't sent.</p><ul class="list" id="fpts"></ul></section>
  ${freeAiCard(t)}
  <section class="card"><label for="fworked">What worked?</label><textarea id="fworked" maxlength="500">${esc(t.worked)}</textarea></section>
  <section class="card stack" id="fshare">${shared ? `<h2>${t.builder ? 'Sent' : 'Send it'}</h2><p>${t.builder ? `We've emailed ${esc(t.builder)} the link.` : 'The builder can watch with this link, no sign-in.'}</p>
    ${t.played_at ? `<p class="small">First played ${fmtDate(t.played_at)}. Anyone with the link can play it, so it may not have been ${t.builder ? esc(t.builder) : 'the builder'}.</p>` : t.play_unknown ? '' : '<p class="small">Nobody has pressed play yet.</p>'}
    <div class="row"><button id="fcopy">Copy message</button><a class="btn secondary" href="${esc(t.share_path)}" target="_blank" rel="noopener">See their page</a></div>`
    : `<h2>${t.builder ? `Send it to ${esc(t.builder)}` : 'Make the builder\'s link'}</h2><label class="check"><input type="checkbox" id="fok"> I've checked nothing private shows in the video</label><button id="fmake" disabled>${t.builder ? `Email it to ${esc(t.builder)}` : 'Make the link'}</button>`}</section>`;
  const v = $('#fv');
  const save = () => { // one at a time, in order, so a slow save can't overwrite a newer one
    const body = { points, worked: $('#fworked').value, start_offset_ms: offset, ...($('#fsum') ? { summary: $('#fsum').value, show_ai: $('#fshow').checked } : {}) };
    saving = saving.catch(() => {}).then(() => api(`/api/free/${t.id}`, { method: 'PUT', body }));
    saving.catch((e) => toast(e.message)); return saving;
  };
  const draw = () => {
    points.sort((a, b) => a.t_ms - b.t_ms);
    $('#fpts').innerHTML = points.map((p, i) => `<li><div class="row spread"><button class="secondary" data-go="${i}" aria-label="Play from ${fmtTime(p.t_ms)}">${fmtTime(p.t_ms)}</button><button class="link" data-rm="${i}" aria-label="Remove the one at ${fmtTime(p.t_ms)}">Remove</button></div>
      <textarea data-pt="${i}" maxlength="500" aria-label="What happened at ${fmtTime(p.t_ms)}" placeholder="What happened?" style="margin-top:8px">${esc(p.text)}</textarea></li>`).join('');
    $$('[data-go]').forEach((b) => b.onclick = () => { v.currentTime = points[b.dataset.go].t_ms / 1000; v.play().catch(() => {}); });
    $$('[data-rm]').forEach((b) => b.onclick = () => { points.splice(b.dataset.rm, 1); draw(); save(); });
    $$('[data-pt]').forEach((x) => { x.oninput = () => { points[x.dataset.pt].text = x.value; }; x.onchange = save; });
  };
  draw();
  $('#fworked').onchange = save;
  $$('[data-line]').forEach((b) => b.onclick = () => { v.currentTime = b.dataset.line / 1000; v.play().catch(() => {}); v.scrollIntoView({ block: 'nearest' }); });
  $$('[data-take]').forEach((b) => b.onclick = () => {
    const s = t.ai.stuck[b.dataset.take];
    const blank = points.find((p) => !p.text.trim() && Math.abs(p.t_ms - s.t_ms) < 20000); // your own tap near it: fill that in
    if (blank) blank.text = s.text; else points.push({ t_ms: s.t_ms, text: s.text });
    b.disabled = true; b.textContent = 'Added'; draw(); save();
  });
  if ($('#fsum')) { $('#fsum').onchange = save; $('#fshow').onchange = save; }
  if ($('#fuse')) $('#fuse').onclick = () => { $('#fworked').value = t.ai.worked; save(); toast('Added to What worked.'); };
  if ($('#fai')) $('#fai').onclick = async () => {
    let gone = false; const old = cleanup; cleanup = () => { gone = true; return old?.(); };
    const say = (s) => { if (!gone) $('#faitext').textContent = s; }; $('#fai').disabled = true;
    try {
      await save();
      if (t.transcript) { say('Writing the summary.'); await api(`/api/free/${t.id}/write-up`, { method: 'POST' }); }
      else await freeWriteUp(t.id, await FreeAudio.fromUrl(`/api/free/${t.id}/video`), say, () => gone);
      if (!gone) route();
    } catch (e) { if (!gone) { say(e.message); $('#fai').disabled = false; } }
  };
  $('#fadd').onclick = () => { const p = { t_ms: Math.round(v.currentTime * 1000), text: '' }; points.push(p); draw(); save(); $(`[data-pt="${points.indexOf(p)}"]`).focus(); };
  if ($('#fsync')) $('#fsync').onclick = () => {
    const now = Math.round(v.currentTime * 1000); const shift = now - offset; offset = now;
    points = points.map((p) => (p.mark_ms != null ? { ...p, t_ms: Math.max(0, p.t_ms + shift) } : p)); draw(); save().then(() => toast('Lined up.'), () => {});
  };
  if (shared) $('#fcopy').onclick = async () => {
    const pts = points.filter((p) => p.text.trim()); const worked = $('#fworked').value.trim();
    const msg = `Here's your test: ${location.origin}${t.share_path}\n\nWhere I got stuck:\n${pts.map((p, i) => `${i + 1}. ${fmtTime(p.t_ms)} ${p.text.trim()}`).join('\n')}\n${worked ? `\nWhat worked: ${worked}\n` : ''}\nWas that useful? Is there anything you'll change?`;
    save(); try { await navigator.clipboard.writeText(msg); toast('Copied. Paste it to the builder.'); } catch { prompt('Copy this message:', msg); }
  };
  else {
    $('#fok').onchange = (e) => { $('#fmake').disabled = !e.target.checked; };
    $('#fmake').onclick = async () => { try { await save(); await api(`/api/free/${t.id}/share`, { method: 'POST' }); route(); } catch (e) { toast(e.message); } };
  }
  wireFreeDelete(t);
}
