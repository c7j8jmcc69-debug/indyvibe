// The home page's "What's your app called?" box. This browser asks Apple's App Store (so Apple sees
// its IP address, as the privacy policy says), then carries on in the club. The name goes nowhere until they press the button. If the search fails, they carry on without it.
(function () {
  var LOCAL = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)$/.test(location.hostname); // this Mac, or another device on its Wi-Fi
  var CLUB = LOCAL ? 'http://' + location.hostname.replace('localhost', '127.0.0.1') + ':8788' : 'https://club.indyvibe.app';
  if (LOCAL) document.querySelectorAll('a[href^="https://club.indyvibe.app/"]').forEach(function (a) { a.href = a.href.replace('https://club.indyvibe.app', CLUB); });
  var box = document.getElementById('find-app'); if (!box) return;
  var input = document.getElementById('find-name'), button = document.getElementById('find-go'), out = document.getElementById('find-out'), err = document.getElementById('find-err');
  var link = /^https?:\/\/|^[\w-]+(\.[\w-]+)+(\/\S*)?$/i; var last = 0;
  function to(o) { return CLUB + '/#/start?' + new URLSearchParams(o); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function yourself(q) { var a = document.getElementById('find-add'); a.href = to(q ? { q: q, add: 1 } : { add: 1 }); }
  function show(apps, q) {
    out.textContent = '';
    if (!apps.length) { out.appendChild(el('p', '', 'We couldn\'t find "' + q + '" in the App Store. You can add it yourself.')); return; }
    out.appendChild(el('p', 'find-h', 'Is it one of these?'));
    var ul = el('ul');
    apps.forEach(function (a) {
      var li = el('li'), go = el('a'), icon, words = el('span', 'find-words');
      go.href = to({ name: a.name, link: a.link, genre: a.genre, icon: a.icon, paid: a.paid ? 1 : 0 });
      if (/^https:\/\/[\w-]+\.mzstatic\.com\/image\//.test(a.icon)) { icon = el('img'); icon.referrerPolicy = 'no-referrer'; icon.src = a.icon; icon.alt = ''; } else { icon = el('span', 'find-tile t' + Array.from(a.name).reduce(function (n, c) { return n + c.codePointAt(0); }, 0) % 3, a.name.trim().charAt(0).toUpperCase()); icon.setAttribute('aria-hidden', 'true'); }
      words.appendChild(el('strong', '', a.name)); words.appendChild(el('span', '', a.maker));
      go.appendChild(icon); go.appendChild(words); go.appendChild(el('span', 'find-store', 'App Store')); li.appendChild(go); ul.appendChild(li);
    });
    out.appendChild(ul);
  }
  // The same search as searchStore in the club's public/start.js: the UK store, then the US one.
  function search(q, signal, country) {
    return fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&entity=software&country=' + (country || 'gb') + '&limit=3', { signal: signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (d) {
        var apps = (d.results || []).map(function (a) { return { name: String(a.trackName || '').slice(0, 80), maker: a.artistName || '', link: String(a.trackViewUrl || '').split('?')[0], genre: a.primaryGenreName || '', paid: a.price > 0, icon: a.artworkUrl60 || '' }; })
          .filter(function (a) { return a.name && /^https:\/\/apps\.apple\.com\/\S+\/id\d+$/.test(a.link); });
        return apps.length || country ? apps : search(q, signal, 'us');
      });
  }
  function find() {
    var q = input.value.trim(); err.hidden = !!q; if (!q) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    input.removeAttribute('aria-invalid'); yourself(q);
    if (link.test(q)) { location.href = to({ q: q }); return; }
    var mine = ++last; out.textContent = 'Searching the App Store…'; button.setAttribute('aria-disabled', 'true');
    var stop = new AbortController(); setTimeout(function () { stop.abort(); }, 8000);
    search(q, stop.signal).then(function (apps) { if (mine === last) show(apps, q); })
      .catch(function () { if (mine === last) location.href = to({ q: q, add: 1, down: 1 }); })
      .then(function () { button.removeAttribute('aria-disabled'); });
  }
  box.hidden = false; document.getElementById('find-plain').hidden = true;
  button.addEventListener('click', find);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); find(); } });
})();
