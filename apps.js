// "Up for testing right now" on the home page: apps whose builders let us show them, from the club (src/site-apps.js there).
// The section stays hidden if fewer than three can be shown, or the club doesn't answer. Nothing about the visitor is sent.
(function () {
  var box = document.getElementById('testing-now'); if (!box || !window.fetch) return;
  var CLUB = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)$/.test(location.hostname) ? 'http://' + location.hostname.replace('localhost', '127.0.0.1') + ':8788' : 'https://club.indyvibe.app';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function tile(name) {
    var t = el('span', 'up-tile t' + Array.from(name).reduce(function (n, c) { return n + c.codePointAt(0); }, 0) % 3, name.trim().split(/\s+/).slice(0, 2).map(function (w) { return Array.from(w)[0]; }).join('').toUpperCase());
    t.setAttribute('aria-hidden', 'true'); return t;
  }
  function card(a) {
    var li = el('li'), words = el('div', 'up-words'), pic;
    if (/^\/api\/site-apps\/[\w-]+\/icon\?v=\d+$/.test(a.icon || '')) {
      pic = el('img'); pic.alt = ''; pic.width = pic.height = 48; pic.referrerPolicy = 'no-referrer'; pic.onerror = function () { pic.replaceWith(tile(a.name)); }; pic.src = CLUB + a.icon;
    } else pic = tile(a.name);
    words.appendChild(el('h3', '', a.name)); if (a.tagline) words.appendChild(el('p', '', a.tagline));
    words.appendChild(el('p', 'up-kind', a.platform_label + ' \u00b7 ' + a.category));
    words.appendChild(a.state === 'testing' ? el('span', 'up-tag', 'Being tested') : el('span', 'up-tag open', 'Open'));
    li.appendChild(pic); li.appendChild(words); return li;
  }
  fetch(CLUB + '/api/site-apps', { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
    var apps = d.apps || []; if (apps.length < 3) return;
    var ul = document.getElementById('up-list'); apps.forEach(function (a) { ul.appendChild(card(a)); }); box.hidden = false;
  }).catch(function () {});
})();
