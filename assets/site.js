/* Freebeam website: screenshot tabs, hero slideshow, language menu, download links. Written in ES5.
   FB (set by each page) holds the page's strings: version, pre, released, none, forName, yours,
   get (the hero button), locale. */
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
      var next = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length]
        : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length]
        : e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : null;
      if (!next) return;
      select(next); next.focus(); e.preventDefault();
    });
  });

  // ── The looks' fans: a click opens their cards large in a dialog; a click beside them closes it.
  Array.prototype.forEach.call(document.querySelectorAll('.fan-open'), function (btn) {
    var dlg = document.getElementById(btn.getAttribute('data-dialog'));
    if (!dlg || !dlg.showModal) return;
    btn.addEventListener('click', function () { dlg.showModal(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  });

  // ── Hero slideshow: runs by itself (also under the cursor); the button stops and restarts it. ──
  var shotBtn = document.querySelector('.stage .shot-pause');
  if (shotBtn) {
    shotBtn.addEventListener('click', function () {
      var win = document.querySelector('.stage .window.rotate');
      var paused = win.classList.toggle('paused');
      shotBtn.setAttribute('aria-pressed', paused);
      shotBtn.setAttribute('aria-label', shotBtn.getAttribute(paused ? 'data-play' : 'data-pause'));
    });
  }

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

  // ── Downloads. The build (site-src/build.py) writes the newest full release into the page:
  // version, date, sizes and links to its files (releases/download/v<version>/Freebeam-<version>-
  // <platform>), so a click needs no API call. The script asks GitHub's API once and brings all
  // of it up to date when a newer release is out; while no full release exists it switches to the
  // newest pre-release's files. Without an answer (rate limit, offline) the built-in release
  // stays. ──
  var REPO = 'https://github.com/freebeamremote/freebeam';
  var API = 'https://api.github.com/repos/freebeamremote/freebeam/releases';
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
    if (/Win/i.test(os)) {
      // Windows on ARM runs the x64 build emulated: offer it, but not as "your system"
      if (!uad || !uad.getHighEntropyValues) return done({ platform: 'Windows-x64', sure: true });
      return uad.getHighEntropyValues(['architecture']).then(function (v) {
        done({ platform: 'Windows-x64', sure: v.architecture !== 'arm' });
      }, function () { done({ platform: 'Windows-x64', sure: true }); });
    }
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
    // of the same size beside it: "Download" over the system's name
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
      var name = a.getAttribute('data-name');
      btn.href = a.href;
      btn.setAttribute('data-click', a.getAttribute('data-click'));
      btn.setAttribute('aria-label', fill(FB.forName, 'name', name));
      btn.textContent = '';
      var b = document.createElement('b'), s = document.createElement('small');
      b.textContent = FB.get || 'Download';
      s.textContent = name;
      btn.appendChild(b);
      btn.appendChild(s);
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

  // The release file for a platform: Freebeam-<version>-<platform>.dmg/.zip.
  function asset(rel, platform) {
    var v = rel.tag_name.replace(/^v/, '');
    var want = 'Freebeam-' + v + '-' + platform + (platform === 'Windows-x64' ? '.zip' : '.dmg');
    for (var i = 0; i < rel.assets.length; i++) if (rel.assets[i].name === want) return rel.assets[i];
    return null;
  }

  // The page comes with the newest release built in (site-src/build.py); this brings it up to
  // date when a newer one is out, or a pre-release is all there is.
  function useRelease(rel) {
    var v = rel.tag_name.replace(/^v/, '');
    var arm = asset(rel, 'macOS-arm64'), intel = asset(rel, 'macOS-x86_64'), win = asset(rel, 'Windows-x64');
    if (!arm || !intel || !win) return;   // not the files the page expects: keep the built-in links
    var meta = document.getElementById('relMeta');
    var bits = [fill(FB.version, 'v', v)];
    if (rel.prerelease) bits.push(FB.pre);
    if (rel.published_at) {
      var d = new Date(rel.published_at), when;
      try { when = d.toLocaleDateString(FB.locale || 'en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); }
      catch (e) { when = d.toISOString().slice(0, 10); }
      bits.push(fill(FB.released, 'date', when));
    }
    meta.textContent = bits.join(', ') + '.';
    meta.hidden = false;
    var hv = document.getElementById('heroVer');
    if (hv) hv.textContent = fill(FB.version, 'v', v) + '. ';
    rows.forEach(function (a) {
      var x = asset(rel, a.getAttribute('data-platform'));
      a.href = x.browser_download_url;
      a.querySelector('code').textContent = x.name;
      a.querySelector('.size').textContent = size(x.size);
    });
    var cmd = document.getElementById('curlCmd');
    if (cmd) {
      var url = arm.browser_download_url.replace(/macOS-arm64\.dmg$/, 'macOS-$(uname -m).dmg');
      cmd.textContent = cmd.textContent.replace(/"https:\/\/[^"]*"/, '"' + url + '"');
    }
  }

  // GitHub answered, but nothing is published yet: point the links at the releases page and say so.
  function noRelease() {
    rows.forEach(function (a) { a.href = REPO + '/releases'; });
    var meta = document.getElementById('relMeta');
    meta.textContent = FB.none || '';
    meta.hidden = false;
    var hv = document.getElementById('heroVer');
    if (hv) hv.textContent = '';
  }

  detect(function (p) { yours = p; mark(); });
  function getJSON(url) {
    return fetch(url, { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  if (window.fetch) {
    // the newest full release; only without one, the newest pre-release that has files
    getJSON(API + '/latest')
      .then(function (rel) {
        if (rel && rel.assets && rel.assets.length) return rel;
        return getJSON(API + '?per_page=30').then(function (list) {
          for (var i = 0; list && i < list.length; i++) {
            var r = list[i];
            if (!r.draft && r.assets && r.assets.length) return r;
          }
          return null;
        });
      })
      .then(function (rel) {
        if (rel) useRelease(rel); else noRelease();
        mark();
      })
      .catch(function () { /* rate limit or offline: the built-in release stays */ });
  }
})();

/* line-up: sort by release date, capability or architecture, or show the supported remotes only;
   the remotes glide to their new places */
(function () {
  var box = document.querySelector(".sort .seg");
  var only = document.querySelector(".sort .only");
  var list = document.querySelector(".shelf ul");
  if (!box || !only || !list) return;
  var items = Array.prototype.slice.call(list.children);
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var POS = { date: "0", tier: "1", arch: "2" };
  list.setAttribute("data-mode", "date");
  function rects() { return items.map(function (li) { return li.getBoundingClientRect(); }); }
  function glide(change) {
    var before = rects();
    change();
    if (calm) return;
    var by = list.getAttribute("data-mode");
    rects().forEach(function (r, i) {
      if (!r.width) return;
      var li = items[i], timing = { duration: 650, easing: "cubic-bezier(.22, 1, .36, 1)", delay: Math.min(key(li, by) % 1000 * 12, 260) };
      if (!before[i].width) {
        timing.fill = "backwards";
        li.animate([{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], timing);
        return;
      }
      var dx = before[i].left - r.left, dy = before[i].top - r.top;
      if (!dx && !dy) return;
      li.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], timing);
    });
  }
  function key(li, by) { return +(by === "arch" ? li.getAttribute("data-by-arch") : li.dataset[by]); }
  box.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || b.getAttribute("aria-pressed") === "true") return;
    var by = b.getAttribute("data-by");
    box.setAttribute("data-pos", POS[by]);
    box.querySelectorAll("button").forEach(function (x) {
      x.setAttribute("aria-pressed", x === b ? "true" : "false");
    });
    glide(function () {
      list.setAttribute("data-mode", by);
      items.slice().sort(function (a, c) { return key(a, by) - key(c, by); })
        .forEach(function (li) { list.appendChild(li); });
    });
  });
  only.addEventListener("click", function () {
    var on = only.getAttribute("aria-pressed") !== "true";
    only.setAttribute("aria-pressed", on ? "true" : "false");
    glide(function () {
      list.classList.toggle("supported", on);
      list.scrollLeft = 0;
    });
  });
})();
