/*
 * Anonymous field Core Web Vitals (STD-12).
 *
 * Separate file, not an inline snippet: heat's CSP is script-src 'self'
 * with NO 'unsafe-inline' (stricter than the rest of the network, and
 * worth keeping that way), so an inline collector would simply be
 * blocked. The collector's host must also be in connect-src (_headers).
 *
 * Sends hostname + metric values + m/d + first path segment. No
 * identifiers, no answers, nothing about the person being assessed, and
 * as of 2026-09-04 nothing at all from /assessment: the file returns early
 * there (see the block comment below). The assessment page is therefore
 * absent from the field performance data, which is a real gap and is the
 * price of the sentence that page prints about what it loads.
 * ES2019 syntax by hand - pre-2020 iPads browse these sites.
 *
 * Since 2026-10-22 the collector itself is a shared snippet, kept
 * between the gd-rum markers byte for byte,
 * so the 2026-09-14 LCP rules and the 2026-09-28 scanner filter reach
 * heat too; this file only adds the assessment-page guard around it.
 */
(function () {
  /* -------------------------------------------------------------------------
     NOTHING THIRD-PARTY RUNS ON THE ASSESSMENT PAGE (2026-09-04).

     The assessment page told people "the answers stay on this device, nothing
     is saved or sent anywhere" while loading three third-party scripts. Every
     one of those statements was defensible on its own: the answers really did
     stay in memory, session replay was already off here, and none of the three
     could read an answer. Together they were still a page that would surprise
     the person reading that sentence if they opened a network tab, and the
     people using this page are people whose reasons for not wanting to be
     followed around the web are better than most.

     So the decision moved from "which of these is safe here" to "none of them
     runs here". The SCRIPT TAG is unchanged on purpose: chrome uniformity
     (tools/coherence-check.mjs section 4) requires the eight pages to carry a
     byte-identical head, and a page that quietly dropped a tag would fail that
     gate and, worse, would make "the same shell everywhere" false. The file
     loads and returns.

     What still runs here is one first-party counter (a POST whose whole body is
     {"kind":"visit"} or {"kind":"completed"}, no identifiers, no answers), and
     assurance/telemetry-off.mjs walks a whole session in all three modes and
     fails the release on a single request to anywhere else.
  ------------------------------------------------------------------------- */
  if (typeof location !== "undefined" && location.pathname.indexOf("/assessment") === 0) return;
  /* THE COLLECTOR'S ADDRESS IS NOT IN THIS FILE (v0.102.0). It comes from
     services.js, the one file that names this copy's outside services; empty
     means no beacon at all. This is the one line inside the shared block
     below that differs from the network master: the master's literal address
     is replaced by RUM_URL. */
  var RUM_URL = String((window.GEAR_SERVICES || {}).speed || "");
  if (!RUM_URL) return;
  /* gd-rum v2026-10-22 start */
  (function () {
    if (!("PerformanceObserver" in window) || !navigator.sendBeacon) return;
    var lcp = 0, cls = 0, worstEvt = 0, clsSeen = false;
    try {
      new PerformanceObserver(function (l) {
        var es = l.getEntries();
        /* LCP like web-vitals (2026-09-14): ignore a page that was hidden before it painted (background tab) and stop at the first key or click. */ if (!window.__gdLcpInit) { window.__gdLcpInit = 1; window.__gdHiddenAt = document.visibilityState === "hidden" ? 0 : Infinity; addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && window.__gdHiddenAt === Infinity) window.__gdHiddenAt = performance.now(); }, true); ["keydown", "click"].forEach(function (t) { addEventListener(t, function () { window.__gdLcpStop = 1; }, { once: true, capture: true }); }); } for (var k = 0; k < es.length; k++) { if (!window.__gdLcpStop && es[k].startTime < window.__gdHiddenAt) { lcp = es[k].startTime; /* What it was (2026-09-23): the desktop p75 read 5.5 s and no lab run could reproduce it, so the beacon says which element, e.g. "IMG how-america-720w.webp". */ var el = es[k].element; window.__gdLcpD = (el ? el.tagName : "?") + " " + ((es[k].url || "").split("/").pop().split("?")[0] || (el && typeof el.className === "string" ? el.className.split(" ")[0] : "")).slice(0, 48) + " t=" + Math.round(es[k].renderTime || 0) + "/" + Math.round(es[k].loadTime || 0); } }
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch (_) {}
    try {
      new PerformanceObserver(function (l) {
        l.getEntries().forEach(function (e) { if (!e.hadRecentInput) { cls += e.value; } });
      }).observe({ type: "layout-shift", buffered: true });
      clsSeen = true;
    } catch (_) {}
    try {
      new PerformanceObserver(function (l) {
        l.getEntries().forEach(function (e) { if (e.duration > worstEvt) worstEvt = e.duration; });
      }).observe({ type: "event", buffered: true, durationThreshold: 40 });
    } catch (_) {}
    var sent = false;
    function flush() {
      if (sent) return; sent = true;
      var nav = performance.getEntriesByType("navigation")[0];
      var m = {};
      if (lcp > 0) m.lcp = Math.round(lcp);
      if (clsSeen) m.cls = Math.round(cls * 1000) / 1000;
      if (worstEvt > 0) m.inp = Math.round(worstEvt);
      if (nav && nav.responseStart > 0) m.ttfb = Math.round(nav.responseStart);
      if (!Object.keys(m).length) return;
      /* Headless browsers are not readers (2026-09-28). 38 of 73 desktop LCP
         beacons in a week came from windows exactly the size of the screen
         (1920x1080, 1280x720: no browser toolbar at all), averaging 8.7 s
         against 1.2 s for real windows, bunched on the NOFO email links,
         which is what mail-security scanners do. Desktop only: a phone can
         legitimately fill its screen. */
      if (navigator.webdriver || (innerWidth >= 768 && innerWidth === screen.width && innerHeight === screen.height)) return;
      navigator.sendBeacon(RUM_URL,
        new Blob([JSON.stringify({
          site: location.hostname,
          device: innerWidth < 768 ? "m" : "d",
          pg: location.pathname.split("/")[1] || "",
          metrics: m,
          // Element, navigation type, activation and response time: enough
          // to tell a slow server from a slow image from a restored tab.
          lcpd: m.lcp && window.__gdLcpD ? window.__gdLcpD + "|" + (nav ? nav.type : "?") + "|act=" + Math.round((nav && nav.activationStart) || 0) + "|rs=" + Math.round((nav && nav.responseStart) || 0) + "|" + innerWidth + "x" + innerHeight : undefined,
        })], { type: "text/plain" }));
    }
    addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") flush();
    });
    addEventListener("pagehide", flush);
  })();
  /* gd-rum end */
})();
