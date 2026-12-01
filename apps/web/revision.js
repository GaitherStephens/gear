/* The Spanish review tool - housingtriage.org/revision (v0.83.0).
 *
 * Owner: "possible to create a page for people with spanish experience to rate
 * the spanish on the site? ... I'd like to have a few of my friends vet the
 * spanish portion, so make it easy and painless for them to do it."
 *
 * The chunks are NOT written here. tools/build-spanish-review.mjs reads the
 * shipped translation files and writes them into the page as JSON, so what a
 * reviewer rates is always what the site is serving. This file is the surface
 * on top of that: one chunk at a time, three choices a line, a box for a better
 * wording, and one submit.
 *
 * THE ORDER OF THE PARTS IS NOT DECIDED HERE EITHER (v0.83.1). The generator
 * hands the parts over in the order they are worth reviewing: the questions
 * first, then safety, and the chrome last. This file renders that order and
 * marks the priority set the generator flagged. Nothing in this file knows
 * which part is "important", which is what keeps the picker, the "next part"
 * button and the page's own opening sentence from ever disagreeing.
 *
 * PROGRESS LIVES ON THE REVIEWER'S OWN DEVICE, in localStorage. That is the
 * opposite of the rule the assessment follows, and it is deliberate rather than
 * an oversight: this is a reviewer's tool on a reviewer's own phone, doing a
 * job that takes several sittings, and the whole point of the chunking is that
 * somebody can stop in the middle of a bus ride and pick it up that evening.
 * docs/DESIGN_SYSTEM.md section 7 carries the exception and the reason.
 * Nothing about the assessment changes: it still stores nothing, anywhere.
 *
 * ES2019 by hand, like register.js: no optional chaining, no ??, because the
 * pre-2020 iPads this network supports get no transpile step here.
 */
(function () {
  "use strict";
  var root = document.getElementById("revisionRoot");
  if (!root) return;
  var dataNode = document.getElementById("revision-chunks");
  if (!dataNode) return;

  var DATA;
  try { DATA = JSON.parse(dataNode.textContent); } catch (e) { return; }
  var CHUNKS = DATA.chunks || [];
  /* From services.js (v0.102.0). Empty: no review form connected. The page
     says so (the stylesheet shows the sentence and hides this root), and
     nothing is rendered or sent. */
  var API = String((window.GEAR_SERVICES || {}).spanishReview || "");
  if (!API) return;
  var KEY = "heat:revision:progress";

  /* Three choices, and only three. A five-point scale invites a middle nobody
     can act on; these three each name a different repair: none, a rewrite, a
     correction. */
  var RATINGS = [
    { v: "natural", es: "Suena natural", en: "It sounds natural" },
    { v: "awkward", es: "Se entiende, pero suena raro", en: "Understandable but awkward" },
    { v: "wrong", es: "Está mal o confunde", en: "It is wrong or confusing" }
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---- the store ------------------------------------------------------- */
  /* EVERYTHING IS KEYED BY LINE, NOT BY POSITION (v0.83.1). A line's id is a
     hash of the instrument item or the English interface string it belongs to,
     so it is the same id in every build and in every order. A PART's id is a
     hash of the line ids it holds, for the same reason. Nothing in this store
     is keyed by "part 12", because part 12 is a position and positions move:
     v0.83.1 reordered the parts to put the questions and the safety wording
     first, and a store keyed by position would have read a reviewer's finished
     work against parts holding different sentences, marking work done that
     nobody did.
     Whether a part has been SUBMITTED is therefore derived rather than stored:
     the date goes on every line the part held, and a part is submitted when
     every line in it carries one. That is what makes the answer survive any
     later recut of the parts as well as this one. */
  var STORE_V = 2;
  var migrated = false;
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function load() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { s = {}; }
    if (!s || typeof s !== "object") s = {};
    if (!s.lines) s.lines = {};        // lineId -> { r, s, hard }
    if (!s.notes) s.notes = {};        // partId -> free comment
    if (!s.lineSent) s.lineSent = {};  // lineId -> ISO date the part holding it was sent
    if (typeof s.name !== "string") s.name = "";
    return s.v === STORE_V ? s : migrate(s);
  }

  /** The part on today's page that holds a given line. */
  function chunkHolding(lineId) {
    for (var i = 0; i < CHUNKS.length; i++) {
      for (var j = 0; j < CHUNKS[i].l.length; j++) {
        if (CHUNKS[i].l[j].id === lineId) return CHUNKS[i];
      }
    }
    return null;
  }

  /** v1 to v2, run once on a device that reviewed under the v0.83.0 order.
      v1 kept `sent` as part-id -> date, and those part ids ("q-safety-1") do
      not exist any more. The generator ships the v0.83.0 part composition in
      DATA.legacy for exactly this: every line of a part the reviewer sent is
      marked sent under its own stable id, so their submitted work is still
      their submitted work and the parts holding those lines still read as
      done. Ratings and rewrites need no migration at all: they were keyed by
      line from the first release. */
  function migrate(s) {
    var legacy = DATA.legacy || {};
    var old = (s.sent && typeof s.sent === "object") ? s.sent : {};
    var id, i;
    for (id in old) {
      if (!hasOwn(old, id) || !legacy[id]) continue;
      var ids = legacy[id];
      for (i = 0; i < ids.length; i++) {
        if (!s.lineSent[ids[i]]) s.lineSent[ids[i]] = old[id] || "";
      }
    }
    /* A free comment was keyed by part id too. It is about the lines it was
       written under, so it moves to the part that now holds the first of
       them, and is added to rather than replacing a comment already there. */
    var notes = s.notes || {}, moved = {};
    for (id in notes) {
      if (!hasOwn(notes, id)) continue;
      var text = notes[id], lineIds = legacy[id];
      if (!text) continue;
      var target = (lineIds && lineIds.length) ? chunkHolding(lineIds[0]) : null;
      var key = target ? target.id : id;
      moved[key] = moved[key] ? (moved[key] + "\n" + text) : text;
    }
    s.notes = moved;
    delete s.sent;
    s.v = STORE_V;
    migrated = true;
    return s;
  }

  var store = load();
  /* WHETHER THIS BROWSER KEEPS ANYTHING (v0.96.0). Private windows and some
     office browsers refuse storage. The ratings still live in memory while
     the page is open, but the page used to promise they were saved on the
     device, and a reviewer who believed it and closed the tab lost the part.
     Asked once, by writing and removing a probe. */
  var kept = (function () {
    try {
      localStorage.setItem(KEY + ":probe", "1");
      localStorage.removeItem(KEY + ":probe");
      return true;
    } catch (e) { return false; }
  })();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode */ }
  }
  /* THE REVIEW OPEN IN TWO TABS (v0.96.0). Each tab read the store once and
     wrote the whole of it back on every rating, so the second tab's next
     rating erased everything the first tab had done since it opened. Measured:
     one line rated in each tab, one line left in the store. The browser tells
     this tab when another one writes, and the other tab's work is folded in
     here, line by line, so the next save carries both. The most recent write
     of a line wins, which is the one the reviewer made last. */
  window.addEventListener("storage", function (ev) {
    if (ev.key !== KEY || !ev.newValue) return;
    var other;
    try { other = JSON.parse(ev.newValue); } catch (e) { return; }
    if (!other || typeof other !== "object") return;
    var parts = ["lines", "notes", "lineSent"], p, id;
    for (p = 0; p < parts.length; p++) {
      var from = other[parts[p]];
      if (!from || typeof from !== "object") continue;
      for (id in from) if (hasOwn(from, id)) store[parts[p]][id] = from[id];
    }
    if (typeof other.name === "string" && other.name) store.name = other.name;
  });
  /* A conversion is written back at once rather than on the reviewer's next
     keystroke: a device that never touches another radio would otherwise carry
     the v1 keys, and re-run the conversion, on every load forever. */
  if (migrated) save();

  function chunkById(id) {
    for (var i = 0; i < CHUNKS.length; i++) if (CHUNKS[i].id === id) return CHUNKS[i];
    return null;
  }
  function ratedIn(chunk) {
    var n = 0;
    for (var i = 0; i < chunk.l.length; i++) {
      var v = store.lines[chunk.l[i].id];
      if (v && v.r) n++;
    }
    return n;
  }
  /** The date a part was submitted, or "" if it has not been. Derived from
      the lines, which is the one thing that does not move when the parts are
      recut. The date shown is the newest of them. */
  function sentDate(chunk) {
    var d = "";
    for (var i = 0; i < chunk.l.length; i++) {
      var when = store.lineSent[chunk.l[i].id];
      if (when === undefined) return "";
      if (when > d) d = when;
    }
    return d || "1";
  }
  function sentCount() {
    var n = 0;
    for (var i = 0; i < CHUNKS.length; i++) if (sentDate(CHUNKS[i])) n++;
    return n;
  }
  function ratedTotal() {
    var n = 0;
    for (var i = 0; i < CHUNKS.length; i++) n += ratedIn(CHUNKS[i]);
    return n;
  }
  /** The first chunk that has not been submitted. */
  function nextChunk() {
    for (var i = 0; i < CHUNKS.length; i++) if (!sentDate(CHUNKS[i])) return CHUNKS[i];
    return null;
  }

  var current = null;   // the chunk on screen
  var thanked = null;   // the chunk just submitted, so the page can say so

  /* ---- rendering ------------------------------------------------------- */

  function progressHtml() {
    var done = sentCount();
    var left = CHUNKS.length - done;
    /* A native <progress>, not a div with an inline width. The design system
       forbids an inline style inside a <main> (docs/DESIGN_SYSTEM.md section 1)
       and a script that writes one is the same defect arriving later; the
       native element also announces itself without any ARIA. */
    return '' +
      '<section class="sect" aria-label="Su avance">' +
        '<h2 lang="es"><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20V10M9 20V4M15 20v-7M21 20v-12"/></svg>Su avance</h2>' +
        '<progress class="rv-bar" aria-label="Partes enviadas" value="' + done + '" max="' + CHUNKS.length + '"></progress>' +
        '<p class="help" lang="es"><b>' + done + ' de ' + CHUNKS.length + ' partes enviadas.</b> ' +
          'Quedan ' + left + '. Ha calificado ' + ratedTotal() + ' de ' + DATA.totalLines + ' líneas.</p>' +
        (kept
          ? '<p class="help" lang="es">Su avance se guarda en este aparato. Puede cerrar la página y volver.</p>'
          : '<p class="help" lang="es">Este navegador no guarda su avance. Envíe cada parte antes de cerrar la página.</p>') +
      '</section>';
  }

  function lineHtml(line, i) {
    var saved = store.lines[line.id] || {};
    var name = "r-" + line.id;
    var opts = "";
    for (var k = 0; k < RATINGS.length; k++) {
      var r = RATINGS[k];
      var id = name + "-" + r.v;
      opts += '<label class="rv-opt" for="' + esc(id) + '">' +
        '<input type="radio" id="' + esc(id) + '" name="' + esc(name) + '" value="' + r.v + '" data-line="' + esc(line.id) + '"' +
          (saved.r === r.v ? " checked" : "") + '>' +
        '<span lang="es">' + esc(r.es) + '</span>' +
        '<span class="rv-opt__en" lang="en">' + esc(r.en) + '</span>' +
      '</label>';
    }
    var easy = "";
    if (line.ee) {
      easy = '<div class="rv-easy">' +
        '<p class="rv-tag" lang="es">Versión fácil de leer, en español</p>' +
        '<p class="rv-es" lang="es">' + esc(line.ee) + '</p>' +
        (line.en2 ? '<p class="rv-en" lang="en">' + esc(line.en2) + '</p>' : "") +
      '</div>';
    }
    return '' +
      '<li class="rv-line">' +
        '<p class="rv-where"><span lang="es">' + esc(line.w) + '</span> ' +
          '<span class="rv-where__en" lang="en">' + esc(line.we) + '</span></p>' +
        '<div class="rv-pair">' +
          '<div class="rv-side">' +
            '<p class="rv-tag" lang="es">Español, como sale hoy</p>' +
            '<p class="rv-es" lang="es">' + esc(line.es) + '</p>' +
          '</div>' +
          '<div class="rv-side">' +
            '<p class="rv-tag" lang="en">English original</p>' +
            '<p class="rv-en" lang="en">' + esc(line.en) + '</p>' +
          '</div>' +
        '</div>' +
        easy +
        '<fieldset class="rv-rate">' +
          '<legend lang="es">Línea ' + (i + 1) + '. ¿Cómo suena este español?</legend>' +
          opts +
        '</fieldset>' +
        '<label class="rv-check" for="h-' + esc(line.id) + '">' +
          '<input type="checkbox" id="h-' + esc(line.id) + '" data-hard="' + esc(line.id) + '"' + (saved.hard ? " checked" : "") + '>' +
          '<span lang="es">Es difícil de leer. Un adulto sin mucha escuela batallaría con esta línea.</span>' +
        '</label>' +
        '<label class="rv-label rv-label--sm" for="s-' + esc(line.id) + '" lang="es">Escriba una versión mejor (opcional)</label>' +
        '<textarea id="s-' + esc(line.id) + '" class="rv-ta" rows="2" data-fix="' + esc(line.id) + '" lang="es" ' +
          'placeholder="Su versión en español">' + esc(saved.s || "") + '</textarea>' +
      '</li>';
  }

  function chunkHtml(chunk) {
    var lines = "";
    for (var i = 0; i < chunk.l.length; i++) lines += lineHtml(chunk.l[i], i);
    var already = sentDate(chunk);
    return '' +
      '<section class="sect" aria-labelledby="rvChunkTitle">' +
        '<h2 id="rvChunkTitle" lang="es"><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h10"/></svg>' + esc(chunk.t) + '</h2>' +
        '<p class="help"><span lang="en">' + esc(chunk.te) + '</span></p>' +
        '<p class="rv-meta" lang="es"><b>' + chunk.l.length + ' líneas.</b> Unos ' + chunk.m + ' minutos.</p>' +
        (already ? '<p class="rv-meta" lang="es">Usted ya envió esta parte. Puede enviarla otra vez si cambió de opinión.</p>' : "") +
        '<ol class="rv-lines">' + lines + '</ol>' +
        '<div class="rv-form">' +
          '<label class="rv-label" for="rvNote" lang="es">Comentario sobre esta parte (opcional)</label>' +
          '<textarea id="rvNote" class="rv-ta" rows="3" lang="es" placeholder="Lo que quiera decir sobre estas líneas">' + esc(store.notes[chunk.id] || "") + '</textarea>' +
          '<label class="rv-label rv-label--sm" for="rvName" lang="es">Su nombre (opcional)</label>' +
          '<input type="text" id="rvName" class="rv-input" lang="es" maxlength="60" value="' + esc(store.name) + '" placeholder="Puede dejarlo en blanco">' +
          '<p class="help" lang="es">No se pide correo electrónico. El nombre solo sirve para saber quién revisó, y no se publica.</p>' +
          '<div class="rv-actions">' +
            '<button type="button" class="primary" id="rvSend" lang="es">Enviar esta parte</button>' +
            '<p class="rv-status" id="rvStatus" role="status" aria-live="polite"></p>' +
          '</div>' +
        '</div>' +
      '</section>';
  }

  function thanksHtml(chunk) {
    var next = nextChunk();
    return '' +
      '<section class="sect rv-thanks" aria-labelledby="rvThanks" tabindex="-1" id="rvThanksBox">' +
        '<h2 id="rvThanks" lang="es"><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.6 2.6 5.4-5.6"/></svg>Gracias</h2>' +
        '<p lang="es">Recibimos su revisión de <b>' + esc(chunk.t) + '</b>. Eso ya ayuda.</p>' +
        (next
          ? '<p lang="es">La parte siguiente es <b>' + esc(next.t) + '</b>. Son ' + next.l.length + ' líneas, unos ' + next.m + ' minutos.</p>' +
            '<p class="rv-actions"><button type="button" class="primary" id="rvNext" lang="es">Seguir con la parte siguiente</button></p>'
          : '<p lang="es">Ya no queda ninguna parte. Usted revisó todo. Muchas gracias.</p>') +
        '<p class="help" lang="es">También puede parar aquí y volver otro día.</p>' +
      '</section>';
  }

  /** One run of parts, numbered from `from` + 1 so the numbering across the
      two lists is the numbering of the whole review. */
  function pickRows(list, from) {
    var rows = "";
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var sent = !!sentDate(c);
      var rated = ratedIn(c);
      var state = sent ? "enviada" : (rated ? "empezada" : "sin empezar");
      rows += '<li class="rv-pick' + (sent ? " is-sent" : "") + (current && current.id === c.id ? " is-here" : "") + '">' +
        '<button type="button" class="rv-pick__b" data-goto="' + esc(c.id) + '">' +
          '<span class="rv-pick__t" lang="es">' + (from + i + 1) + '. ' + esc(c.t) + '</span>' +
          '<span class="rv-pick__m" lang="es">' + c.l.length + ' líneas · unos ' + c.m + ' min · ' + state + '</span>' +
        '</button></li>';
    }
    return rows;
  }

  /* THE PRIORITY SET IS DRAWN FIRST AND SAID OUT LOUD. It is already first in
     the order the generator hands over, so this adds no ordering of its own;
     what it adds is the heading that tells somebody with twenty minutes which
     twenty minutes to spend, in Spanish, with the English beside it. */
  function pickerHtml() {
    var pri = [], rest = [], i;
    for (i = 0; i < CHUNKS.length; i++) (CHUNKS[i].p ? pri : rest).push(CHUNKS[i]);
    var head = '' +
      '<section class="sect" aria-label="Todas las partes">' +
        '<h2 lang="es"><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h11M8 12h11M8 18h11"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>Todas las partes</h2>' +
        '<p class="help" lang="es">Están ordenadas por importancia. Puede empezar por cualquiera, pero las primeras son las que más falta hacen.</p>';
    var body = "";
    if (pri.length) {
      body += '<h3 class="rv-group" lang="es">' + esc(DATA.priEs) +
          ' <span class="rv-group__en" lang="en">' + esc(DATA.priEn) + '</span></h3>' +
        '<p class="help" lang="es">Las preguntas que se le hacen a la persona y las pantallas de seguridad. ' +
          'Son ' + pri.length + ' partes, unos ' + DATA.priMinutes + ' minutos.</p>' +
        '<ol class="rv-picks">' + pickRows(pri, 0) + '</ol>' +
        '<h3 class="rv-group" lang="es">El resto de las partes ' +
          '<span class="rv-group__en" lang="en">The rest</span></h3>';
    }
    return head + body + '<ol class="rv-picks">' + pickRows(rest, pri.length) + '</ol></section>';
  }

  function render(focusWhat) {
    var html = progressHtml();
    if (thanked) html += thanksHtml(thanked);
    else if (current) html += chunkHtml(current);
    html += pickerHtml();
    root.innerHTML = html;
    /* MOVE THE EYE AS WELL AS THE FOCUS. The picker lists every part and it
       sits at the foot of the page, so a reviewer who picks a part, or who
       submits one, is standing at the bottom when the new thing renders at the
       top. focus() alone left them looking at the footer. */
    var target = null;
    if (focusWhat === "thanks") target = document.getElementById("rvThanksBox");
    else if (focusWhat === "chunk") target = document.getElementById("rvChunkTitle");
    if (target) {
      target.setAttribute("tabindex", "-1");
      if (target.scrollIntoView) target.scrollIntoView({ block: "start" });
      target.focus({ preventScroll: true });
    }
  }

  /* ---- events, delegated once ------------------------------------------ */
  root.addEventListener("change", function (ev) {
    var el = ev.target;
    if (!el || !el.getAttribute) return;
    var lineId = el.getAttribute("data-line");
    if (lineId && el.type === "radio") {
      var s = store.lines[lineId] || {};
      s.r = el.value; store.lines[lineId] = s; save();
      var st = document.getElementById("rvStatus");
      if (st) st.textContent = "";
      return;
    }
    var hardId = el.getAttribute("data-hard");
    if (hardId) {
      var h = store.lines[hardId] || {};
      h.hard = !!el.checked; store.lines[hardId] = h; save();
    }
  });

  root.addEventListener("input", function (ev) {
    var el = ev.target;
    if (!el || !el.getAttribute) return;
    var fixId = el.getAttribute("data-fix");
    if (fixId) {
      var s = store.lines[fixId] || {};
      s.s = el.value; store.lines[fixId] = s; save();
      return;
    }
    if (el.id === "rvNote" && current) { store.notes[current.id] = el.value; save(); return; }
    if (el.id === "rvName") { store.name = el.value; save(); }
  });

  root.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("button") : null;
    if (!b) return;
    var go = b.getAttribute("data-goto");
    if (go) {
      current = chunkById(go); thanked = null;
      render("chunk");
      return;
    }
    if (b.id === "rvNext") {
      current = nextChunk(); thanked = null;
      render("chunk");
      return;
    }
    if (b.id === "rvSend") submit();
  });

  /* ---- submitting one chunk -------------------------------------------- */
  function submit() {
    if (!current) return;
    var status = document.getElementById("rvStatus");
    var btn = document.getElementById("rvSend");
    var lines = [];
    for (var i = 0; i < current.l.length; i++) {
      var line = current.l[i];
      var v = store.lines[line.id] || {};
      if (!v.r && !v.s && !v.hard) continue;
      lines.push({
        line_id: line.id,
        where: line.we,
        english: line.en,
        spanish: line.es,
        rating: v.r || "",
        suggestion: (v.s || "").slice(0, 1000),
        hard_to_read: !!v.hard
      });
    }
    var note = (store.notes[current.id] || "").slice(0, 2000);
    if (!lines.length && !note) {
      if (status) status.textContent = "Marque al menos una línea, o escriba un comentario.";
      return;
    }
    if (btn) btn.disabled = true;
    if (status) status.textContent = "Enviando…";
    var body = {
      chunk_id: current.id,
      chunk_title: current.te,
      site_version: DATA.version,
      instrument_version: DATA.instrument,
      reviewer_name: (store.name || "").slice(0, 60),
      comment: note,
      lines: lines
    };
    var sent = current;
    /* A deadline and a checked status (v0.96.0): a hanging service left
       "Enviando" on the screen for good with the button dead. The ratings are
       never touched by a failure; they stay on the screen and in the store. */
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : 0;
    fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (d) { return r.ok ? d : {}; });
    }).then(function (d) {
      if (d && d.ok) {
        /* The date goes on every line the part held, including lines the
           reviewer left blank: what was submitted is the PART, and a part
           somebody read through and had no comment on is a part they did. */
        /* A reviewer read a part and sent it. Proof of a person, which is
           what the visit report needs and cannot infer (v0.91.0). */
        if (window.__heatVisit) window.__heatVisit.act();
        var now = new Date();
        /* The reviewer's own calendar date, not Greenwich's (v0.96.0). */
        var today = now.getFullYear() + "-" + ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
        for (var k = 0; k < sent.l.length; k++) store.lineSent[sent.l[k].id] = today;
        save();
        thanked = sent; current = null;
        render("thanks");
      } else {
        if (status) status.textContent = FAILED;
        if (btn) btn.disabled = false;
      }
    }).catch(function () {
      clearTimeout(timer);
      if (status) status.textContent = FAILED;
      if (btn) btn.disabled = false;
    });
  }

  var FAILED = "No se envió: el servicio no respondió. Sus calificaciones siguen aquí. Intente otra vez en un momento.";

  current = nextChunk() || CHUNKS[0] || null;
  render();
})();
