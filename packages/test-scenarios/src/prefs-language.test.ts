/* ---------------------------------------------------------------------------
   THE HEADER LANGUAGE CONTROL, RUN RATHER THAN READ.

   Everything else that gates apps/web/prefs.js reads its SOURCE and matches a
   regular expression against it, because the control is a plain script loaded
   by eight static pages and there is no DOM in this suite. That was enough
   while the control did one thing. It is not enough now: from v0.69.1 the
   control makes a DECISION, and a regular expression cannot tell whether a
   decision came out right.

   THE DEFECT THIS EXISTS FOR. The switch offered Spanish on all eight pages
   and Spanish exists on one of them, so choosing it on the other seven left
   every sentence in English with Spanish showing as the chosen option. A
   reader has no way to tell that apart from a broken site, and the sensible
   conclusion is the wrong one.

   So prefs.js is EXECUTED here, against a document small enough to read in one
   sitting: the shipped header markup, a store, a location and a history. The
   assertions are then about what the control did, not about what it says.
   assurance/language-switch.mjs does the same walk in a real browser over the
   real pages; this one runs in milliseconds on every commit and does not need
   a browser download, and the two are meant to overlap.
--------------------------------------------------------------------------- */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const prefsSource = readFileSync(new URL("../../../apps/web/prefs.js", import.meta.url), "utf8");
const themeInitSource = readFileSync(new URL("../../../apps/web/theme-init.js", import.meta.url), "utf8");
const LANG_KEY = "heat.gaitherdyn:lang";
const SIZE_KEY = "heat.gaitherdyn:textsize";
/* The accessible name the eight pages ship on the text size button, before any
   script runs. It is asserted against the pages themselves below, so this
   constant cannot drift away from the markup. */
const SHIPPED_SIZE_NAME =
  "Text size: 100 percent. Activate for 125 percent. Three steps: 100, 125, 150, then back to 100.";
const PAGES = ["index.html", "assessment.html", "governance.html", "changelog.html",
  "questions.html", "evidence.html", "register.html", "crosswalk.html", "revision.html"];

/* --------------------------------------------------------------------------
   A DOM the size of the job. Not a browser and not pretending to be one: it
   answers the handful of calls prefs.js actually makes, and the fixture it is
   built from is asserted against the shipped pages below, so it cannot drift
   into testing a header this site does not have.
-------------------------------------------------------------------------- */
type El = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function makeEl(tag: string): El {
  const node: El = {
    tagName: tag.toUpperCase(),
    id: "",
    className: "",
    value: "",
    name: "",
    type: "",
    href: "",
    checked: false,
    disabled: false,
    textContent: "",
    innerHTML: "",
    style: {},
    childNodes: [] as El[],
    parentNode: null as El,
    attrs: {} as Record<string, string>,
    listeners: {} as Record<string, ((e: unknown) => void)[]>,
    /* A real classList, since v0.74.0: the Display collapse toggles a class to
       open and close its panel, and a stub that swallowed the call would have
       let a panel that never opens pass. */
    classList: {
      contains(name: string) { return String(node.className).split(/\s+/).filter(Boolean).includes(name); },
      toggle(name: string, force?: boolean) {
        const has = node.classList.contains(name);
        const want = force === undefined ? !has : !!force;
        const parts = String(node.className).split(/\s+/).filter(Boolean).filter((c: string) => c !== name);
        if (want) parts.push(name);
        node.className = parts.join(" ");
        return want;
      }
    },
    setAttribute(k: string, v: string) { node.attrs[k] = String(v); if (k === "id") node.id = String(v); },
    getAttribute(k: string) { return k in node.attrs ? node.attrs[k] : null; },
    removeAttribute(k: string) { delete node.attrs[k]; },
    appendChild(c: El) {
      if (c.parentNode) c.parentNode.removeChild(c);
      c.parentNode = node;
      node.childNodes.push(c);
      return c;
    },
    /* Added with v0.74.0: the Display collapse builds a panel and a button and
       puts them where the controls stood, rather than at the end of the row. */
    insertBefore(fresh: El, ref: El) {
      if (fresh.parentNode) fresh.parentNode.removeChild(fresh);
      const at = node.childNodes.indexOf(ref);
      fresh.parentNode = node;
      if (at < 0) node.childNodes.push(fresh);
      else node.childNodes.splice(at, 0, fresh);
      return fresh;
    },
    append(...cs: El[]) { for (const c of cs) node.appendChild(c); },
    removeChild(c: El) {
      node.childNodes = node.childNodes.filter((x: El) => x !== c);
      c.parentNode = null;
      return c;
    },
    /* Added with v0.73.0: the ES radio is not removed any more, it is
       REPLACED, in place, by the link that takes its position in the
       segmented control. A fixture that could only remove could not observe
       that the link lands where the option stood. */
    replaceChild(fresh: El, old: El) {
      const at = node.childNodes.indexOf(old);
      if (at < 0) return old;
      fresh.parentNode = node;
      node.childNodes[at] = fresh;
      old.parentNode = null;
      return old;
    },
    cloneNode(_deep?: boolean) {
      const copy = makeEl(node.tagName);
      copy.className = node.className;
      copy.textContent = node.textContent;
      for (const [k, v] of Object.entries(node.attrs)) copy.setAttribute(k, v as string);
      return copy;
    },
    addEventListener(t: string, fn: (e: unknown) => void) {
      (node.listeners[t] = node.listeners[t] || []).push(fn);
    },
    fire(t: string) { for (const fn of node.listeners[t] || []) fn({ target: node }); },
    querySelector(sel: string) { return query(node, sel)[0] || null; },
    querySelectorAll(sel: string) { return query(node, sel); }
  };
  return node;
}

const descendants = (root: El): El[] =>
  root.childNodes.flatMap((c: El) => (c.childNodes ? [c, ...descendants(c)] : [c]));

/** The three selector shapes prefs.js uses, and no others. */
function query(root: El, sel: string): El[] {
  const all = descendants(root);
  if (sel.includes(" ")) {
    const [head, tail] = sel.split(/\s+/) as [string, string];
    const box = head.startsWith("#") ? all.find((n) => n.id === head.slice(1)) : null;
    return box ? descendants(box).filter((n) => n.tagName === tail.toUpperCase()) : [];
  }
  const attr = /^(\w+)\[value="(\w+)"\]$/.exec(sel);
  if (attr) return all.filter((n) => n.tagName === attr[1]!.toUpperCase() && n.value === attr[2]);
  /* A bare .class, which is how prefs.js finds the header control group. */
  const bare = /^\.([\w-]+)$/.exec(sel);
  if (bare) return all.filter((n) => String(n.className).split(/\s+/).includes(bare[1]!));
  /* tag.class, which is how prefs.js asks the ES option for its globe mark. */
  const dotted = /^(\w+)\.([\w-]+)$/.exec(sel);
  if (dotted) {
    return all.filter((n) => n.tagName === dotted[1]!.toUpperCase() &&
      String(n.className).split(/\s+/).includes(dotted[2]!));
  }
  return all.filter((n) => n.tagName === sel.toUpperCase());
}

/** The shipped header: two language options, three themes, the text size
    button and the eye toggle. */
function header(): El {
  const wrap = makeEl("div");
  wrap.className = "prefs";
  const seg = (id: string, name: string, values: readonly string[]): El => {
    const set = makeEl("fieldset");
    const span = makeEl("span");
    span.id = id;
    for (const v of values) {
      const label = makeEl("label");
      /* The globe mark the shipped control carries on both language options.
         prefs.js clones it onto the ES link, so a fixture without it would
         test a control this site does not have. */
      if (id === "langSeg") {
        const mark = makeEl("svg");
        mark.className = "picon";
        label.appendChild(mark);
      }
      const input = makeEl("input");
      input.type = "radio"; input.name = name; input.value = v;
      label.appendChild(input);
      span.appendChild(label);
    }
    set.appendChild(span);
    wrap.appendChild(set);
    return span;
  };
  seg("langSeg", "langpref", ["en", "es"]);
  seg("themeSeg", "themepref", ["system", "light", "dark"]);
  /* THE TEXT SIZE CONTROL SINCE v0.82.0: one button that cycles, where three
     radios used to be. The three percentage spans it carries are chosen
     between by CSS from data-textsize on the root, so prefs.js never touches
     them and the fixture does not need them; what prefs.js does touch is the
     accessible name, and the name it ships with is the one the eight pages
     ship, asserted below. */
  const tsz = makeEl("button");
  tsz.id = "textSizeBtn";
  tsz.type = "button";
  tsz.className = "tszbtn";
  tsz.setAttribute("aria-label", SHIPPED_SIZE_NAME);
  wrap.appendChild(tsz);
  const cb = makeEl("button");
  cb.id = "cbToggle";
  wrap.appendChild(cb);
  return wrap;
}

interface Run {
  /** The VISIT shelf (sessionStorage), where the language lives from v0.79.0. */
  store: Record<string, string>;
  /** The DEVICE shelf (localStorage): theme, colour vision, and nothing that
      changes the words a person reads. Exposed separately so a test can prove
      a language did NOT land here. */
  device: Record<string, string>;
  replaced: string[];
  events: { type: string; detail: unknown }[];
  doc: El;
  langInputs(): El[];
  note(): El | null;
  segItems(): El[];
  prefs(): El;
  panel(): El | null;
  dispBtn(): El | null;
  sizeBtn(): El | null;
  live(): El | null;
  fireDoc(type: string, e: unknown): void;
}

function runPrefs(opts: {
  path: string;
  search?: string;
  /** Written into the VISIT shelf before the script runs. */
  stored?: Record<string, string>;
  /** Written into the DEVICE shelf before the script runs, which is where a
      pre-v0.79.0 browser is still carrying a language. */
  device?: Record<string, string>;
}): Run {
  const store: Record<string, string> = { ...(opts.stored || {}) };
  const device: Record<string, string> = { ...(opts.device || {}) };
  const replaced: string[] = [];
  const events: { type: string; detail: unknown }[] = [];

  const body = makeEl("body");
  body.appendChild(header());
  const documentElement = makeEl("html");
  documentElement.dataset = {};

  const doc: El = {
    documentElement,
    body,
    createElement: (t: string) => makeEl(t),
    createTextNode: (t: string) => ({ nodeType: 3, textContent: t, parentNode: null, childNodes: [] }),
    getElementById: (id: string) => descendants(body).find((n: El) => n.id === id) || null,
    querySelector: (sel: string) => query(body, sel)[0] || null,
    querySelectorAll: (sel: string) => query(body, sel),
    /* Recorded rather than swallowed, since v0.74.0: the Display collapse
       listens on the document for Escape and for a click outside itself, and a
       stub that dropped them would have tested a panel nothing can close. */
    listeners: {} as Record<string, ((e: unknown) => void)[]>,
    addEventListener(t: string, fn: (e: unknown) => void) {
      (doc.listeners[t] = doc.listeners[t] || []).push(fn);
    },
    fire(t: string, e: unknown) { for (const fn of doc.listeners[t] || []) fn(e); },
    activeElement: null as El
  };

  class Ev {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init ? init.detail : undefined;
    }
  }

  const win: El = {
    setTimeout: (fn: () => void) => { fn(); return 0; },
    addEventListener: () => undefined,
    dispatchEvent: (e: { type: string; detail: unknown }) => { events.push(e); return true; },
    scrollTo: () => undefined,
    scrollY: 0,
    innerHeight: 800
  };

  const shelf = (bag: Record<string, string>) => ({
    getItem: (k: string) => (k in bag ? bag[k]! : null),
    setItem: (k: string, v: string) => { bag[k] = String(v); },
    removeItem: (k: string) => { delete bag[k]; }
  });
  const storage = shelf(device);
  const sessionStorage = shelf(store);
  const history = {
    replaceState: (_state: unknown, _title: string, url: string) => { replaced.push(url); }
  };
  const location = { pathname: opts.path, search: opts.search || "", hash: "" };

  // eslint-disable-next-line no-new-func
  const load = new Function(
    "window", "document", "location", "history", "localStorage", "sessionStorage",
    "navigator", "fetch", "CustomEvent",
    prefsSource
  );
  /* webdriver: true is the truth here. prefs.js skips its one visit POST for
     automation on purpose, and this IS automation. */
  load(win, doc, location, history, storage, sessionStorage, { webdriver: true }, () => undefined, Ev);

  return {
    store,
    device,
    replaced,
    events,
    doc,
    langInputs: () => query(body, "#langSeg input"),
    segItems: () => (doc.getElementById("langSeg") as El).childNodes,
    note: () => doc.getElementById("lang-elsewhere"),
    prefs: () => query(body, "div")[0],
    panel: () => doc.getElementById("displayPanel"),
    dispBtn: () => doc.getElementById("displayToggle"),
    sizeBtn: () => doc.getElementById("textSizeBtn"),
    live: () => doc.getElementById("heat-live"),
    fireDoc: (type: string, e: unknown) => doc.fire(type, e)
  };
}

/* --------------------------------------------------------------------------
   AND THE OTHER HALF OF THE BOOT. theme-init.js is the synchronous script in
   every page's <head>: it is what runs before the first pixel, so it is where
   the stale-key migration has to happen, and running it is the only way to
   prove the migration is unconditional rather than a read-then-write.
-------------------------------------------------------------------------- */
interface Boot {
  device: Record<string, string>;
  store: Record<string, string>;
  dataset: Record<string, string>;
}

function runThemeInit(opts: { device?: Record<string, string>; stored?: Record<string, string> }): Boot {
  const device: Record<string, string> = { ...(opts.device || {}) };
  const store: Record<string, string> = { ...(opts.stored || {}) };
  const shelf = (bag: Record<string, string>) => ({
    getItem: (k: string) => (k in bag ? bag[k]! : null),
    setItem: (k: string, v: string) => { bag[k] = String(v); },
    removeItem: (k: string) => { delete bag[k]; }
  });
  const documentElement: El = makeEl("html");
  documentElement.dataset = {} as Record<string, string>;
  const doc = { documentElement };
  const matchMedia = () => ({ matches: false, addEventListener: () => undefined });
  const win: El = {};
  // eslint-disable-next-line no-new-func
  const load = new Function(
    "window", "document", "localStorage", "sessionStorage", "matchMedia", themeInitSource
  );
  load(win, doc, shelf(device), shelf(store), matchMedia);
  return { device, store, dataset: documentElement.dataset as Record<string, string> };
}

/* --------------------------------------------------------------------------
   THE FIXTURE IS THE SHIPPED HEADER. If it stops being, every test below is
   about a control this site does not have.
-------------------------------------------------------------------------- */
describe("the language control fixture matches the shipped pages", () => {
  it("all eight pages ship exactly the EN and ES options, in that order", () => {
    for (const f of PAGES) {
      const html = readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8");
      const seg = html.slice(html.indexOf('id="langSeg"'), html.indexOf("</fieldset>", html.indexOf('id="langSeg"')));
      const values = [...seg.matchAll(/name="langpref" value="(\w+)"/g)].map((m) => m[1]);
      expect(values, f).toEqual(["en", "es"]);
    }
  });

  /* And the text size control is ONE button on all eight, carrying the step in
     force as visible text and the same accessible name this fixture uses. The
     three radios are asserted GONE by name, because "the new control is there"
     and "the old control is not" are two different claims and only the second
     one catches a half-finished migration. */
  it("all eight pages ship one cycling text size button and no radios", () => {
    for (const f of PAGES) {
      const html = readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8");
      expect((html.match(/id="textSizeBtn"/g) || []).length, f).toBe(1);
      expect(html, f).toContain(`aria-label="${SHIPPED_SIZE_NAME}"`);
      expect(html, f).not.toContain("textsizepref");
      expect(html, f).not.toContain('id="textSeg"');
      const btn = html.slice(html.indexOf('id="textSizeBtn"'), html.indexOf("</button>", html.indexOf('id="textSizeBtn"')));
      expect([...btn.matchAll(/data-step="(\d+)"/g)].map((m) => m[1]), f).toEqual(["100", "125", "150"]);
      /* The percentages are drawn for the eye only: the accessible name says
         the same thing in words, and a screen reader that read both would say
         every step out loud on a control that is on one of them. */
      expect((btn.match(/aria-hidden="true"/g) || []).length, f).toBe(4);
    }
  });
});

/* --------------------------------------------------------------------------
   NEVER A DEAD CHOICE.
-------------------------------------------------------------------------- */
describe("a page with no Spanish never offers Spanish", () => {
  const REFERENCE = ["/", "/governance", "/questions", "/evidence", "/register", "/crosswalk",
    "/changelog", "/revision"];

  it("the ES option is not rendered on any page without Spanish content", () => {
    for (const path of REFERENCE) {
      const run = runPrefs({ path });
      expect(run.langInputs().map((i: El) => i.value), path).toEqual(["en"]);
    }
  });

  /* A LINK IS NOT A DEAD CHOICE (v0.73.0). What stands where the ES radio
     stood is an ES-shaped link: the same globe mark, the same "ES", an arrow
     that says it goes somewhere, and a Spanish name for the whole control. It
     is asserted to be the SECOND ITEM OF THE SEGMENT rather than merely
     present on the page, because the thing it replaced was present on the page
     too, hanging under the control as a stray sentence. */
  it("an ES-shaped link stands where the option stood, inside the same control", () => {
    for (const path of REFERENCE) {
      const run = runPrefs({ path });
      const link = run.note();
      expect(link, path).not.toBeNull();
      expect(link!.tagName, path).toBe("A");
      expect(link!.parentNode.id, path).toBe("langSeg");
      expect(run.segItems().map((n: El) => n.tagName), path).toEqual(["LABEL", "A"]);
      expect(link!.href, path).toBe("/assessment?lang=es");
      expect(link!.getAttribute("lang"), path).toBe("es");
      expect(link!.getAttribute("aria-label"), path).toBe("ES, español: ir a la evaluación en español");
    }
  });

  it("it carries the same mark as the option it replaced, the word ES, and an arrow", () => {
    const link = runPrefs({ path: "/governance" }).note()!;
    const kinds = link.childNodes.map((n: El) => n.tagName);
    expect(kinds).toEqual(["SVG", "SPAN", "SPAN"]);
    expect(link.childNodes[0].className).toBe("picon");
    expect(link.childNodes[1].textContent).toBe("ES");
    expect(link.childNodes[2].textContent).toBe("\u2192");
    expect(link.childNodes[2].getAttribute("aria-hidden")).toBe("true");
  });

  it("English is what shows as chosen, and the stored preference is left alone", () => {
    const run = runPrefs({ path: "/governance", stored: { [LANG_KEY]: "es" } });
    expect(run.langInputs().map((i: El) => [i.value, i.checked])).toEqual([["en", true]]);
    // The reader has not unchosen Spanish by opening a reference page.
    expect(run.store[LANG_KEY]).toBe("es");
  });

  /* THE BUG THIS FILE WAS REWRITTEN FOR (v0.79.0). Until this release the ES
     link wrote the language preference as it was followed, so ONE CLICK ON A
     NAVIGATION LINK set a permanent language and every later visit to a clean
     /assessment came up in Spanish. The owner clicked it once and read the
     result as a broken site. A link says where it goes; only the destination
     decides what language it is read in. */
  it("clicking the ES link writes no language preference anywhere", () => {
    const run = runPrefs({ path: "/" });
    run.note()!.fire("click");
    expect(run.store[LANG_KEY], "the visit shelf").toBeUndefined();
    expect(run.device[LANG_KEY], "the device shelf").toBeUndefined();
    expect(Object.keys(run.store), "nothing at all was written for this click").toEqual([]);
    expect(Object.keys(run.device)).toEqual([]);
  });

  it("no click listener is attached to the pointer at all", () => {
    /* Asserted on the ELEMENT rather than on the source, so a handler added
       back under another name is caught too. */
    const link = runPrefs({ path: "/governance" }).note()!;
    expect(Object.keys(link.listeners)).toEqual([]);
  });

  /* A URL may only choose a language for the page that HAS that language.
     ?lang=es on the governance page used to write the preference from a page
     that cannot show one Spanish word. */
  it("?lang=es on a page with no Spanish changes nothing and is left alone", () => {
    for (const path of REFERENCE) {
      const run = runPrefs({ path, search: "?lang=es" });
      expect(run.store[LANG_KEY], path).toBeUndefined();
      expect(run.device[LANG_KEY], path).toBeUndefined();
      expect(run.doc.documentElement.dataset.lang, path).toBe("en");
      expect(run.replaced, path).toEqual([]);
    }
  });
});

/* --------------------------------------------------------------------------
   THE ASSESSMENT IS WHERE THE SPANISH IS.
-------------------------------------------------------------------------- */
describe("the assessment keeps the working switch", () => {
  for (const path of ["/assessment", "/assessment.html", "/assessment/"]) {
    it(`${path} offers both languages and draws no pointer`, () => {
      const run = runPrefs({ path, stored: { [LANG_KEY]: "es" } });
      expect(run.langInputs().map((i: El) => i.value)).toEqual(["en", "es"]);
      expect(run.note()).toBeNull();
      expect(run.segItems().map((n: El) => n.tagName)).toEqual(["LABEL", "LABEL"]);
    });
  }

  it("the language chosen in this visit is the one shown as chosen, before anything is drawn", () => {
    const run = runPrefs({ path: "/assessment", stored: { [LANG_KEY]: "es" } });
    expect(run.langInputs().map((i: El) => [i.value, i.checked])).toEqual([["en", false], ["es", true]]);
    expect(run.doc.documentElement.dataset.lang).toBe("es");
  });

  it("switching stores the language for the visit and announces the change", () => {
    const run = runPrefs({ path: "/assessment" });
    const es = run.langInputs()[1]!;
    es.value = "es";
    es.fire("change");
    expect(run.store[LANG_KEY], "the visit shelf").toBe("es");
    expect(run.device[LANG_KEY], "never the device shelf").toBeUndefined();
    expect(run.events.map((e) => e.type)).toEqual(["heat:langchange"]);
    expect(run.events[0]!.detail).toEqual({ lang: "es" });
  });

  /* A REAL CHOICE IS HONOURED FOR THE VISIT. Per-visit is not per-page-load:
     somebody who pressed ES and then reloaded, or walked to the results and
     back, is still reading Spanish. */
  it("within one visit, choosing ES and then reloading keeps Spanish", () => {
    const first = runPrefs({ path: "/assessment" });
    const es = first.langInputs()[1]!;
    es.value = "es";
    es.fire("change");
    const reload = runPrefs({ path: "/assessment", stored: first.store });
    expect(reload.doc.documentElement.dataset.lang).toBe("es");
    expect(reload.langInputs().map((i: El) => [i.value, i.checked])).toEqual([["en", false], ["es", true]]);
  });
});

/* --------------------------------------------------------------------------
   A LANGUAGE DOES NOT OUTLIVE THE VISIT (v0.79.0).

   GEAR is used on the shared computer in a housing help office. The next
   person at that keyboard must not inherit the last person's language, and
   the owner must not inherit a click he made days ago. So the language is on
   the VISIT shelf, and the key the old build wrote to the DEVICE is deleted on
   every load, unconditionally: a read-then-migrate would carry the stale "es"
   across and the same person would still land in Spanish.
-------------------------------------------------------------------------- */
describe("the language lasts one visit", () => {
  it("a stale device language does not put the assessment into Spanish", () => {
    const run = runPrefs({ path: "/assessment", device: { [LANG_KEY]: "es" } });
    expect(run.doc.documentElement.dataset.lang).toBe("en");
    expect(run.langInputs().map((i: El) => [i.value, i.checked])).toEqual([["en", true], ["es", false]]);
  });

  it("the boot script deletes the old device key, whatever it says", () => {
    for (const stale of ["es", "en", "klingon"]) {
      const boot = runThemeInit({ device: { [LANG_KEY]: stale, "heat.gaitherdyn:theme": "dark" } });
      expect(boot.device[LANG_KEY], stale).toBeUndefined();
      /* Deleted, not moved: the point is that this visit starts clean. */
      expect(boot.store[LANG_KEY], stale).toBeUndefined();
      expect(boot.dataset.lang, stale).toBe("en");
      /* And the display preferences it shares the shelf with are untouched. */
      expect(boot.device["heat.gaitherdyn:theme"], stale).toBe("dark");
      expect(boot.dataset.themePref, stale).toBe("dark");
    }
  });

  it("the boot script deletes the old Easy Read key too, and keeps the palette", () => {
    const boot = runThemeInit({
      device: { "heat.gaitherdyn:easyread": "on", "heat.gaitherdyn:vision": "colorblind" }
    });
    expect(boot.device["heat.gaitherdyn:easyread"]).toBeUndefined();
    expect(boot.device["heat.gaitherdyn:vision"]).toBe("colorblind");
    expect(boot.dataset.vision).toBe("colorblind");
  });

  it("the boot script reads the language from the visit shelf", () => {
    const boot = runThemeInit({ stored: { [LANG_KEY]: "es" } });
    expect(boot.dataset.lang).toBe("es");
    expect(boot.store[LANG_KEY]).toBe("es");
  });

  it("the display preferences stay on the device, where they belong", () => {
    const run = runPrefs({ path: "/" });
    const light = query(run.doc.body, "#themeSeg input").find((i: El) => i.value === "light");
    light!.fire("change");
    run.doc.getElementById("cbToggle")!.fire("click");
    expect(run.device["heat.gaitherdyn:theme"]).toBe("light");
    expect(run.device["heat.gaitherdyn:vision"]).toBe("colorblind");
    expect(run.store).toEqual({});
  });
});

/* --------------------------------------------------------------------------
   ?lang=es: A WAY OF ARRIVING, NOT SOMETHING TO LEAVE IN AN ADDRESS.
-------------------------------------------------------------------------- */
describe("the pointer carries the language and then gets out of the URL", () => {
  it("the language is applied before anything reads the preference", () => {
    const run = runPrefs({ path: "/assessment", search: "?lang=es", stored: { [LANG_KEY]: "en" } });
    expect(run.store[LANG_KEY], "the visit shelf").toBe("es");
    expect(run.device[LANG_KEY], "never the device shelf").toBeUndefined();
    expect(run.doc.documentElement.dataset.lang).toBe("es");
    expect(run.langInputs().map((i: El) => [i.value, i.checked])).toEqual([["en", false], ["es", true]]);
  });

  /* THE WHOLE POINT OF THE PARAMETER, and its whole limit. It is a way of
     arriving, honoured for this visit; the visit after it starts in English
     from the same clean address, because a new session inherits nothing. */
  it("a clean /assessment in a NEW visit is English again", () => {
    const arrived = runPrefs({ path: "/assessment", search: "?lang=es" });
    expect(arrived.doc.documentElement.dataset.lang).toBe("es");
    const sameVisit = runPrefs({ path: "/assessment", stored: arrived.store });
    expect(sameVisit.doc.documentElement.dataset.lang, "same visit").toBe("es");
    const newVisit = runPrefs({ path: "/assessment", device: arrived.device });
    expect(newVisit.doc.documentElement.dataset.lang, "new visit").toBe("en");
    expect(newVisit.langInputs().map((i: El) => [i.value, i.checked])).toEqual([["en", true], ["es", false]]);
  });

  it("the parameter is removed from the address, and only that parameter", () => {
    expect(runPrefs({ path: "/assessment", search: "?lang=es" }).replaced).toEqual(["/assessment"]);
    expect(runPrefs({ path: "/assessment", search: "?a=1&lang=es&b=2" }).replaced).toEqual(["/assessment?a=1&b=2"]);
  });

  it("no parameter, no rewrite and no change to what is stored", () => {
    const run = runPrefs({ path: "/assessment", stored: { [LANG_KEY]: "es" } });
    expect(run.replaced).toEqual([]);
    expect(run.store[LANG_KEY]).toBe("es");
  });

  it("a language it does not know is not stored and not applied", () => {
    const run = runPrefs({ path: "/assessment", search: "?lang=fr" });
    expect(run.replaced).toEqual([]);
    expect(run.store[LANG_KEY]).toBeUndefined();
    expect(run.device[LANG_KEY]).toBeUndefined();
    expect(run.doc.documentElement.dataset.lang).toBe("en");
  });

  it("a corrupted stored preference falls back to English rather than blanking", () => {
    const run = runPrefs({ path: "/assessment", stored: { [LANG_KEY]: "klingon" } });
    expect(run.doc.documentElement.dataset.lang).toBe("en");
    expect(run.langInputs().map((i: El) => [i.value, i.checked])).toEqual([["en", true], ["es", false]]);
  });
});

/* --------------------------------------------------------------------------
   THE DISPLAY COLLAPSE (v0.74.0).

   Below 700px the three theme radios and the colour-vision toggle move behind
   one button, and the language control stays in the row. The MOVE, and the
   opening and closing, are decisions this script takes at runtime, for the
   same reason the language decision is taken here: the header markup is
   compared byte for byte across all eight pages, so nothing about this may
   live in the markup. What a regular expression over the source cannot answer
   is whether the right controls ended up in the panel and whether the panel
   can be closed again, so prefs.js is run and asked.

   assurance/a11y-semantics.mjs does the same walk in a real browser at 390px,
   where it can also measure what CSS does and where focus goes. This half runs
   on every commit with no browser download.
-------------------------------------------------------------------------- */
describe("the Display collapse", () => {
  it("moves the theme control and the colour-vision toggle into one panel", () => {
    const run = runPrefs({ path: "/" });
    const panel = run.panel();
    expect(panel).not.toBeNull();
    const inPanel = (id: string) =>
      descendants(panel!).some((n: El) => n.id === id);
    expect(inPanel("themeSeg"), "theme radios").toBe(true);
    expect(inPanel("cbToggle"), "colour-vision toggle").toBe(true);
    /* Language is NOT a display preference in the sense the other four are: it
       changes what the page says, and a Spanish reader should not have to find
       it behind a word written in English. */
    expect(inPanel("langSeg"), "the language control stayed in the row").toBe(false);
  });

  it("the button says what it controls and starts closed", () => {
    const run = runPrefs({ path: "/" });
    const btn = run.dispBtn();
    expect(btn).not.toBeNull();
    expect(btn!.tagName).toBe("BUTTON");
    expect(btn!.type).toBe("button");
    expect(btn!.getAttribute("aria-expanded")).toBe("false");
    expect(btn!.getAttribute("aria-controls")).toBe("displayPanel");
    expect(run.panel()!.className).not.toContain("disppanel--open");
  });

  it("the button stands where the controls stood, immediately before its panel", () => {
    const run = runPrefs({ path: "/" });
    const kids = run.prefs().childNodes.map((n: El) => n.id || n.tagName);
    expect(kids.indexOf("displayToggle")).toBeGreaterThan(-1);
    expect(kids.indexOf("displayPanel")).toBe(kids.indexOf("displayToggle") + 1);
  });

  it("pressing it opens and pressing it again closes", () => {
    const run = runPrefs({ path: "/" });
    const btn = run.dispBtn()!;
    btn.fire("click");
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(run.panel()!.className).toContain("disppanel--open");
    btn.fire("click");
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(run.panel()!.className).not.toContain("disppanel--open");
  });

  it("Escape closes it", () => {
    const run = runPrefs({ path: "/" });
    const btn = run.dispBtn()!;
    btn.fire("click");
    run.fireDoc("keydown", { key: "Escape" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(run.panel()!.className).not.toContain("disppanel--open");
  });

  it("a key that is not Escape leaves it alone", () => {
    const run = runPrefs({ path: "/" });
    const btn = run.dispBtn()!;
    btn.fire("click");
    run.fireDoc("keydown", { key: "a" });
    expect(btn.getAttribute("aria-expanded")).toBe("true");
  });

  it("a click somewhere else closes it, and a click inside does not", () => {
    const run = runPrefs({ path: "/" });
    const btn = run.dispBtn()!;
    btn.fire("click");
    run.fireDoc("click", { target: run.panel() });
    expect(btn.getAttribute("aria-expanded"), "a click inside the panel").toBe("true");
    run.fireDoc("click", { target: run.doc.body });
    expect(btn.getAttribute("aria-expanded"), "a click outside it").toBe("false");
  });

  it("the four controls keep the listeners they had: they are moved, not rebuilt", () => {
    /* The panel holds the SAME elements, so choosing Light inside it still
       writes the preference. A rebuild would have produced a control that
       looks right and does nothing, which is the failure this file exists
       for in its other half. */
    const run = runPrefs({ path: "/" });
    run.dispBtn()!.fire("click");
    const light = query(run.doc.body, "#themeSeg input").find((i: El) => i.value === "light");
    expect(light).toBeDefined();
    light!.fire("change");
    expect(run.device["heat.gaitherdyn:theme"]).toBe("light");
  });
});

/* --------------------------------------------------------------------------
   THE TEXT SIZE BUTTON (v0.82.0).

   Owner, looking at three segments for a preference almost nobody changes:
   "can we combine into one button?" One button now cycles 100, 125 and 150
   percent. A cycling control is the shape most likely to be built as a mystery
   box, so what is asserted here is the whole contract: the step it starts on,
   the order it goes in, the value it writes, the shelf it writes to, the name
   it reports at each step, and the sentence it says out loud.

   assurance/a11y-semantics.mjs presses the real button in a real browser and
   measures the things only a browser can answer: the focus ring, the 44px
   target, Enter and Space, and whether the ROOT font-size actually moved. The
   two are meant to overlap.
-------------------------------------------------------------------------- */
describe("the text size button", () => {
  const nameAt = (step: string, next: string) =>
    `Text size: ${step} percent. Activate for ${next} percent. Three steps: 100, 125, 150, then back to 100.`;

  it("starts on the stored step and says so in its accessible name", () => {
    const cases: [string, string][] = [["100", "125"], ["125", "150"], ["150", "100"]];
    for (const [stored, next] of cases) {
      const run = runPrefs({ path: "/", device: { [SIZE_KEY]: stored } });
      expect(run.doc.documentElement.dataset.textsize, stored).toBe(stored);
      expect(run.sizeBtn()!.getAttribute("aria-label"), stored).toBe(nameAt(stored, next));
    }
  });

  it("is not a toggle: no aria-pressed, no aria-checked, and it stays a button", () => {
    const btn = runPrefs({ path: "/" }).sizeBtn()!;
    expect(btn.tagName).toBe("BUTTON");
    expect(btn.type).toBe("button");
    expect(btn.getAttribute("aria-pressed")).toBeNull();
    expect(btn.getAttribute("aria-checked")).toBeNull();
    expect(btn.getAttribute("role")).toBeNull();
  });

  it("cycles 100, 125, 150 and back to 100, and every step is at most two presses away", () => {
    const run = runPrefs({ path: "/" });
    const btn = run.sizeBtn()!;
    const seen: string[] = [String(run.doc.documentElement.dataset.textsize)];
    for (let i = 0; i < 4; i++) {
      btn.fire("click");
      seen.push(String(run.doc.documentElement.dataset.textsize));
    }
    expect(seen).toEqual(["100", "125", "150", "100", "125"]);
  });

  it("the name follows the value, at every step", () => {
    const run = runPrefs({ path: "/" });
    const btn = run.sizeBtn()!;
    btn.fire("click");
    expect(btn.getAttribute("aria-label")).toBe(nameAt("125", "150"));
    btn.fire("click");
    expect(btn.getAttribute("aria-label")).toBe(nameAt("150", "100"));
    btn.fire("click");
    expect(btn.getAttribute("aria-label")).toBe(nameAt("100", "125"));
  });

  it("says the new size and the next one out loud, in the one live region", () => {
    const run = runPrefs({ path: "/" });
    run.sizeBtn()!.fire("click");
    expect(run.live()!.textContent).toBe("Text size 125 percent. Press again for 150 percent.");
    run.sizeBtn()!.fire("click");
    expect(run.live()!.textContent).toBe("Text size 150 percent. Press again for 100 percent.");
    run.sizeBtn()!.fire("click");
    expect(run.live()!.textContent).toBe("Text size 100 percent. Press again for 125 percent.");
  });

  it("the step stays on the DEVICE shelf, never on the visit shelf", () => {
    const run = runPrefs({ path: "/" });
    run.sizeBtn()!.fire("click");
    expect(run.device[SIZE_KEY]).toBe("125");
    expect(run.store[SIZE_KEY]).toBeUndefined();
    expect(run.store).toEqual({});
  });

  /* A store this build cannot read is not a reason to draw a size this build
     does not have. theme-init.js takes the same fallback pre-paint. */
  it("a stored step this build does not have falls back to 100", () => {
    for (const junk of ["300", "", "onehundred"]) {
      const run = runPrefs({ path: "/", device: { [SIZE_KEY]: junk } });
      expect(run.doc.documentElement.dataset.textsize, junk).toBe("100");
      expect(run.sizeBtn()!.getAttribute("aria-label"), junk).toBe(nameAt("100", "125"));
      run.sizeBtn()!.fire("click");
      expect(run.device[SIZE_KEY], junk).toBe("125");
    }
  });

  it("it joins the theme control and the eye toggle behind the Display button", () => {
    const run = runPrefs({ path: "/" });
    const panel = run.panel()!;
    expect(descendants(panel).some((n: El) => n.id === "textSizeBtn")).toBe(true);
    /* Moved, not rebuilt: the button in the panel is the button with the
       listener, so it still cycles from inside it. */
    run.dispBtn()!.fire("click");
    run.sizeBtn()!.fire("click");
    expect(run.device[SIZE_KEY]).toBe("125");
    expect(run.doc.documentElement.dataset.textsize).toBe("125");
  });
});
