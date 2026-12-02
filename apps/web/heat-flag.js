/*
 * GEAR feedback flag modal. Fork of the Gaither network-flag widget with:
 *  - no photo attachment (an assessment screen may show a person's answers)
 *  - current question id attached as #item= context
 *  - focus returned to the trigger on close
 *  - English and Spanish, chosen from <html lang>, like prefs.js
 * POSTs to the feedback collector named in services.js; with none named, the
 * panel is never built and its buttons stay hidden.
 *
 * WHAT THIS PANEL LOOKED LIKE UNTIL v0.89.0, AND WHY IT WAS CHANGED.
 * Reviewers were given a build in September 2026 and sent back nothing at
 * all. The transport was fine: preflight, POST and the stored row all
 * worked. The panel was not. Measured on the landing page in a 643px-tall
 * window, the panel's content was 1055px tall inside a 547px box. What a
 * reader saw on open was ten radio buttons, the first six of them about
 * ASSESSMENT QUESTIONS ("This question is confusing", "An answer choice is
 * missing", "The logic seems wrong"), and a Send button pinned at the bottom
 * edge that made the panel look finished. The box to type in started 508px
 * further down, below the fold, and a category had to be picked before Send
 * would do anything. Somebody wanting to say "the colours are hard to read on
 * my phone" opened this, saw nothing that fit and no place to write, and
 * closed it. The owner's instruction is the opposite of what it offered:
 * "Feedback system should be used for EVERYTHING, colors, layout, how the
 * website works, any improvements, questions, questions about the site,
 * really any feedback is going to be valuable."
 *
 * SO: THE PLACE TO WRITE IS FIRST, AND IT IS THE ONLY REQUIRED FIELD. The
 * category moved into one optional select, because a category is filing, and
 * filing is the builder's convenience, not the reader's errand. Ten radios
 * became eleven options behind one 44px control that costs no height, the
 * general ones are listed first everywhere except on the assessment itself,
 * and every category stays reachable from every page.
 */
(function () {
  "use strict";

  if (!window.__gdErrLog) {
    window.__gdErrLog = [];
    var pushErr = function (s) {
      window.__gdErrLog.push(String(s).slice(0, 200));
      if (window.__gdErrLog.length > 10) window.__gdErrLog.shift();
    };
    addEventListener("error", function (e) {
      pushErr((e.message || "error") + " @ " + String(e.filename || "").split("/").pop() + ":" + (e.lineno || 0));
    });
    addEventListener("unhandledrejection", function (e) {
      pushErr("promise: " + String(e.reason));
    });
  }

  var configEl = document.getElementById("gd-flag-config");
  if (!configEl) return;
  var cfg = {};
  try { cfg = JSON.parse(configEl.textContent || "{}"); } catch (_) { return; }
  var SITE = String(cfg.site || "").toLowerCase();
  var VERSION = String(cfg.version || "");
  if (!SITE) return;

  /* The collector's address comes from services.js, the one file that names
     this copy's outside services (v0.102.0). Empty means no feedback service
     is connected: nothing is wired up, and the stylesheet has already hidden
     every control that opens this panel. */
  var API_URL = String((window.GEAR_SERVICES || {}).feedback || "");
  if (!API_URL) return;

  /* The panel speaks the page's language, read at open rather than at load:
     the language control swaps <html lang> without a reload. */
  function isES() { return (document.documentElement.lang || "en").toLowerCase().indexOf("es") === 0; }
  function t(en, es) { return isES() ? es : en; }

  /* TWO GROUPS, AND BOTH ARE ALWAYS IN THE LIST.
     "About the site" is everything the owner named: colour, layout, wording,
     an idea, a plain question. "About a question or a result" is the
     instrument feedback from GEAR spec v4 s15. The values are the ones the
     network collector already accepts; only the wording and the order moved.
     Nothing is hidden by context: the ORDER changes on the assessment so the
     item categories come first there, and that is the whole difference. */
  var SITE_CATEGORIES = [
    { value: "visual",        en: "Colours, text size or layout",     es: "Colores, tamaño del texto o diseño" },
    { value: "wording",       en: "The wording could be better",      es: "Se podría decir mejor" },
    { value: "accessibility", en: "Hard to read, hear or use",        es: "Difícil de leer, oír o usar" },
    { value: "bug",           en: "Something is broken",              es: "Algo no funciona" },
    { value: "suggestion",    en: "An idea or a suggestion",          es: "Una idea o una sugerencia" },
    { value: "positive",      en: "Something works well",             es: "Algo funciona bien" },
    { value: "other",         en: "A question about GEAR",            es: "Una pregunta sobre GEAR" },
  ];
  var ITEM_CATEGORIES = [
    { value: "confusing-question", en: "This question is confusing",    es: "Esta pregunta confunde" },
    { value: "missing-option",     en: "An answer choice is missing",   es: "Falta una opción de respuesta" },
    { value: "incorrect-logic",    en: "The logic seems wrong",         es: "La lógica parece estar mal" },
    { value: "unexpected-output",  en: "The result looks wrong",        es: "El resultado parece estar mal" },
    { value: "disagreement",       en: "I would have decided differently", es: "Yo habría decidido otra cosa" },
  ];
  /* Nothing chosen is a real answer, and it still has to reach the collector,
     which requires one of its known values. "other" is that value. */
  var DEFAULT_CATEGORY = "other";

  var modal = null;
  var modalLang = "";
  var lastTrigger = null;

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  }
  function options(list) {
    return list.map(function (c) {
      return '<option value="' + c.value + '">' + esc(t(c.en, c.es)) + "</option>";
    }).join("");
  }

  function buildModal() {
    var wrap = document.createElement("div");
    wrap.className = "gd-flag-wrap";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "gd-flag-title");
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="gd-flag-backdrop" data-gd-flag-close></div>' +
      '<div class="gd-flag-panel">' +
        '<button type="button" class="gd-flag-x" data-gd-flag-close aria-label="' +
          esc(t("Close", "Cerrar")) + '">&times;</button>' +
        '<h2 id="gd-flag-title">' + esc(t("Feedback", "Comentarios")) + "</h2>" +
        '<p class="gd-flag-sub">' + esc(t(
          "Anything at all: colours, layout, wording, an idea, or a question. It goes straight to the person who builds GEAR. No account needed, and your assessment answers are never included.",
          "Lo que sea: colores, diseño, palabras, una idea o una pregunta. Va directo a la persona que crea GEAR. No hace falta una cuenta, y sus respuestas de la evaluación nunca se incluyen."
        )) + "</p>" +
        '<form class="gd-flag-form">' +
          /* THE PLACE TO WRITE IS THE FIRST THING IN THE FORM AND IT TAKES
             FOCUS ON OPEN. Everything below it is optional. */
          '<div class="gd-flag-say">' +
            '<label class="gd-flag-say-label" for="gd-flag-note">' +
              esc(t("What would you like to say?", "¿Qué nos quiere decir?")) + "</label>" +
            '<textarea id="gd-flag-note" name="note" rows="3" maxlength="2000" ' +
              'aria-describedby="gd-flag-note-help"></textarea>' +
            '<p class="gd-flag-help" id="gd-flag-note-help">' + esc(t(
              "Please do not include names or personal details.",
              "Por favor no incluya nombres ni datos personales."
            )) + "</p>" +
          "</div>" +
          /* A SELECT, NOT TEN RADIOS. One control, one row, 44px tall, and
             every option still there. It is optional: an unset category is
             filed as "other" rather than refused. */
          '<div class="gd-flag-cat-wrap">' +
            '<label class="gd-flag-label" for="gd-flag-cat">' +
              esc(t("What is this about? (optional)", "¿De qué se trata? (opcional)")) + "</label>" +
            '<select id="gd-flag-cat" name="category" class="gd-flag-select">' +
              '<option value="">' + esc(t("Not sure, or something else", "No estoy seguro, u otra cosa")) + "</option>" +
              '<optgroup class="gd-flag-og-site" label="' + esc(t("About the site", "Sobre el sitio")) + '">' +
                options(SITE_CATEGORIES) + "</optgroup>" +
              '<optgroup class="gd-flag-og-item" label="' +
                esc(t("About a question or a result", "Sobre una pregunta o un resultado")) + '">' +
                options(ITEM_CATEGORIES) + "</optgroup>" +
            "</select>" +
          "</div>" +
          /* Consent is a TICK, not a filled-in box (Gaither 2026-08-05:
             "other people have to explicitly give their permission to use
             their names on the site whatsoever"). Typing your name to sign
             a thought is not the same as asking to be published, so the
             field is not even shown until the box is ticked. Every control
             here has exactly one label of its own: until 2026-09-03 this
             block was one <label> wrapping a textarea, a nested <label> with
             a checkbox and an unlabelled text input. */
          '<div class="gd-flag-note-wrap">' +
            '<label class="gd-flag-check"><input type="checkbox" name="creditok">' +
              "<span>" + esc(t(
                "Put my name in the release notes if this is used",
                "Ponga mi nombre en las notas de la versión si se usa"
              )) + "</span></label>" +
            '<div class="gd-flag-credit" hidden>' +
              '<label class="gd-flag-label" for="gd-flag-credit">' +
                esc(t("Name to use", "Nombre que quiere usar")) + "</label>" +
              '<input id="gd-flag-credit" type="text" name="credit" maxlength="80" autocomplete="off" ' +
                'disabled aria-describedby="gd-flag-credit-help">' +
              '<p class="gd-flag-help" id="gd-flag-credit-help">' + esc(t(
                "Off by default. Leave it off and your feedback is never attached to a name anywhere on this site.",
                "Apagado de forma normal. Déjelo apagado y sus comentarios nunca se unen a un nombre en este sitio."
              )) + "</p>" +
            "</div>" +
          "</div>" +
          '<p class="gd-flag-meta"><span>' + esc(t("Where:", "Dónde:")) +
            '</span> <code class="gd-flag-url"></code></p>' +
          /* Every message this form can give a person lands here: "type
             something first", "thanks", "could not send". None of it was
             announced before, because an element that is un-hidden and filled
             is a silent change unless it is a live region. It sits directly
             above the buttons so the sticky action row can never cover it. */
          '<div class="gd-flag-toast" role="status" aria-live="polite" tabindex="-1" hidden></div>' +
          '<div class="gd-flag-actions">' +
            '<button type="button" class="gd-flag-cancel" data-gd-flag-close>' +
              esc(t("Cancel", "Cancelar")) + "</button>" +
            '<button type="submit" class="gd-flag-send">' + esc(t("Send", "Enviar")) + "</button>" +
          "</div>" +
        "</form>" +
      "</div>";
    document.body.appendChild(wrap);

    wrap.addEventListener("click", function (e) {
      if (e.target.hasAttribute("data-gd-flag-close")) closeModal();
    });
    /* aria-modal="true" tells a screen reader the rest of the page is not
       there. It does not tell the TAB KEY, and nothing here did: a keyboard
       user pressing Tab from the Send button walked straight out of the
       dialog into the page behind it, with the dialog still covering it.
       This is the trap the file's own header comment claimed since 2026-08. */
    var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), ' +
      'textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    document.addEventListener("keydown", function (e) {
      // isConnected: a language change discards the panel and builds a new
      // one, and a detached panel's key handler must not answer for it.
      if (wrap.hidden || !wrap.isConnected) return;
      if (e.key === "Escape") { closeModal(); return; }
      if (e.key !== "Tab") return;
      var items = [];
      var all = wrap.querySelectorAll(FOCUSABLE);
      for (var i = 0; i < all.length; i++) {
        if (all[i].offsetWidth || all[i].offsetHeight || all[i].getClientRects().length) items.push(all[i]);
      }
      if (items.length === 0) return;
      var first = items[0], last = items[items.length - 1];
      var here = document.activeElement;
      if (!wrap.contains(here)) { e.preventDefault(); first.focus(); return; }
      if (e.shiftKey && here === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && here === last) { e.preventDefault(); first.focus(); }
    });
    var okBox = wrap.querySelector('input[name="creditok"]');
    var creditBox = wrap.querySelector(".gd-flag-credit");
    var nameBox = wrap.querySelector('input[name="credit"]');
    if (okBox && nameBox && creditBox) {
      okBox.addEventListener("change", function () {
        creditBox.hidden = !okBox.checked;
        nameBox.disabled = !okBox.checked;
        if (!okBox.checked) nameBox.value = "";
        else nameBox.focus();
      });
    }
    wrap.querySelector(".gd-flag-form").addEventListener("submit", function (e) {
      e.preventDefault();
      submitFlag(e.target);
    });
    return wrap;
  }

  /* Unhide FIRST, then write. A live region that is hidden at the moment its
     text changes may never announce; the reverse order always does. */
  function say(toast, message, kind, focus) {
    toast.hidden = false;
    toast.className = "gd-flag-toast" + (kind ? " gd-flag-toast--" + kind : "");
    toast.textContent = message;
    if (focus && toast.focus) toast.focus();
  }

  function pageRef() {
    var item = document.documentElement.dataset.heatItem || "";
    return location.pathname + location.search + (item ? "#item=" + item : "");
  }

  /* ON THE ASSESSMENT, THE ITEM CATEGORIES COME FIRST; EVERYWHERE ELSE THEY
     COME SECOND. The landing page and the governance pages are not about a
     question, and leading with "This question is confusing" there is what
     told ten reviewers this form was not for them. Both groups are always
     present, so any category is one scroll of one dropdown away from any
     page. */
  function onAssessment() {
    return !!document.documentElement.dataset.heatItem ||
      /assessment/.test(location.pathname);
  }
  function orderCategories(sel) {
    var site = sel.querySelector(".gd-flag-og-site");
    var item = sel.querySelector(".gd-flag-og-item");
    if (!site || !item) return;
    sel.appendChild(onAssessment() ? site : item);
  }

  function openModal(trigger) {
    lastTrigger = trigger || null;
    /* The language control swaps <html lang> without a reload, and this panel
       is built once and kept. Built in the wrong language it would stay in the
       wrong language for the rest of the visit, so a language change throws
       the old one away rather than translating it in place. */
    var lang = isES() ? "es" : "en";
    if (modal && modalLang !== lang) {
      modal.parentNode.removeChild(modal);
      modal = null;
    }
    if (!modal) { modal = buildModal(); modalLang = lang; }
    modal.querySelector(".gd-flag-url").textContent = pageRef();
    modal.querySelector(".gd-flag-toast").hidden = true;
    var form = modal.querySelector(".gd-flag-form");
    form.reset();
    form.querySelector(".gd-flag-send").disabled = false;
    form.querySelector(".gd-flag-send").textContent = t("Send", "Enviar");
    var cancelBtn = modal.querySelector(".gd-flag-cancel");
    if (cancelBtn) cancelBtn.textContent = t("Cancel", "Cancelar");
    var creditBox = modal.querySelector(".gd-flag-credit");
    var nameBox = modal.querySelector('input[name="credit"]');
    if (creditBox) creditBox.hidden = true;
    if (nameBox) nameBox.disabled = true;
    var sel = modal.querySelector("#gd-flag-cat");
    if (sel) orderCategories(sel);
    modal.hidden = false;
    document.documentElement.classList.add("gd-flag-open");
    modal.querySelector(".gd-flag-panel").scrollTop = 0;
    setTimeout(function () {
      /* THE FORM OPENS ON WHAT THE READER PRESSED (v0.88.0). A trigger may
         name its own category with data-gd-flag-kind, and three controls do:
         "Tell us this result is wrong", "Report a different decision" and the
         accessibility offer on /governance are specific offers, and they used
         to open a panel with nothing chosen. The category is pre-set from the
         trigger; the cursor still lands in the box where the person writes,
         because that is the part only they can do. */
      var kind = lastTrigger && lastTrigger.getAttribute
        ? lastTrigger.getAttribute("data-gd-flag-kind") : null;
      if (sel && kind && sel.querySelector('option[value="' + kind + '"]')) sel.value = kind;
      var note = modal.querySelector("#gd-flag-note");
      if (note) note.focus();
    }, 40);
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.documentElement.classList.remove("gd-flag-open");
    if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
  }

  function flagContext() {
    var loadMs = null;
    try {
      var nav = performance.getEntriesByType("navigation")[0];
      if (nav && nav.duration) loadMs = Math.round(nav.duration);
    } catch (_) {}
    var conn = navigator.connection || {};
    var doc = document.documentElement;
    return {
      ua: navigator.userAgent,
      language: navigator.language || "",
      platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "",
      touch: (navigator.maxTouchPoints || 0) > 0,
      viewport: innerWidth + "x" + innerHeight,
      screen: screen.width + "x" + screen.height,
      dpr: devicePixelRatio || 1,
      orientation: (screen.orientation && screen.orientation.type) || "",
      theme: (doc.dataset.theme || "") + "/" + (doc.dataset.vision || ""),
      online: navigator.onLine,
      connection: conn.effectiveType || "",
      scroll: Math.round(scrollY) + "/" + Math.round(doc.scrollHeight),
      time_on_page_s: Math.round(performance.now() / 1000),
      load_ms: loadMs,
      referrer: document.referrer,
      errors: (window.__gdErrLog || []).slice(-5),
    };
  }

  function submitFlag(form) {
    var fd = new FormData(form);
    /* The category is optional now. What the person wrote is not: an empty
       flag with a tidy category on it tells the builder nothing. */
    var category = (fd.get("category") || "").toString() || DEFAULT_CATEGORY;
    // Never send a name without the tick, even if one is sitting in the box.
    var creditOk = !!fd.get("creditok");
    var credit = creditOk ? (fd.get("credit") || "").toString().trim() : "";
    var note = (fd.get("note") || "").toString();
    var send = form.querySelector(".gd-flag-send");
    var toast = modal.querySelector(".gd-flag-toast");
    if (!note.trim()) {
      // Focused as well as announced: this is a blocking error, and the
      // person needs to know both that it happened and where they now are.
      say(toast, t("Please write what you would like to say first.",
        "Por favor escriba primero lo que quiere decir."), "err", true);
      return;
    }
    send.disabled = true;
    send.textContent = t("Sending...", "Enviando...");
    /* A DEADLINE (v0.96.0). With the feedback service hanging, the button sat
       on "Sending..." for as long as the page was open, disabled, with no way
       to try again. 15 seconds, then it is a failure like any other. What the
       person wrote is never cleared by a failure: only a success closes the
       form off. */
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : 0;
    fetch(API_URL, {
      signal: ctl ? ctl.signal : undefined,
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        site: SITE,
        version: VERSION,
        page_url: pageRef(),
        category: String(category),
        note: credit ? note + "\n[credit: " + credit + "]" : note,
        context: flagContext(),
      }),
    })
      .then(function (r) { clearTimeout(timer); return r.json().catch(function () { return {}; }); })
      .then(function (resp) {
        if (resp && resp.ok) {
          /* Somebody wrote out what was wrong and sent it. Proof of a person
             (v0.91.0). window.__heatVisit does not exist on /assessment, so
             this is a no-op there by construction and not by condition. */
          if (window.__heatVisit) window.__heatVisit.act();
          /* IT NO LONGER CLOSES ITSELF (WCAG 2.2.1 Timing Adjustable).
             The dialog used to disappear 1.8 seconds after a successful send.
             That is a time limit on reading a confirmation, it is a change of
             context nobody asked for, and 1.8 seconds is not enough for a
             screen reader to finish the sentence, let alone for somebody
             using a switch or reading slowly. The confirmation now stays,
             focus moves onto it, the form is closed off so nothing can be
             sent twice, and the person leaves when they choose to: the close
             button, Cancel, Escape, or the backdrop. */
          say(toast, resp.deduped
            ? t("Already received this one. Thanks anyway.", "Ya recibimos este. Gracias de todos modos.")
            : t("Thanks. It was sent.", "Gracias. Se envió."), "ok", true);
          send.textContent = t("Sent", "Enviado");
          var cancel = modal.querySelector(".gd-flag-cancel");
          if (cancel) cancel.textContent = t("Close", "Cerrar");
        } else {
          say(toast, t("It did not send: the feedback service turned it away. What you wrote is still here, so you can try again later.",
            "No se envió: el servicio de comentarios no lo aceptó. Lo que escribió sigue aquí, así que puede intentarlo más tarde."), "err", true);
          send.disabled = false;
          send.textContent = t("Send", "Enviar");
        }
      })
      .catch(function () {
        clearTimeout(timer);
        say(toast, t("It did not send: the feedback service did not answer. What you wrote is still here, so you can try again in a moment.",
          "No se envió: el servicio de comentarios no respondió. Lo que escribió sigue aquí, así que puede intentarlo en un momento."), "err", true);
        send.disabled = false;
        send.textContent = t("Send", "Enviar");
      });
  }

  document.addEventListener("click", function (e) {
    var t2 = e.target.closest('[data-gd-flag="open"]');
    if (!t2) return;
    e.preventDefault();
    openModal(t2);
  });
})();
