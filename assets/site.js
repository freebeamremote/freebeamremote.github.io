/* Freebeam website: screenshot tabs, language menu, download links. Written in ES5.
   FB (set by each page) holds the page's strings: version, pre, released, none, forName, yours,
   likely, locale. */
(function () {
  var FB = window.FB || {};

  // ── Screenshot tabs: click or arrow keys switch the picture. ──
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.shots [role="tab"]'));
  function select(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      var next = tabs[(i + d + tabs.length) % tabs.length];
      select(next); next.focus(); e.preventDefault();
    });
  });

  // ── Language menu: a <details> element, so it works without script. The script closes it on
  // Escape or a click elsewhere, and remembers the chosen language for the next visit to the home page.
  var menu = document.querySelector('details.lang');
  if (menu) {
    document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    });
    Array.prototype.forEach.call(menu.querySelectorAll('a[data-lang]'), function (a) {
      a.addEventListener('click', function () {
        try { localStorage.setItem('lang', a.getAttribute('data-lang')); } catch (e) { /* storage blocked */ }
      });
    });
  }

  // ── Downloads. The page names no version: its links open the releases page. The script asks GitHub's
  // API for the newest published release (pre-releases too, drafts are invisible) and switches every
  // link to that release's file, so a click starts the download straight from GitHub. If the API does
  // not answer (rate limit, offline), the links keep opening the releases page. ──
  var REPO = 'https://github.com/freebeamremote/freebeam';
  var API = 'https://api.github.com/repos/freebeamremote/freebeam/releases?per_page=10';
  var rows = Array.prototype.slice.call(document.querySelectorAll('.download a.dl'));
  if (!rows.length) return;
  var yours = null;

  function size(bytes) {
    var mb = bytes / 1048576;
    return mb >= 1 ? mb.toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }
  function fill(s, k, v) { return String(s || '').replace('{' + k + '}', v); }

  // The visitor's system. Chromium browsers tell the CPU through client hints; Safari and Firefox do
  // not, so a Mac without that hint gets no sure answer and both Mac files stay equal.
  function detect(done) {
    var nav = navigator, ua = nav.userAgent || '', uad = nav.userAgentData;
    if ((uad && uad.mobile) || /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) return done(null);
    var os = (uad && uad.platform) || nav.platform || ua;
    if (/Win/i.test(os)) return done({ platform: 'Windows-x64', sure: true });
    if (!/Mac/i.test(os)) return done(null);
    if (!uad || !uad.getHighEntropyValues) return done({ platform: 'mac', sure: false });
    uad.getHighEntropyValues(['architecture']).then(function (v) {
      if (v.architecture === 'x86') done({ platform: 'macOS-x86_64', sure: true });
      else if (v.architecture === 'arm') done({ platform: 'macOS-arm64', sure: true });
      else done({ platform: 'mac', sure: false });
    }, function () { done({ platform: 'mac', sure: false }); });
  }

  function heroButtons() {
    var box = document.getElementById('heroActions'), get = document.getElementById('heroGet');
    if (!box || !get || !yours) return;
    var picks = rows.filter(function (a) {
      var p = a.getAttribute('data-platform');
      return yours.platform === 'mac' ? /^macOS/.test(p) : p === yours.platform;
    });
    if (!picks.length) return;
    // first pick goes on the main button, a second one (the other Mac chip) gets its own button
    var extra = document.getElementById('heroGet2');
    picks.forEach(function (a, i) {
      var btn = i === 0 ? get : extra;
      if (!btn) {
        btn = document.createElement('a');
        btn.id = 'heroGet2';
        btn.className = 'btn write';
        get.parentNode.insertBefore(btn, get.nextSibling);
        extra = btn;
      }
      btn.href = a.href;
      btn.setAttribute('data-click', a.getAttribute('data-click'));
      btn.textContent = fill(FB.forName, 'name', a.getAttribute('data-name'));
    });
  }

  function mark() {
    rows.forEach(function (a) {
      var p = a.getAttribute('data-platform');
      var on = !!yours && (p === yours.platform || (yours.platform === 'mac' && /^macOS/.test(p)));
      a.classList.toggle('yours', on && yours.sure);
      var you = a.querySelector('.you');
      you.hidden = !(on && yours.sure);
      you.textContent = FB.yours || '';
    });
    heroButtons();
  }

  function useRelease(rel) {
    var v = rel.tag_name.replace(/^v/, '');
    var meta = document.getElementById('relMeta');
    var bits = [fill(FB.version, 'v', v)];
    if (rel.prerelease) bits.push(FB.pre);
    if (rel.published_at) {
      var d = new Date(rel.published_at), when;
      try { when = d.toLocaleDateString(FB.locale || 'en', { day: 'numeric', month: 'long', year: 'numeric' }); }
      catch (e) { when = d.toISOString().slice(0, 10); }
      bits.push(fill(FB.released, 'date', when));
    }
    meta.textContent = bits.join(', ') + '.';
    meta.hidden = false;
    var notes = document.getElementById('relNotes');
    if (notes) notes.href = rel.html_url;
    var cmd = document.getElementById('curlCmd');
    if (cmd) cmd.textContent = cmd.textContent.replace(/^V=.*/, 'V=' + v);
    rows.forEach(function (a) {
      var re = new RegExp('^Freebeam-.+-' + a.getAttribute('data-platform').replace(/[.]/g, '\\.') + '\\.(dmg|zip)$');
      for (var i = 0; i < rel.assets.length; i++) {
        var x = rel.assets[i];
        if (!re.test(x.name)) continue;
        a.href = x.browser_download_url;
        a.querySelector('code').textContent = x.name;
        a.querySelector('.size').textContent = size(x.size);
        break;
      }
    });
  }

  // GitHub answered, but nothing is published yet: the links stay on the releases page; say so.
  function noRelease() {
    rows.forEach(function (a) { a.href = REPO + '/releases'; });
    var meta = document.getElementById('relMeta');
    meta.textContent = FB.none || '';
    meta.hidden = false;
  }

  detect(function (p) { yours = p; mark(); });
  if (window.fetch) {
    fetch(API, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (list) {
        var rel = null;
        for (var i = 0; i < list.length; i++) if (!list[i].draft && list[i].assets && list[i].assets.length) { rel = list[i]; break; }
        if (rel) useRelease(rel); else noRelease();
        mark();
      })
      .catch(function () { /* rate limit or offline: the built-in direct links stay */ });
  }
})();
