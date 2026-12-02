/* ---------------------------------------------------------------------------
   THE ONE FILE THAT NAMES THIS COPY'S OUTSIDE SERVICES (v0.102.0).

   Every address, key and ID that a page of this site sends anything to, or
   loads anything from, other than its own origin, is written here and nowhere
   else. Each page loads this file first, before any script that might reach
   out, and every one of those scripts reads its address from
   window.GEAR_SERVICES.

   AN EMPTY VALUE SWITCHES ITS FEATURE OFF, CLEANLY. No request is attempted,
   nothing is written to the console, and the control that depended on it is
   hidden or says plainly that this copy has no such service connected. The
   list of what is off goes on <html data-services-off="...">, so the
   stylesheet can hide a control before the page is painted. A copy of GEAR
   run by somebody else starts with every value empty, which means it sends
   nothing to anybody until whoever runs it decides otherwise, and says so on
   its own governance page.

   The keys, and what each one turns on:
     feedback        the Feedback button and panel on every page, the quick
                     ratings under each question, the result page's
                     "this is wrong" buttons and the accessibility report
                     button (a POST endpoint that accepts a flag)
     counter         the two bare counts (a page was opened, an assessment
                     was finished) and the totals in the home page footer
     visits          the page-view record on every page but /assessment
     speed           the page-speed beacon on every page but /assessment
     register        the public register of proposed changes, and the count
                     of open proposals on the home page
     spanishReview   the Spanish review form at /revision
     errorReporting  the error reporter's loader script (full URL)
     analytics       the analytics loader script (full URL, with the
                     measurement ID as its id parameter)
     pilotMeeting    the "book a meeting about piloting" link on the adoption
                     page (/adopt), and the pilot card it sits on

   A community build (tools/build-deployment.mjs) may override a value from
   its own configs/<name>/deployment.json; nothing else edits this file.
--------------------------------------------------------------------------- */
(function () {
  var S = window.GEAR_SERVICES = {
    feedback: "",
    counter: "",
    visits: "",
    speed: "",
    register: "",
    spanishReview: "",
    errorReporting: "",
    analytics: "",
    pilotMeeting: ""
  };
  var off = [];
  for (var k in S) {
    if (Object.prototype.hasOwnProperty.call(S, k) && !S[k]) off.push(k);
  }
  if (off.length) document.documentElement.setAttribute("data-services-off", off.join(" "));
})();
