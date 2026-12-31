// Practice copy: a bar saying so, and a guard so no link reaches the real club, payments, forms or email.
(function () {
  'use strict';
  var KEY = 'iv-try';
  var inClub = /\/try\/club\//.test(location.pathname);
  var root = location.pathname.replace(/\/try\/.*$/, '/try/');
  var css = document.createElement('style');
  css.textContent = '#try-bar{position:sticky;top:0;z-index:9999;background:#FFD27A;color:#16130F;font:600 14px/1.4 Inter,system-ui,sans-serif;padding:8px 16px;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:center;text-align:center}' +
    '#try-bar button{font:inherit;color:#16130F;background:none;border:0;padding:4px 0;text-decoration:underline;cursor:pointer}#try-bar button.try-skip{background:#16130F;color:#FBF4E8;text-decoration:none;border-radius:999px;padding:8px 16px}' +
    '#try-note{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10000;background:#16130F;color:#FBF4E8;font:500 15px/1.45 Inter,system-ui,sans-serif;padding:12px 18px;border-radius:14px;max-width:min(420px,calc(100vw - 32px));box-sizing:border-box}';
  document.head.appendChild(css);
  var bar = document.createElement('div');
  bar.id = 'try-bar'; bar.setAttribute('role', 'note');
  bar.innerHTML = '<span>Practice copy: nothing is saved or sent.</span><button type="button" class="try-skip" hidden></button><button type="button" class="again">Start over</button>';
  document.body.insertBefore(bar, document.body.firstChild);
  bar.querySelector('.again').onclick = function () { sessionStorage.removeItem(KEY); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('iv-do-s_try') === 0) localStorage.removeItem(k); }); location.href = root + 'index.html'; };
  var timer;
  window.tryNote = function (text) {
    var n = document.getElementById('try-note'); if (!n) { n = document.createElement('div'); n.id = 'try-note'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
    n.textContent = text; clearTimeout(timer); timer = setTimeout(function () { n.remove(); }, 5000);
  };
  var pages = ['index', 'terms', 'privacy', 'support', 'thanks', 'get-app-testers', 'user-test-script'];
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
    var u; try { u = new URL(a.href, location.href); } catch (e) { return; }
    var to = null;
    if (u.origin === location.origin && u.pathname.indexOf(root) === 0) { return; } // already inside the practice copy
    if (u.hostname === 'club.indyvibe.app') to = 'club/index.html' + (u.hash || '#/build');
    else if (u.hostname === 'buy.stripe.com') to = 'pay.html';
    else if (u.hostname === 'indyvibe.app' || u.origin === location.origin) {
      var name = (u.pathname.split('/').pop() || 'index').replace('.html', '');
      if (pages.indexOf(name) >= 0) to = name + '.html' + u.hash;
    }
    ev.preventDefault(); ev.stopPropagation();
    if (to) location.href = root + to;
    else window.tryNote('That link leaves the practice copy, so it\'s switched off here. Say out loud what you expected, then carry on.');
  }, true);
  // The App Store search, pretended: one match, made from what they typed. Nothing is sent to Apple.
  var find = function (q) { var name = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    return { apps: name ? [{ name: name.charAt(0).toUpperCase() + name.slice(1), maker: 'Made up for this practice copy', link: 'https://apps.apple.com/gb/app/practice/id1234567890', category: null, paid: false, icon: null }] : [] }; };
  window.IV_TRY = { KEY: KEY, root: root, bar: bar, inClub: inClub, find: function (q) { return new Promise(function (ok) { setTimeout(function () { ok(find(q)); }, 400); }); }, match: find };
})();
