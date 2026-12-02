/* ---------------------------------------------------------------------------
   THE ICON SPRITE: ONE SET, ONE DEFINITION, ONE TABLE.

   Every mark HEAT drew before v0.77.0 was written out where it was used. That
   worked while there were two kinds (the section mark on an h1/h2, and the
   chrome mark on a nav slot) and it stops working the moment the same meaning
   has to appear in four places: the chronic homelessness calendar is on the
   landing card, in the landing sample, on the questions page group and on the
   result page drawer, and four copies of a path is four chances for one of
   them to drift into a different shape for the same thing.

   So the new marks live here, once, as <symbol>s, and every page carries the
   same sprite injected by tools/build-sprite.mjs between its markers. A page
   uses one with eleven bytes of markup:

       <svg class="uicon" aria-hidden="true"><use href="#i-out-chronic"/></svg>

   THE RULES, all four held by tools/coherence-check.mjs check 13:
     1. Every symbol here has a row in the icon table in docs/DESIGN_SYSTEM.md.
     2. Every .uicon on a page names a symbol that exists here.
     3. Every .uicon sits in one of the allowed SLOTS below. Icons are a
        vocabulary, not decoration, and an allowlist is the only thing that has
        ever stopped decoration on this repo.
     4. The six OUTPUT marks are byte-identical to the same output's mark in
        apps/web/src/app.ts (SECT_ICONS) and in tools/build-questions.mjs
        (MARKS), so one determination is one shape everywhere it appears.

   And two rules held by review, written here because they are the reason the
   set is small: a mark NEVER carries meaning on its own (WCAG 1.1.1 / 1.4.1,
   so the words are always beside it), and no mark is ever drawn in a
   traffic-light colour. Status colour is a separate contract and it belongs to
   the status colors (docs/DESIGN_SYSTEM.md), not to a glyph in a list.
--------------------------------------------------------------------------- */

/* The six OUTPUT marks. Path data copied FROM the engines' own SECT_ICONS,
   which is what check 13 compares against; change it there and here together
   or the build fails. */
export const OUTPUT_ICONS = {
  "out-immediate": '<path d="M7 18v-6a5 5 0 0 1 10 0v6"/><rect x="4" y="18" width="16" height="3" rx="1"/><path d="M12 2v2M4.9 4.9l1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  "out-category": '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  "out-chronic": '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  "out-docs": '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 11h6M9 15h6"/>',
  "out-support": '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  "out-options": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
};

/* The ten PRINCIPLE marks, in the order docs/PRINCIPLES.md lists them. Four of
   them deliberately reuse a shape the site already uses for the same idea (the
   scale of the boundary section, the shield-and-heart of the safety group, the
   speech bubble of the plain-words label, the door of the quick exit), because
   a second shape for one idea is the drift this file exists to stop. */
export const PRINCIPLE_ICONS = {
  /* The prohibition circle, and nothing inside it. A bar chart with a strike
     through it was the first draft and it is a scribble at 17px, which is the
     only size it is ever drawn at; the words "Placement, not a score" are
     beside it in every use, so the mark has to carry "no" and nothing more. */
  "pr-noscore": '<circle cx="12" cy="12" r="9"/><path d="M5.6 18.4 18.4 5.6"/>',
  "pr-person": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="2.5"/><path d="M7.6 18.1c.5-2.1 2.2-3.3 4.4-3.3s3.9 1.2 4.4 3.3"/>',
  "pr-safety": '<path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="M9.2 12.2c0-1.5 1.2-2.6 2.8-1.4 1.6-1.2 2.8-.1 2.8 1.4 0 1.6-2.8 3.4-2.8 3.4s-2.8-1.8-2.8-3.4z"/>',
  "pr-explain": '<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  "pr-doubt": '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.9.8c0 1.7-2.5 2.3-2.5 2.3"/><path d="M12 16.4h.01"/>',
  "pr-door": '<path d="M14.5 20.5H6a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 6 3.5h8.5"/><path d="M17 8.5 20.5 12 17 15.5M10 12h10.5"/>',
  "pr-community": '<path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/>',
  "pr-hud": '<rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/>',
  "pr-plain": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M7.5 8.4h9M7.5 12.2h5.5"/>',
  "pr-private": '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M9.6 12.4v-1.6a2.4 2.4 0 0 1 4.8 0v1.6"/><rect x="8.6" y="12.4" width="6.8" height="5" rx="1"/>'
};

/* The four STATE marks. Each one labels a row whose words already say the same
   thing; none of them is ever the only carrier of its meaning. */
export const STATE_ICONS = {
  "st-beta": '<path d="M9.5 3v6.4L4.9 18a1.6 1.6 0 0 0 1.4 2.4h11.4a1.6 1.6 0 0 0 1.4-2.4L14.5 9.4V3"/><path d="M8 3h8M7.4 14.2h9.2"/>',
  "st-offered": '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.6 2.6 5.4-5.6"/>',
  "st-not-offered": '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  "st-record": '<path d="M13.2 3H7a1.6 1.6 0 0 0-1.6 1.6v14.8A1.6 1.6 0 0 0 7 21h10a1.6 1.6 0 0 0 1.6-1.6V8.4z"/><path d="M13.2 3v5.4h5.4"/><path d="m9 14.6 2 2 4-4"/>'
};

/* THE TWO ANSWER MARKS (v0.80.0). Owner: "Can we differentiate things like
   Yes No with more than just letters? icon for checkmark or 'x'? Color? I
   don't want to do this willy nilly, but best practice and readability."

   A CHECK AND A BAR, NEVER A CHECK AND AN X. HEAT's sixth principle is
   "Nothing you say can screen you out", and an X beside a person's own answer
   is a mark that says they failed a question that cannot be failed. The bar is
   the "no" a form uses when nothing has gone wrong. Both are drawn in the same
   neutral ink at the same weight, so neither reads as the right answer, and
   both sit beside a text label that never leaves the screen, which is the
   condition under which the survey literature finds no shift in what people
   answer (docs/VISUAL_ENCODING_RESEARCH.md section 1).

   They are drawn ONLY where an item's options are exactly yes and no. An item
   with a third option is not a yes/no question and gets no marks at all,
   because half a set of marks is a hint about which two answers matter. */
export const ANSWER_ICONS = {
  "ans-yes": '<path d="m4.5 12.5 5 5 10-11"/>',
  "ans-no": '<path d="M5 12h14"/>'
};

/* THE SEVEN INTERVENTION MARKS (v0.80.0). Intervention types are nominal, so
   the owner's request to tell them apart at a glance is a fair one, and they
   are told apart BY SHAPE rather than by hue. Four is the published maximum
   for a categorical colour palette (UK Analysis Function), distinctness
   degrades past it, and seven colour-blind-safe hues that also avoid the four
   status families HEAT already owns do not exist. Shape is the other
   categorical channel, and it is the one Okabe and Ito name second after
   colour. The full name is always beside the mark; the mark never travels
   alone. */
export const INTERVENTION_ICONS = {
  "iv-psh": '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.6V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.6"/><path d="M9.4 21v-5.2a2.6 2.6 0 0 1 5.2 0V21"/>',
  "iv-rrh": '<path d="M2.5 11 10 4.6 17.5 11"/><path d="M4.3 10.2V19a1 1 0 0 0 1 1h9.4a1 1 0 0 0 1-1v-8.8"/><path d="M18 16.5h4M20.2 14.3 22.4 16.5 20.2 18.7"/>',
  "iv-th": '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.6V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.6"/><path d="M8.5 15.2h7M13.2 12.9l2.3 2.3-2.3 2.3"/>',
  "iv-shelter": '<path d="M2.6 12.4 12 4.2l9.4 8.2"/><path d="M5.2 11.3V19a1 1 0 0 0 1 1h11.6a1 1 0 0 0 1-1v-7.7"/><path d="M12 20v-4.6"/>',
  "iv-safehaven": '<path d="M12 21.5s7.5-3.4 7.5-9.4V5.6L12 2.8 4.5 5.6v6.5c0 6 7.5 9.4 7.5 9.4z"/><path d="M8.8 11.6h6.4M12 8.4v6.4"/>',
  "iv-prevention": '<path d="M4 20.5V6.2A1.6 1.6 0 0 1 5.6 4.6h12.8A1.6 1.6 0 0 1 20 6.2v14.3"/><path d="M4 20.5h16"/><path d="M9 12.6h6M9 16.2h6"/><path d="M9.6 4.6V2.5M14.4 4.6V2.5"/>',
  "iv-outreach": '<path d="M12 21c4.2-4.6 6.3-7.9 6.3-10.6a6.3 6.3 0 0 0-12.6 0C5.7 13.1 7.8 16.4 12 21z"/><circle cx="12" cy="10.2" r="2.4"/>'
};

/* THE TEXT SIZE MARK (v0.81.1). Owner: "use a better icon for the font instead
   of just the letter A."

   The text size control drew a bare wire A on each of the three radio options
   it had then, at three different pixel heights. Two things were wrong with that. A single
   letterform is not a mark, it is a letter sitting in a row of drawings, and
   at 11px the smallest copy rendered its 2-unit stroke at about 0.9px while
   the largest rendered the same stroke at 1.25px, so the one family rule the
   icon set has (a 24-unit box at a uniform stroke weight) was being broken
   three times in one control to say something the percentages beside it
   already said in words.

   The replacement is the international convention for this control, a large
   letterform beside a small one, drawn as wire in the same box at the same
   weight as the globe, the sun and the moon it sits next to. The small letter
   is a lowercase a rather than a second A: two triangles at 15px merge into
   one grey smudge, and a round bowl beside a triangle is still two shapes when
   the control is 15 pixels tall, which is the only size it is ever drawn at.

   ONE MARK, NOT THREE SIZES. Scaling this mark to 11 / 13 / 15px is the
   self-demonstrating version and it costs the stroke weight, which is the
   constraint the icon rule names first. The percentage carries the difference,
   it carries it in words, and the words are what the accessible name announces.

   It went into the sprite when it was drawn 24 times on the served site (three
   radio options on eight pages) and the sprite is the answer to that
   arithmetic. Since v0.82.0 the control is ONE cycling button, so the mark is
   drawn eight times, and it stays here: a mark with one definition is the
   reason nothing drifted when the control around it changed shape twice. It is
   the one mark here that a .picon references rather than a .uicon; see
   docs/DESIGN_SYSTEM.md section 4b. */
export const CHROME_ICONS = {
  "ui-textsize": '<path d="M2.4 20 7 3.8 11.6 20"/><path d="M4.1 14.6h5.8"/><circle cx="17.6" cy="16.2" r="3.6"/><path d="M21.2 12.6v7.4"/>'
};

/* THE FRONT DOOR AND THE ADOPTION PAGE (v0.104.0). Owner: "many small outline
   icons", and a home page that works as a start point with a row of doors.
   Each mark below names ONE idea and is drawn wherever that idea is, with its
   words beside it every time:
     door-*   who a reader is, on the home page's four doors
     way-*    one way to use GEAR, on the adoption page's cards and table rows
     row-*    one kind of fact about a way (who it fits, what it takes, what
              can change, what stays the same, what it costs), on the cards'
              rows and the comparison table's column heads alike
     kit-*    one item in the adoption kit
     rule-*   one rule for reusing GEAR's name and words
     release  a released version of GEAR, with its notes and its download
   A mark that already meant the same thing is reused rather than redrawn:
   "never turn the results into a score" is pr-noscore, and "a changed copy
   says so" is row-change. */
export const ADOPT_ICONS = {
  "door-help": '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.6V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.6"/><path d="M12 17.6s-3.3-1.9-3.3-4a1.65 1.65 0 0 1 3.3-.5 1.65 1.65 0 0 1 3.3.5c0 2.1-3.3 4-3.3 4z"/>',
  "door-assessor": '<rect x="5" y="4" width="14" height="17.5" rx="2"/><path d="M9.2 4V2.6h5.6V4"/><circle cx="12" cy="10.6" r="2.6"/><path d="M7.8 18c.6-2.1 2.2-3.2 4.2-3.2s3.6 1.1 4.2 3.2"/>',
  "door-coc": '<circle cx="12" cy="7" r="3"/><circle cx="4.8" cy="10" r="2.2"/><circle cx="19.2" cy="10" r="2.2"/><path d="M6.6 20.5c0-3.3 2.4-5.4 5.4-5.4s5.4 2.1 5.4 5.4"/><path d="M1.5 19.5c0-2.5 1.5-4.1 3.6-4.1M22.5 19.5c0-2.5-1.5-4.1-3.6-4.1"/>',
  "door-build": '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.6 4.2l-3.2 15.6"/>',
  "way-online": '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M2.5 8.6h19"/><path d="M5.8 6.3h.01M8.4 6.3h.01"/><path d="m10.2 13.2 2.6 2.6-2.6 2.6"/>',
  "way-host": '<path d="M7 18.5a4.5 4.5 0 0 1-.7-8.9 6 6 0 0 1 11.6 1.4 3.8 3.8 0 0 1-.4 7.5"/><path d="M12 12v9M9 15l3-3 3 3"/>',
  "way-setup": '<path d="M4 6h9.5M18.5 6H20M4 12h3.5M12.5 12H20M4 18h11.5"/><circle cx="16" cy="6" r="2.4"/><circle cx="10" cy="12" r="2.4"/><circle cx="18" cy="18" r="2.4"/>',
  "row-way": '<path d="M12 3v18"/><path d="M12 5.5h6.5l2.3 2.5-2.3 2.5H12M12 12.5H5.5L3.2 15l2.3 2.5H12"/>',
  "row-fits": '<circle cx="9" cy="8" r="3.6"/><path d="M2.5 20.5c0-3.7 2.9-6.2 6.5-6.2s6.5 2.5 6.5 6.2"/><path d="m16 11 2 2 4-4"/>',
  "row-takes": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  "row-change": '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/><path d="m14.5 5.5 3 3"/>',
  "row-fixed": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  "row-cost": '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.6" cy="7.6" r="1.6"/>',
  "kit-checklist": '<rect x="3" y="4" width="6.5" height="6.5" rx="1"/><path d="m4.6 7.3 1.2 1.2 2.2-2.2"/><path d="M12.5 7.3H21"/><rect x="3" y="13.5" width="6.5" height="6.5" rx="1"/><path d="M12.5 16.8H21"/>',
  "kit-template": '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 13h1.5M12.5 13h3M8.5 17h1.5M12.5 17h3"/>',
  "kit-training": '<path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.3V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.7"/><path d="M22 9.5V15"/>',
  "kit-hmis": '<ellipse cx="12" cy="5.5" rx="8" ry="2.6"/><path d="M4 5.5v13c0 1.4 3.6 2.6 8 2.6s8-1.2 8-2.6v-13"/><path d="M4 12c0 1.4 3.6 2.6 8 2.6s8-1.2 8-2.6"/>',
  "kit-print": '<path d="M6.5 9V3h11v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6.5 14h11v7h-11z"/>',
  "kit-use": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  "kit-caution": '<path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17h.01"/>',
  "rule-free": '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.7-1.6"/>',
  "rule-credit": '<path d="M3.5 18c2.8 0 4.5-2 4.5-5V6.5H3.5V12H8"/><path d="M14.5 18c2.8 0 4.5-2 4.5-5V6.5h-4.5V12H19"/>',
  "release": '<path d="m12 2.5 8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5z"/><path d="m3.5 7.25 8.5 4.75 8.5-4.75M12 12v9.5"/>'
};

/* THE ABOUT PAGE (v0.105.0, D-178). Five marks for the rows of /about that no
   existing mark already meant. Everything else on that page reuses a mark that
   names the same idea (the principles' own marks, kit-hmis for HMIS, release
   for the version history, the reuse rules' marks for the licenses).
     ab-check     check GEAR's work: a published reference page
     ab-send      something this site sends, and what is in it
     ab-language  language access
     ab-access    accessibility
     ab-maker     who makes GEAR
     ab-about     the About page itself, where another page points at it */
export const ABOUT_ICONS = {
  "ab-check": '<circle cx="11" cy="11" r="6.5"/><path d="m20.5 20.5-4.9-4.9"/><path d="m8.4 11 1.8 1.8 3.4-3.4"/>',
  "ab-send": '<path d="M21.5 2.5 11 13"/><path d="m21.5 2.5-6.6 19-3.9-8.5-8.5-3.9z"/>',
  "ab-language": '<circle cx="12" cy="12" r="9"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6"/><path d="M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/>',
  "ab-access": '<circle cx="12" cy="4.6" r="1.9"/><path d="M4.5 8.6 12 10l7.5-1.4"/><path d="M12 10v4.6l-3.4 6.4M12 14.6l3.4 6.4"/>',
  "ab-about": '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/>',
  "ab-maker": '<path d="M12 20.5s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 8 2.3c0 5.6-8 10.2-8 10.2z"/>'
};

export const ICONS = { ...OUTPUT_ICONS, ...PRINCIPLE_ICONS, ...STATE_ICONS, ...ANSWER_ICONS, ...INTERVENTION_ICONS, ...CHROME_ICONS, ...ADOPT_ICONS, ...ABOUT_ICONS };

/* WHERE A .uicon MAY APPEAR. The value is the class (or tag, for a bare one)
   of the element that holds it, and check 13 refuses a .uicon anywhere else.
   Adding a slot is a decision: make it here and in docs/DESIGN_SYSTEM.md. */
export const SLOTS = {
  badge: "the beta badge, on every page",
  pri: "one principle in the principles list",
  srow__k: "one determination in a sample result card",
  cardh: "a card heading on a result page (the landing page's row of four output cards until v0.78.0)",
  cset: "one community setting that is offered or not offered",
  recnote: "an answer that came from the record and is waiting to be confirmed",
  catline: "the HUD homeless definition category named on a result (v0.80.0)",
  ivrow: "one intervention type in the options-to-discuss list (v0.80.0)",
  ansg: "the neutral yes / no mark beside a person's own answer, which carries the class on the mark itself (v0.80.0)",
  chip: "a determination pill whose colour says which kind, or says nothing: the mark names WHICH output and replaces the pill's generic dot, so one pill never carries two glyphs (v0.81.0)",
  dval: "a value the person gave rather than a determination HEAT reached, where the value was a yes or a no (v0.81.0)",
  door__t: "the title of one of the home page's four doors, which names who the door is for (v0.104.0)",
  way__t: "the title of one way to use GEAR on the adoption page (v0.104.0)",
  irow: "one labelled row in a list on the adoption page (a fact about a way, an item in the kit, a reuse rule, the version line; v0.104.0) or on the About page (a reference page, a thing that is sent, a right, a license, a part of the as-is notice; v0.105.0)",
  tabh: "a heading cell of the adoption page's comparison table, a column head or a row's way (v0.104.0)"
};

const symbol = (id, paths) =>
  `<symbol id="i-${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
  `stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</symbol>`;

/** The whole sprite, as one line. Injected between the markers on every page
    by tools/build-sprite.mjs, so it is byte-identical everywhere by
    construction rather than by anybody remembering. */
export const SPRITE =
  '<svg class="sprite" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
  Object.entries(ICONS).map(([id, paths]) => symbol(id, paths)).join("") +
  "</svg>";

export const SPRITE_START = "<!-- sprite:start -->";
export const SPRITE_END = "<!-- sprite:end -->";

/** One instance. Every .uicon on the site is written by this function or by a
    literal identical to what it returns. */
export const uicon = (id) => `<svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/** The regex that finds every instance on a page, for check 13. */
export const UICON_RE = /<svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-([a-z-]+)"\/><\/svg>/g;
