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

  // ── Downloads. Every link points at releases/latest/download/<file>: GitHub answers with a
  // redirect to that file of the newest full release, so a click starts the download without an
  // API call. Each release carries copies of its files without the version for this. The script
  // asks GitHub's API only for the version line and the file sizes. While no full release exists
  // it switches the links to the newest pre-release's files. Without an answer (rate limit,
  // offline) the links stay as they are. ──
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

  // Version-less copy first (Freebeam-macOS-arm64.dmg), else the file with the version in its name.
  function asset(rel, platform) {
    var plain = 'Freebeam-' + platform, re = new RegExp('^Freebeam-.+-' + platform.replace(/[.]/g, '\\.') + '\\.(dmg|zip)$');
    var found = null;
    for (var i = 0; i < rel.assets.length; i++) {
      var x = rel.assets[i];
      if (x.name === plain + '.dmg' || x.name === plain + '.zip') return x;
      if (!found && re.test(x.name)) found = x;
    }
    return found;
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
    rows.forEach(function (a) {
      var x = asset(rel, a.getAttribute('data-platform'));
      if (!x) return;
      // releases/latest/download serves a full release's version-less copy; link the file itself
      // for a pre-release, or when the release lacks that copy
      if (rel.prerelease || !/^Freebeam-(macOS|Windows)-/.test(x.name)) a.href = x.browser_download_url;
      a.querySelector('code').textContent = x.name;
      a.querySelector('.size').textContent = size(x.size);
    });
  }

  // GitHub answered, but nothing is published yet: point the links at the releases page and say so.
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
        // the newest full release (what releases/latest serves), else the newest pre-release
        var rel = null, pre = null;
        for (var i = 0; i < list.length; i++) {
          var r = list[i];
          if (r.draft || !r.assets || !r.assets.length) continue;
          if (!r.prerelease) { rel = r; break; }
          if (!pre) pre = r;
        }
        rel = rel || pre;
        if (rel) useRelease(rel); else noRelease();
        mark();
      })
      .catch(function () { /* rate limit or offline: the built-in direct links stay */ });
  }
})();
