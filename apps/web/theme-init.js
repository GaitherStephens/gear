/* Theme + color-vision + language bootstrap. Loaded synchronously in <head> so
   the page never flashes the wrong theme or the wrong setting on the language
   control. Preferences, never answers:

   heat.gaitherdyn:theme    = system | light | dark  localStorage   (default system)
   heat.gaitherdyn:vision   = default | colorblind   localStorage   (default default)
   heat.gaitherdyn:textsize = 100 | 125 | 150         localStorage   (default 100)
   heat.gaitherdyn:lang     = en | es                sessionStorage (default en)
   heat.gaitherdyn:easyread = on | off               sessionStorage (default off)

   TWO SHELVES, AND THE ONE RULE THAT DECIDES WHICH (v0.79.0). A preference
   that changes how the page LOOKS belongs to the device and stays there. A
   preference that changes the WORDS a person reads, or the mode they are
   assessed in, belongs to the VISIT and is gone when the tab closes. GEAR is
   used on shared computers in housing help offices, and the next person at
   that keyboard must not inherit the last person's language. The full table,
   with the reasoning and the per-key decision, is in the comment block at the
   head of prefs.js and in docs/DESIGN_SYSTEM.md section 7.

   The language preference is reflected here as data-lang and applied to the
   document's lang attribute by the assessment, which is the surface that has
   Spanish. See the note in prefs.js. */
(function () {
  "use strict";
  var d = document.documentElement;
  /* THE MIGRATION, RUN ON EVERY LOAD, AND NEVER READ FIRST (v0.79.0).

     Until v0.79.0 the language lived on the device, and a single click on the
     ES link in the header (a NAVIGATION link) wrote it. Anyone who clicked it
     once has an assessment that comes up in Spanish on every future visit,
     from a clean address, with nothing on the screen to explain why; the owner
     hit exactly that and read it as a broken site. So the old key is DELETED
     rather than read and moved: a read-then-migrate would carry the stale "es"
     into the new shelf and the same person would still land in Spanish. This
     visit starts in English unless this visit says otherwise. */
  try {
    localStorage.removeItem("heat.gaitherdyn:lang");
    localStorage.removeItem("heat.gaitherdyn:easyread");
  } catch (_) {}
  /* WHEN THE BROWSER KEEPS NOTHING (v0.96.0). Safari in private mode, some
     locked-down office browsers and a full disk all refuse storage: reading
     throws, or writing does. Every read here was already wrapped, so nothing
     crashed, but a refused write left nothing to read back, and this file
     re-reads the shelves every time a setting changes. So Dark did nothing,
     the colour-vision toggle did nothing, and pressing either one put the
     text size back to 100 and the language back to English in the middle of
     a Spanish assessment. Measured in Chromium, WebKit and Firefox.

     The answer is a copy in memory that holds only what the browser refused
     to keep. A write that the shelf accepts goes to the shelf and nowhere
     else, so two tabs on one device still read the same value (the register
     depends on that, see register.js). A write the shelf refuses is kept here,
     and from then on this page reads it from here. Every choice therefore
     works for as long as the page is open, and nothing on the screen says
     anything about storage, because there is nothing the reader needs to do.
     prefs.js and the register read and write through window.__heatStore. */
  var mem = {};
  function shelf(area) { return area === "session" ? sessionStorage : localStorage; }
  function has(k) { return Object.prototype.hasOwnProperty.call(mem, k); }
  function read(area, key) {
    var k = area + "|" + key;
    if (has(k)) return mem[k];
    try { return shelf(area).getItem(key); } catch (_) { return null; }
  }
  function write(area, key, value) {
    var k = area + "|" + key;
    try { shelf(area).setItem(key, value); delete mem[k]; } catch (_) { mem[k] = value; }
  }
  window.__heatStore = { read: read, write: write };
  function apply() {
    var t = read("local", "heat.gaitherdyn:theme") || "system";
    var v = read("local", "heat.gaitherdyn:vision") || "default";
    var z = read("local", "heat.gaitherdyn:textsize") || "100";
    var l = read("session", "heat.gaitherdyn:lang") || "en";
    if (t !== "light" && t !== "dark") t = "system";
    var dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    d.dataset.theme = dark ? "dark" : "light";
    d.dataset.themePref = t;
    d.dataset.vision = v === "colorblind" ? "colorblind" : "default";
    /* TEXT SIZE, APPLIED PRE-PAINT LIKE THE THEME AND FOR THE SAME REASON.
       A reader who chose 150% and watches the page draw at 100% and jump has
       been told the setting did not stick. Only the three published steps are
       honoured; anything else in the store is a value this build does not
       have and falls back to 100 rather than being written onto the root. */
    d.dataset.textsize = (z === "125" || z === "150") ? z : "100";
    d.dataset.lang = l === "es" ? "es" : "en";
  }
  apply();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
    if ((d.dataset.themePref || "system") === "system") apply();
  });
  window.__heatApplyTheme = apply;
})();
