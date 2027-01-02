// Practice copy: stands in for the club's server. Loaded before app.js. No request ever leaves the browser:
// calls to /api/ are answered here from made-up data, and anything else is refused.
(function () {
  'use strict';
  var T = window.IV_TRY; var DAY = 86400000;
  var iso = function (d) { return new Date(Date.now() + (d || 0) * DAY).toISOString(); };
  var LABEL = { ios: 'iPhone app', android: 'Android app', web_mobile: 'Website on a phone', web_desktop: 'Website on a laptop' };
  var LANG = { ar: 'Arabic', zh: 'Chinese', cs: 'Czech', da: 'Danish', nl: 'Dutch', fi: 'Finnish', fr: 'French', de: 'German', el: 'Greek', he: 'Hebrew', hi: 'Hindi', it: 'Italian', ja: 'Japanese', ko: 'Korean', no: 'Norwegian', pl: 'Polish', pt: 'Portuguese', ro: 'Romanian', ru: 'Russian', es: 'Spanish', sv: 'Swedish', th: 'Thai', tr: 'Turkish', xx: 'another language' };
  // As platformLabel in the club's src/rules.js.
  var labelOf = function (a) { var web = /^web_/.test(a.platform); var l = web && a.any_device ? 'Website on a phone or laptop' : LABEL[a.platform]; return (web && a.prototype ? l.replace('Website', 'Prototype') : l) + (web && a.language ? ', in ' + LANG[a.language] : ''); };
  var fresh = function () { return { me: null, profile: {}, apps: [], requests: [], mine: [], ledger: [], tickets: [], stage: 'new', n: 1 }; };
  var db; try { db = JSON.parse(sessionStorage.getItem(T.KEY)) || fresh(); } catch (e) { db = fresh(); }
  var keep = function () { try { sessionStorage.setItem(T.KEY, JSON.stringify(db)); } catch (e) { /* private browsing */ } };
  var id = function (p) { db.n += 1; return p + '_try' + db.n; };
  var balance = function () { return db.ledger.reduce(function (t, l) { return t + l.delta; }, 0); };
  var fail = function (status, error, code) { throw { status: status, error: error, code: code }; };

  // Apps waiting for a tester. Both open the same made-up website.
  var LINK = new URL('demo/tip-split/index.html', T.root && location.origin + T.root).href;
  var LOOK = 'Before you tap or click anything, look at the first screen. What is this for, who is it for, and what would you do first?';
  var SWITCH = 'Next time you need this, would you use it, stick with what you do now, or use something else? Any answer is fine. What\'s the main reason?';
  var SCRIPT = { intro: 'You\'re out for dinner with two friends, and one of them shows you this.',
    tasks: [{ goal: LOOK, ask_ease: false }, { goal: 'When did you last split a bill with friends? Say what you did, what you used and anything you paid for. If it never comes up, say so.', ask_ease: false }, { goal: 'The bill is £64 for the three of you, and you want to leave a fair tip. Work out what each of you owes. Stop when you could tell your friends.', ask_ease: true }],
    final_question: SWITCH, value_question: 'At £1.99 once, would you buy this or stick with what you do now? What decides it?' };
  var QUEUE = {
    r_laptop: { app: { name: 'Tip Split', platform: 'web_desktop', category: 'Finance' }, devices: ['laptop'], best_fit: true },
    r_phone: { app: { name: 'Tip Split Mobile', platform: 'web_mobile', category: 'Finance' }, devices: ['iphone', 'android'], best_fit: true } };
  Object.keys(QUEUE).forEach(function (k) { var a = QUEUE[k].app; a.platform_label = LABEL[a.platform]; a.icon = null; a.tagline = 'Split any bill in seconds.'; });

  // Apps with no test open, for "More apps in the club".
  var MORE = { a_plants: { name: 'Plant Diary', platform: 'web_mobile', category: 'Lifestyle', tagline: 'Never forget to water again', state: 'tested', interest: 2 },
    a_pitch: { name: 'Pitch Pal', platform: 'web_desktop', category: 'Productivity', tagline: 'Practise your pitch before the real one', state: 'soon', interest: 0 } };
  var moreOut = function (k) { var a = MORE[k]; var on = !!(db.want && db.want[k]);
    return { id: k, name: a.name, platform_label: LABEL[a.platform], category: a.category, icon: null, tagline: a.tagline, state: a.state, can_ask: true, asked: on, interest: a.interest + (on ? 1 : 0) }; };

  // The test of their app that arrives: a recording of a made-up bin reminder app (sample-test.mp4, times from make_sample_test.swift).
  var SAMPLE = window.IV_SAMPLE;
  // Bin Day is the app our own test uses, so onboarding writes the same main job that this recording follows.
  var SAMPLE_JOB = 'Your recycling goes every 2 weeks. Make sure you won\'t miss it. Stop when you\'re sure you\'ll be reminded.';
  var sampleScript = function (app) { return { intro: 'You keep forgetting which bin goes out, and when.',
    tasks: [{ goal: LOOK, ask_ease: false }, { goal: 'When did you last forget which bin to put out? Say what you did, what you used and anything you paid for. If it never comes up, say so.', ask_ease: false }, { goal: SAMPLE_JOB, ask_ease: true }],
    final_question: SWITCH, value_question: (app.price && !/^(free|£?0)$/i.test(app.price.trim()) ? 'At ' + app.price.trim() + ', would you buy this' : 'Would you pay for this,') + ' or stick with what you do now? What decides it?' }; };

  // The fix list under that recording, as the club's src/fix-list.js sends it: free members get the top problem without its prompt.
  var fixList = function () {
    var p = { title: 'They couldn\'t find "every 2 weeks"', effect: 'slowed', what: 'Sam typed "Recycling", then looked for how often it goes out. They only saw weekly and monthly, and pressed "I\'m stuck". They found it under More options, and said they nearly gave up.',
      quotes: [{ t_ms: 33314, text: 'Where\'s every two weeks? I\'d expect a number I can change.' }], fix: 'Show "Every 2 weeks" beside weekly and monthly, because that\'s how often many bins are collected.', check_video: '' };
    if (!db.me || db.me.plan === 'free') return { status: 'ready', full: false, problems: [p], more: 0 };
    p.prompt = 'A first-time user was adding a bin that goes out every 2 weeks. They only saw weekly and monthly, got stuck, and found the right choice under More options.\n\nFirst, find the screen where someone adds a bin, and how the choices for how often are shown. Tell me what you find before you change anything.\n\nThen suggest the smallest change that does all of this:\n- "Every 2 weeks" shows without opening More options\n- Weekly and monthly still work\n\nDone when: someone new can add a bin for every 2 weeks without help.';
    return { status: 'ready', full: true, summary: 'Sam set up the reminder, but nearly gave up looking for "every 2 weeks". Fix that first.', problems: [p], worked: ['They knew what the app is for from the first screen.'], others: 'They use their phone\'s reminders. They\'d switch if the app knew when collections change at Christmas.', cant_tell: ['Whether other people would look under More options sooner. This is one person.'], before: null };
  };

  var current = function () { return db.mine.filter(function (a) { return ['claimed', 'recording'].indexOf(a.status) >= 0; })[0]; };
  var briefing = function (a) { var q = QUEUE[a.request_id];
    return { id: a.id, request_id: a.request_id, status: a.status, claimed_at: a.claimed_at, start_by: a.start_by || a.submit_by, submit_by: a.submit_by, minutes: 10, script: SCRIPT, on_hold: false, app: Object.assign({ link: LINK }, q.app) }; };
  var firstApp = function () { return db.apps[0]; };
  var firstTest = function (app) {
    if (app !== firstApp()) return null;
    var ready = db.requests.filter(function (r) { return r.first_test; })[0];
    if (ready) return { status: 'ready', tester: 'Sam', path: '#/request/' + ready.id };
    if (!db.mine.some(function (a) { return a.status !== 'claimed' && a.status !== 'released'; })) return { status: 'waiting', with: 'open', due: null, give: true };
    return { status: 'waiting', with: 'open', due: null };
  };
  // Their app has had its free test and nothing else is open, so members can say they'd test it next.
  var notOpen = function (a) { var rs = db.requests.filter(function (r) { return r.app_id === a.id; }); return !a.resting && a.status === 'approved' && rs.length > 0 && !rs.some(function (r) { return r.status === 'open'; }); };
  var appOut = function (a) { return Object.assign({ own: a.mylink ? { on: a.mylink.on, task: a.mylink.task, kept: 0, fresh: 0, keep: 10 } : {}, not_open: notOpen(a), listed: false, hide_same: true, on_site: false, interest: a.listed && notOpen(a) ? 2 : 0, icon: null, tagline: null, goal: null, steps: [], price: '', resting: false, tests_done: db.requests.filter(function (r) { return r.app_id === a.id; }).reduce(function (t, r) { return t + r.assignments.length; }, 0), tests_coming: db.requests.filter(function (r) { return r.app_id === a.id && r.status === 'open' && !r.first_test; }).reduce(function (t, r) { return t + Math.max(0, r.slots - r.assignments.length); }, 0), first_test: firstTest(a), fix_list: true }, a); };
  // A test is named after the builder's own main task, as in the club's src/club.js.
  var objective = function (s) { var own = s.tasks.filter(function (x) { return !/^\s*(before you tap or click anything|when did you last)\b/i.test(x.goal); });
    return (own.filter(function (x) { return x.ask_ease; })[0] || own[0] || s.tasks[0] || {}).goal || ''; };
  var reqOut = function (r) { var app = db.apps.filter(function (a) { return a.id === r.app_id; })[0] || { id: r.app_id, name: 'Removed app', platform_label: '', category: '' };
    return { id: r.id, objective: objective(r.script), mine: true, first_test: !!r.first_test, app: { id: app.id, name: app.name, platform: app.platform, platform_label: app.platform_label, category: app.category }, script: r.script, minutes: r.minutes || 15, best_if: r.best_if || null, slots: r.slots, reopens: 0,
      status: r.status, created_at: r.created_at, filled: r.assignments.length, delivered: r.assignments.length, to_watch: r.assignments.filter(function (a) { return !a.rating; }).length, task_count: r.script.tasks.length }; };
  var findApp = function (x) { return db.apps.filter(function (a) { return a.id === x; })[0] || fail(404, 'App not found.'); };

  // What the bar's "skip ahead" button does: send the test they gave, then bring theirs.
  var skipAhead = function () {
    var app = firstApp(); if (!app) return;
    var rid = id('r'); app.status = 'approved';
    db.requests.unshift({ id: rid, app_id: app.id, first_test: 1, script: sampleScript(app), slots: 1, status: 'closed', created_at: iso(-3),
      assignments: [{ id: id('s'), status: 'delivered', tester_name: 'Sam', tester_about: '25–34, tries new apps every month', claimed_at: iso(-1), rating: null,
        recording: Object.assign({ id: id('v'), status: 'complete', path: 'browser', device_info: {}, start_offset_ms: 0 }, SAMPLE) }] });
    db.mine.forEach(function (a) { if (a.status === 'delivered') { a.status = 'rated'; a.played_at = iso(); a.rating = { stars: 5, source: 'builder', note: 'Really clear. I could hear exactly where the tip confused you.' }; db.ledger.unshift({ created_at: iso(), delta: 1, label: 'Your test of ' + QUEUE[a.request_id].app.name + ' was rated 5 stars' }); } });
    db.stage = 'arrived'; keep(); showSkip();
    if (location.hash === '#/build') window.dispatchEvent(new Event('hashchange')); else location.hash = '#/build';
  };
  var skipBtn = T.bar.querySelector('.try-skip');
  var showSkip = function () { var on = db.stage === 'sent' && !!firstApp(); skipBtn.hidden = !on; skipBtn.textContent = 'Skip ahead to the day your test arrives'; };
  skipBtn.onclick = skipAhead;

  // Nothing is recorded here: they're already recording this test. Pretend it was, and send it.
  var pretendSend = function () {
    var a = current(); if (!a) return;
    // As in the club: sending their first test lets them watch their own app's. By then its checks have passed.
    var app = firstApp(); var opened = app && !app.resting && firstTest(app).give ? app : null; if (opened) opened.status = 'approved';
    a.status = 'delivered'; db.stage = db.stage === 'new' ? 'sent' : db.stage; try { localStorage.removeItem('iv-do-' + a.id); } catch (e) { /* ignore */ } keep(); showSkip();
    var m = document.getElementById('main');
    document.body.classList.remove('testing');
    m.innerHTML = '<section class="card stack" style="max-width:560px;margin:0 auto"><h1>We\'ll skip the recording</h1><p>In the real club you\'d now record your screen and voice while you try ' + QUEUE[a.request_id].app.name + ', for about 10 minutes, then send it.</p>' +
      '<p><strong>In this practice copy, we\'ve pretended you did. Your test has been sent.</strong></p>' + (opened ? '<p class="note ok"><strong>You\'ve done your part for <span id="opened-app"></span>.</strong> In the real club, we\'d email you when someone\'s tested it, and you could watch it straight away.</p>' : '') +
      '<div><a class="btn" href="#/build">Carry on</a></div></section>';
    if (opened) document.getElementById('opened-app').textContent = opened.name;
    window.scrollTo(0, 0);
  };
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest && ev.target.closest('#go,[data-start],#mic,#file,#up-other'); if (!t || !/^#\/do\//.test(location.hash)) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (t.id === 'mic') { var s = document.getElementById('mic-state'); s.innerHTML = '<span class="chip ok">✓ We can hear you</span> <span class="muted">(pretend: your microphone wasn\'t used)</span>'; t.dataset.ok = '1'; ready(); return; }
    if (t.id === 'file') { window.tryNote('Uploading is switched off in this practice copy.'); return; }
    pretendSend();
  }, true);
  var ready = function () { // the real button waits for a real microphone check, so ours decides instead
    var go = document.getElementById('go'); var mic = document.getElementById('mic'); if (!go || !mic) return;
    var all = document.querySelectorAll('.bc').length + 1; var done = document.querySelectorAll('.bc:checked').length + (mic.dataset.ok ? 1 : 0);
    go.disabled = done < all; var text = document.getElementById('go-text'); if (text) text.textContent = done < all ? 'Start recording \u00b7 ' + done + ' of ' + all + ' ready' : 'Start recording';
  };
  document.addEventListener('change', function (ev) { if (ev.target.classList && ev.target.classList.contains('bc')) setTimeout(ready, 0); });

  var addApp = function (b) {
    var a = { id: id('a'), name: String(b.name || '').trim(), platform: b.platform, prototype: !!b.prototype, any_device: !!b.any_device, language: b.language || null, entry_note: b.entry_note || null, platform_label: labelOf(b), category: b.category, link: b.link, tagline: b.tagline || null, listed: !!b.listed, hide_same: b.hide_same !== false, on_site: !!b.on_site, goal: b.goal, steps: b.steps || [], price: b.price || '', status: 'pending', created_at: iso() };
    db.apps.push(a); return a; };
  // The real club asks an AI whether the task is clear. Here a few vague openings stand in for it.
  var checkTask = function (m, b) { var g = String(b.goal || '').trim();
    return g.split(/\s+/).length > 3 && !/^(see|understand|look at|look around|try|explore|check it|test|use|play around)\b/i.test(g) ? { ok: true }
      : { ok: false, why: 'vague', problem: 'A tester wouldn\'t know what to do, or when they\'ve finished.', suggestion: 'Find out what ' + (String(b.name || '').trim() || 'this app') + ' does and who it\'s for, then do the first thing you\'d use it for.' }; };
  // The real club's AI writes these from the app's page. Here they're put together from the name and the one line.
  var GUESS = [[/money|bill|budget|spend|sav(e|ing)|invoice|tax/i, 'Finance'], [/run|gym|workout|sleep|health|fit|calm|habit/i, 'Health & Fitness'], [/learn|teach|language|study|quiz/i, 'Education'], [/game|play|puzzle/i, 'Games'], [/task|plan|note|calendar|team|remind/i, 'Productivity']];
  var draft = function (m, b) { var n = String(b.name || '').trim(); var line = String(b.line || '').trim(); if (!line) fail(400, 'Write one line first. It doesn\'t have to be perfect.', 'need_line');
    var hit = GUESS.filter(function (g) { return g[0].test(n + ' ' + line); })[0];
    return { ideas: (/\bbins?\b/i.test(n) ? [SAMPLE_JOB] : []).concat(['A friend told you about ' + n + ': "' + line + '" Get it to do that for you, and stop when you\'re sure it worked.', 'You\'ve just heard about ' + n + ' from a friend. Get yourself set up, and stop when you know what to do first.', 'Do the main thing ' + n + ' is for, and stop when you\'re sure it worked.']).slice(0, 3), category: hit ? hit[1] : null }; };

  // The real club reads the page. Nothing leaves the practice copy, so the name is a guess from the address.
  var lookAt = function (m, b) { var h = ''; try { h = new URL(b.link).hostname.replace(/^www\./, '').split('.')[0]; } catch (e) { fail(400, 'The link doesn\'t look like a web address.'); }
    return { read: false, name: h.split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' '), language: null, sign_in: 'ask' }; };

  var ownScript = function (task) { return { intro: '', tasks: [{ goal: 'Before you tap or click anything, look at the first screen. What is this for, and what would you do first?' }, { goal: task }],
    final_question: 'Would you use this, stick with what you do now, or use something else? Any answer is fine. What\'s the main reason?', value_question: '' }; };
  var ownOut = function (a) { var last = db.requests.filter(function (r) { return r.app_id === a.id; })[0]; var task = last ? objective(last.script) : a.goal || '';
    return { app: Object.assign({ fix_list: true, entry_note: a.entry_note || null, link: a.link }, appOut(a)), blocked: db.me.plan === 'free' ? 'free' : a.status !== 'approved' ? 'checking' : a.resting ? 'resting' : null, keep: 10, script: ownScript(''),
      suggest: { task: task, from: last ? 'test' : task ? 'app' : null }, link: a.mylink ? { token: a.mylink.token, url: '', on: a.mylink.on, task: a.mylink.task, opened: 0 } : null, tests: [] }; };
  var routes = [
    ['POST', /^\/api\/start\/look$/, lookAt],
    ['POST', /^\/api\/start\/draft$/, draft],
    ['POST', /^\/api\/start\/check-task$/, checkTask],
    ['GET', /^\/api\/info$/, function () { return { beta: false, club_opens: '2027-04-30T00:00:00.000Z', signups: true, start: true, open_apps: true, open_categories: true, site_apps: true, paid_tests: true, own_links: true }; }],
    // Private test links (the club's src/own.js). Nobody outside can open one from here, so no recordings ever arrive.
    ['GET', /^\/api\/own\/([\w-]+)$/, function (m) { return ownOut(findApp(m[1])); }],
    ['PUT', /^\/api\/own\/([\w-]+)$/, function (m, b) { var a = findApp(m[1]); if (db.me.plan === 'free') fail(402, 'Inviting your own testers is part of full membership.', 'members_only');
      var task = 'task' in b ? String(b.task || '').trim() : a.mylink && a.mylink.task; if (!task) fail(400, 'Give them one thing to do.', 'need_task');
      a.mylink = { token: a.mylink ? a.mylink.token : 'practice' + a.id.replace(/\W/g, ''), task: task, on: typeof b.on === 'boolean' ? b.on : a.mylink ? a.mylink.on : true }; return ownOut(a); }],
    ['GET', /^\/api\/go\/(\w+)$/, function (m) { var a = db.apps.filter(function (x) { return x.mylink && x.mylink.token === m[1]; })[0] || fail(404, 'This link doesn\'t work in the practice copy.');
      return { open: a.mylink.on, mine: true, builder: db.me.first_name, app: { name: a.name, platform: a.platform, platform_label: a.platform_label, any_device: !!a.any_device, language: a.language, note: a.entry_note, link: a.link, prototype: !!a.prototype, fix_list: true, icon: null }, script: ownScript(a.mylink.task) }; }],
    // "Hear from people outside the club": the same checks as the club, kept in this page only.
    ['GET', /^\/api\/paid-tests$/, function () { return { min_price: 15, interest: db.paidTests || null }; }],
    ['PUT', /^\/api\/paid-tests$/, function (m, b) { if (!(b.testers >= 1)) fail(400, 'Choose how many testers.'); if (!(b.price >= 15)) fail(400, 'The least is \u00a315 a test.'); db.paidTests = { testers: b.testers, price: b.price }; return { min_price: 15, interest: db.paidTests }; }],
    ['DELETE', /^\/api\/paid-tests$/, function () { db.paidTests = null; return { min_price: 15, interest: null }; }],
    ['POST', /^\/api\/auth\/start$/, function (m, b) {
      if (!/^\S+@\S+\.\S+$/.test(String(b.email || '').trim())) fail(400, 'That email address doesn\'t look right.');
      if (b.signup) { if (!String(b.signup.first_name || '').trim()) fail(400, 'Add your first name.'); if (!b.signup.agree) fail(400, 'Tick the box to accept the terms.'); if (!b.signup.app && !b.signup.devices.length) fail(400, 'Tick at least one thing you can test on.');
        db.pending = { first_name: b.signup.first_name.trim(), devices: b.signup.devices, app: b.signup.app }; }
      setTimeout(function () { ['j-dev', 'devcode'].forEach(function (x) { var p = document.getElementById(x); if (p) { p.hidden = false; p.textContent = 'Practice copy: no email is sent. Your code is 123456.'; } }); }, 50);
      return { ok: true }; }],
    ['POST', /^\/api\/auth\/verify$/, function (m, b) {
      if (String(b.code).trim() !== '123456') fail(400, 'That code isn\'t right. In this practice copy it\'s always 123456.', 'bad_code');
      if (!db.me) { var p = db.pending || { first_name: 'Pat', devices: ['iphone', 'laptop'] };
        db.me = { id: 'm_try', email: String(b.email).trim(), first_name: p.first_name, devices: p.devices, plan: db.paid ? 'member' : 'free', founding: !!db.paid, is_owner: false, membership_ends_at: null };
        if (p.app && !db.apps.length) addApp(p.app); } // it came with the sign-up, as in the club
      db.out = false; return { ok: true }; }],
    ['POST', /^\/api\/auth\/logout$/, function () { db.out = true; return { ok: true }; }],
    ['GET', /^\/api\/me$/, function () { return { member: db.me, balance: balance(), profile: db.profile }; }],
    ['PUT', /^\/api\/me$/, function (m, b) { if ('first_name' in b) { if (!String(b.first_name || '').trim()) fail(400, 'Add your first name.'); db.me.first_name = b.first_name.trim(); } if (b.devices) db.me.devices = b.devices; if (b.profile) db.profile = b.profile; return { ok: true }; }],
    ['DELETE', /^\/api\/me$/, function () { db = fresh(); return { ok: true }; }],
    ['GET', /^\/api\/apps$/, function () { return { apps: db.apps.map(appOut), first_used: db.requests.some(function (r) { return r.first_test; }) }; }],
    ['POST', /^\/api\/apps$/, function (m, b) {
      if (db.me.plan === 'free' && db.apps.length) fail(403, 'Free membership includes one app. Full membership adds more.', 'one_app');
      return { app: appOut(addApp(b)) }; }],
    ['POST', /^\/api\/apps\/check-task$/, checkTask],
    ['PUT', /^\/api\/apps\/([\w-]+)$/, function (m, b) { var a = findApp(m[1]); ['name', 'category', 'link'].forEach(function (k) { if (b[k]) a[k] = b[k]; }); if ('tagline' in b) a.tagline = b.tagline || null; if ('listed' in b) a.listed = !!b.listed; if ('hide_same' in b) a.hide_same = !!b.hide_same; if ('on_site' in b) a.on_site = !!b.on_site; if ('goal' in b) a.goal = b.goal; if ('steps' in b) a.steps = b.steps.filter(function (x) { return x.trim(); }); if ('price' in b) a.price = b.price; if (b.platform) { a.platform = b.platform; a.any_device = !!b.any_device; } if ('language' in b) a.language = b.language || null; if ('entry_note' in b) a.entry_note = b.entry_note || null; a.platform_label = labelOf(a); return { app: appOut(a) }; }],
    ['POST', /^\/api\/apps\/([\w-]+)\/(pause|resume)$/, function (m) { findApp(m[1]).resting = m[2] === 'pause'; return { ok: true }; }],
    ['PUT', /^\/api\/apps\/([\w-]+)\/icon$/, function () { return { ok: true }; }],
    ['DELETE', /^\/api\/apps\/([\w-]+)$/, function (m) { db.apps = db.apps.filter(function (a) { return a.id !== m[1]; }); return { released: 0 }; }],
    ['GET', /^\/api\/requests$/, function () { return { requests: db.requests.map(reqOut) }; }],
    ['POST', /^\/api\/requests$/, function (m, b) {
      if (balance() < b.slots) fail(409, 'You have ' + balance() + ' credit' + (balance() === 1 ? '' : 's') + '. Give a test to earn more, or ask for fewer testers.');
      if (!String(b.script.intro || '').trim()) fail(400, 'Add an intro: the situation the tester imagines.');
      var a = findApp(b.app_id); var r = { id: id('r'), app_id: a.id, script: b.script, best_if: b.best_if, minutes: b.minutes, slots: b.slots, status: 'open', created_at: iso(), assignments: [] };
      db.requests.unshift(r); db.ledger.unshift({ created_at: iso(), delta: -b.slots, label: 'Test of ' + a.name + ' requested' }); return { request: { id: r.id } }; }],
    ['GET', /^\/api\/requests\/([\w-]+)$/, function (m) { var r = db.requests.filter(function (x) { return x.id === m[1]; })[0] || fail(404, 'Test not found.');
      return { request: reqOut(r), app: appOut(db.apps.filter(function (a) { return a.id === r.app_id; })[0] || { id: r.app_id, name: 'Removed app', platform_label: '', status: 'approved' }), assignments: r.assignments.map(function (a) { return Object.assign({ fix_list: a.recording ? fixList() : null }, a); }) }; }],
    ['POST', /^\/api\/requests\/([\w-]+)\/cancel$/, function (m) { var r = db.requests.filter(function (x) { return x.id === m[1]; })[0]; r.status = 'cancelled'; db.ledger.unshift({ created_at: iso(), delta: r.slots, label: 'Unused credits returned' }); return { released: r.slots }; }],
    // Made-up apps with no test open, and "I'd test this".
    ['GET', /^\/api\/club-apps$/, function () { return { apps: Object.keys(MORE).map(moreOut) }; }], // these builders haven't hidden theirs from anyone
    ['POST', /^\/api\/apps\/([\w-]+)\/interest$/, function (m) { if (!MORE[m[1]]) fail(404, 'App not found.'); db.want = db.want || {}; db.want[m[1]] = true; return moreOut(m[1]); }],
    ['DELETE', /^\/api\/apps\/([\w-]+)\/interest$/, function (m) { if (!MORE[m[1]]) fail(404, 'App not found.'); db.want = db.want || {}; delete db.want[m[1]]; return moreOut(m[1]); }],
    ['GET', /^\/api\/queue$/, function (m, b, q) { var d = q.get('device'); var cur = current(); var taken = db.mine.filter(function (a) { return a.status !== 'released'; }).map(function (a) { return a.request_id; });
      return { current: cur ? briefing(cur) : null, items: db.me.devices.indexOf(d) < 0 ? [] : Object.keys(QUEUE).filter(function (k) { return QUEUE[k].devices.indexOf(d) >= 0 && taken.indexOf(k) < 0; }).map(function (k) {
        return { request_id: k, app: QUEUE[k].app, minutes: 10, task_count: 3, task: objective(SCRIPT), intro: SCRIPT.intro, best_fit: QUEUE[k].best_fit, house: false }; }) }; }],
    ['POST', /^\/api\/queue\/([\w-]+)\/claim$/, function (m) { if (current()) fail(409, 'You already have a test in progress.'); var a = { id: id('s'), request_id: m[1], status: 'claimed', claimed_at: iso(), start_by: iso(1 / 24), submit_by: iso(5), rating: null }; db.mine.unshift(a); return { assignment: briefing(a) }; }],
    ['GET', /^\/api\/assignments\/current$/, function () { var c = current(); return { assignment: c ? briefing(c) : null }; }],
    ['POST', /^\/api\/recordings\/([\w-]+)\/played$/, function (m) { var at = null; // the builder pressed play: as in the club, the first time is kept
      db.requests.forEach(function (r) { r.assignments.forEach(function (a) { if (a.recording && a.recording.id === m[1]) at = a.recording.played_at = a.recording.played_at || iso(); }); });
      if (!at) fail(404, 'Recording not found.'); return { played_at: at }; }],
    ['POST', /^\/api\/assignments\/([\w-]+)\/start$/, function (m) { var a = db.mine.filter(function (x) { return x.id === m[1]; })[0]; if (!a) fail(404, 'Test not found.'); if (a.status === 'claimed') a.start_by = iso(1); return { assignment: briefing(a) }; }],
    ['GET', /^\/api\/assignments\/mine$/, function () { return { tests: db.mine.map(function (a) { return { id: a.id, app: QUEUE[a.request_id].app, status: a.status, claimed_at: a.claimed_at, rating: a.rating, recording: a.status === 'delivered' || a.status === 'rated' ? { status: 'pretend', deleted: false, played_at: a.played_at || null, play_unknown: false } : null }; }) }; }],
    ['GET', /^\/api\/assignments\/([\w-]+)$/, function (m) { var a = db.mine.filter(function (x) { return x.id === m[1]; })[0] || fail(404, 'Test not found.'); return { assignment: briefing(a) }; }],
    ['POST', /^\/api\/assignments\/([\w-]+)\/release$/, function (m) { db.mine.forEach(function (a) { if (a.id === m[1]) a.status = 'released'; }); return { ok: true }; }],
    ['POST', /^\/api\/assignments\/([\w-]+)\/rating$/, function (m, b) { db.requests.forEach(function (r) { r.assignments.forEach(function (a) { if (a.id === m[1]) { a.rating = { stars: b.stars, will_change: b.will_change, note: b.note }; a.status = 'rated'; } }); }); return b.stars >= 3 ? { credited: true } : { replaced: true }; }],
    ['GET', /^\/api\/credits$/, function () { return { balance: balance(), ledger: db.ledger, house: false }; }],
    ['GET', /^\/api\/support$/, function () { return { tickets: db.tickets }; }],
    ['POST', /^\/api\/support$/, function (m, b) { if (!String(b.subject || '').trim() || !String(b.text || '').trim()) fail(400, 'Add a subject and a message.'); db.tickets.unshift({ id: id('t'), subject: b.subject, state: 'open', updated_at: iso(), messages: [{ from: 'You', at: iso(), text: b.text }] }); return { ok: true }; }],
    ['POST', /^\/api\/support\/([\w-]+)\/reply$/, function (m, b) { db.tickets.forEach(function (t) { if (t.id === m[1]) t.messages.push({ from: 'You', at: iso(), text: b.text }); }); return { ok: true }; }],
    ['POST', /^\/api\/(reports|blocks|assignments\/[\w-]+\/appeal)$/, function () { return { ok: true }; }],
  ];
  var answer = function (status, body) { return new Response(JSON.stringify(body), { status: status, headers: { 'content-type': 'application/json' } }); };
  window.fetch = function (input, opts) {
    var u = new URL(typeof input === 'string' ? input : input.url, location.origin); var method = ((opts && opts.method) || 'GET').toUpperCase();
    var store = T.apple(u.href); if (store) return Promise.resolve(store);
    if (u.pathname.indexOf('/api/') !== 0) return Promise.reject(new TypeError('Switched off in the practice copy'));
    return new Promise(function (ok) { setTimeout(function () {
      try {
        if (!/^\/api\/(info|auth\/|start\/)/.test(u.pathname) && (!db.me || db.out)) { ok(answer(401, { error: 'Sign in first.' })); return; }
        var body = {}; if (opts && typeof opts.body === 'string') body = JSON.parse(opts.body);
        for (var i = 0; i < routes.length; i++) { var m = routes[i][0] === method && routes[i][1].exec(u.pathname); if (m) { var out = routes[i][2](m, body, u.searchParams); keep(); showSkip(); ok(answer(200, out)); return; } }
        ok(answer(404, { error: 'That part isn\'t in the practice copy.' }));
      } catch (e) { ok(e && e.status ? answer(e.status, { error: e.error, code: e.code }) : answer(500, { error: 'Something went wrong in the practice copy.' })); if (!e || !e.status) console.error(e); }
    }, 120); });
  };
  window.XMLHttpRequest = function () { throw new TypeError('Switched off in the practice copy'); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  showSkip();
})();
