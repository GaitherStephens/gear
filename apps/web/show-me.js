/* Gaither site standard: the "Show me how" walk (pairs with show-me.css).
   Vendored per site at /js/show-me.js. No dependencies.

   What it is: one worked example on the REAL page, one step per press. It
   never opens by itself, never moves or talks by itself, and never keeps
   what it typed over something the person had.

   A site defines its walk in its own file (/js/show-me-steps.js):
     ShowMe.define("main", {
       begin: function () { return state },   // optional: save what is there
       steps: [{ at: "css selector",          // what to look at (ring + "Look here")
                 say: "One short sentence.",  // true on THIS screen; may be a function
                 act: function () {},         // optional: done when this step opens
                 wait: "css selector" }],     // optional: wait until it is there (10 s)
       end: function (state, done) {},        // optional: put things back
       keep: "css selector"                   // optional: a fixed control that must stay in reach; steps scroll clear of it
     });
   Start that file with: if (!window.ShowMe) return;
   Any element with data-show-me="main" starts it, also one drawn later. */
(function () {
  "use strict";
  if (window.ShowMe) return;
  var doc = document, root = doc.documentElement;
  var walks = {}, run = null, bar = null, ring = null, tick = 0, voices = false;
  var synth = window.speechSynthesis;
  // The kit's own words. A site in another language hands over its own with ShowMe.words({...}).
  var W = { name: "Show me how", back: "Back", read: "Read to me", close: "Close", next: "Next step", done: "Done", look: "Look here", step: "Step {i} of {n}" };

  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function button(cls, text, fn, icon) {
    var b = el("button", "sm-btn " + cls); b.type = "button";
    var s = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    var p = doc.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", icon); s.appendChild(p);
    b.appendChild(s); b.appendChild(el("span", "", text)); b.addEventListener("click", fn); return b;
  }
  function label(b, text) { b.lastChild.textContent = text; }
  function seen(e) { if (!e) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }
  function find(sel) {
    if (!sel) return null;
    var all = doc.querySelectorAll(sel);
    for (var i = 0; i < all.length; i++) if (seen(all[i])) return all[i];
    return null;
  }
  function checkVoices() { try { voices = !!synth && synth.getVoices().length > 0; } catch (e) { voices = false; } if (bar) bar.read.hidden = !voices; }
  function hush() { try { if (synth) synth.cancel(); } catch (e) { /* no voice */ } }
  function speak(text) { hush(); try { var u = new SpeechSynthesisUtterance(text); u.lang = root.lang || "en"; u.rate = 0.95; synth.speak(u); } catch (e) { /* no voice */ } }

  function build() {
    if (bar) return;
    var box = el("section", "sm-bar"); box.setAttribute("aria-label", W.name);
    var count = el("p", "sm-count"), say = el("p", "sm-say");
    say.tabIndex = -1;
    var words = el("div", "sm-words"); words.appendChild(count); words.appendChild(say);
    var row = el("div", "sm-row");
    var back = button("sm-back", W.back, function () { go(run.i - 1); }, "M15 5l-7 7 7 7");
    var read = button("sm-read", W.read, function () { speak(say.textContent); }, "M4 9v6h4l5 4V5L8 9H4zM16.5 9a4 4 0 0 1 0 6");
    var stop = button("sm-stop", W.close, function () { finish(false); }, "M6 6l12 12M18 6L6 18");
    var next = button("sm-next", W.next, function () { if (run.i + 1 < run.walk.steps.length) go(run.i + 1); else finish(true); }, "M9 5l7 7-7 7");
    [back, read, stop, next].forEach(function (b) { row.appendChild(b); });
    box.appendChild(words); box.appendChild(row);
    ring = el("div", "sm-ring"); ring.setAttribute("aria-hidden", "true"); ring.appendChild(el("span", "sm-tag", W.look));
    doc.body.appendChild(ring); doc.body.appendChild(box);
    bar = { box: box, count: count, say: say, back: back, read: read, next: next };
    checkVoices();
  }

  // The bar takes its own room at the bottom: the page gets that much padding, so nothing is covered.
  function room() { if (bar && run) root.style.setProperty("--sm-h", Math.ceil(bar.box.getBoundingClientRect().height) + "px"); }

  function place() {
    if (!run) return;
    var t = run.target && doc.contains(run.target) ? run.target : (run.target = find(run.step.at));
    if (!seen(t)) { ring.hidden = true; return; }
    var r = t.getBoundingClientRect(), pad = 6;   // the border and its gap: nothing of the part is covered
    var x = Math.max(3, r.left - pad), y = r.top - pad;
    var w = Math.min(innerWidth - 3, r.right + pad) - x;
    var floor = bar.box.getBoundingClientRect().top - 4;
    var h = Math.min(floor, r.bottom + pad) - Math.max(3, y); y = Math.max(3, y);
    ring.hidden = h < 8 || w < 8; if (ring.hidden) return;
    ring.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    ring.style.width = Math.round(w) + "px"; ring.style.height = Math.round(h) + "px";
    var s = run.spot || "";
    ring.classList.toggle("sm-under", /under/.test(s));
    ring.classList.toggle("sm-end", /end/.test(s));
    ring.classList.toggle("sm-in", /in/.test(s) || (!/under/.test(s) && y < 30));   // no room above: the words sit inside the ring
    ring.firstChild.hidden = s === "none";
  }

  // "Look here" goes where it covers nothing: above the ring, below it, then inside it. With no free spot it stays away:
  // the ring already shows the place. Chosen once a step, so it never hops.
  function covers(r) {
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > bar.box.getBoundingClientRect().top) return true;
    for (var i = 0; i <= 12; i++) for (var j = 0; j <= 4; j++) {
      var x = r.left + 1 + (r.width - 2) * i / 12, y = r.top + 1 + (r.height - 2) * j / 4, all = doc.elementsFromPoint(x, y);
      for (var k = 0; k < all.length; k++) {
        var e = all[k], box = e.getBoundingClientRect();
        if (/^(INPUT|SELECT|TEXTAREA|BUTTON|IMG)$/.test(e.tagName) || (/^svg$/i.test(e.tagName) && box.width < 60)) return true;
        for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.data.trim()) {
          var g = doc.createRange(); g.selectNodeContents(c);
          var q = g.getClientRects(); for (var m = 0; m < q.length; m++) if (x >= q[m].left && x <= q[m].right && y >= q[m].top && y <= q[m].bottom) return true;
        }
        if (/^(rgb\(|rgba\(.*, 1\))/.test(getComputedStyle(e).backgroundColor)) break;   // solid: nothing behind it shows
      }
    }
    return false;
  }
  function choose() {
    var t = run.target, field = t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName), all = field ? ["end", "", "under end", "under"] : ["", "end", "under", "under end", "in", "in end"];
    for (var i = 0; i < all.length; i++) { run.spot = all[i]; place(); if (ring.hidden) { run.spot = null; return; } if (!covers(ring.firstChild.getBoundingClientRect())) return; }
    run.spot = "none"; place();
  }

  // The lowest line a step may use: the top of the bar, or of the control the walk keeps in reach.
  function floorOf() { var y = innerHeight - bar.box.offsetHeight, k = run.walk.keep && find(run.walk.keep); return k ? Math.min(y, k.getBoundingClientRect().top) : y; }
  function by(y) { window.scrollBy({ left: 0, top: y, behavior: "instant" }); }   // a site may ask for smooth scrolling; the ring needs the page to be there now
  function reveal(t) {
    if (!t) return;
    var r = t.getBoundingClientRect(), floor = floorOf(), top = Math.min(90, Math.round(floor / 5));
    if (r.top >= top && r.bottom <= floor - 12) return;
    t.scrollIntoView({ block: r.height > floor - top - 12 ? "start" : "center", behavior: "instant" });
    r = t.getBoundingClientRect();
    if (r.height > floor - top - 12) by(r.top - top);
    else if (r.bottom > floor - 12) by(r.bottom - floor + 24);
    else if (r.top < top) by(r.top - top);
  }

  function show() {
    var s = run.step, n = run.walk.steps.length;
    run.target = find(s.at);
    bar.count.textContent = W.step.replace("{i}", run.i + 1).replace("{n}", n);
    bar.say.textContent = typeof s.say === "function" ? s.say(run.state) : s.say;
    bar.back.hidden = run.i === 0; label(bar.next, run.i + 1 === n ? W.done : W.next);
    bar.next.disabled = false; bar.box.removeAttribute("aria-busy");
    room(); reveal(run.target); choose(); hush();
    bar.say.focus({ preventScroll: true });
  }

  function go(i) {
    if (!run || i < 0) return;
    var forward = i > run.i; run.i = i; run.step = run.walk.steps[i]; run.target = null; ring.hidden = true; root.setAttribute("data-sm-step", i + 1);
    var mine = ++run.turn, left = 100;
    if (run.step.act) { try { run.step.act(run.state, forward); } catch (e) { setTimeout(function () { throw e; }); } }
    bar.next.disabled = true; bar.box.setAttribute("aria-busy", "true");
    (function look() {
      if (!run || run.turn !== mine) return;
      if (find(run.step.wait || run.step.at) || left-- <= 0) show(); else setTimeout(look, 100);
    })();
  }

  function start(name, from) {
    var w = walks[name]; if (!w || !w.steps.length) return;
    if (run) finish(false);
    build();
    run = { walk: w, i: -1, from: from, turn: 0, state: null, y: window.scrollY };
    run.state = w.begin ? w.begin() : null;
    root.classList.add("sm-on"); bar.box.hidden = false; room();
    tick = setInterval(place, 200); go(0);
  }

  function finish(done) {
    if (!run) return;
    var r = run; run = null; clearInterval(tick); hush();
    root.classList.remove("sm-on"); root.removeAttribute("data-sm-step"); root.style.removeProperty("--sm-h");
    bar.box.hidden = true; ring.hidden = true;
    if (r.walk.end) r.walk.end(r.state, done);
    var back = r.from && doc.contains(r.from) && seen(r.from) ? r.from : find("[data-show-me]");
    if (back) { back.focus({ preventScroll: true }); reveal2(back, r.y); }
  }
  function reveal2(b, y) { window.scrollTo({ left: 0, top: y, behavior: "instant" }); var r = b.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) b.scrollIntoView({ block: "center", behavior: "instant" }); }

  doc.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-show-me]");
    if (b) { e.preventDefault(); start(b.getAttribute("data-show-me"), b); }
  });
  doc.addEventListener("keydown", function (e) { if (run && e.key === "Escape") { e.stopPropagation(); finish(false); } }, true);
  // a turned phone, or a part that was off the screen when the step began: pick the spot again
  window.addEventListener("scroll", function () { if (run && run.spot === null && run.target) choose(); else place(); }, { passive: true, capture: true });
  window.addEventListener("resize", function () { room(); if (run && run.target) choose(); else place(); });
  window.addEventListener("pagehide", hush);
  try { if (synth) { synth.getVoices(); synth.addEventListener("voiceschanged", checkVoices); } } catch (e) { /* no voice */ }

  // A start button is shown only once a walk is there to start (show-me.css), so it is never dead.
  window.ShowMe = {
    define: function (name, walk) { walks[name] = walk; root.classList.add("sm-ready"); },
    start: start, stop: function () { finish(false); },
    get on() { return !!run; },
    words: function (o) {
      finish(false); Object.keys(o).forEach(function (k) { W[k] = o[k]; });
      if (bar) { bar.box.remove(); ring.remove(); bar = ring = null; }
    },
    /* Type into a field so that React, Vue and plain pages all see it. */
    type: function (sel, text) {
      var f = typeof sel === "string" ? doc.querySelector(sel) : sel; if (!f) return;
      var proto = f.tagName === "TEXTAREA" ? HTMLTextAreaElement : f.tagName === "SELECT" ? HTMLSelectElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(f, text);
      f.dispatchEvent(new Event("input", { bubbles: true })); f.dispatchEvent(new Event("change", { bubbles: true }));
    },
    value: function (sel) { var f = doc.querySelector(sel); return f ? f.value : ""; },
    /* A walk over a real form that never saves. Steps may carry set: {"selector": "example value"} and
       open: "details selector". Every field comes back as it was; submit, and any press on `block`, do nothing. */
    form: function (name, o) {
      var guard = function (e) {
        var hit = e.type === "submit" || (e.target.closest && e.target.closest(o.block || "[type=submit]"));
        if (run && hit && !(e.target.closest && e.target.closest(".sm-bar"))) { e.preventDefault(); e.stopImmediatePropagation(); }
      };
      window.ShowMe.define(name, {
        begin: function () {
          var was = []; ["submit", "click"].forEach(function (t) { window.addEventListener(t, guard, true); });
          o.steps.forEach(function (s) {
            Object.keys(s.set || {}).forEach(function (k) { var f = doc.querySelector(k); if (f && !was.some(function (w) { return w.f === f; })) was.push({ f: f, v: f.value }); });
            var d = s.open && doc.querySelector(s.open); if (d && !was.some(function (w) { return w.d === d; })) was.push({ d: d, v: d.open });
          });
          return was;
        },
        steps: o.steps.map(function (s) {
          return { at: s.at, wait: s.wait, say: s.say, act: function () {
            if (s.open) { var d = doc.querySelector(s.open); if (d) d.open = true; }
            Object.keys(s.set || {}).forEach(function (k) { window.ShowMe.type(k, s.set[k]); });
          } };
        }),
        end: function (was) {
          was.forEach(function (w) { if (w.f) window.ShowMe.type(w.f, w.v); else w.d.open = w.v; });
          ["submit", "click"].forEach(function (t) { window.removeEventListener(t, guard, true); });
        }
      });
    },
    press: function (sel) { var b = typeof sel === "string" ? find(sel) : sel; if (b) b.click(); return !!b; }
  };
})();
