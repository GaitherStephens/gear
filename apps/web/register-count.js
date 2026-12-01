/* Live count for the homepage register callout (2026-08-05).
 * Gaither: "How many flags are in consideration so people know how many
 * there are." Progressive: the sentence reads fine with no number, so a
 * failed fetch degrades to a plain invitation rather than a broken one.
 * ES2019 by hand - heat has no transpile step (pre-2020 iPad support). */
(function () {
  "use strict";
  var el = document.getElementById("rgCalloutCount");
  if (!el || !window.fetch) return;
  /* ONE REGISTER FOR THE WHOLE STANDARD, ON PURPOSE. The key is the parent
     site on every deployment, because the register holds proposals about the
     GEAR instrument itself and splitting it per CoC would give each pilot a
     queue of one. So this literal MATCHES register.html's data-site rather
     than being a second opinion about it, and tools/coherence-check.mjs now
     fails if the two ever disagree: the homepage saying "12 proposals are
     open" beside a page listing 14 is the shape of defect this round exists
     to end. */

  /* ONE REGISTER, TWO PILES, AND THIS NUMBER COUNTS THE READER'S OWN (v0.93.0).
     A proposal about how GEAR is set up for one community shows on that
     community's site only, so "4 proposals are open now" is true there and
     "3 proposals are open now" is true on the main site, and both sentences
     have to match the page the reader lands on when they follow them. The
     deployment name is read off gd-flag-config, exactly as register.js reads
     it, and the service does the filtering for both: a second opinion here
     about which items count is the defect the comment above describes, in a
     new coat. The public build has no deployment key, which is the truth
     about it, and it asks for the network pile. */
  var deployment = "";
  try {
    var cfg = document.getElementById("gd-flag-config");
    deployment = cfg ? String((JSON.parse(cfg.textContent) || {}).deployment || "") : "";
  } catch (e) { deployment = ""; }

  /* The register's address comes from services.js (v0.102.0). Empty: no
     register connected, and the home page callout is hidden by the stylesheet. */
  var API = String((window.GEAR_SERVICES || {}).register || "");
  if (!API) return;
  fetch(API + "?site=housingtriage.org" +
      (deployment ? "&deployment=" + encodeURIComponent(deployment) : ""))
    .then(function (r) {
      /* A 500 from the register service used to be parsed as JSON and read
         as zero open proposals, which prints nothing and looks identical to
         a quiet week. Throw instead, so the sentence keeps its plain form. */
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (d) {
      var items = (d && d.items) || [];
      var open = 0;
      /* NOT status === "open" (v0.88.0). Open is everything that has not been
         ruled on, which now includes 'reopened' and will include whatever is
         invented next; the old equality counted one word and quietly dropped
         the rest, so the homepage said "12 proposals are open now" on a page
         showing 14. Same test as isDecided() in register.js, inverted, and
         the two files must not disagree about what a queue is. */
      for (var i = 0; i < items.length; i++) {
        var st = items[i].status;
        if (st !== "adopted" && st !== "declined") open++;
      }
      // No em-dash: house rule, and this string lands inside a sentence on
      // the homepage where a person reads it.
      if (open > 0) el.textContent = ": " + open + (open === 1 ? " proposal is" : " proposals are") + " open now";
    })
    .catch(function (e) {
      /* The sentence reads fine with no number, so the reader is shown
         nothing. The reason goes into the ring buffer heat-flag.js attaches
         to feedback, so it reaches the owner rather than nowhere. */
      if (window.noteQuietFailure) {
        window.noteQuietFailure("register count: " + (e && e.message ? e.message : e));
      }
    });
})();
