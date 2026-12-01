/*
 * Deferred GA4 + Microsoft Clarity loader (analytics-rollout 2026-07-31).
 *
 * Separate file, not an inline snippet: heat's CSP is script-src 'self'
 * with NO 'unsafe-inline' (stricter than the rest of the network, worth
 * keeping), so the shared inline loader pattern would be blocked.
 *
 * Same behaviour as the owner's other sites: Global Privacy
 * Control gate, a gtag queue stub, and the real script injected on
 * first user interaction (keeps third-party JS off the critical path).
 * Trade-off: interaction-free visits are not counted.
 *
 * PRIVACY: NOTHING in this file runs on the assessment page. Clarity
 * (session replay) was already excluded there, because a replay of an
 * assessment may capture a vulnerable person's answers; as of 2026-09-04
 * GA4 does not run there either, and neither do rum.js or sentry.js. See
 * the block comment inside the IIFE for why, and assurance/telemetry-off.mjs
 * for the browser test that keeps it true. Clarity is still excluded
 * nowhere else, because nowhere else is an assessment.
 *
 * ES2019-safe syntax by hand - pre-2020 iPads browse these sites.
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
  if (typeof navigator !== "undefined" && navigator.globalPrivacyControl === true) return;
  /* The loader's address comes from services.js (v0.102.0), with the
     measurement ID as its id parameter; empty means no analytics at all. */
  var GA_SRC = String((window.GEAR_SERVICES || {}).analytics || "");
  if (!GA_SRC) return;
  var GA_ID = "";
  try { GA_ID = new URL(GA_SRC, location.href).searchParams.get("id") || ""; } catch (e) { GA_ID = ""; }
  if (!GA_ID) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID);
  var evts = ["pointerdown", "keydown", "scroll", "touchstart"];
  var load = function () {
    if (load.done) return;
    load.done = 1;
    evts.forEach(function (e) { removeEventListener(e, load, true); });
    var ga = document.createElement("script");
    ga.async = true;
    ga.src = GA_SRC;
    document.head.appendChild(ga);
    /* Microsoft Clarity left this file on 2026-09-30 (Gaither's decision).
       The governance page had promised "session recording is switched off
       across the entire site" while Clarity, a session-recording product, ran
       on every page but the assessment. The promise stays; the script goes.
       Its hosts are out of the CSP too, so it cannot come back quietly. */
  };
  evts.forEach(function (e) { addEventListener(e, load, { capture: true, passive: true }); });
})();
