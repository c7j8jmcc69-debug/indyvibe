// The fix list on a builder's results page (src/fix-list.js). Loaded before app.js, which has esc, fmtTime, fmtDate, api and $.
'use strict';
const FIX_EFFECT = { ended: ['bad', 'Ended the test'], lost: ['warn', 'Lost their way'], slowed: ['warn', 'Slowed them down'], paused: ['info', 'Made them pause'] };
const fixTook = (x) => (x.ms == null ? 'not finished' : x.ms < 60000 ? `${Math.max(1, Math.round(x.ms / 1000))} seconds` : `${Math.floor(x.ms / 60000)} min ${Math.round((x.ms % 60000) / 1000)} s`) + (x.stuck ? `, got stuck${x.stuck > 1 ? ` ${x.stuck} times` : ''}` : '') + (x.ease ? `, ${x.ease} of 5 for ease` : '');

function fixListHtml(a) {
  const f = a.fix_list; if (!f) return '';
  const wrap = (html) => `<section class="fixes" id="fix-${a.id}" aria-labelledby="fix-h-${a.id}"><h3 id="fix-h-${a.id}">What to fix</h3>${html}</section>`;
  if (f.status === 'waiting') return wrap(`<p class="note" role="status"><strong>We're writing your fix list.</strong> It takes about 10 minutes. You can watch the video while you wait, or come back later.</p>`);
  if (f.status === 'none') return wrap(`<p class="note">${esc(a.tester_name)} didn't say enough for us to write a fix list. Watch the video to see what they did.</p>`);
  if (f.status === 'failed') return wrap('<p class="note">We couldn\'t write a fix list for this test. We\'ve been told. The video has everything they said.</p>');
  const jump = (q) => `<button type="button" class="link" data-jump="${a.id}" data-t="${Math.max(0, q.t_ms - 2000)}" aria-label="Play from ${fmtTime(q.t_ms)}">${fmtTime(q.t_ms)}</button>`;
  const item = (p, i) => { const [cls, label] = FIX_EFFECT[p.effect] || FIX_EFFECT.slowed; return `<li>
    <div class="row spread"><h4>${f.problems.length > 1 || f.more ? `${i + 1}. ` : ''}${esc(p.title)}</h4><span class="chip ${cls}">${label}</span></div>
    <p>${esc(p.what)}</p>
    <ul class="said">${p.quotes.map((q) => `<li>${jump(q)}<q>${esc(q.text)}</q></li>`).join('')}</ul>
    <p><strong>Try this:</strong> ${esc(p.fix)}</p>
    ${p.check_video ? `<p class="small muted"><strong>Check the video:</strong> ${esc(p.check_video)}</p>` : ''}
    ${p.prompt ? `<div><button type="button" class="secondary" data-fix-copy="${i}" aria-label="Copy the prompt for problem ${i + 1}">Copy prompt</button></div><details><summary>See the prompt</summary><p class="prompt">${esc(p.prompt)}</p></details>` : ''}</li>`; };
  const list = (h, xs) => (xs?.length ? `<h4>${h}</h4><ul class="tight">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  const n = f.problems.length;
  if (!n) return wrap(`${f.summary ? `<p>${esc(f.summary)}</p>` : ''}<p class="note ok"><strong>No real problems came up in this test.</strong> Another tester may still find some.</p>${f.full ? list('What worked', f.worked) : ''}`);
  return wrap(`${f.summary ? `<p>${esc(f.summary)}</p>` : ''}
    <p class="small muted">Written by AI from what ${esc(a.tester_name)} said and tapped, not from the picture. It's one person's test, so check the video before any big change.</p>
    ${f.full && n > 1 ? `<div><button type="button" class="secondary" data-fix-copy="all">Copy all ${n} prompts</button></div>` : ''}
    <ol class="fix-items">${f.problems.map(item).join('')}</ol>
    ${f.full ? '' : `<div class="note"><p><strong>${f.more ? `We found ${f.more} more problem${f.more > 1 ? 's' : ''}.` : 'That\'s the only problem we found.'}</strong> ${f.more ? 'Full members see the whole list, with a prompt for each one to paste into Claude Code or Cursor. Join, and this test\'s list opens in full.' : 'Full members also get a prompt for it, to paste into Claude Code or Cursor. Join, and you get it for this test too.'}</p><p><a class="btn secondary" href="#/more">See full membership</a></p></div>`}
    ${list('What worked', f.worked)}${f.others ? `<h4>What they use now</h4><p>${esc(f.others)}</p>` : ''}
    ${f.before ? `<h4>Did your fix work?</h4><p class="small muted">The same task, compared with your test of ${fmtDate(f.before.date)}. They're different people, so small changes may mean nothing.</p>${f.before.rows.map((r) => `<p>${esc(r.goal)}</p><dl class="facts"><div><dt>Last time</dt><dd>${fixTook(r.then)}</dd></div><div><dt>This time</dt><dd>${fixTook(r.now)}</dd></div></dl>`).join('')}`
    : f.full && !a.own ? '<h4>Did your fix work?</h4><p>Once you\'ve fixed it, ask for a new test with "Use as a template" below. We\'ll compare the two here.</p>' : ''}
    ${list('What this test can\'t tell you', f.cant_tell)}`);
}

const fixPrompts = (f) => `Work through these problems one at a time, in this order. They come from one recorded test with a first-time user. Stop after each one so I can check it.\n\n${f.problems.map((p, i) => `## ${i + 1}. ${p.title}\n\n${p.prompt}`).join('\n\n')}`;
function wireFixList(a, jump) {
  const box = $(`#fix-${a.id}`); if (!box) return;
  $$('[data-fix-copy]', box).forEach((b) => b.onclick = async () => {
    const k = b.dataset.fixCopy; const was = b.textContent;
    try { await navigator.clipboard.writeText(k === 'all' ? fixPrompts(a.fix_list) : a.fix_list.problems[k].prompt); b.textContent = 'Copied'; toast('Copied. Paste it into your AI coding tool.'); setTimeout(() => { b.textContent = was; }, 2000); }
    catch { toast('Your browser blocked copying. Open "See the prompt" and copy it from there.'); }
  });
  $$('[data-jump]', box).forEach((b) => b.onclick = () => jump(Number(b.dataset.t)));
  if (a.fix_list.status === 'waiting' && !a.fix_wait) { a.fix_wait = true; waitForFixList(a, jump); }
}
// Moves the transcript on while the page is open, then looks every 20 seconds until the list is there.
async function waitForFixList(a, jump) {
  const id = a.recording.id; const here = () => $(`#fix-${a.id}`);
  await stepFixes(id, here);
  while (here()) {
    await new Promise((res) => setTimeout(res, 20000));
    if (!here()) return;
    const d = await api(`/api/recordings/${id}/fix-list`).catch(() => null);
    if (d?.fix_list && d.fix_list.status !== 'waiting' && here()) { a.fix_list = d.fix_list; here().outerHTML = fixListHtml(a); wireFixList(a, jump); return; }
  }
}
async function stepFixes(id, go = () => true) {
  let same = 0; let last = -1;
  while (go() && same < 4) {
    const d = await api(`/api/recordings/${id}/fix-list/step`, { method: 'POST' }).catch(() => null);
    if (!d || d.left <= 0) return; // done, or the 5-minute job carries on
    if (d.left === last) { same++; await new Promise((res) => setTimeout(res, 5000)); } else same = 0; // the tester's page is doing one
    last = d.left;
  }
}
