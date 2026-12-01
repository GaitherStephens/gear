/* Public comment register, housingtriage.org/register (2026-08-05).
 *
 * Gaither: "a list of current questions or site suggestions in a card form
 * with summary statistics. A way for people to either upvote or downvote the
 * suggested change. Ways to leave comments once the card is clicked into on
 * it's own page."
 *
 * Static host, so "its own page" is ?id=N on this same file: a real URL that
 * can be linked and shared, no client-side router. The backend is the
 * register service named in services.js (this site has no server of its own).
 *
 * TWO VIEWS, AND THEY LOOK DIFFERENT (v0.87.0, owner ruling). ?id=N used to
 * re-render the same page from the top: the reader met the page introduction
 * again, with nothing saying why the page had changed, and had to scroll past
 * three explanatory sections to reach the item they had clicked. One item now
 * hides the page introduction, carries the proposal title as the page's h1,
 * takes focus, and opens with a way back. Same URL, same permalink.
 *
 * AND THE QUEUE IS ONLY WHAT IS STILL OPEN (v0.87.0, owner: "things that are
 * adopted should move out of the register and show up in the changelog").
 * A decided proposal leaves the queue for a separate list below it, which
 * names the decision and links to the release that carried it. Its permalink
 * still resolves and still says what was decided; what it no longer does is
 * take up the space of something that still needs a reader's vote.
 *
 * AND A DECISION CAN BE PUT BACK (v0.88.0). Owner: "sure, open 2 proposals
 * that we decided, but could use more vetting."
 *
 * status 'reopened' is a third thing. It is not a shade of the other two. It
 * behaves as OPEN in every way a reader can see. It sits in the queue. It is
 * counted in what is waiting on them. It takes votes and comments. What it
 * adds is the ruling it is asking to be argued with, in full. That shows on
 * the card and on the page of the item itself. Handing somebody a proposal
 * with its reasoning hidden, then asking them to disagree, is backwards.
 *
 * So priorDecision() keys off being in the queue and carrying a decision. It
 * does not key off the word 'reopened'. A fifth status invented later then
 * inherits the behaviour, rather than quietly losing the note.
 *
 * AND A PROPOSAL KNOWS WHICH COMMUNITY IT IS FOR (v0.93.0). The owner's
 * ruling, in short: a flag is either a fix to make or a possible change for a
 * group to look at, on the community's own site when it is unique to that
 * community, or on the main housingtriage site when it is not.
 *
 * Every item carries a scope. 'network' is a change to GEAR itself and shows
 * on every GEAR site. 'community:<name>' is a change to how GEAR is set up for
 * one community, and shows on that community's site only. The FILTERING is
 * done by the service, not here: this page asks for its own deployment by name
 * and is sent the two piles that are its business, so the queue, the decided
 * list, both counts and the homepage callout cannot disagree about what is
 * open. This file's job is to SAY which pile each card is in, and to answer a
 * permalink pointing at a proposal that belongs to somebody else.
 *
 * ES2019 by hand, the pre-2020 iPads this network supports get no transpile
 * step here. No optional chaining, no ??, no template-literal-only syntax.
 */
(function () {
  "use strict";
  var root = document.getElementById("registerRoot");

  /* THE DISCLOSURE WORD, SWAPPED WHERE IT IS OPENED (v0.80.0). One delegated
     listener rather than one per panel, because the list is re-rendered by
     innerHTML on every navigation and per-node listeners would be re-attached
     or lost. `toggle` does not bubble, so this is a capturing listener: that
     is the documented way to delegate it, and it is the reason this is not
     written as a plain click handler (a click handler would run before the
     browser has flipped the open state and would report the wrong word).
     The OBJECT is read off the element (v0.87.0) rather than hardcoded, so
     the decided list and the assessment panel share one listener and each
     still names the thing it opens. */
  document.addEventListener("toggle", function (ev) {
    var d = ev.target;
    if (!d || !d.getAttribute) return;
    var obj = d.getAttribute("data-dt-object");
    if (!obj) return;
    var w = d.querySelector("summary .dtoggle__t");
    if (w) w.textContent = (d.open ? "Hide " : "Show ") + obj;
  }, true);
  if (!root) return;
  /* From services.js (v0.102.0). Empty: no register connected. The page
     keeps its place in the navigation and says so (register.html carries the
     sentence; the stylesheet shows it and hides this root), and nothing is
     fetched. */
  var API = String((window.GEAR_SERVICES || {}).register || "");
  if (!API) return;
  var SITE = root.getAttribute("data-site");
  var VOTED_KEY = "heat:register:voted";

  /* WHICH COMMUNITY THIS BUILD IS, read off the same block of JSON every other
     script on the page reads its build facts from. tools/build-deployment.mjs
     writes "deployment" into gd-flag-config on a community build and writes
     nothing there on the public one, so the ABSENCE of the key is the public
     site saying what it is: not a community deployment, network pile only. */
  function buildFacts() {
    var el = document.getElementById("gd-flag-config");
    if (!el) return {};
    try { return JSON.parse(el.textContent || "{}") || {}; } catch (e) { return {}; }
  }
  /* AND WHAT THE OTHER COMMUNITIES ARE CALLED. Generated into this page from
     configs/<name>/deployment.json by tools/build-register-communities.mjs,
     so the community's own name for itself and the address of its register
     are written down once. A key with no entry still renders and still reads
     honestly; it just cannot offer the link. */
  function communityDirectory() {
    var el = document.getElementById("rg-communities");
    if (!el) return {};
    try { return JSON.parse(el.textContent || "{}") || {}; } catch (e) { return {}; }
  }
  var DEPLOYMENT = String(buildFacts().deployment || "");
  var COMMUNITIES = communityDirectory();

  var COMMUNITY_PREFIX = "community:";
  /* The community folder name in an item's scope, or "" for a network item.
     An unreadable scope reads as network here for one reason: this page is the
     public site far more often than it is a deployment, and a card shown on
     the wrong site is a thing somebody can see and report, while a card shown
     on no site is not. The service does the same. */
  function scopeKey(it) {
    var sc = String((it && it.scope) || "network");
    return sc.indexOf(COMMUNITY_PREFIX) === 0 ? sc.slice(COMMUNITY_PREFIX.length) : "";
  }
  function communityName(key) {
    var c = COMMUNITIES[key];
    return c && c.name ? String(c.name) : "";
  }
  function communityHost(key) {
    var c = COMMUNITIES[key];
    return c && c.host ? String(c.host) : "";
  }
  /* Is this proposal this host's business? Network always is. A community
     proposal is, on that community's own site and nowhere else. */
  function belongsHere(it) {
    var k = scopeKey(it);
    return !k || k === DEPLOYMENT;
  }

  /* ONE ITEM IS A DIFFERENT PAGE, AND IT SAYS SO BEFORE ANYTHING PAINTS.
     Set here rather than after the fetch: the class hides the page
     introduction, and hiding it a second after the reader has started reading
     it is the change-without-telling this view was written to stop. */
  var wantId = new URLSearchParams(location.search).get("id");
  var docEl = document.documentElement;
  if (wantId) docEl.classList.add("rg-single");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* EVERY REQUEST HAS A DEADLINE AND EVERY ANSWER IS CHECKED (v0.96.0).
     The register lives on a separate service. Tested with that service
     refusing, failing and hanging: a 500 was read as JSON and drawn as the
     empty-queue sentence, which is a false statement about the register
     rather than an admission that it could not be read, and a service that
     never answered left the loading line or the posting line on the screen
     for ever with the button dead. So a request that has not answered
     in 15 seconds is abandoned, and anything but a 2xx is a failure. */
  var WAIT_MS = 15000;
  function ask(url, opts) {
    opts = opts || {};
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, WAIT_MS) : 0;
    if (ctl) opts.signal = ctl.signal;
    return fetch(url, opts).then(function (r) {
      clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error("HTTP " + r.status); e.detail = d && d.detail; throw e; }
        return d;
      });
    }, function (e) { clearTimeout(timer); throw e; });
  }
  /* The one sentence for a register that could not be read, with the way to
     try again beside it. It never says what is or is not open, because it
     does not know. */
  function unreachable(what) {
    return '<div role="status"><p class="help"><strong>' + what +
      ' cannot be loaded right now.</strong> The register is kept by a separate service, ' +
      'and that service is not answering at the moment. Nothing you did caused this.</p>' +
      '<p><button type="button" class="secondary" data-rg-retry>Try again</button></p></div>';
  }

  /* Read and written through theme-init.js's memory copy (v0.96.0). In a
     browser that refuses storage the vote was sent and then forgotten, so a
     second press sent the same vote again instead of taking it back, which
     is the one thing the page promises a second press does. */
  var shelf = window.__heatStore || null;
  function votedMap() {
    var raw = null;
    if (shelf) raw = shelf.read("local", VOTED_KEY);
    else { try { raw = localStorage.getItem(VOTED_KEY); } catch (e) { raw = null; } }
    try { return JSON.parse(raw || "{}") || {}; } catch (e) { return {}; }
  }
  function rememberVote(id, dir) {
    var m = votedMap(); if (dir === 0) { delete m[id]; } else { m[id] = dir; }
    if (shelf) { shelf.write("local", VOTED_KEY, JSON.stringify(m)); return; }
    try { localStorage.setItem(VOTED_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function when(iso) {
    var d = new Date(String(iso).replace(" ", "T") + (String(iso).indexOf("Z") < 0 ? "Z" : ""));
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  /* Decided means a person ruled on it, either way. Anything else is still in
     the queue, including a status this file has not been taught yet: a new
     state must default to "needs a reader", never to "filed away". That is
     still the rule now that 'reopened' exists. This stays a two-value test
     rather than a list of every open word. So an unknown status falls through
     to the queue. It gets the open chip. It keeps its decision on show. */
  function isDecided(it) { return it.status === "adopted" || it.status === "declined"; }
  /* IN THE QUEUE AND ALREADY RULED ON ONCE. This is not a test for the word
     reopened. Any open item that carries a decision has to show it, whatever
     the state is called. Otherwise the next state invented here repeats the
     defect this was written to fix. */
  function carriesPriorDecision(it) {
    return !isDecided(it) && !!it.decision_note && !!it.decided_at;
  }

  /* WHICH RELEASE CARRIED THE DECISION. The changelog entry for a decision
     date holds the reasoning for every proposal decided that day, and the
     anchors are written into changelog.html. An unknown date lands on the
     changelog itself, which is newest first, rather than on a fragment that
     does not exist. */
  var DECISION_ANCHOR = {
    "2026-08-11": "decisions-2026-08-11",
    "2026-09-02": "decisions-2026-09-02",
    "2026-09-21": "decisions-2026-09-21"
  };
  function changelogHref(it) {
    var a = DECISION_ANCHOR[String(it.decided_at || "").slice(0, 10)];
    return a ? "/changelog#" + a : "/changelog";
  }

  // Marks on the status chip. Three states that a reader scanning a column of
  // cards should be able to tell apart before reading a word; the word stays
  // there, the mark is aria-hidden and carries no information on its own.
  // Size is an ATTRIBUTE, not only CSS. A bare svg with just a viewBox expands
  // to fill its container the moment a stylesheet is late, stale or blocked;
  // that shipped a 1040px icon to the homepage once already.
  function icon(paths, size) {
    var n = size || 14;
    return '<svg class="picon" width="' + n + '" height="' + n + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true">' + paths + '</svg>';
  }
  /* The section mark every h2 on this site opens with. Same shape language,
     same class, drawn here because these two headings are rendered rather
     than served (docs/DESIGN_SYSTEM.md, the icon rule). */
  function hicon(paths) {
    return '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      paths + '</svg>';
  }
  var IC_OPEN = '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
  var IC_ADOPTED = '<circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.6 2.6L16.2 9.4"/>';
  var IC_DECLINED = '<circle cx="12" cy="12" r="9"/><path d="m6.4 17.6 11.2-11.2"/>';
  var IC_YES = '<path d="m4.5 12.4 5 5 10-11"/>';
  var IC_NO = '<path d="M6 6 18 18M18 6 6 18"/>';
  var IC_READ = '<circle cx="11" cy="11" r="6.2"/><path d="m19.8 19.8-4.3-4.3"/>';
  var IC_DONE = '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.4V12l3.4 2"/>';
  /* Sent back. An arrow that turns and goes the other way. It is neither of
     the two circles beside it in the list. It is not the clock face on the
     decided heading either. Shape first, then the word, then the colour
     (docs/DESIGN_SYSTEM.md 4c rule e). */
  var IC_REOPENED = '<path d="M8.6 13.6 4 9l4.6-4.6"/><path d="M4 9h10.4a5.6 5.6 0 0 1 0 11.2H9"/>';
  /* Which pile, as a shape before it is a sentence. Everywhere is the globe
     the language control already uses on this site; one community is the
     place mark the intervention icons already use for street outreach. Both
     are aria-hidden: the words beside them carry all of the meaning. */
  var IC_EVERYWHERE = '<circle cx="12" cy="12" r="9"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6"/>' +
    '<path d="M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/>';
  var IC_ONE_COMMUNITY = '<path d="M12 21c4.2-4.6 6.3-7.9 6.3-10.6a6.3 6.3 0 0 0-12.6 0C5.7 13.1 7.8 16.4 12 21z"/>' +
    '<circle cx="12" cy="10.2" r="2.4"/>';

  /* WHO THIS PROPOSAL IS FOR, in the words a reader uses rather than the key
     the database holds. It sits in the card's label row, beside the status,
     because it is the same kind of fact: something true of the proposal that
     a reader should be able to take in before reading a word of it. The
     community's own name comes from its configuration; a community this build
     has never heard of is named as what it is rather than guessed at. */
  function scopeLabel(it) {
    var k = scopeKey(it);
    if (!k) {
      return '<span class="rg-scope">' + icon(IC_EVERYWHERE, 13) +
        'For every GEAR community</span>';
    }
    var name = communityName(k);
    /* One class, not two. The mark and the sentence are the whole difference
       between the two labels; a modifier nothing styles is a name that points
       at nothing, which the dead-reference gate is right to refuse. */
    return '<span class="rg-scope">' + icon(IC_ONE_COMMUNITY, 13) +
      (name ? 'For ' + esc(name) + ' only' : 'For one GEAR community only') + '</span>';
  }

  /* FOUR CHIPS, AND THE THIRD ONE IS ITS OWN THING. Reopened is not a softer
     Adopted. It is not a warmer Not adopted either. The proposal is undecided
     again, so it may borrow neither mark and neither colour. Amber here means
     "look here, this is waiting on something". That is the colour vocabulary
     on /governance. What a reopened proposal waits on is a reader. Amber says
     nothing about whether the idea is good. That is the one thing this chip
     must not say. */
  function statusChip(st) {
    if (st === "adopted") return '<span class="rg-chip rg-chip--adopted">' + icon(IC_ADOPTED, 13) + 'Adopted</span>';
    if (st === "declined") return '<span class="rg-chip rg-chip--declined">' + icon(IC_DECLINED, 13) + 'Not adopted</span>';
    if (st === "reopened") return '<span class="rg-chip rg-chip--reopened">' + icon(IC_REOPENED, 13) + 'Reopened for comment</span>';
    return '<span class="rg-chip">' + icon(IC_OPEN, 13) + 'Open for comment</span>';
  }

  // The vote controls say what they do, in words, on the button (Gaither,
  // 2026-08-07: "What does up down mean? I think it should be easier to
  // understand like, Adopt this change, Do Not Adopt this change."). An arrow
  // is a shape a reader has to translate, and on a page about clinical wording
  // that was the wrong place to be terse. The mark is decoration now: the
  // label carries the meaning, for a screen reader and for everyone else.
  function voteBar(it) {
    var mine = votedMap()[it.id] || 0;
    /* LITERAL, not built by concatenation (v0.91.0). This read
       'data-' + key, so the two attribute names the click handler looks for
       with [data-up] and [data-down] existed nowhere in this file as words. A
       typo in either half would have produced a vote that posted, counted on
       the server, and then threw on the response while updating the display.
       Written out, the names can be grepped, and the new dead-reference gate
       can see that what the code reads is what the code writes. */
    var COUNT_ATTR = { up: "data-up", down: "data-down" };
    function btn(dir, cls, ic, label, count, key) {
      var on = mine === dir;
      return '<button type="button" class="rg-vote ' + cls + (on ? " is-on" : "") + '" data-dir="' + dir + '" ' +
        'aria-pressed="' + on + '">' + icon(ic, 16) +
        '<span class="rg-vote-label">' + label + '</span>' +
        '<span class="rg-count" ' + COUNT_ATTR[key] + '>' + count + '</span></button>';
    }
    return '<div class="rg-votes" data-id="' + it.id + '" role="group" ' +
        'aria-label="Should this change be adopted?">' +
      btn(1, "rg-vote--yes", IC_YES, "Adopt this change", it.up, "up") +
      btn(-1, "rg-vote--no", IC_NO, "Do not adopt this change", it.down, "down") +
      '<span class="rg-vote-hint" data-hint role="status" aria-live="polite"></span>' +
    '</div>';
  }

  /* THE INVITATION, NOT THE COUNT (v0.87.0, owner ruling). This control used
     to read "0 comments" with an arrow, which is a number where an offer
     belongs: nothing on the card said a reader was allowed to add one, and
     zero is the least inviting number there is. It follows the rule the rest
     of the site's disclosures already follow (docs/DESIGN_SYSTEM.md 4d): name
     the action and the object, and keep the count INSIDE the sentence rather
     than standing in for it. */
  function commentLink(it) {
    var n = Number(it.comments || 0);
    var label = n === 0 ? "Be the first to comment"
      : n === 1 ? "Read the comment and add yours"
      : "Read the " + n + " comments and add yours";
    return '<a class="rg-open" href="/register?id=' + it.id + '">' + icon(IC_OPEN, 16) +
      '<span>' + label + '</span>' +
      /* Decoration. Left in the accessible name a screen reader would say
         "Be the first to comment right arrow". */
      '<span class="rg-open__go" aria-hidden="true">&rarr;</span></a>';
  }

  /* THE WHOLE ARGUMENT, BEHIND ONE TAP (v0.94.0).
   *
   * Owner: "I feel like the register is too wordy. Think about a tired, burnt
   * out social worker that reads a 6th grade level and needs to easily process
   * things. That's what the register should think about. Not necessarily
   * someone with a masters that can easily digest and figure this out."
   *
   * WHAT CHANGED AND WHAT DID NOT. Nothing was deleted. The proposal in full,
   * the whole case for and against, the change-control class, the note and the
   * ruling a reopened item is asking to be argued with are all still here, word
   * for word, and this is the one place a reader goes for them. What changed is
   * that they are no longer the first thing on the card. Measured at 390px, one
   * card was 616 visible words and the first vote button was 4,635 pixels down
   * the page; a reader with two minutes and one opinion never reached either.
   *
   * CLOSED IN THE QUEUE, OPEN ON THE ITEM'S OWN PAGE. This reverses the
   * 2026-08-05 ruling that the assessment is open everywhere, and the reason
   * that ruling gave is the reason for the split rather than against it:
   * "hiding the reasoning behind a click asks people to opt in to the argument
   * before they can judge it". In the queue she is not judging one argument,
   * she is deciding which of four things to spend her two minutes on, and four
   * open panels is what stopped her deciding at all. On ?id=N she has already
   * chosen this one, so it is open when she lands.
   *
   * Still a <details>, still the one disclosure pattern (chevron, the action
   * and the object, a 44px row), so the print stylesheet opens it with no
   * script running and the paper record still carries the full reasoning.
   */
  function analysisBody(a, sub) {
    function list(items, cls, head) {
      if (!items || !items.length) return "";
      /* The level is passed in, because the same panel sits under an h3 in
         the list and under the h1 on one item's own page, and a heading that
         skips a level is a defect on whichever page it lands (WCAG 1.3.1).
         Styling is by class, so nothing moves. */
      var h = '<div class="rg-an-col"><' + sub + ' class="rg-an-h ' + cls + '">' + head + '</' + sub + '><ul>';
      for (var i = 0; i < items.length; i++) h += "<li>" + esc(items[i]) + "</li>";
      return h + "</ul></div>";
    }
    // Change-control class (the change-control taxonomy): Preserve,
    // Clarify, Reorder, Additive, Logic change, Experimental, Reject. It is
    // not a verdict on whether the idea is good; it says how carefully the
    // change would have to be made, which is the thing people cannot see from
    // the proposal text alone.
    return '<p class="rg-an-line"><strong>Where this lands.</strong> ' + esc(a.verdict) + '</p>' +
      (a["class"] ? '<p class="rg-an-line"><strong>Change control.</strong> ' + esc(a["class"]) + '</p>' : "") +
      '<p class="rg-an-summary">' + esc(a.summary || "") + '</p>' +
      '<div class="rg-an-cols">' +
        list(a["for"], "is-for", "Reasons to say yes") +
        list(a.against, "is-against", "Reasons to say no") +
      '</div>' +
      (a.note ? '<p class="rg-an-note"><strong>Where that leaves it.</strong> ' + esc(a.note) + '</p>' : "") +
      (a.classNote ? '<p class="rg-an-classnote"><strong>How carefully this would have to be made.</strong> ' +
        esc(a.classNote) + '</p>' : "") +
      '<p class="rg-an-caveat">The reading above was written by Claude at Gaither\'s request, to give people ' +
        'something concrete to argue with. It is not a decision and it is not the last word. If it has ' +
        'this wrong, saying so below is exactly what this page is for.</p>';
  }

  /* The one drawer on a card. Order inside it is the order of what is under
     challenge: the proposal itself, then the ruling if there is one, then the
     reading of the case, then the machine name of the row for anybody who
     came here to look it up. */
  function argumentDrawer(it, open, sub) {
    var a = null;
    if (it.analysis) {
      try { a = typeof it.analysis === "string" ? JSON.parse(it.analysis) : it.analysis; } catch (e) { a = null; }
    }
    var body = "";
    if (it.body) body += '<p class="rg-body">' + esc(it.body) + '</p>';
    body += priorDecision(it);
    if (a && a.verdict) body += analysisBody(a, sub);
    if (it.item_ref) body += '<p class="rg-when">Question: <code class="rg-ref">' + esc(it.item_ref) + '</code></p>';
    if (!body) return "";
    return '<details class="rg-analysis" data-dt-object="the whole argument"' + (open ? " open" : "") + '>' +
      '<summary><span class="rg-an-tag">' + icon(IC_READ, 12) + 'The whole argument</span>' +
        '<span class="dtoggle"><span class="dtoggle__t">' + (open ? "Hide" : "Show") +
        ' the whole argument</span><span class="dtoggle__c" aria-hidden="true"></span></span>' +
        '</summary>' +
      '<div class="rg-an-body">' + body + '</div>' +
    '</details>';
  }

  /* THE RULING A REOPENED PROPOSAL IS ASKING TO BE ARGUED WITH (v0.88.0,
     moved into the drawer in v0.94.0).

     The rule has not changed: a reader must never be handed a proposal with
     its reasoning hidden and then asked to disagree with it. What changed is
     where the two halves of that promise live. The STATE is one plain
     sentence on the card front, where nobody can miss it (reopenedLine
     above). The RULING ITSELF is the first block inside the drawer, in full,
     above the assessment that was written before it, which is the order
     v0.88.0 argued for and this keeps.

     Why that is not the "folded ruling under an open assessment" v0.88.0
     refused. In v0.88.0 the assessment panel was open on the card, so folding
     the ruling would have put the thing under challenge behind a tap while
     the thing written before it sat open above. Both are behind the same one
     tap now, in the right order, and the card front says in eight words that
     there is a decision to go and read. The note itself runs past 1,500
     characters and is never cut here: a half sentence about a decision can
     say the opposite of the decision.

     status holds one value, so the ruling lives in its own column. A row with
     no prior_status (an older reopen, or a state invented later) still gets
     the note and the date, and says only what it can prove. */
  function priorDecision(it) {
    if (!carriesPriorDecision(it)) return "";
    var ruled = it.prior_status === "adopted" ? "Adopted"
      : it.prior_status === "declined" ? "Not adopted"
      : "Decided";
    return '<div class="rg-prior">' +
      '<p class="rg-prior-h">' + icon(IC_REOPENED, 12) + 'Decided before</p>' +
      '<p class="rg-prior-note"><strong>' + ruled + ' on ' + when(it.decided_at) + '.</strong> ' +
        esc(String(it.decision_note || "")) + '</p>' +
      '<p class="rg-an-caveat">' +
        'This is what was decided the first time. It is open again because it could ' +
        'use a second look. If that decision was wrong, saying so here is the point.' +
      '</p>' +
    '</div>';
  }

  /* THE LABEL ROW. Two facts, both of them things a reader takes in before
     reading a word: what state this is in, and whose business it is. The
     machine key (item_ref) moved into the drawer in v0.94.0. It is the name
     of a row in an instrument file, it means nothing to somebody voting on a
     phone, and the card front is now only what she needs to act. */
  function head(it) {
    return '<div class="rg-card-head">' + statusChip(it.status) + scopeLabel(it) + '</div>';
  }

  /* THE TITLE A SIXTH GRADER GETS (v0.94.0). Owner: "Think about a tired,
     burnt out social worker that reads a 6th grade level and needs to easily
     process things." Every row carries a plain title written for her, held to
     grade 6 by readability.test.ts against a fixture of the real rows. The
     filing title is still there, under the drawer, on the row itself; this
     falls back to it only if a row somehow reaches a reader without one,
     because a card with no heading is worse than a card with a long one. */
  function plainTitle(it) {
    return String(it.plain_title || it.title || "");
  }

  /* NOW IT SAYS, AND WHAT IT WOULD SAY (v0.94.0). A person comparing two
     wordings should not have to hold the first one in her head while she
     reads a paragraph to find the second. "It would say" appears only when
     the proposal actually named replacement words: an invented second half
     would be putting words into a reviewer's mouth. */
  function wordingPair(it) {
    if (!it.current_text) return "";
    var h = '<div class="rg-wording">' +
      '<p class="rg-word"><span class="rg-word-l">Now it says</span>' +
        '<span class="rg-word-t">\u201c' + esc(it.current_text) + '\u201d</span></p>';
    if (it.proposed_text) {
      h += '<p class="rg-word rg-word--new"><span class="rg-word-l">It would say</span>' +
        '<span class="rg-word-t">\u201c' + esc(it.proposed_text) + '\u201d</span></p>';
    }
    return h + '</div>';
  }

  /* WHY THIS CAME UP, BEFORE THE WORDING IT IS ABOUT (v0.94.1).

     Owner, reading the card v0.94.0 shipped: "I like how simple the language
     is, but maybe a little more context to help the person know what to do or
     what they are trying to decide...without being more complex."

     What was missing was not words. The card had a question and two reasons
     and no situation behind either of them, so a reader who did not open the
     whole argument never learned WHO ran into this or what went wrong for
     them, and a proposal with no situation behind it is an exam question. At
     most 35 words, one or two sentences, a person and a moment, written by
     hand for each row and held to grade 6 like everything else on this card.

     It sits above "Now it says" because the wording only means something once
     you know who tripped over it, and below the reopened line because that
     line is the state of the proposal and belongs with the chip that opened
     the card. */
  function plainContext(it) {
    var t = String(it.plain_context || "");
    if (!t) return "";
    return '<p class="rg-context"><span class="rg-context-l">What happened</span>' +
      esc(t) + '</p>';
  }

  /* WHAT EACH VOTE DOES, IN THIS PROPOSAL'S OWN TERMS (v0.94.1).

     The other half of the same ruling. The buttons say "Adopt this change"
     and "Do not adopt this change", which is what the reader is pressing and
     not what happens next, and the thing that happens next is different on
     every row: one adds an answer, one moves a question, one adds a time
     limit. At most 20 words, written for the row, never generic. A line that
     said "yes means you agree" would be a label pretending to be an
     explanation.

     Directly above the buttons, and last, so the sentence saying what a yes
     does is the sentence a reader finishes on before she presses one. A row
     with no vote line still renders its buttons: a card that hides the vote
     because one field is empty would be worse than the card this replaced. */
  function voteMeaning(it) {
    var t = String(it.plain_vote || "");
    if (!t) return "";
    return '<p class="rg-vote-says"><span class="rg-vote-says-l">Your vote</span>' +
      esc(t) + '</p>';
  }

  /* ONE SENTENCE EACH WAY (v0.94.0). The long read is four lists, a note and
     a class note, which is 415 words on one card and a page a tired reader
     closes. These two sentences are written by hand for each row, stored
     beside it, and held to the same grade-6 bar as the rest of this card.
     They are not a summary of the argument: they are ONE reason each way, and
     they say so, so nobody reads them as the whole of it. The whole of it is
     one tap below. */
  function plainCase(it) {
    var f = String(it.plain_for || ""), a = String(it.plain_against || "");
    if (!f && !a) return "";
    var h = '<div class="rg-case">';
    if (f) {
      h += '<p class="rg-case-p rg-case--for">' +
        '<span class="rg-case-l">' + icon(IC_YES, 13) + 'One reason to say yes</span>' + esc(f) + '</p>';
    }
    if (a) {
      h += '<p class="rg-case-p rg-case--against">' +
        '<span class="rg-case-l">' + icon(IC_NO, 13) + 'One reason to say no</span>' + esc(a) + '</p>';
    }
    return h + '</div>';
  }

  /* REOPENED, IN ONE SENTENCE, IN PLAIN SIGHT (v0.94.0, narrowing v0.88.0).
     The rule that a reopened proposal must not hide the ruling it is asking
     to be argued with still stands, and this is what stayed visible of it:
     eight words saying the state of the thing. The ruling itself, in full,
     is the first block inside the drawer, above the assessment that was
     written before it, which is the order v0.88.0 argued for and this keeps.
     Keyed off carrying a decision while still in the queue, never off the
     word 'reopened', for the reason written above carriesPriorDecision. */
  function reopenedLine(it) {
    if (!carriesPriorDecision(it)) return "";
    return '<p class="rg-reopen">' + icon(IC_REOPENED, 13) +
      'This was decided once. It is open again.</p>';
  }

  /* THE CARD, TOP TO BOTTOM (v0.94.1). The question in plain words, what
     happened to somebody, the wording being argued about, one reason each
     way, what a vote does, the two buttons, the way in to the comments. Then
     the drawer, below the buttons, because the vote is what this page is
     asking for and it may not sit under an argument. Nothing else shows, and
     the two added here are paragraphs rather than a third disclosure or a
     fourth box: the ruling that added them said "without being more
     complex", and a new container is more complex whatever it holds. */
  function openCard(it) {
    return '<li class="rg-card">' + head(it) +
      '<h3 class="rg-title"><a href="/register?id=' + it.id + '">' + esc(plainTitle(it)) + '</a></h3>' +
      reopenedLine(it) +
      plainContext(it) +
      wordingPair(it) +
      plainCase(it) +
      voteMeaning(it) +
      '<div class="rg-foot">' + voteBar(it) + commentLink(it) + '</div>' +
      argumentDrawer(it, false, "h4") +
    '</li>';
  }

  /* THE DECISION, DOWN TO WHAT A READER SCANNING A LIST CAN USE. These notes
     run to 1,500 characters and more, which is right on the item's own page
     and wrong fourteen times in a column: the decided list was 12,000 pixels
     tall on a phone, and a record nobody can scan is a record nobody reads.
     Whole sentences only, never a cut word, because half a sentence about a
     decision can say the opposite of the decision. */
  function shortDecision(note) {
    var t = String(note || "").trim();
    var out = "", i = 0, stop;
    while (i < t.length && out.length < 200) {
      stop = t.indexOf(". ", i);
      if (stop < 0) return { text: t, cut: false };
      out = t.slice(0, stop + 1);
      i = stop + 2;
    }
    return out.length >= t.length ? { text: t, cut: false } : { text: out, cut: true };
  }

  /* A decided card is a RECORD, not a ballot. No vote buttons, because a
     vote on a settled question is a control that does nothing; no assessment
     panel, because the decision below it is the answer the panel was written
     to help reach. What stays is the decision, the date, and the two ways
     through: the whole thing, and the release that carried it. */
  function decidedCard(it) {
    var d = it.decision_note ? shortDecision(it.decision_note) : null;
    return '<li class="rg-card rg-card--decided">' + head(it) +
      '<h3 class="rg-title"><a href="/register?id=' + it.id + '">' + esc(plainTitle(it)) + '</a></h3>' +
      (d ? '<p class="rg-decision"><strong>Decision.</strong> ' + esc(d.text) +
        (d.cut ? ' <span class="rg-more">\u2026</span>' : "") + '</p>' : "") +
      '<p class="rg-when">Decided ' + when(it.decided_at) + '. ' +
        (d && d.cut
          ? '<a href="/register?id=' + it.id + '">Read the whole decision</a> or ' +
            '<a href="' + changelogHref(it) + '">see it in the changelog</a>.'
          : '<a href="' + changelogHref(it) + '">See it in the changelog</a>.') +
      '</p>' +
    '</li>';
  }

  function renderList(items) {
    var open = [], decided = [], i;
    for (i = 0; i < items.length; i++) (isDecided(items[i]) ? decided : open).push(items[i]);
    decided.sort(function (a, b) {
      var c = String(b.decided_at || "").localeCompare(String(a.decided_at || ""));
      return c !== 0 ? c : b.id - a.id;
    });
    var adopted = 0;
    for (i = 0; i < decided.length; i++) if (decided[i].status === "adopted") adopted++;

    /* How many of the things waiting on a reader were ruled on once already.
       A reopened proposal is counted in the queue like any other, because it
       IS waiting on the reader. This sentence is what stops that from reading
       as though the register had forgotten it decided them. */
    var back = 0;
    for (i = 0; i < open.length; i++) if (carriesPriorDecision(open[i])) back++;

    var html = '<h2 class="rg-h2">' + hicon(IC_OPEN) + 'Open for comment</h2>';
    if (open.length) {
      html += '<p class="help">' + plural(open.length, "proposal is", "proposals are") +
        ' waiting on a vote.' +
        (back === 1 ? ' One of them was decided once and is open again.'
          : back > 1 ? ' ' + back + ' of them were decided once and are open again.'
          : '') +
        '</p><ul class="rg-list">';
      for (i = 0; i < open.length; i++) html += openCard(open[i]);
      html += "</ul>";
    } else {
      /* THE EMPTY QUEUE IS A STATE, NOT A FAILURE, and it is the state this
         page is in today. It says so plainly, says where the rest went, and
         ends on the one thing a reader can still do, using the feedback
         control that is already on every page rather than a second form. */
      html += '<div class="rg-empty">' +
        '<p><strong>Nothing is open right now.</strong> Every proposal so far has been decided. ' +
          'They are listed below, each with its reason.</p>' +
        '<p class="help">Something here you would change? Say so, and it can go on this list.</p>' +
        '<p class="rg-empty-do"><button type="button" class="cta" data-gd-flag="open">' +
          'Suggest a change</button></p>' +
      '</div>';
    }

    if (decided.length) {
      var word = plural(decided.length, "decided proposal", "decided proposals");
      html += '<h2 class="rg-h2">' + hicon(IC_DONE) + 'Already decided</h2>' +
        '<details class="rg-decided" data-dt-object="the ' + word + '"' +
          (open.length ? "" : " open") + '>' +
          '<summary><span class="rg-an-tag">' + icon(IC_DONE, 12) + 'Decided</span>' +
            '<span class="rg-an-verdict">' + adopted + ' adopted, ' +
              (decided.length - adopted) + ' not adopted</span>' +
            '<span class="dtoggle"><span class="dtoggle__t">' +
              (open.length ? "Show the " : "Hide the ") + word +
              '</span><span class="dtoggle__c" aria-hidden="true"></span></span>' +
          '</summary>' +
          '<ul class="rg-list rg-list--decided">';
      for (i = 0; i < decided.length; i++) html += decidedCard(decided[i]);
      html += "</ul></details>";
    }
    root.innerHTML = html;
  }

  /* Set when a comment has just been posted, so the re-render that follows
     can say so. The old code called load() on success, which threw the
     "Posted." message away with the rest of the page: a confirmation that is
     wiped by the thing it is confirming is a success that looks like nothing
     happened.

     BOTH OUTCOMES, NOT ONLY THE PUBLISHED ONE (v0.88.0). A comment the vetter
     holds used to get a small grey line beside the button while the form
     cleared itself, and the button that had focus was disabled and never gave
     it back, so a keyboard reader was returned to the top of the document.
     That is the outcome that most needs saying out loud: the reader's words
     are gone from the box and are NOT on the page. Held now gets the same
     block, the same focus and the same announcement, in amber rather than
     green, because amber is this site's word for waiting on something. */
  var postedNotice = "";
  var postedHeld = false;

  function renderDetail(item, comments) {
    var decided = isDecided(item);
    var reopened = carriesPriorDecision(item);
    var html = '<p class="rg-back"><a href="/register"><span aria-hidden="true">&larr;</span> ' +
        'Back to all proposals</a></p>' +
      '<div class="rg-card rg-card--detail">' +
        '<p class="rg-eyebrow">One proposal from the register</p>' +
        head(item) +
        '<h1 class="rg-title" id="rgItem" tabindex="-1">' + esc(plainTitle(item)) + '</h1>' +
        reopenedLine(item) +
        /* WHAT HAPPENED IS TRUE OF A DECIDED PROPOSAL TOO (v0.94.1), so it
           shows on both. The vote line is not: a decided card carries no
           buttons, and a sentence explaining a vote nobody can cast is a
           control that does nothing, written out as prose. */
        plainContext(item) +
        wordingPair(item) +
        (decided ? "" : plainCase(item)) +
        (decided
          ? (item.decision_note ? '<p class="rg-decision"><strong>Decision.</strong> ' + esc(item.decision_note) + '</p>' : "") +
            '<p class="rg-when">Decided ' + when(item.decided_at) + ', so voting on it is closed. ' +
              '<a href="' + changelogHref(item) + '">See it in the changelog</a></p>'
          : voteMeaning(item) + '<div class="rg-foot">' + voteBar(item) + '</div>') +
        /* OPEN HERE, CLOSED IN THE QUEUE. A reader on ?id=N picked this one
           proposal out of the list and came to weigh it, so the argument she
           came for is already open when she lands. */
        argumentDrawer(item, true, "h2") +
        (item.status === "adopted" && item.credit_name ? '<p class="rg-credit">Suggested by ' + esc(item.credit_name) + '.</p>' : "") +
      '</div>' +
      (postedNotice
        ? '<p class="rg-posted' + (postedHeld ? " rg-posted--held" : "") +
          '" id="rgPosted" tabindex="-1" role="status">' + esc(postedNotice) + '</p>'
        : "") +
      /* "0 comments" was a heading that announced an absence. The count is
         on the card that got the reader here; this heading names the section
         and the line under it does the inviting. */
      '<h2 class="rg-h2">' + hicon(IC_OPEN) + 'Comments</h2>';

    if (comments.length) {
      html += '<ul class="rg-comments-list">';
      for (var i = 0; i < comments.length; i++) {
        /* The name, when one was given AND consented to. The API returns
           credit_name only in that case, so the presence of the field IS the
           permission; this side never decides who gets named. */
        html += '<li class="rg-comment"><p>' + esc(comments[i].body).replace(/\n/g, "<br>") + '</p>' +
          (comments[i].credit_name
            ? '<p class="rg-when">Posted by ' + esc(comments[i].credit_name) + '</p>'
            : "") +
          '<p class="rg-when">' + when(comments[i].created_at) + '</p></li>';
      }
      html += "</ul>";
    } else {
      html += '<p class="help">None yet. Yours would be the first.</p>';
    }

    html += '<form class="rg-form" id="rgForm">' +
      '<label class="rg-label" for="rgBody">Add a comment</label>' +
      '<p class="help" id="rgHelp">' +
        (decided ? 'This one is already decided. Saying it was decided wrongly still counts, and it still gets read. ' : '') +
        (reopened ? 'This one was decided once and is open again. Saying the decision was wrong is the point. ' : '') +
        'Anonymous. Please do not include anyone&rsquo;s name or details. ' +
        'Write about the question, not about a person.</p>' +
      '<textarea id="rgBody" name="body" rows="5" maxlength="2000" required ' +
        'aria-describedby="rgHelp" placeholder="Would this wording work where you are?"></textarea>' +
      '<div class="rg-consent">' +
        '<label class="rg-check"><input type="checkbox" id="rgConsent">' +
          '<span>Show my name with this comment, and on the changelog if this change is adopted</span></label>' +
        '<p class="help" id="rgConsentHelp">Off by default. Leave it off and nothing you write is ever ' +
          'attached to a name. We will not use your name anywhere on this site unless you tick this.</p>' +
        '<label class="rg-label rg-label--sm" for="rgCredit">Name to use</label>' +
        '<input id="rgCredit" name="credit" type="text" maxlength="80" autocomplete="off" ' +
          'disabled aria-describedby="rgConsentHelp">' +
      '</div>' +
      /* .cta, the site's own primary button. It was class="btn" from the day
         this form shipped and nothing in any stylesheet has ever defined
         .btn, so the one action at the end of the whole comment flow was a
         30px unstyled browser button (v0.87.0). */
      '<div class="rg-actions"><button type="submit" class="cta">Post comment</button>' +
      '<span class="rg-status" id="rgStatus" role="status" aria-live="polite"></span></div>' +
    '</form>';
    root.innerHTML = html;
    document.title = plainTitle(item) + " · Register · GEAR (formerly HEAT)";

    /* PUT THE READER AT THE ITEM, AND SAY SO OUT LOUD. The list and this view
       are the same URL to the browser, so nothing announces the difference
       and nothing moves the keyboard; scrolling alone would leave a screen
       reader at the top of a page whose introduction is now hidden. Focus on
       the heading does both jobs at once. It yields to anybody who has
       already started using the page, which after a comment is posted is the
       confirmation rather than the title. */
    var land = document.getElementById(postedNotice ? "rgPosted" : "rgItem");
    var busy = document.activeElement;
    if (land && (!busy || busy === document.body || busy === root)) land.focus();
    postedNotice = "";
    postedHeld = false;

    var consentBox = document.getElementById("rgConsent");
    var creditBox = document.getElementById("rgCredit");
    consentBox.addEventListener("change", function () {
      creditBox.disabled = !consentBox.checked;
      if (!consentBox.checked) creditBox.value = "";
      else creditBox.focus();
    });

    var form = document.getElementById("rgForm");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var body = document.getElementById("rgBody").value.trim();
      var consent = document.getElementById("rgConsent").checked;
      // Never send a name we were not given permission to use, even if one
      // is sitting in the box from before the tick was cleared.
      var credit = consent ? document.getElementById("rgCredit").value.trim() : "";
      var status = document.getElementById("rgStatus");
      if (body.length < 3) {
        status.textContent = "Please write a little more.";
        document.getElementById("rgBody").focus();
        return;
      }
      var btn = form.querySelector("button[type=submit]");
      btn.disabled = true; status.textContent = "Posting…";
      ask(API + "/comment", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: item.id, body: body, credit_name: credit, name_consent: consent })
      }).then(function (d) {
        if (d && d.ok) {
          /* Somebody typed an objection and sent it. That is proof of a
             person, and the visit report should stop guessing about this
             sitting (v0.91.0). No-op on any page that sends nothing. */
          if (window.__heatVisit) window.__heatVisit.act();
          postedHeld = !d.published;
          postedNotice = d.published
            ? "Your comment is posted. It is at the end of the list above."
            : "Your comment was sent. It is waiting on a person to read it before it " +
              "appears here. That usually means it looked like it might name somebody.";
          load();
        } else {
          status.textContent = (d && d.detail) || "That did not send. Try again in a moment.";
          /* The button was disabled while it sent, which took focus off it and
             put a keyboard reader at the top of the page. Give it back: the
             message is beside the control it belongs to and is useless to
             somebody who has been moved away from it. */
          btn.disabled = false;
          btn.focus();
        }
      }).catch(function (e) {
        status.textContent = (e && e.detail) ||
          "That did not send: the register service did not answer. Your comment is still in the box, so you can try again in a moment.";
        btn.disabled = false;
        btn.focus();
      });
    });
  }

  // Vote clicks, delegated so they work on both views.
  root.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest(".rg-vote") : null;
    if (!btn) return;
    var wrap = btn.closest(".rg-votes");
    var id = Number(wrap.getAttribute("data-id"));
    var dir = Number(btn.getAttribute("data-dir"));
    // Pressing the button you already chose takes the vote back.
    if ((votedMap()[id] || 0) === dir) dir = 0;
    var hint = wrap.querySelector("[data-hint]");
    if (hint) hint.textContent = "Sending your vote…";
    ask(API + "/vote", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: id, dir: dir })
    }).then(function (d) {
      if (!d || !d.ok) {
        if (hint) hint.textContent = "That vote did not send. Try again in a moment.";
        return;
      }
      /* A vote is a deliberate act, including taking one back: a link
         scanner does neither (v0.91.0). */
      if (window.__heatVisit) window.__heatVisit.act();
      rememberVote(id, dir);
      wrap.querySelector("[data-up]").textContent = d.up;
      wrap.querySelector("[data-down]").textContent = d.down;
      var btns = wrap.querySelectorAll(".rg-vote");
      for (var i = 0; i < btns.length; i++) {
        var on = Number(btns[i].getAttribute("data-dir")) === dir && dir !== 0;
        btns[i].classList.toggle("is-on", on);
        btns[i].setAttribute("aria-pressed", String(on));
      }
      // Say out loud what just happened, and that it can be undone. A silent
      // count change is easy to miss and easy to distrust.
      if (hint) {
        hint.textContent = dir === 0 ? "Vote taken back."
          : dir === 1 ? "Recorded: adopt. Press again to take it back."
          : "Recorded: do not adopt. Press again to take it back.";
      }
    }).catch(function () {
      if (hint) hint.textContent = "That vote did not send: the register service did not answer. Try again in a moment.";
    });
  });

  /* THE SAME REGISTER OPEN IN TWO TABS (v0.96.0). A vote in one tab left the
     other showing the old count and the old buttons, and it was worse than
     stale: the device's record of the vote is shared, so pressing Adopt in
     the second tab read the vote as already cast and TOOK IT BACK, which is
     the opposite of what the button says. The browser tells every
     other tab when the shared record changes; this tab then redraws its
     buttons from the record and asks the service for the counts, and changes
     nothing else, so a comment being typed is left alone. */
  window.addEventListener("storage", function (ev) {
    if (ev.key !== VOTED_KEY) return;
    var mine = votedMap();
    var wraps = root.querySelectorAll(".rg-votes");
    for (var i = 0; i < wraps.length; i++) {
      var id = Number(wraps[i].getAttribute("data-id"));
      var btns = wraps[i].querySelectorAll(".rg-vote");
      for (var j = 0; j < btns.length; j++) {
        var on = (mine[id] || 0) !== 0 && Number(btns[j].getAttribute("data-dir")) === mine[id];
        btns[j].classList.toggle("is-on", on);
        btns[j].setAttribute("aria-pressed", String(on));
      }
    }
    if (!wraps.length) return;
    var url = wantId ? API + "/item?id=" + encodeURIComponent(wantId)
      : API + "?site=" + encodeURIComponent(SITE) + (DEPLOYMENT ? "&deployment=" + encodeURIComponent(DEPLOYMENT) : "");
    ask(url).then(function (d) {
      var list = wantId ? (d && d.item ? [d.item] : []) : ((d && d.items) || []);
      for (var k = 0; k < list.length; k++) {
        var w = root.querySelector('.rg-votes[data-id="' + Number(list[k].id) + '"]');
        if (!w) continue;
        w.querySelector("[data-up]").textContent = list[k].up;
        w.querySelector("[data-down]").textContent = list[k].down;
      }
    }).catch(function () { /* the counts stay as they were; the buttons are already right */ });
  });

  /* Try again, from either failure below. The loading line goes back first so
     the press visibly did something. */
  root.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-rg-retry]") : null;
    if (!b) return;
    root.innerHTML = '<p class="help" id="registerLoading" role="status">Loading proposals…</p>';
    load();
  });

  /* A PERMALINK TO SOMEBODY ELSE'S PROPOSAL (v0.93.0).
     A link is a thing one person sent another, and the worst answer to it is
     "not found": a dead end that reads as a broken site and teaches the
     reader nothing. The service returns any proposal by id for exactly this
     reason. So the page says which proposal it is, whose it is, why it is not
     here, and it links to the site where it can be read and voted on. What it
     withholds is the vote controls and the comment box, because a vote from
     the wrong site is the one thing this reader is not being asked for. */
  function renderElsewhere(item) {
    var k = scopeKey(item);
    var name = communityName(k);
    var host = communityHost(k);
    var who = name || "another GEAR community";
    docEl.classList.remove("rg-single");
    document.title = plainTitle(item) + " · Another GEAR site · Register · GEAR (formerly HEAT)";
    root.innerHTML =
      '<div class="rg-card rg-card--elsewhere">' +
        '<p class="rg-eyebrow">This proposal is on another GEAR site</p>' +
        '<h2 class="rg-title" id="rgItem" tabindex="-1">' + esc(plainTitle(item)) + '</h2>' +
        '<p class="rg-body">' + scopeLabel(item) + '</p>' +
        '<p class="rg-body">This one is about how GEAR is set up for ' + esc(who) +
          ', so it is theirs to decide and it is on their register. This site lists the ' +
          'proposals that would change GEAR itself, which every community sees.</p>' +
        (host
          ? '<p class="rg-elsewhere-do"><a class="cta" href="https://' + esc(host) +
              '/register?id=' + Number(item.id) + '">Read it on the ' + esc(who) + ' site</a></p>'
          : '<p class="help">This site does not hold the address of that community\u2019s register.</p>') +
        '<p class="rg-when"><a href="/register">Back to all proposals</a></p>' +
      '</div>';
    var land = document.getElementById("rgItem");
    var busy = document.activeElement;
    if (land && (!busy || busy === document.body || busy === root)) land.focus();
  }

  /* A dead end with the page introduction hidden is a blank screen. Anything
     that is not one item puts the whole page back before it says so. */
  function wholePage(html) {
    docEl.classList.remove("rg-single");
    document.title = "Register · GEAR (formerly HEAT)";
    root.innerHTML = html;
  }

  function load() {
    if (wantId) {
      ask(API + "/item?id=" + encodeURIComponent(wantId))
        .then(function (d) {
          if (!d || !d.item) {
            wholePage('<p class="help">That proposal was not found. It may have been removed. ' +
              '<a href="/register">Back to all proposals</a>.</p>');
            return;
          }
          if (!belongsHere(d.item)) { renderElsewhere(d.item); return; }
          renderDetail(d.item, d.comments || []);
        })
        .catch(function (e) {
          /* A 404 is the service answering "no such proposal", which is the
             not-found sentence above, not an outage. */
          if (e && /HTTP 404/.test(e.message)) {
            wholePage('<p class="help">That proposal was not found. It may have been removed. ' +
              '<a href="/register">Back to all proposals</a>.</p>');
            return;
          }
          wholePage(unreachable("This proposal") +
            '<p class="help"><a href="/register">Back to all proposals</a></p>');
        });
      return;
    }
    /* The deployment goes WITH the request, so the filtering happens once, at
       the service, and this page never holds a proposal it must not show. */
    ask(API + "?site=" + encodeURIComponent(SITE) +
        (DEPLOYMENT ? "&deployment=" + encodeURIComponent(DEPLOYMENT) : ""))
      .then(function (d) {
        /* An answer without a list is not an empty register. */
        if (!d || !Array.isArray(d.items)) throw new Error("no list in the answer");
        renderList(d.items);
      })
      .catch(function () {
        root.innerHTML = unreachable("The list of proposals");
      });
  }
  load();
})();
