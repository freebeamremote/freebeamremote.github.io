/* Freebeam's own page counter (Worker freebeam-stats on Cloudflare, source in the private repo under
   public-release-tools/stats). Modelled on the counter of thecrewreborn.github.io.
   Sends, without cookies, without storing anything on the device and without any id that lives longer than the
   page: one "view" (page, referring host, utm_* tags, page and browser language, window width bucket, light or
   dark mode), clicks on downloads (data-click) and outside links, and one "end" when the page is left (seconds
   visible, deepest scroll position, sections that came into view). Country, region and city come from
   Cloudflare's view of the connection; the IP address is not stored.
   Opening a page with #toggle-stats switches counting off (or on again) for this browser: the only thing ever
   stored, and only on that explicit request. Written in ES5. */
(function () {
  var ENDPOINT = "https://freebeam-stats.knutwurst.workers.dev/hit";
  // Hosts the site is published on; local previews never count.
  var HOSTS = ["freebeamremote.github.io"];
  var skip = false;
  try {
    if (location.hash === "#toggle-stats") {
      var off = localStorage.getItem("skipstats") === "t";
      if (off) localStorage.removeItem("skipstats"); else localStorage.setItem("skipstats", "t");
      var FB = window.FB || {};
      alert(off ? (FB.statsOn || "Statistics: this browser is counted again.")
                : (FB.statsOff || "Statistics: this browser is no longer counted."));
    }
    skip = localStorage.getItem("skipstats") === "t";
  } catch (e) { /* storage blocked: count */ }
  if (skip || HOSTS.indexOf(location.hostname) < 0) return;

  var root = document.documentElement;

  function hit(type) {
    var w = window.innerWidth || root.clientWidth || 0;
    var h = {
      type: type,
      page: location.pathname,
      lang: root.lang || undefined,
      blang: (navigator.language || "").toLowerCase() || undefined,
      screen: w < 480 ? "xs" : w < 768 ? "sm" : w < 1280 ? "md" : "lg"
    };
    if (window.matchMedia) h.theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    return h;
  }
  function send(h) {
    var body = JSON.stringify(h);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, body)) return;
      var x = new XMLHttpRequest();
      x.open("POST", ENDPOINT, true);
      x.send(body);
    } catch (e) { /* counting never breaks the page */ }
  }
  function named(type, name) {
    var h = hit(type);
    h.event = String(name).replace(/[^A-Za-z0-9_.-]/g, "-").slice(0, 60);
    send(h);
  }
  function param(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
    try { return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : undefined; } catch (e) { return undefined; }
  }

  // The page view.
  function view() {
    var h = hit("view");
    if (document.referrer) {
      var a = document.createElement("a");
      a.href = document.referrer;
      if (a.hostname && a.hostname !== location.hostname) h.referrer = a.hostname;
    }
    h.utm_source = param("utm_source");
    h.utm_medium = param("utm_medium");
    h.utm_campaign = param("utm_campaign");
    send(h);
  }
  if (document.readyState === "complete") view(); else window.addEventListener("load", view);

  // Where a link leads, as a short name; null for links inside the page.
  function target(a) {
    var href = a.getAttribute("href") || "";
    if (/^mailto:/i.test(href)) return "mail";
    if (!a.hostname || href.charAt(0) === "#") return null;
    var host = a.hostname.replace(/^www\./, "");
    var path = a.pathname || "";
    if (host === location.hostname) {
      if (/privacy/.test(path)) return "privacy";
      return null;
    }
    if (host === "github.com") {
      if (/\/releases/.test(path)) return "github-releases";
      if (/\/issues/.test(path)) return "github-issues";
      return "github";
    }
    if (host === "ko-fi.com") return "kofi";
    return "other";
  }
  function onClick(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    for (var el = e.target; el && el.getAttribute; el = el.parentNode) {
      var name = el.getAttribute("data-click");
      if (name) { named("click", name); return; }
      if (el.tagName === "A") {
        var t = target(el);
        if (t) named("out", t);
        return;
      }
    }
  }
  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);

  // Time on the page while it is visible, deepest scroll position, sections that came into view.
  var visibleMs = 0;
  var shownAt = document.visibilityState === "hidden" ? 0 : Date.now();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") { if (shownAt) visibleMs += Date.now() - shownAt; shownAt = 0; } else if (!shownAt) shownAt = Date.now();
  });
  var deepest = 0;
  function measure() {
    var doc = root.scrollHeight || 1;
    var seen = (window.pageYOffset || root.scrollTop || 0) + (window.innerHeight || 0);
    var pct = Math.min(100, Math.round((seen / doc) * 100));
    if (pct > deepest) deepest = pct;
  }
  window.addEventListener("scroll", measure, { passive: true });
  window.addEventListener("load", measure);
  var reached = {}, io = null, secs = [];
  if (window.IntersectionObserver) {
    io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { reached[entries[i].target.id] = 1; io.unobserve(entries[i].target); }
      }
    }, { rootMargin: "0px 0px -40% 0px" });
    secs = document.querySelectorAll("section[id]");
    for (var s = 0; s < secs.length; s++) io.observe(secs[s]);
  }
  var ended = false;
  // Back/forward cache: the page comes back without a new load. Measure the new stay from here.
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    ended = false;
    visibleMs = 0;
    shownAt = document.visibilityState === "hidden" ? 0 : Date.now();
    deepest = 0;
    reached = {};
    if (io) for (var k = 0; k < secs.length; k++) io.observe(secs[k]);
    measure();
  });
  window.addEventListener("pagehide", function () {
    if (ended) return;
    ended = true;
    if (shownAt) visibleMs += Date.now() - shownAt;
    measure();
    var h = hit("end");
    h.duration = Math.round(visibleMs / 1000);
    h.scroll = deepest;
    h.sections = [];
    for (var id in reached) if (reached.hasOwnProperty(id)) h.sections.push(id);
    send(h);
  });
})();
