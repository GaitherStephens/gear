/*
 * Sentry error monitoring (loader pattern; network convention, installed
 * 2026-08-02 from the 2026-07-31 assurance handoff).
 *
 * Separate file, not an inline snippet: heat's CSP is script-src 'self'
 * with NO 'unsafe-inline' (stricter than the rest of the network, worth
 * keeping), so the shared inline snippet used on the owner's other sites
 * would simply be blocked. Same file-based pattern as rum.js
 * and analytics.js.
 *
 * Same behaviour as the network snippet: Global Privacy Control gate,
 * sentryOnLoad config picked up by the loader, denyUrls dropping
 * third-party bundle noise (Clarity, Cloudflare beacon, gtag),
 * ignoreErrors dropping extension noise.
 *
 * PRIVACY: error monitoring ONLY, and none of it on /assessment. Session
 * replay is disabled everywhere on this site (both replay sample rates 0
 * AND the Replay integration filtered out of the defaults): a replay of an
 * assessment could capture a vulnerable person's answers. As of 2026-09-04
 * this file, analytics.js and rum.js all return early on the assessment
 * page, so an error there is not reported anywhere. That is a real cost,
 * stated rather than hidden: a crash on the one page that matters most is
 * now invisible to us, and the way it reaches us is the Feedback button.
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
  /* The loader address (it carries the project key) comes from services.js
     (v0.102.0); empty means no error reporting at all. */
  var LOADER = String((window.GEAR_SERVICES || {}).errorReporting || "");
  if (!LOADER) return;
  window.sentryOnLoad = function () {
    Sentry.init({
      // Decisions register D-001 and D-002: Replay and tracing are OFF on
      // every site. The pin lives here in code, where no dashboard default
      // can flip it back (tracesSampleRate was missing until v0.99.3).
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      tracesSampleRate: 0,
      // A local dev server loads the same loader key and reports as
      // production; drop it.
      beforeSend: function (e) {
        return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? null : e;
      },
      integrations: function (defaults) {
        return defaults.filter(function (i) { return i.name !== "Replay"; });
      },
      ignoreErrors: [
        "Invalid call to runtime.sendMessage",
        // A cross-origin script's error with the details withheld by the
        // browser: no message, no stack, nothing to act on.
        /^Script error\.?$/,
        "Object Not Found Matching Id",
        /Non-Error promise rejection captured with value: Object Not Found/,
        // The browser skipped one ResizeObserver callback in a frame and
        // said so: nothing failed, nothing lost.
        /ResizeObserver loop (completed with undelivered notifications|limit exceeded)/,
      ],
      denyUrls: [
        /clarity\.js/i,
        /clarity\.ms/i,
        /cloudflareinsights\.com/i,
        /beacon\.min\.js/i,
        /googletagmanager\.com/i,
      ],
    });
  };
  var s = document.createElement("script");
  s.src = LOADER;
  s.crossOrigin = "anonymous";
  document.head.appendChild(s);
})();
