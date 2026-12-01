# GEAR Accessibility Status Report

> GEAR was named HEAT until 2026-11-30. This document is pinned to a version released under the old name; the name in its text has been updated, and nothing else in it moved.

**This is a status report, not a conformance claim.** It was called a
conformance report until 2026-09-04, and the name was doing work the evidence
could not. "Conformance report" is heard by a procurement officer as a finished
assessment, and what is in this document is a thorough machine assessment plus
careful reading by the person who wrote the product. That is a real thing and it
is not the same thing, so the name now says which one it is. Nothing in the
tables below changed with the name: every criterion, every mark and every remark
is exactly as it was.

**No person who uses a screen reader has tested GEAR.** Not once, not for five
minutes, not informally. Every "Supports" below that rests on assistive
technology rests on the accessibility tree as a browser exposes it, which can
tell you that something is announceable and can never tell you that the
announcement makes sense when heard. That gap is why this is a status report.
It closes when people who use NVDA, JAWS or VoiceOver every day sit down with
GEAR, which is recommended before any use with real households.

**What HAS been verified, so the sentence above is not read as "nothing".**
An automated rule engine (axe-core) with the WCAG and best-practice rule sets
over every page, every sample result and a complete assessment walk, in four
colour palettes: 86 scans, 0 violations. Every design token's contrast ratio
computed numerically in all four palettes: 156 ratios, 0 below threshold, which
since v0.80.0 includes the four categorical hues measured twice each, once at
the 4.5:1 ink line and once at the 3:1 glyph line. A
screen-reader SEMANTICS suite that drives the product and reads the
accessibility tree, the focus and the live regions after every state change, in
English and in Spanish, every rule of it watched to fail before it was trusted.
Keyboard-only operation of every screen. Reflow at 320 CSS pixels, text at 200%,
and the WCAG 1.4.12 text-spacing overrides. And the accessibility tree of every
page and every screen read by hand against what the screen shows, which is what
found most of the 23 defects fixed in v0.68.0. All of it runs on every change
and all of it can fail the build. Details in "How this was evaluated" below.

**What v0.80.0 added to that list, and what it found.** Every page rendered at
three text sizes at 390 and at 320 CSS pixels, failing on horizontal scroll and
on text grown outside its own box: 54 renders, and four real defects fixed (a
heading that would not break, a disclosure label that would not wrap, a category
line whose text could not shrink, and a fixed page reserve that stopped
reserving enough as the text grew). A greyscale pass that removes all colour and
requires every state to still name itself in words. A keyboard-only traversal of
all eight pages and the assessment: 70 consecutive Tab stops on the longest page
were all distinct and all in DOM order, every focused element on every page and
every result view showed a visible focus indicator with none missing, focus
cycles rather than trapping, and the new text-size control and every disclosure
are reachable and operable (arrow keys change the size, Enter and Space open a
drawer and its label changes from Show to Hide). The screen-reader semantics
suite still passes all 110 of its checks in both languages. And a community build was scanned rather than assumed, over eighteen axe scans, which found the one element the public site never carries, the community identity band,
serving white on cyan at 3.27:1 inside a `role="note"` that is not a landmark. Both
were fixed and a test in the fast gate now keeps them fixed. **None of that is a
person using a screen reader.** That is still open and is still the thing this document cannot substitute for.

**Based on VPAT&reg; Version 2.5 (WCAG edition).** VPAT is a registered service
mark of the Information Technology Industry Council (ITI). This document uses
the ITI template's structure and terminology; it is a self-assessment and is not
a certification by ITI or by anyone else. The structure is kept because it is
the structure a reviewer knows how to read, criterion by criterion; the name of
the document is not.



| | |
|---|---|
| **Name of product** | GEAR (Gaither Entry Assessment Record), reference implementation of the GEAR Standard |
| **Version** | Site v0.81.0 (Pilot Candidate 1), instrument 0.36.0-pilot |
| **Report date** | 2026-09-03. Renamed to a status report, with no change to any mark or remark, on 2026-09-04. Revised 2026-09-08 for v0.80.0: the categorical colour contract, the site text-size control, the one disclosure pattern and the footer navigation, with the new gates that hold each of them. Revised again 2026-09-08 for v0.81.0: the pill rule (a pill is a determination or a record state, and a value the person gave is drawn plainly), the categorical hue reaching the record card rather than only a collapsed drawer, and the neutral yes / no pair reaching every displayed answer. No mark or remark below changed; the evidence under 1.4.1 grew. |
| **Product description** | A web application. A person, or a worker with them, answers a set of questions about their housing situation; GEAR returns a plain-language explanation of what the answers mean under HUD's definitions, an action plan, and a record a worker can print. It is deterministic, it produces no score and no ranking, and it makes no decision about who receives housing. Answers are held in browser memory only: nothing is saved and nothing is transmitted. The public site also carries the instrument in full, an evidence register, a governance statement, a HUD alignment crosswalk, a public comment register and a changelog. |
| **Contact** | None is promised. Where a site connects a feedback service, the feedback control on every page needs no account and asks for no name; with none connected there is no control. No reply and no fix is promised (GEAR is offered as is, v0.101.1); an accommodation during an assessment is the administering community's to provide. |
| **Notes** | GEAR is a beta with a placeholder instrument and has been adopted by no community. Every page says so. This report describes accessibility only, and says nothing about whether the instrument is valid. It is a status report: see the three paragraphs at the head of this document for what that means and what has and has not been tested. |
| **Evaluation methods used** | See "How this was evaluated" below. In summary: automated rule engine (axe-core 4.x) over every page, every sample result and a complete assessment walk in four colour palettes with the WCAG and best-practice rule sets enabled; a numeric contrast pass over every design token in every palette; a screen-reader semantics suite that reads the accessibility tree, the focus and the live regions after every state change, in English and in Spanish; keyboard-only operation of every screen; measured reflow at 320 CSS pixels, text at 200%, and the WCAG 1.4.12 text-spacing overrides. **No testing with NVDA, JAWS or VoiceOver has been done by anyone.** Every criterion whose remark depends on that is marked accordingly. |

## Applicable standards and guidelines

| Standard / guideline | Included in report |
|---|---|
| Web Content Accessibility Guidelines 2.0, Level A | Yes |
| Web Content Accessibility Guidelines 2.0, Level AA | Yes |
| Web Content Accessibility Guidelines 2.1, Level A | Yes |
| Web Content Accessibility Guidelines 2.1, Level AA | Yes |
| Web Content Accessibility Guidelines 2.2, Level A and AA additions | Yes, as a supplementary table. GEAR's stated target is WCAG 2.1 AA, which is the version Section 508 adopts; the 2.2 additions are measured because they are cheap to measure and two of them found real defects. |
| Revised Section 508 standards, 36 CFR 1194 Appendices A, B and C | Yes, chapters 3, 5 and 6. Chapter 4 (hardware) is not applicable: GEAR is software only. |
| EN 301 549 | Not assessed. GEAR is a United States product and no European procurement is contemplated. |

## Terms

The terms are the ITI template's, used with their template meanings.

- **Supports.** The functionality of the product has at least one method that meets the criterion without known defects, or meets it with equivalent facilitation.
- **Partially Supports.** Some functionality of the product does not meet the criterion.
- **Does Not Support.** The majority of product functionality does not meet the criterion.
- **Not Applicable.** The criterion is not relevant to the product.

Two conventions are used throughout, and both exist to stop this document
claiming more than was measured.

1. Where a criterion is met and the only evidence is machine evidence, the
   remark says so. "Verified in the accessibility tree" is not the same claim as
   "verified by a person using a screen reader," and GEAR has only the first.
2. **Partially Supports** is used wherever a known gap exists, even a narrow
   one, rather than rounding up to Supports on the strength of everything else
   passing.

---

# Table 1: Success Criteria, Level A

| Criterion | Conformance level | Remarks and explanations |
|---|---|---|
| **1.1.1 Non-text Content** | Supports | Every icon in the product is an inline SVG carrying `aria-hidden="true"` and sits beside a real word: the determination chips, the section marks on the record, the navigation icons, the zone marks on the page written to the person. There are no content images: the only raster asset is the social preview card, which is a `meta` value and never rendered in the page. Decorative glyph characters (arrows, ticks, diamonds) are wrapped in `aria-hidden` elements; a build check fails on any that are not. |
| **1.2.1 Audio-only and Video-only (Prerecorded)** | Not Applicable | GEAR contains no audio and no video. |
| **1.2.2 Captions (Prerecorded)** | Not Applicable | As above. |
| **1.2.3 Audio Description or Media Alternative (Prerecorded)** | Not Applicable | As above. |
| **1.3.1 Info and Relationships** | Supports | Every question is a `fieldset` whose `legend` contains the question text as the screen's `h1`, so the question is announced with each answer choice. Every hint on a question screen (help text, the mode line, the "ask this privately" instruction on sensitive items, range hints) is named in the fieldset's `aria-describedby` by a sweep that runs after the screen is built; a build check fails if a question screen names no description. The review screen is a definition list with one term and one definition per row. Landmarks are `banner`, `navigation` (both named), `main` and `contentinfo`. Each page and each application screen has exactly one `h1` and skips no heading level; a build check asserts both on every page, every sample and every screen of a full walk. There are no data tables in the product. |
| **1.3.2 Meaningful Sequence** | Supports | Reading order follows DOM order on every screen; no CSS reorders content. Verified in the accessibility tree for all eight pages, the four sample results and every screen of a full assessment walk. |
| **1.3.3 Sensory Characteristics** | Supports | No instruction refers to shape, size, position or sound. References are by name ("the Leave quickly button", "the Change control beside each answer"). |
| **1.4.1 Use of Color** | Supports | No state is signalled by colour alone. Every determination chip carries a word and a shape; every status band carries a label; the colour-vision palette exists as a fourth theme and is scanned as one. **v0.80.0 added a categorical hue for the four HUD homeless-definition categories**, and it is proved rather than asserted: `assurance/visual-encoding.mjs` renders the result with all colour removed and fails the build unless every category still names itself with a mark, a number and HUD's own name for the paragraph. The four support-planning bands are deliberately NOT hued, because they are ordinal and a coloured rank is a ranking (`docs/DESIGN_SYSTEM.md` section 4c). A person's own yes/no answers carry a neutral check and bar, never a check and a red X, and since v0.81.0 they are drawn wherever an answer is READ BACK as well as where it is given. **v0.81.0 also separated the pill from the plain value**: a pill is GEAR's own determination or a state of the record, a value the person gave is plain text, and the four status families draw four different shapes so they stay apart with the colour removed (`tools/encoding-check.mjs` check 7, `docs/DESIGN_SYSTEM.md` section 4f). |
| **1.4.2 Audio Control** | Not Applicable | Nothing plays automatically; there is no audio. |
| **2.1.1 Keyboard** | Supports | Every screen, including the whole assessment, the review screen, both views of the result, the modal dialog and the glossary panels, is operable from the keyboard alone. One defect was found and fixed for this report: the glossary panel is appended to the end of the document so it can be positioned anywhere, which put its source link outside the tab order, and any focus move outside the panel closed it first, so the link was visible and unreachable. Tab from an open term now steps into the panel and back out. A build check asserts it. |
| **2.1.2 No Keyboard Trap** | Supports | The only focus containment is the modal feedback dialog, which is what the criterion permits: Escape closes it, the close and Cancel controls close it, the backdrop closes it, and focus returns to the control that opened it. Verified by pressing Tab forty times in each direction and asserting focus never leaves, on every build. |
| **2.1.4 Character Key Shortcuts** | Supports | There is one keyboard shortcut: pressing Escape twice within a second leaves the site for a neutral page and erases everything, which is the standard safety affordance for a product used by people leaving unsafe situations. Escape is not a letter, number, punctuation or symbol character, so the criterion does not apply to it. It is nevertheless a key screen-reader users press constantly, so one change was made for this report: an Escape that had something to close (an open definition, an open dialog) resets the counter instead of advancing it, and the shortcut is now named in the accessible name of the Leave quickly button rather than only in its tooltip. **Whether two Escapes pressed to leave forms mode in NVDA or JAWS can still trigger it is exactly the sort of question only a test with those tools can answer, and that test has not been done.** |
| **2.2.1 Timing Adjustable** | Supports | There are no session limits, no timeouts and no expiring content; answers live in memory for as long as the tab is open. One time limit existed and was removed for this report: the feedback dialog closed itself 1.8 seconds after a successful send, which is a time limit on reading a confirmation and is not long enough to hear one. The confirmation now stays, focus moves onto it, and the person closes the dialog when they choose to. |
| **2.2.2 Pause, Stop, Hide** | Supports | Nothing blinks, scrolls or auto-updates. The only animations are a fade on the definition panel and a smooth scroll, both under a second, and both are disabled under `prefers-reduced-motion`. |
| **2.3.1 Three Flashes or Below Threshold** | Supports | Nothing in the product flashes. |
| **2.4.1 Bypass Blocks** | Supports | A skip link is the first focusable element on every page. `main` carries `tabindex="-1"` with its focus ring suppressed, so activating the link moves focus and not only the scroll position. In the application, focus moves to the new screen's heading after every change, which is the equivalent mechanism for content that has no page load. |
| **2.4.2 Page Titled** | Supports | Every page has a distinct descriptive title, and the application rewrites the document title on every screen change, including an "Error:" prefix when a screen is showing one. A build check asserts that no two of the eight pages share a title and that no title is a stub, in both languages. |
| **2.4.3 Focus Order** | Supports | Focus order follows DOM order. After every screen change in the application, focus moves to the new screen's heading, or to the error summary when there is one; a build check asserts this after every transition of a full walk in both languages. The modal dialog contains focus while it is open and returns it to the opener on close. |
| **2.4.4 Link Purpose (In Context)** | Supports | Every link's purpose is clear from its own text. There are no bare "here" or "read more" links. Links that open a new tab now say so in their accessible name, appended so the visible text is still the start of the name. |
| **2.5.1 Pointer Gestures** | Supports | No path-based or multipoint gesture exists. Every control is a single tap or click. |
| **2.5.2 Pointer Cancellation** | Supports | Every action fires on the up event. The one `pointerdown` handler in the product records whether the last input was a pointer or a key, so that a definition opened by keyboard focus is not immediately closed by the click that follows a mouse press; it triggers no action of its own. |
| **2.5.3 Label in Name** | Supports | One defect was found and fixed for this report: the Leave quickly button's visible words appeared nowhere in its accessible name ("Leave this site quickly. Erases all answers."), so a person using voice control could not activate it by saying what they could see. The name now opens with the visible label. A build check now compares the visible text of every control that carries an `aria-label` against that label, in both languages, and fails on any that do not contain it. |
| **2.5.4 Motion Actuation** | Not Applicable | Nothing in GEAR responds to device motion. |
| **3.1.1 Language of Page** | Supports | Every page declares `lang`, and the application rewrites it when the reader changes language. |
| **3.2.1 On Focus** | Supports | Focus alone changes no context. Keyboard focus on a glossary term opens its definition panel, which is supplementary content and not a change of context; it closes on Escape and returns focus to the term. |
| **3.2.2 On Input** | Supports | No control submits a form or changes context on change. Choosing an answer never advances the screen; the person presses Continue. Ticking the consent box on the two optional name fields enables the field beside it, which is a change of state within the same context and is described in text beside it. |
| **3.3.1 Error Identification** | Supports | Every error is announced and identified in text. The question screens use an error summary with `role="alert"` that takes focus and links to the field; the introduction screen and the assessor judgment card use a focusable `role="alert"` paragraph named as the control's description; the feedback dialog's messages are a `role="status"` region that takes focus on a blocking error. All four were verified in the accessibility tree; two of them (the dialog and the judgment card) were silent before this report. |
| **3.3.2 Labels or Instructions** | Supports | Every control has a visible label or an accessible name, and every group of choices has a group name; build checks assert both, on every page and every screen of a walk, in both languages. Instructions that were present but unspoken (help text, the mode line, range hints) are now part of the group's accessible description. |
| **4.1.1 Parsing** | Supports | No duplicate ids, no unclosed elements, no misnested interactive controls; asserted by the rule engine on every page and every application screen. This criterion is removed in WCAG 2.2 and is reported here because the VPAT 2.5 template lists it. |
| **4.1.2 Name, Role, Value** | Supports | Every control uses a native element or carries an explicit role. Disclosure controls carry `aria-expanded`; toggle buttons carry `aria-pressed`; the dialog carries `role="dialog"`, `aria-modal` and a label; the definition panel carries `role="tooltip"` and is named as the trigger's description while it is open. One defect was found and fixed for this report: four controls in the feedback form shared a single wrapping `label`, which is invalid, gave the message box a whole paragraph as its name, and left the "Name to use" field with no accessible name at all. Every control there now has one label of its own. |

# Table 2: Success Criteria, Level AA

| Criterion | Conformance level | Remarks and explanations |
|---|---|---|
| **1.2.4 Captions (Live)** | Not Applicable | No live media. |
| **1.2.5 Audio Description (Prerecorded)** | Not Applicable | No media. |
| **1.3.4 Orientation** | Supports | No orientation is locked. Every page reflows in portrait and landscape. |
| **1.3.5 Identify Input Purpose** | **Partially Supports** | GEAR collects almost nothing about the person using it, and the fields it does have that describe the user are two optional "name to use" fields, one on the feedback form and one on the public comment register. Both are disabled until a consent box is ticked, and both carry `autocomplete="off"`, which was a deliberate privacy choice: a browser should not autofill a legal name into a public comment on a homelessness tool. `nickname` is a listed input purpose and is what those fields collect, so the criterion is not met for them. **What remains:** a decision on whether to declare the purpose or keep autocomplete off. It is filed as left to whoever runs a copy, because it is a privacy decision before it is an accessibility one. Every other field in the product asks about the person's housing situation, not about the user, and is outside the input-purpose list. |
| **1.4.3 Contrast (Minimum)** | Supports | Every text and background pair in the design is computed numerically from the tokens in the stylesheet, in all four palettes, on every build: 19 pairs times 4 palettes, and the build fails on any ratio below threshold. This is in addition to the rule engine, and it catches what the engine structurally cannot, including a colour drawn as an SVG stroke. |
| **1.4.4 Resize Text** | Supports | Measured rather than asserted: text is set to 200% with no page zoom and every page is checked for horizontal scrolling, on every build, in both languages. **v0.80.0 also ships a site text-size control** (100, 125 and 150 percent) in the header display group, one cycling button since v0.82.0 whose accessible name states the step in force, the step the next press produces and the whole order, and whose every change is announced through the site's status region. It is W3C Technique G178 rather than a requirement: G178 is sufficient and optional, and GEAR builds it because its readers use shared office computers and library terminals and may never have changed a browser setting. The root font-size is a percentage, not a pixel value, so the control multiplies the reader's own browser preference instead of replacing it; 19 pixel font-sizes and 87 pixel glyph and control boxes were converted to rem so that everything grows together, and `tools/encoding-check.mjs` fails the build on any pixel font-size served anywhere. |
| **1.4.5 Images of Text** | Supports | There are none. Every word in the product is text. |
| **1.4.10 Reflow** | Supports | Measured at a 320 CSS pixel viewport on every route on every build, with the failing element named when it fails. Two pages failed this the day it was first measured and neither had appeared in any report before, because no scanner looks. **Since v0.80.0 it is measured at every text-size step, not only at 100%**: 54 page renders across three sizes and two widths, failing on horizontal scroll and on any text that has grown outside the box drawn around it (W3C Technique G178's own test procedure, and SC 1.4.12's failure F104). Four real defects were found and fixed that way, including a heading that would not break and 25px of scroll at the largest step. |
| **1.4.11 Non-text Contrast** | Supports | The same numeric token pass covers rule colours, borders, control boundaries and the glyph strokes on the record. An amber used as a glyph stroke was at 1.89:1 against white when this was first measured, invisible to the rule engine because an SVG stroke is not text. |
| **1.4.12 Text Spacing** | Supports | The four overrides the criterion names (line height 1.5, letter spacing 0.12em, word spacing 0.16em, paragraph spacing 2em) are applied together on every build and the pages are checked for horizontal scrolling and for clipped content. Nothing is lost. |
| **1.4.13 Content on Hover or Focus** | Supports | The definition panels are the only such content. They are dismissible (Escape, with focus returned to the trigger), hoverable (the pointer can move into the panel and it stays, with a grace period long enough to reach the link inside it), and persistent (a panel the reader opened stays until they dismiss it; only the hover preview closes itself). |
| **2.4.5 Multiple Ways** | Supports | A site navigation on every page, cross-links between pages in running text, and a jump navigation on the instrument page. |
| **2.4.6 Headings and Labels** | Supports | Headings describe their sections and labels describe their controls. On the application screens the heading IS the question, which is the strongest form of this. One defect was found and fixed for this report: the four sample screens carried two `h1` elements, so the outline presented the sample banner and the assessment card as two separate documents; the card and everything under it now sits one level below the banner, which is also what keeps the focus move meaningful (a reader arriving on a sample hears "this is not about you" before they hear a determination). The public register skipped from `h2` to `h4` on every proposal and now does not. |
| **2.4.7 Focus Visible** | Supports | A 3px `#ffdd00` outline with a 6px `#0b0c0c` halo, on every focusable control, in all four palettes. Against every surface in the product the yellow clears 3:1 by a wide margin and the halo clears it against the yellow, so the indicator is visible whatever it lands on. The one suppressed ring is on the programmatically focused heading and on `main`, neither of which is a control. |
| **3.1.2 Language of Parts** | Supports | One defect was found and fixed for this report, and it was the most consequential finding of the review. Choosing Spanish marks the whole document `lang="es"`, and the page furniture shared by all eight pages is English: the emergency banner, the header controls, the site navigation, the footer, the feedback button. A Spanish synthesizer reading English words is unintelligible, and the worst-affected sentence in the product is "If you are in danger right now, dial 911." Those containers now carry `lang="en"` while the document is Spanish, and the attribute comes off again when the reader switches back. A build check asserts it on every page in Spanish. The other English fragments inside Spanish screens (untranslated interface strings, and the answer-conflict messages written by the scoring engine, which is deliberately not language aware) were already marked individually, and remain so. |
| **3.2.3 Consistent Navigation** | Supports | The navigation is byte-identical across all eight pages and a build gate fails on any drift, which is stronger than the criterion asks. |
| **3.2.4 Consistent Identification** | Supports | The same component has the same name everywhere: one feedback control, one Leave quickly control, one definition mechanism, one back-to-top control, all identically named on every page. |
| **3.3.3 Error Suggestion** | Supports | Every error message names what to do, not only what is wrong: "Enter a whole number using digits, like 3", "Year must be 4 digits, like 2025", "Enter 5 or less (usually 0 to 5)". Where two answers cannot both be true, the message offers both repairs, one of which takes the person back to the earlier question. |
| **3.3.4 Error Prevention (Legal, Financial, Data)** | Not Applicable | GEAR creates no legal commitment, takes no payment, and stores no data that can be modified or deleted, because it stores nothing at all. The protections the criterion asks for exist anyway: a review screen listing every answer with a Change control beside it, and a result that can be returned to and revised without losing anything. |
| **4.1.3 Status Messages** | Supports | Two defects were found and fixed for this report. Every screen change in the application moved focus to the new heading and announced nothing else, so the position in the sequence ("Question 14 of about 31, housing history") and the mode line were drawn above that heading and never spoken, on every one of thirty-odd transitions. There is now one polite status region for the site, and every screen change writes to it in the reader's language. The feedback dialog's messages were not a live region at all, so pressing Send with nothing chosen was completely silent. A build check now asserts, after every transition of a full walk in both languages, that focus landed on the new heading AND that the region changed. |

# Table 3: WCAG 2.2 additions, Level A and AA

GEAR's stated target is WCAG 2.1 AA. This table is included because the 2.2
additions are cheap to measure and two of them found real defects.

| Criterion | Level | Conformance level | Remarks and explanations |
|---|---|---|---|
| **2.4.11 Focus Not Obscured (Minimum)** | AA | Supports | Three controls are fixed to the bottom corners of every page (Leave quickly, Feedback, Back to top), which is the only way anything in GEAR can cover anything else. Measured on every build: every focusable control on five pages is focused in turn, the browser scrolls it into view, and the check fails if no point of it is hit-testable. Nothing is entirely covered. A `scroll-margin` rule was added to keep focused controls clear of the fixed corners, which also addresses 2.4.12 (Enhanced, AAA), a criterion this report does not claim. |
| **2.5.7 Dragging Movements** | AA | Not Applicable | There is no dragging anywhere in GEAR. |
| **2.5.8 Target Size (Minimum)** | AA | Supports | Measured on every build, with the target taken as the region that accepts the press (so a checkbox inside a label is measured as the label) and with the inline exception applied to links inside sentences. Four defects were found and fixed for this report: the footer links on all eight pages (21px), the public register's comment links (23px), the consent tick in the feedback form (23px), and one footer link on the instrument page. **The disclosure controls added in v0.80.0 take the 2.5.5 Enhanced line (44px) rather than this one**, and the footer nav's slots are 44px tall. One claimed exception is written down rather than left to be rediscovered: the glossary triggers inside prose are 22 to 23px, which is the Inline exception, and it is recorded here so that an auditor's sweep meets an argument rather than a silence. |
| **3.2.6 Consistent Help** | A | Supports | Where a site connects a feedback service, the feedback control, which is also the accessibility complaint route, is in the same place on every page, with the same name, in the same relative order. |
| **3.3.7 Redundant Entry** | A | Supports | No information is asked for twice. The review screen reads back what was entered rather than asking again, and a person returning to a question finds their answer still there, including after a language change mid-assessment. |
| **3.3.8 Accessible Authentication (Minimum)** | AA | Not Applicable | There is no authentication anywhere in GEAR. There is no account, no login and no password. |
| **2.4.12 Focus Not Obscured (Enhanced)** | AAA | Not claimed | Reported only to be clear that the AA criterion above is the one being claimed. |
| **2.4.13 Focus Appearance** | AAA | Supports, not claimed | The focus indicator is a 3px solid outline with a 2px offset and a 6px halo, which exceeds the minimum area the criterion specifies and clears its 3:1 contrast requirement against both the adjacent colours in every palette. Recorded because it is true, not as a conformance claim: GEAR does not claim AAA. |

---

# Revised Section 508 Report

Section 508 (36 CFR 1194, Appendices A, B and C) incorporates WCAG 2.0 Level A
and AA by reference. Tables 1 and 2 above therefore carry the substance of
chapters 5 and 6 for web content; this section records the chapter-level
requirements themselves.

## Chapter 3: Functional Performance Criteria (302)

Applicable where an equivalent facilitation is claimed. GEAR claims none, so
these are reported as characteristics of the product.

| Criterion | Conformance level | Remarks |
|---|---|---|
| **302.1 Without Vision** | Partially Supports | Everything is exposed through the accessibility tree: named landmarks, one `h1` per screen, groups with names, hints as descriptions, errors as alerts, screen changes announced and focused. **What remains: none of it has been heard.** No test with NVDA, JAWS or VoiceOver has been done by anyone, and there is a difference between "announceable" and "usable" that only that test can settle. Recommended before any use with real people. |
| **302.2 With Limited Vision** | Supports | Four palettes including a colour-vision variant, all contrast computed numerically in each, reflow measured at 320 CSS pixels, text measured at 200%, and the WCAG text-spacing overrides applied and measured. |
| **302.3 Without Perception of Color** | Supports | No state is carried by colour alone; a colour-vision palette is a first-class theme and is scanned as one. |
| **302.4 Without Hearing** | Not Applicable | GEAR produces no sound. |
| **302.5 With Limited Hearing** | Not Applicable | As above. |
| **302.6 Without Speech** | Not Applicable | No speech input is required or accepted. |
| **302.7 With Limited Manipulation** | Supports | Complete keyboard operation with no timing requirement, no dragging, no gesture, and every target at least 24 by 24 CSS pixels. |
| **302.8 With Limited Reach and Strength** | Supports | As above. |
| **302.9 With Limited Language, Cognitive and Learning Abilities** | Supports | This is where GEAR does its most deliberate work, and it is gated rather than intended. Everything a person being assessed reads is held below United States grade 6 with an average sentence of 16 words or fewer; everything a worker reads below grade 8 with no sentence over 20 words; reference pages are uncapped so they can say what they mean. The first two were grade 8 and grade 12 until 2026-09-06. All three run on every build and fail it. Every question accepts "I do not know" and "I prefer not to answer" with no penalty; a review screen lists every answer before results; every determination explains itself in plain words; a glossary defines every term of art in place, with a link to the primary source. |

## Chapter 4: Hardware (402 to 415)

**Not Applicable.** GEAR is software delivered over the web and includes no
hardware component.

## Chapter 5: Software (501 to 504)

| Requirement | Conformance level | Remarks |
|---|---|---|
| **501.1 Scope** | Supports | GEAR is web content and is evaluated against WCAG 2.1 AA throughout this report, which exceeds the WCAG 2.0 AA that 508 incorporates. |
| **502 Interoperability with Assistive Technology** | Partially Supports | GEAR is built from native HTML controls with ARIA used only where HTML has no equivalent, so the platform accessibility service receives names, roles, states and values without a custom bridge. All of that is verified in the accessibility tree. **What remains: no assistive technology has ever been connected to it.** Same limitation as 302.1. |
| **502.2.1 User Control of Accessibility Features** | Not Applicable | GEAR disrupts no platform accessibility feature. |
| **502.2.2 No Disruption of Accessibility Features** | Supports | GEAR overrides no platform setting. It honours `prefers-reduced-motion` and `prefers-color-scheme`, and its own theme, colour-vision and language preferences are additions to those, never replacements. |
| **502.3 Accessibility Services** | Supports | Object information, row/column (not applicable, no tables), values, labels, relationships, list membership, actions, focus and selection attributes are all exposed through the DOM and ARIA and are read back in the automated suite. |
| **503.2 User Preferences** | Supports | GEAR inherits the platform's font, colour and contrast settings; it sets no fixed font size in pixels for body text and it does not disable user stylesheets. |
| **503.4 User Controls for Captions and Audio Description** | Not Applicable | No media. |
| **504 Authoring Tools** | Not Applicable | GEAR is not an authoring tool. The record it produces is a web page and a JSON file, both generated by the product itself. |

## Chapter 6: Support Documentation and Services (601 to 603)

| Requirement | Conformance level | Remarks |
|---|---|---|
| **602.2 Accessibility and Compatibility Features** | Supports | The Governance page states the conformance target, how it is tested, and what is not yet true, in that order, and links this report. The assessor training package documents the modes, the missingness vocabularies and the accommodations a worker can offer. |
| **602.3 Electronic Support Documentation** | Supports | All documentation is Markdown in the public repository or HTML on the public site, and the HTML is covered by every check in this report. The Word builds produced for community use are generated from the same Markdown with a heading structure, real heading styles and no images of text. |
| **602.4 Alternate Formats for Non-Electronic Support Documentation** | Not Applicable | There is no printed documentation. |
| **603.2 Information on Accessibility and Compatibility Features** | Supports | The Governance page carries it, and, where a site connects a feedback service, the same feedback control that reports a wrong determination reports an accessibility barrier. |
| **603.3 Accommodation of Communication Needs** | Partially Supports | A route for reporting a barrier exists where a site connects a feedback service (`apps/web/services.js`), through a control that needs no account and asks for no name; with none connected the control is hidden. It carries no response commitment since v0.101.1 (GEAR is offered as is, with no support), and an accommodation during an assessment is the administering community's to provide. **What remains:** there is no field in the assessment to record that an accommodation was made or that an interpreter took part, which is what a monitoring visit looks for in the record.  |

---

# How this was evaluated

Four methods, all of them run on every change and all of them able to fail the
build. Every count below is from the run of 2026-09-03 against v0.68.0.

**1. Automated rule engine.** axe-core, tags `wcag2a, wcag2aa, wcag21a,
wcag21aa, wcag22aa, best-practice`, over eight pages, four sample results and a
complete scripted walk through the assessment, repeated in four colour palettes
(light, dark, and the colour-vision variant of each). 86 scans: every page and
every sample in all four, and every screen of the walk in light with the two
structurally different screens (the review and the finished result) repeated in
the other three, which is a runtime decision rather than a coverage one, since
a question screen is the same markup thirty-odd times over and its colours are
measured separately in every palette by method 2. 0 violations.
The best-practice set was added for this review and was green on the day it was
turned on, which is the only honest moment to make a check blocking.

**2. Numeric contrast.** Every design token measured against every surface it
lands on, using the WCAG relative-luminance formula, in all four palettes: 76
ratios, 0 below threshold. This exists because a rule engine can only measure
colours it can find as text, and it has twice caught colours no engine could
see.

**3. Screen-reader semantics.** A suite that drives the product and reads the
accessibility tree, the focus and the live regions, in English and in Spanish.
After every screen change it asserts that focus landed on the new heading and
that a live region changed. Across every page and every screen it asserts one
`h1`, no skipped heading levels, distinct titles, named navigation landmarks,
an accessible name on every control, a group name on every group of choices, no
glyph read aloud, no reference to an element that is not there, every target at
least 24 by 24, every `aria-label` containing its own visible words, no focused
control entirely covered, no horizontal scrolling with text at 200% or with the
text-spacing overrides applied, the English page furniture marked English on a
Spanish page, a modal dialog that holds the Tab key and hands focus back, and a
definition panel whose source link can be reached with the keyboard. Every one
of those rules was watched to fail before it was trusted: each fix was reverted
in turn and the build refused each time.

**4. Reading by hand.** The accessibility tree of every page, every application
screen and every state was read and compared against what the screen shows, in
both languages. That is what found most of what is recorded above as fixed,
and it is not automatable.

## What was found

Twenty-three defects, all fixed in v0.68.0. Every one of them passed the
automated rule engine with the strictest rule sets enabled, because all of them
concern what happens between screens, or what an announcement contains, rather
than the markup of any one screen.

| Category | Count | The ones that mattered most |
|---|---|---|
| Announcement and focus | 4 | No screen change in the assessment announced anything beyond the heading, so the position in the sequence and the mode line were never spoken. The language switch announced nothing at all. |
| Names, labels and descriptions | 6 | Four controls in the feedback form shared one wrapping label, leaving the "Name to use" field with no accessible name and the message box with a paragraph as its name. Every hint on a question screen was outside the group's description. |
| Modal dialog | 4 | `aria-modal="true"` with no focus trap; a silent error message; a confirmation that closed itself in 1.8 seconds. |
| Language | 2 | The emergency banner, the navigation and the footer stayed English inside a document declared Spanish, including "If you are in danger right now, dial 911." |
| Structure | 3 | Two `h1` elements on every sample screen; a heading level skipped on every proposal in the register; an unnamed navigation landmark on all eight pages. |
| Keyboard | 2 | The definition panel's source link was visible and unreachable. The double-Escape safety shortcut counted Escapes that were dismissing something. |
| Target size | 2 | Footer links on all eight pages and three other controls under the 24 pixel minimum. |

# Known limitations

Stated here rather than left to be inferred from the tables.

1. **No assistive technology has ever been used on GEAR.** Everything in this
   report that concerns what a screen-reader user hears is the accessibility
   tree read by a browser. That can establish that something is announceable
   and can never establish that the announcement is understandable, well
   ordered, or worth hearing. This is the largest open item in the report,
   and it is recommended before any use with real people, ideally with people who use a screen reader daily rather than with
   a sighted tester operating one.
2. **1.3.5 Identify Input Purpose is Partially Supports**, on two optional name
   fields, for the reason given in Table 2.
3. **The answer-conflict messages are English in every language.** They are
   written by the scoring engine, which is deliberately not language aware.
   They are marked `lang="en"` so they are pronounced as English rather than
   read with Spanish phonemes, which is a fix for how they sound and not for
   what they say.
4. **The page furniture shared by all eight pages is English on a Spanish
   page.** It is now marked as English, so it is pronounced correctly. Putting
   it into Spanish is a change to how the furniture is built rather than a
   change to a word, and it is not done.
5. **GEAR is a beta with a placeholder instrument, adopted by nobody.** Nothing
   in this report changes that, and it would be a misreading of this document
   to treat accessibility conformance as readiness.

# Legal disclaimer

This is a self-assessment prepared by the person who maintains GEAR. It is not
a certification, it is not an audit by an independent party, and it is not legal
advice. No attorney has reviewed it. A community procuring or adopting GEAR
should satisfy itself independently, and this document is offered as the honest
starting point for that review rather than as its conclusion.
