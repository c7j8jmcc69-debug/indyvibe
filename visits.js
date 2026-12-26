// Counts visits with Cloudflare Web Analytics: no cookies, no visitor profiles. Explained at privacy.html#visits.
(function () {
  var TOKEN = 'a3df5e759f9843d29aeed469614b0d38'; // From Cloudflare > Web Analytics > Manage site. Empty means nothing is counted.
  var KEY = 'visit-counting';
  function off() { try { return localStorage.getItem(KEY) === 'off'; } catch (e) { return false; } }

  // The privacy page's on/off button. The choice stays on this device.
  var button = document.getElementById('visits-button'), status = document.getElementById('visits-status');
  function show() {
    status.textContent = off() ? 'Your visits aren\'t counted in this browser.' : 'You haven\'t turned visit counting off in this browser.';
    button.textContent = off() ? 'Count my visits again' : 'Don\'t count my visits';
    button.hidden = false;
  }
  if (button && status) {
    show();
    button.addEventListener('click', function () {
      try { if (off()) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); show(); }
      catch (e) { status.textContent = 'Your browser blocked saving this choice. Turn on "Do Not Track" in it instead, or email us.'; }
    });
  }

  if (!TOKEN || location.hostname !== 'indyvibe.app' || off()) return;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  // EU countries generally want consent first, so mainland Europe isn't counted. The time zone never leaves the device.
  var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  if (/^Europe\//.test(zone) && !/^Europe\/(London|Belfast|Jersey|Guernsey|Isle_of_Man)$/.test(zone)) return;
  var s = document.createElement('script');
  s.type = 'module';
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN }));
  document.body.appendChild(s);
})();
