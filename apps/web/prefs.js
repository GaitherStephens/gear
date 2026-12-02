/* Wires the header display controls on every GEAR page.
   Defaults: theme = System, colorblind mode = off. Preferences only;
   assessment answers are never stored. */
/* ONE polite announcer for the whole site, created before anything that needs
   it (this file is the first deferred script on every page, and deferred
   scripts run in order). A screen reader hears nothing when a page changes
   under it unless something says so out loud, and until 2026-09-03 nothing on
   GEAR ever did: the language switch changed the whole assessment in silence,
   and every screen change in the assessment relied on the focus move alone,
   which announces the new heading and nothing about where the person now is.

   Deliberately role="status" and polite: nothing announced here is urgent,
   and an assertive region would interrupt the sentence someone is reading.
   The blank-then-write is what makes the SAME message announce twice, which
   matters when a person switches back and forth. */
(function () {
  "use strict";
  var region = document.createElement("div");
  region.id = "heat-live";
  region.className = "vh";
  region.setAttribute("role", "status");
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-atomic", "true");
  document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(region); });
  if (document.body) document.body.appendChild(region);
  window.__heatSay = function (message, lang) {
    if (!message) return;
    region.textContent = "";
    if (lang) region.setAttribute("lang", lang); else region.removeAttribute("lang");
    window.setTimeout(function () { region.textContent = message; }, 60);
  };
})();

/* ---------------------------------------------------------------------------
   WHICH PREFERENCES OUTLIVE A VISIT, AND WHICH DO NOT (v0.79.0).

   THE DEFECT THIS RULE EXISTS FOR. On every page without Spanish content the
   header's second language item is a LINK to /assessment?lang=es, and until
   v0.79.0 that link also wrote heat.gaitherdyn:lang="es" into localStorage on
   its way out. So one click on a navigation link set a permanent preference.
   Every later visit to a clean /assessment, with no query string and nothing
   on the screen saying why, came up entirely in Spanish, forever. The owner
   clicked it once and read the result as a broken site: "I just clicked on
   assessment and it took me to the spanish part?" A navigation link is not a
   preference. It never was.

   THE RULE, one sentence, and it decides every key below.

     Anything that changes the WORDS a person reads, or the MODE they are
     assessed in, belongs to the VISIT and is kept in sessionStorage.
     Anything that only changes how the page LOOKS belongs to the DEVICE and
     is kept in localStorage.

   Why the visit is the right unit for words. GEAR is used on the shared
   computer in a housing help office, at a library terminal, on a phone handed
   across a desk. The person after you must not inherit your language, and you
   must not inherit a click you made days ago. A theme is different in kind:
   somebody who set high contrast because they cannot read the low one wants it
   again next week, and getting it wrong costs them a squint rather than a page
   they cannot read at all.

   THE KEYS, every one of them, and where each landed.

   | Key                            | Shelf          | Why |
   |--------------------------------|----------------|-----|
   | heat.gaitherdyn:theme          | localStorage   | display only: light, dark or system |
   | heat.gaitherdyn:vision         | localStorage   | display only: the colour-vision palette |
   | heat.gaitherdyn:textsize       | localStorage   | display only: the text size step, 100 / 125 / 150 (v0.80.0) |
   | heat.gaitherdyn:lang           | sessionStorage | THE WORDS. Per visit. |
   | heat.gaitherdyn:easyread       | sessionStorage | THE WORDS: Easy Read wording (apps/web/src/app.ts) |
   | heat.gaitherdyn:tab            | sessionStorage | NOT A PREFERENCE. Twelve random hex characters that group several page views into one sitting, so the visit record can tell "one person read three pages" from "three fetchers took one page each". It has to die when the tab dies, and sessionStorage is the only shelf that guarantees that, so the rule above does not decide this one: the lifetime does. Never sent with anything that could name a person, never written on /assessment (v0.90.0) |

   And the four that are deliberately stored NOWHERE, listed so the rule is not
   read as a licence to start storing them:
     - the Display disclosure's open/closed flag: runtime only, and it is
       reopened closed on every load on purpose;
     - staff/worker view: an in-memory confirmation, re-asked every session and
       cleared by Start over, because who is at the keyboard is not a setting;
     - the "include the staff fields on paper and in the download" tick:
       in-memory, default off, reset by Start over;
     - assessment answers and progress: never stored, anywhere, at all.

   Held by packages/test-scenarios/src/prefs-language.test.ts (which runs this
   file against a store it can inspect) and by assurance/language-switch.mjs
   (which does the same walk in a real browser). Written up for a reader in
   docs/DESIGN_SYSTEM.md section 7.
--------------------------------------------------------------------------- */
(function () {
  "use strict";
  /* Through theme-init.js's memory copy when it is on the page, so a browser
     that refuses storage still honours every choice while the page is open
     (v0.96.0; the reason is at window.__heatStore in theme-init.js). */
  var mem = window.__heatStore || null;
  /* The device shelf. */
  function get(key, fallback) {
    if (mem) return mem.read("local", key) || fallback;
    try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; }
  }
  function set(key, value) {
    if (mem) { mem.write("local", key, value); return; }
    try { localStorage.setItem(key, value); } catch (_) {}
  }
  /* The visit shelf. Same shape, different lifetime, and separate functions
     rather than a boolean argument so that a call site cannot pick the wrong
     shelf by passing the wrong flag. */
  function sessionGet(key, fallback) {
    if (mem) return mem.read("session", key) || fallback;
    try { return sessionStorage.getItem(key) || fallback; } catch (_) { return fallback; }
  }
  function sessionSet(key, value) {
    if (mem) { mem.write("session", key, value); return; }
    try { sessionStorage.setItem(key, value); } catch (_) {}
  }
  function apply() {
    if (window.__heatApplyTheme) window.__heatApplyTheme();
  }
  /* Two keys the removed pages left on a device (v0.105.0, D-178): the
     register's record of which proposals this device rated, and the Spanish
     review page's saved progress. Nothing reads either any more, so they are
     cleared once here rather than left on a shared computer for good. */
  try {
    localStorage.removeItem("heat:register:voted");
    localStorage.removeItem("heat:revision:progress");
  } catch (_) {}

  var themePref = get("heat.gaitherdyn:theme", "system");
  var inputs = document.querySelectorAll("#themeSeg input");
  for (var i = 0; i < inputs.length; i++) {
    inputs[i].checked = inputs[i].value === themePref;
    inputs[i].addEventListener("change", function (e) {
      set("heat.gaitherdyn:theme", e.target.value);
      apply();
    });
  }

  /* LANGUAGE (IR-15). Applied like the theme, kept for the VISIT rather than
     for the device (see the shelf rule at the head of this file), and
     deliberately NOT a route: a language belongs to the reader in front of the
     screen, not to an address somebody might share or leave in a history.

     NEVER OFFER A DEAD CHOICE (2026-09-04). The control is shared chrome on
     all eight pages, and until this release it offered EN and ES on all eight.
     Spanish covers the ASSESSMENT and the participant page and nothing else,
     so choosing ES on Home, Governance, Questions, Evidence, Register,
     Crosswalk or the changelog changed nothing a reader could see. A switch
     that appears to work and does nothing does not read as a scope, it reads
     as a broken site, and it is worse than a rough translation, because a
     rough translation at least tells the reader which of the two they have.
     So on any page WITHOUT Spanish content the ES radio is not rendered at
     all. IN ITS PLACE, IN THE SAME SEGMENT, STANDS AN ES-SHAPED LINK
     (v0.73.0): same globe mark, same "ES" label, same height and padding, plus
     a trailing arrow that says it goes somewhere. The control therefore still
     reads as one two-item language control everywhere on the site, and the
     second item is honest about being a destination rather than a state. It
     replaced a sentence appended UNDER the control ("Espanol: la evaluacion
     esta disponible en espanol"), which was a stray line of prose bolted to a
     row of buttons and looked like a mistake at every width.

     THE MARKUP DOES NOT MOVE. tools/coherence-check.mjs compares the header
     preference block byte for byte across all eight pages, which is the gate
     that keeps this a single control rather than eight that drift. The
     decision here is taken at runtime from the route, so the eight source
     files stay identical to the byte.

     WHAT STILL HOLDS, AND FOR HOW LONG (revised v0.79.0). Somebody who chose
     Spanish in the assessment and then reads the governance page still has
     Spanish for THIS VISIT and gets it back on the assessment; the page
     without Spanish shows the link rather than a chosen option that does
     nothing. What no longer holds is the visit after this one: the language
     is gone when the tab closes, because the next person at a shared keyboard
     is a different reader. The reference pages stay English in this phase, and
     that scope, with the fact that GEAR's Spanish is a draft pending certified
     review, is set out in the language access section of the Governance page.

     The document's own lang attribute is written by the assessment, not
     here. Setting lang="es" on a page whose every sentence is English is not a
     fallback, it is an English sentence read aloud with Spanish phonemes. */

  /** The one route that renders Spanish today. Both spellings are accepted:
      Cloudflare Pages and the static servers under assurance/ serve
      /assessment, and the file itself is reachable as /assessment.html. */
  function spanishRoute() {
    var here = String(location.pathname || "").replace(/\/+$/, "");
    return here === "/assessment" || here === "/assessment.html";
  }

  /* THE POINTER CARRIES THE LANGUAGE WITH IT, AND IT IS THE ONLY THING THAT
     MAY. The link drawn on every other page is /assessment?lang=es, and it is
     honoured HERE, in the first deferred script on the page, before the
     preference is read and well before the assessment bundle draws anything.
     Reading it any later would paint the intro in English and replace it a
     moment afterwards, and that flicker is read as a fault rather than as a
     language.

     ON THE ASSESSMENT ONLY (v0.79.0). This is the one page whose sentences
     exist in Spanish, so it is the one page a URL may put into Spanish.
     ?lang=es on the governance page used to write the preference from a page
     that cannot show a single Spanish word, which is a link deciding what
     language a person reads somewhere else. On every other route the
     parameter now does nothing at all, and is left in the address, because
     leaving it there is the honest record that it did nothing.

     On the assessment the parameter is taken back out of the address. It was
     a way of arriving, not something to leave in a history or in a link
     somebody forwards. Anything else in the query string is left exactly as
     it was. */
  (function () {
    if (!spanishRoute()) return;
    var pairs = String(location.search || "").replace(/^\?/, "").split("&");
    var chosen = null, kept = [];
    for (var q = 0; q < pairs.length; q++) {
      if (pairs[q] === "lang=en" || pairs[q] === "lang=es") chosen = pairs[q].slice(5);
      else if (pairs[q] !== "") kept.push(pairs[q]);
    }
    if (!chosen) return;
    sessionSet("heat.gaitherdyn:lang", chosen);
    try {
      history.replaceState(null, "",
        location.pathname + (kept.length ? "?" + kept.join("&") : "") + location.hash);
    } catch (_) {}
  })();

  var langPref = sessionGet("heat.gaitherdyn:lang", "en");
  if (langPref !== "en" && langPref !== "es") langPref = "en";
  document.documentElement.dataset.lang = langPref;

  /* Take the ES RADIO off a page that has no Spanish, and stand a link where
     it stood. The globe mark is CLONED from the option being removed rather
     than written out again, so the two items cannot drift apart: whatever mark
     the ES option carries is the mark the link carries. The whole control is
     the target, it is marked lang="es" so its Spanish name is pronounced as
     Spanish, and the arrow is the one thing that distinguishes a destination
     from a state. */
  var langSeg = document.getElementById("langSeg");
  var spanishHere = spanishRoute();
  if (langSeg && !spanishHere) {
    var esInput = langSeg.querySelector('input[value="es"]');
    var esLabel = esInput ? esInput.parentNode : null;
    if (esLabel && esLabel.parentNode && !document.getElementById("lang-elsewhere")) {
      var link = document.createElement("a");
      link.id = "lang-elsewhere";
      link.className = "langgo";
      link.href = "/assessment?lang=es";
      link.setAttribute("lang", "es");
      /* The name starts with the visible text, "ES" (WCAG 2.5.3, label in
         name), so a voice user who says what they see reaches it. axe-core
         4.14 flags "Espa\u00f1ol: ..." on 2026-10-15: it holds "ES" only as
         the start of a word. */
      link.setAttribute("aria-label", "ES, espa\u00f1ol: ir a la evaluaci\u00f3n en espa\u00f1ol");
      var mark = esLabel.querySelector("svg.picon");
      if (mark) link.appendChild(mark.cloneNode(true));
      var word = document.createElement("span");
      word.textContent = "ES";
      link.appendChild(word);
      var go = document.createElement("span");
      go.className = "langgo__go";
      go.setAttribute("aria-hidden", "true");
      go.textContent = "\u2192";
      link.appendChild(go);
      /* NO CLICK HANDLER. NOT EVER (v0.79.0). This element used to write the
         language preference as it was followed, on the reasoning that the
         link should still land in Spanish if the query never arrived. The
         price of that belt and braces was that a single click on a NAVIGATION
         LINK set the reader's language permanently, and every later visit to
         a clean /assessment came up in Spanish with nothing on the screen to
         explain it. A link says where it goes. Only the destination decides
         what language it is read in, from the ?lang= it was handed. */
      esLabel.parentNode.replaceChild(link, esLabel);
    }
  }

  var langInputs = document.querySelectorAll("#langSeg input");
  for (var j = 0; j < langInputs.length; j++) {
    /* On a page with no Spanish the control is English only, and English is
       what it shows as chosen. The STORED preference is left alone: a reader
       who chose Spanish has not unchosen it by opening the governance page. */
    langInputs[j].checked = spanishHere
      ? langInputs[j].value === langPref
      : langInputs[j].value === "en";
    langInputs[j].addEventListener("change", function (e) {
      var v = e.target.value === "es" ? "es" : "en";
      /* A RADIO IS A CHOICE AND A LINK IS NOT, which is the whole distinction
         this control now draws. Somebody pressing this asked for the language;
         it is honoured for the rest of the visit and no longer than that. */
      sessionSet("heat.gaitherdyn:lang", v);
      document.documentElement.dataset.lang = v;
      window.dispatchEvent(new CustomEvent("heat:langchange", { detail: { lang: v } }));
      /* Say what changed, and say what did not. The Spanish sentence is
         announced IN Spanish (lang on the region) or it is English phonemes
         reading Spanish words. */
      if (window.__heatSay) {
        window.__heatSay(v === "es"
          ? "Idioma: espa\u00f1ol. La evaluaci\u00f3n y la p\u00e1gina escrita para la persona est\u00e1n en espa\u00f1ol. Las p\u00e1ginas de referencia siguen en ingl\u00e9s."
          : "Language set to English.", v);
      }
    });
  }

  /* ---------------------------------------------------------------------
     TEXT SIZE. ONE BUTTON, THREE STEPS, IN A CYCLE (v0.82.0).

     v0.80.0 built this as a radio group of three and v0.81.1 gave the three
     options one mark. The owner looked at the result and asked the obvious
     question: "can we combine into one button?" He is right that three
     segments is a lot of header for a preference almost nobody changes, and
     the theme control beside it is already three segments of its own.

     WHY A CYCLING BUTTON IS ALLOWED HERE, when it is usually the worst kind of
     control. A button that cycles is a mystery box when the set is open, or
     long, or invisible: nothing on the screen says what you are on, what comes
     next, or how many presses it takes to get back. None of that is true here.
     The set is CLOSED and it is THREE, so every step is at most two presses
     away; the current value is drawn ON the button as a percentage, so it is
     never inferred; the accessible name states the current value, the value
     the next press produces, and the whole order; and the change is announced
     out loud. Anything wider than three steps, or any set a reader could not
     see the state of, would have to go back to a radio group.

     THE PERCENTAGE ON THE BUTTON IS DRAWN BY CSS, from data-textsize on the
     root, which theme-init.js writes before the first paint. All three spans
     ship in the markup and CSS shows the one that is in force. That is not
     cleverness for its own sake: this script is deferred, so if the number
     were written here the button would say 100% for a moment on the page of
     somebody who chose 150%, which is exactly the "your setting did not
     stick" flicker theme-init.js exists to prevent. The spans are
     aria-hidden, and the accessible name below carries the same value in
     words.

     THE SIZE ITSELF IS ONE PERCENTAGE ON THE ROOT ELEMENT, written by
     theme-init.js pre-paint and by this handler at runtime, and everything on
     every page is rem, so it moves the assessment, the generated pages, the
     dialogs, the tooltips, the tables, the sample cards and the printed
     record together. See the block at the head of heat.css for why it is a
     percentage rather than a pixel value.

     A DISPLAY PREFERENCE, so it lives on the DEVICE under the shelf rule at
     the head of this file: somebody who needed larger text yesterday needs it
     today, and it changes how the page looks rather than what it says. */
  var SIZE_STEPS = ["100", "125", "150"];
  var SIZE_WORDS = { "100": "100 percent", "125": "125 percent", "150": "150 percent" };
  /* The announcement follows the DOCUMENT's language, unlike the button, which
     is header chrome and English everywhere (the assessment marks the whole
     header lang="en" when it renders Spanish). A live region with no lang
     inside a Spanish document is English words read with Spanish phonemes,
     which is the defect the language switch's own announcement was written to
     avoid, and this one shared it until now. It reads the lang ATTRIBUTE the
     assessment writes, not the data-lang preference: the preference is set on
     every page and only the assessment has Spanish sentences, so announcing
     from the preference would speak Spanish on an English page. */
  var SIZE_WORDS_ES = { "100": "100 por ciento", "125": "125 por ciento", "150": "150 por ciento" };
  function sizeStep(value) {
    return SIZE_WORDS[value] ? value : "100";
  }
  function nextSize(value) {
    return SIZE_STEPS[(SIZE_STEPS.indexOf(sizeStep(value)) + 1) % SIZE_STEPS.length];
  }
  /* The name states WHERE YOU ARE, WHAT ONE PRESS DOES, and THE WHOLE ORDER.
     Deliberately not aria-pressed: this is not a two-state toggle, and a
     button announced "pressed" when it is on 125 would be saying something
     that is not true of a three-step setting. */
  function sizeName(value) {
    var v = sizeStep(value);
    return "Text size: " + SIZE_WORDS[v] + ". Activate for " + SIZE_WORDS[nextSize(v)] +
      ". Three steps: 100, 125, 150, then back to 100.";
  }
  var sizePref = sizeStep(get("heat.gaitherdyn:textsize", "100"));
  var sizeBtn = document.getElementById("textSizeBtn");
  if (sizeBtn) {
    document.documentElement.dataset.textsize = sizePref;
    sizeBtn.setAttribute("aria-label", sizeName(sizePref));
    sizeBtn.addEventListener("click", function () {
      /* The step in force is read off the ROOT, which is what the reader can
         see, rather than off the store, which a private-mode browser may have
         refused to write. A cycle that counts from a value it failed to save
         would go 100, 125, 125, 125. */
      var v = nextSize(document.documentElement.dataset.textsize || sizePref);
      set("heat.gaitherdyn:textsize", v);
      document.documentElement.dataset.textsize = v;
      sizeBtn.setAttribute("aria-label", sizeName(v));
      /* Say it out loud. A screen magnifier user changing text size is
         precisely somebody who may not see the whole page reflow, and on a
         cycling control the next press is worth saying too. Enter and Space
         both arrive here: it is a real button, so the browser does that. */
      if (window.__heatSay) {
        var es = document.documentElement.lang === "es";
        window.__heatSay(es
          ? "Tama\u00f1o del texto: " + SIZE_WORDS_ES[v] + ". Pulse otra vez para " +
            SIZE_WORDS_ES[nextSize(v)] + "."
          : "Text size " + SIZE_WORDS[v] + ". Press again for " + SIZE_WORDS[nextSize(v)] + ".",
          es ? "es" : null);
      }
    });
  }

  var cb = document.getElementById("cbToggle");
  if (cb) {
    var on = get("heat.gaitherdyn:vision", "default") === "colorblind";
    cb.setAttribute("aria-pressed", on ? "true" : "false");
    cb.addEventListener("click", function () {
      var now = cb.getAttribute("aria-pressed") !== "true";
      cb.setAttribute("aria-pressed", now ? "true" : "false");
      set("heat.gaitherdyn:vision", now ? "colorblind" : "default");
      apply();
    });
  }
})();

/* ---------------------------------------------------------------------------
   THE DISPLAY COLLAPSE (v0.74.0).

   THE DEFECT. Five header controls fit one row on a laptop and took three rows
   at 390px. Measured on a phone-width viewport, the emergency banner, the
   header and the site nav came to 313px before a single word of the page: on a
   844px screen that is a third of it, spent on preferences, above a page
   somebody may be reading in a doorway. Nothing here is a bad control; there
   are simply too many of them in front of the content.

   WHAT CHANGES. Below 700px the three theme radios and the colour-vision
   toggle move behind one button labelled "Display". Nothing is removed: the
   panel holds the SAME four controls, the same elements, with the same
   listeners already attached, because they are MOVED rather than rebuilt. The
   language control stays in the row: it is not a display preference in the
   sense the other four are, it changes what the page says rather than how it
   looks, and a Spanish reader should not have to look for it behind a word
   written in English.

   WHY AT RUNTIME. tools/coherence-check.mjs compares the header preference
   block byte for byte across all eight pages, which is the gate that keeps
   this one control rather than eight that drift. Every page therefore ships
   the identical five controls, and the collapse is a decision taken here, once,
   exactly like the language control's route decision above.

   THE DISCLOSURE, and it is a disclosure rather than a dialog on purpose. A
   dialog takes the page away from you, traps the Tab key and has to be
   dismissed; this is four preferences behind a button. So: the button carries
   aria-expanded, the panel is display:none when closed (a control a screen
   reader can still reach behind a button that says it is closed is worse than
   no button), Escape closes it and returns focus to the button that opened it,
   a click outside closes it, and moving focus out of it closes it without
   stealing focus back. Widening the window past 700px closes it too, because
   the panel stops being a panel at that width and an open flag would be a
   state nothing on the screen reflects.
--------------------------------------------------------------------------- */
(function () {
  "use strict";
  var prefs = document.querySelector(".prefs");
  var themeSeg = document.getElementById("themeSeg");
  var sizeBtn = document.getElementById("textSizeBtn");
  var cb = document.getElementById("cbToggle");
  if (!prefs || !themeSeg || !cb) return;
  function fieldsetOf(seg) {
    var n = seg ? seg.parentNode : null;
    while (n && n.tagName !== "FIELDSET") n = n.parentNode;
    return n;
  }
  var themeFs = fieldsetOf(themeSeg);
  if (!themeFs) return;

  var panel = document.createElement("div");
  panel.id = "displayPanel";
  panel.className = "disppanel";
  prefs.insertBefore(panel, themeFs);
  /* Text size joins the theme and the colour-vision toggle behind the Display
     button at phone width (v0.80.0). It is a display preference, it is in the
     same visual language, and leaving it in the row would put the header back
     to the three-row stack the collapse was written to fix. Since v0.82.0 it
     is one button rather than a fieldset of three radios, so it moves exactly
     the way the colour-vision toggle does. */
  panel.appendChild(themeFs);
  if (sizeBtn) panel.appendChild(sizeBtn);
  panel.appendChild(cb);

  var btn = document.createElement("button");
  btn.type = "button";
  btn.id = "displayToggle";
  btn.className = "dispbtn";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "displayPanel");
  /* The same wire language as every other mark in this header: 24-unit box,
     2px stroke, round caps, no fill, beside the word and never instead of it. */
  btn.innerHTML = '<svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 7h9M19 7h1M4 12h3M13 12h7M4 17h7M17 17h3"/>' +
    '<circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="14" cy="17" r="2"/></svg>';
  btn.appendChild(document.createTextNode("Display"));
  prefs.insertBefore(btn, panel);

  function open() { return btn.getAttribute("aria-expanded") === "true"; }
  function setOpen(want) {
    btn.setAttribute("aria-expanded", want ? "true" : "false");
    if (panel.classList && panel.classList.toggle) panel.classList.toggle("disppanel--open", !!want);
  }
  function inside(node, target) {
    if (!node || !target) return false;
    if (node.contains) return node.contains(target);
    return node === target;
  }

  btn.addEventListener("click", function () { setOpen(!open()); });

  document.addEventListener("keydown", function (e) {
    if (!open()) return;
    if (e.key !== "Escape" && e.key !== "Esc") return;
    setOpen(false);
    if (btn.focus) btn.focus();
  });

  /* A click anywhere else closes it. The button's own click reaches here too,
     by bubbling, and is let through by the containment test above. */
  document.addEventListener("click", function (e) {
    if (!open()) return;
    if (inside(btn, e.target) || inside(panel, e.target)) return;
    setOpen(false);
  });

  /* Tabbing out closes it, and deliberately does NOT pull focus back: the
     person is on their way somewhere and a panel that grabs the Tab key is the
     dialog this is not. */
  panel.addEventListener("focusout", function () {
    window.setTimeout(function () {
      if (!open()) return;
      var here = document.activeElement;
      if (inside(panel, here) || here === btn) return;
      setOpen(false);
    }, 0);
  });

  if (window.matchMedia) {
    var mq = window.matchMedia("(max-width: 699px)");
    var wide = function () { if (!mq.matches) setOpen(false); };
    if (mq.addEventListener) mq.addEventListener("change", wide);
    else if (mq.addListener) mq.addListener(wide);
  }
})();

/* Back to top (all pages). Appears after a screen of scrolling. */
(function () {
  var b = document.createElement("button");
  b.type = "button"; b.className = "backtop noprint";
  b.setAttribute("aria-label", "Back to top");
  b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  b.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
    var h = document.querySelector("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  });
  document.body.appendChild(b);
  var onScroll = function () { b.classList.toggle("show", window.scrollY > window.innerHeight); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();

/* QUIET IS NOT THE SAME AS INVISIBLE (v0.91.0).

   Several things on this site are allowed to fail without telling the reader,
   and they are right to be: a visitor counter that cannot reach its service
   must not put an error in front of somebody who came here to be assessed.
   But "the reader is not told" was being implemented as "nobody is ever
   told", in empty catch blocks, and a beacon that has been refused every
   time for a month looks exactly like a beacon nobody sent.

   So a swallowed failure goes into __gdErrLog, the ring buffer heat-flag.js
   already keeps and already attaches to any feedback anybody sends. It costs
   nothing, it is capped, it never reaches the page, and it means the next
   flag from this site carries the reason with it. The owner reads flags every
   morning; he does not read a console nobody has open.

   Defined here because prefs.js loads on every page, before the counters
   below use it. It is deliberately tolerant of heat-flag.js not having run
   yet: the array is plain and either file may create it. */
function noteQuietFailure(what) {
  try {
    if (!window.__gdErrLog) window.__gdErrLog = [];
    window.__gdErrLog.push(String(what).slice(0, 200));
    if (window.__gdErrLog.length > 10) window.__gdErrLog.shift();
  } catch (e) { /* a logger that throws is worse than a logger that does not */ }
}

/* Bare visit/completion counters. One POST per page load, no cookies, no
   identifiers, no answers: the payload is literally {"kind":"visit"}.
   The footer counter (landing page) reads public totals. The site never
   depends on the counter service; a failure is recorded, not displayed. */
(function () {
  /* From services.js (v0.102.0). Empty: no counter connected, nothing sent,
     and the footer sentence simply has no number in it. */
  var API = String((window.GEAR_SERVICES || {}).counter || "");
  if (!API) return;
  // Automation (headless QA, crawlers exposing webdriver) never counts.
  if (navigator.webdriver) return;
  try {
    fetch(API, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "visit" }), keepalive: true
    }).then(function (r) {
      /* A 403 here is the pilot bug exactly: the page looks perfect and
         the pilot counts nothing. It was swallowed by an empty catch for the
         whole month that happened. */
      if (!r.ok) noteQuietFailure("visit beacon refused: HTTP " + r.status);
    }).catch(function (e) {
      noteQuietFailure("visit beacon failed: " + (e && e.message ? e.message : e));
    });
  } catch (e) { noteQuietFailure("visit beacon threw: " + (e && e.message ? e.message : e)); }
  var out = document.getElementById("heatCount");
  if (!out) return;
  /* THE NON-2xx ANSWER IS NOT A ZERO (v0.91.0). This read r.json() straight
     off the response, and the counter service answers a database error with
     {"error":"db_error"} and a 500. Number(undefined) || 0 is 0, so a broken
     counter would print "0 page visits and 0 assessments completed since
     2026-07-27" in the footer of the landing page: a confident, wrong,
     published number where the honest outcome is to say nothing at all. A
     missing sentence is a degraded page. A false one is a claim about the
     pilot that is not true. */
  fetch(API).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }).then(function (d) {
    if (!d || typeof d.visit !== "number" || typeof d.completed !== "number") {
      throw new Error("unexpected shape");
    }
    var v = Number(d.visit) || 0, c = Number(d.completed) || 0;
    out.textContent = " · " + v.toLocaleString() + " page visit" + (v === 1 ? "" : "s") + " · " + c.toLocaleString() + " assessment" + (c === 1 ? "" : "s") + " completed since 2026-07-27";
    // The counter carries a data-tip explaining what is and is not counted.
    // It only becomes a tooltip trigger once it has text (see glossary.js
    // upgradeTipTargets), so it is registered here rather than at load.
    if (window.__heatTip) window.__heatTip.upgrade(document);
  }).catch(function (e) {
    /* Leave the sentence without a number, and put the reason where the
       owner will see it rather than nowhere. */
    noteQuietFailure("visitor counter: " + (e && e.message ? e.message : e));
  });
})();

/* ---------------------------------------------------------------------------
   THE PAGE VIEW AS AN EVENT, AND WHETHER ANYONE ACTUALLY READ IT (v0.90.0).

   WHAT THE COUNTER ABOVE CANNOT DO. It sends {"kind":"visit"} and a row in
   the counter goes up by one. That is a number per day per site. When a
   group of reviewers was sent a build in September 2026 the counter rose,
   then about one a day after that, and there was no way to tell whether a
   single human had opened it: an email link scanner fetches the page and runs
   its JavaScript, so it increments that counter exactly the way a person
   reading does. A number that cannot tell those apart cannot answer the
   question it was added to answer.

   So this sends the page view as an EVENT, with the signals that separate the
   two. Two beacons, one row. The first goes out as the page loads, so a
   fetcher that vanishes is still recorded (and recorded as LOADED, which
   claims nothing). The second goes out as the page goes away and carries how
   long the tab was really on screen, whether anything was tapped or typed, and
   how far the page was scrolled. The server decides "engaged" from those, so
   the rule has one home rather than two that drift.

   NOTHING FROM THE ASSESSMENT PAGE. EVER. /assessment sends the two bare
   counts it has always sent and not one byte more; this file returns at the
   top when the address begins with /assessment, and assurance/telemetry-off.mjs
   walks a whole assessment in all three modes on every release and fails if it
   sees a request to this endpoint at all. The promise on that page is worth
   what the measurement of it is worth.

   WHAT IS SENT, and it is the whole list: a random id for this page view, a
   random id for this tab, the first segment of the path, whether the viewport
   is phone sized, which language the page is showing, the release, and the
   HOST of the referrer. Then, at the end: milliseconds visible, a count of
   real input events, and the deepest scroll percent. There is no address, no
   cookie, no name, no user agent, no answer, and nothing that survives the
   tab. The server adds only what Cloudflare already knows about the request
   and stores none of it against a person.

   FAIL SILENT, ALWAYS. A page never waits for this and never shows an error
   because of it. It is a counter; it is not part of the tool.
--------------------------------------------------------------------------- */
(function () {
  "use strict";
  /* Automation never counts, the same rule the bare counter above follows. */
  if (navigator.webdriver) return;
  /* The assessment page. The first line of this block, on purpose. */
  if (location.pathname.indexOf("/assessment") === 0) return;

  /* From services.js (v0.102.0). Empty: no page-view record is kept. */
  var API = String((window.GEAR_SERVICES || {}).visits || "");
  if (!API) return;

  function randomHex(chars) {
    var bytes = new Uint8Array(chars / 2), out = "", i;
    try {
      crypto.getRandomValues(bytes);
    } catch (e) {
      for (i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    for (i = 0; i < bytes.length; i++) out += ("0" + bytes[i].toString(16)).slice(-2);
    return out;
  }

  /* Minted fresh on every page load and never written anywhere. Its whole job
     is to let the closing beacon update the row the opening one made. */
  var viewId = randomHex(16);
  /* The sitting. Dies with the tab, by construction: see the key table at the
     head of this file. */
  var tabKey = "";
  try {
    tabKey = sessionStorage.getItem("heat.gaitherdyn:tab") || "";
    if (!/^[0-9a-f]{12}$/.test(tabKey)) {
      tabKey = randomHex(12);
      sessionStorage.setItem("heat.gaitherdyn:tab", tabKey);
    }
  } catch (e) { tabKey = ""; }

  /* text/plain keeps this a simple cross-origin request with no preflight, and
     it is the only content type sendBeacon can be trusted to send. */
  function post(payload) {
    var body = JSON.stringify(payload), blob = null;
    try { blob = new Blob([body], { type: "text/plain" }); } catch (e) { blob = null; }
    if (blob && navigator.sendBeacon) {
      try { if (navigator.sendBeacon(API, blob)) return; } catch (e) { /* fall through */ }
    }
    try {
      fetch(API, { method: "POST", body: body, keepalive: true, mode: "cors" })
        .then(function (r) {
          /* 403 here means this deployment's host is not recognised by the
             collector, which is the pilot's failure in its purest form:
             the page is perfect and the pilot records nothing. */
          if (!r.ok) noteQuietFailure("visit event refused: HTTP " + r.status);
        })
        .catch(function (e) {
          noteQuietFailure("visit event failed: " + (e && e.message ? e.message : e));
        });
    } catch (e) { noteQuietFailure("visit event threw: " + (e && e.message ? e.message : e)); }
  }

  /* The release, read from the flag config. Shape-checked rather than
     trusted: /questions deliberately carries an INSTRUMENT-keyed config
     ("questions-0.37.0-pilot") so feedback from that page files against the
     instrument, and a loose read would have stored a truncated version string
     for that one page and made the column disagree with itself. */
  var version = "";
  try {
    var cfg = document.getElementById("gd-flag-config");
    var raw = cfg ? String((JSON.parse(cfg.textContent) || {}).version || "") : "";
    if (/^\d+\.\d+\.\d+$/.test(raw)) version = raw;
  } catch (e) { version = ""; }

  var referrerHost = "";
  try {
    if (document.referrer) referrerHost = new URL(document.referrer).host;
  } catch (e) { referrerHost = ""; }

  post({
    p: "open",
    v: viewId,
    t: tabKey,
    pg: location.pathname.split("/")[1] || "",
    d: window.innerWidth < 768 ? "m" : "d",
    l: document.documentElement.lang === "es" ? "es" : "en",
    ver: version,
    r: referrerHost
  });

  /* ------------------------------------------------------------------------
     WAS ANYONE LOOKING AT IT.

     visibleMs is clock time with the tab ACTUALLY on screen: it stops when the
     tab is hidden and starts again when it comes back, because a page left
     open behind another window is not a page being read. everVisible is the
     cruder version of the same idea and catches the prerender that never
     painted at all. interactions counts only events a browser raises for a
     real input device. maxScroll separates "opened" from "read".
  ------------------------------------------------------------------------ */
  var visibleMs = 0, shownAt = 0, everVisible = false;
  var interactions = 0, maxScroll = 0, sends = 0;

  function show() { if (!shownAt) { shownAt = Date.now(); everVisible = true; } }
  function hide() { if (shownAt) { visibleMs += Date.now() - shownAt; shownAt = 0; } }

  function close() {
    /* Capped, because a tab switched back and forth all afternoon must not
       become a hundred requests. The server takes the largest value it has
       seen for each field, so an early send is never worse than no send. */
    if (sends >= 8) return;
    sends++;
    post({
      p: "close",
      v: viewId,
      ms: visibleMs + (shownAt ? Date.now() - shownAt : 0),
      n: interactions,
      s: maxScroll,
      ev: everVisible ? 1 : 0
    });
  }

  /* ------------------------------------------------------------------------
     A PERSON DID SOMETHING (v0.91.0).

     Everything above this is a PROXY for "somebody is reading": time on
     screen, a tap, a scroll. Every proxy has a floor, and on 2026-09-21 the
     owner walked straight through it. He opened the landing page, read the
     line he came for and moved to the assessment in under five seconds, and
     the report filed him as LOADED, which is the word it uses for a mail
     scanner.

     Sending a flag, casting a register vote, posting a comment or submitting
     a part of the Spanish review is not a proxy. Those are four things a link
     scanner does not do. When one succeeds the page says so, once, and the
     row stops guessing.

     THE HOOK DOES NOT EXIST ON /assessment, and that is structural rather
     than a condition somebody has to remember: this block returns at the top
     when the address begins with /assessment, so window.__heatVisit is
     undefined there and every caller is a no-op that cannot be made to fire.
     The flag widget loads on that page and can still send a flag; what it
     cannot do is tell this.

     It carries the view id and nothing else. It does not say which action it
     was, and it is never joined to the flag, the vote, the comment or the
     review: those tables hold no view id and never will. */
  var acts = 0;
  window.__heatVisit = {
    act: function () {
      if (acts >= 20) return;
      acts++;
      post({ p: "act", v: viewId });
    }
  };

  if (document.visibilityState !== "hidden") show();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") { hide(); close(); } else { show(); }
  });
  window.addEventListener("pagehide", function () { hide(); close(); });

  function tick() { if (interactions < 5000) interactions++; }
  var opts = { passive: true, capture: true };
  document.addEventListener("pointerdown", tick, opts);
  document.addEventListener("keydown", tick, opts);
  document.addEventListener("touchstart", tick, opts);

  window.addEventListener("scroll", function () {
    var doc = document.documentElement;
    var scrollable = doc.scrollHeight - window.innerHeight;
    var pct = scrollable > 0
      ? Math.round(((window.scrollY || 0) / scrollable) * 100)
      : 100;
    if (pct > maxScroll) maxScroll = Math.min(100, Math.max(0, pct));
  }, { passive: true });
})();
