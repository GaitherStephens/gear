# The GEAR content map

One page. It says where every idea on this site LIVES, so that the next round
cannot answer the same question four times on one screen again.

`docs/DESIGN_SYSTEM.md` says how a page is built. This says what may be ON one.
They are the same kind of document and they are held the same way: every rule
below names the check that keeps it, because a convention nobody can fail is a
convention that drifts back.

## Why

Owner, 2026-09-07: *"any way to condense the site intelligently without losing
efficacy? I want to make sure everything agrees and that we only have the
necessary parts."*

The landing page was 5,803 pixels tall at 1440 and 11,508 at 390. It said the
same four things over and over: privacy three times, no score three times, who
decides four times, and every-determination-explains-itself five times, each
one in the correct wording, each one in a different section. Nine sections,
four of which were the other five restated. That is not four promises kept
four times. It is a page a reader stops reading, and the last statement of a
promise is the one that gets skipped.

The fix is one rule, and it is the whole of this document:

> **One concept, one home, one wording. Every other appearance is a pointer of
> one line, or it is deleted.**

A pointer names the concept and says where the full version is. It does not
restate the sentence, because a restatement is what this rule exists to stop.

*Held by:* `tools/coherence-check.mjs` check 14, which reads the table below
and fails the build if a canonical sentence is written out anywhere except its
home, or twice on its home.

---

## The canonical concepts

Check 14's source. One row per concept whose wording is fixed: the four
canonical phrasings from `docs/DESIGN_SYSTEM.md` section 6, then the ten
principles from `docs/PRINCIPLES.md`, then the as-is notice (v0.101.0), whose
fixed wording is the formal no-warranty paragraph.

**The sentences are not in this table on purpose.** They live in `CANONICAL`
in `tools/coherence-check.mjs` and in `docs/PRINCIPLES.md`, and a third copy
of a sentence whose entire point is that there is one copy would be the defect
this document was written about. This table says WHERE, and the check joins
the two.

| Concept | Full wording lives on | Pointers allowed on |
|---|---|---|
| beta status | `index.html, about.html, questions.html, evidence.html, crosswalk.html, study.html, hmis.html, adopt.html` | `assessment.html`, whose badge is in the shell rather than in a `<main>` this check can read, and the app's own intro screen |
| privacy | `index.html, about.html` | the start note under the landing page's one button and the person's door (v0.104.0; it was the participant card), `/questions`, `/adopt` way 1, `/about#privacy` (the list of what is sent, which points at principle 10 and does not restate it), the assessment's own intro screen (its own plain register, held by `readability.test.ts`) |
| no score | `index.html, about.html` | `/crosswalk`, the result page's boundary line |
| the community decides | `index.html, about.html` | `/crosswalk`, every result page (in the result's own words), `/about` "What GEAR is" ("GEAR establishes facts; the community's adopted written standards decide priority") |
| Placement, not a score | `index.html, about.html` | none |
| Person-centered | `index.html, about.html` | the person's door on the landing page (the participant card until v0.104.0) |
| Trauma-informed | `index.html, about.html` | none |
| Every determination explains itself | `index.html, about.html` | the hero signature line, which is the principle's NAME and not its sentence |
| Honest about doubt | `index.html, about.html` | none |
| Nothing you say can screen you out | `index.html, about.html` | `/about#rights`, in its own words with the citations |
| The community decides | `index.html, about.html` | none |
| HUD's rules, named | `index.html, about.html` | `/crosswalk`, which is the mapping itself |
| Plain words | `index.html, about.html` | none |
| Your answers stay with you | `index.html, about.html` | the start note under the landing page's one button |
| as is | `about.html` | the footer link "Offered as is: read the limits" on every page; one sentence on the result page, which prints, in both languages ("GEAR is offered as it is; read the limits at ..."); one sentence at the end of the downloaded record's `notice`. None of them repeats the formal paragraph, and check 14b fails the build if anything but about.html carries it |

Two of those rows have the same name on purpose: **the community decides** is a
canonical phrasing (a sentence fragment held byte for byte) and **The community
decides** is principle 7 (the whole sentence, which contains it). They are the
same promise at two lengths, and the check holds both.

---

## Where every other idea lives

Not machine-checked. This half is the map a person reads before adding a
section, and the question it answers is the only one that matters when a page
starts growing: *does this already have a home?*

| Idea | Its home | What may appear elsewhere |
|---|---|---|
| What GEAR is, in one sentence | landing hero `.lede` | the `<meta name="description">` of each page |
| What GEAR produces | the sample result card on the landing page, and `/assessment#sample` | the result page itself, which is the real thing |
| The six determinations, by name | the result page (`app.ts`, `LABELS` and the card headings) | the landing sample card's six rows, which are generated from the same labels and asserted equal by `landing.test.ts` |
| The question counts (23, 37, 26 to 30, 4 bands) | the landing facts strip, `data-fact` | `/questions` opening (generated from the instrument), the assessment intro (read from the instrument at runtime) |
| Every question, in order | `/questions` | `/evidence`, one entry per question, linked both ways |
| Why each question exists | `/evidence` | `/questions` links to it, item by item |
| HUD requirement mapping | `/crosswalk` and `docs/COMPLIANCE_CROSSWALK.md` | principle 8 points at it |
| The measurement / policy boundary | principle 7, and one sentence in `/about` "What GEAR is" (v0.105.0; "Where the line is" and "The five words" were removed) | none |
| Determinism, no AI, the bias statement | `/about` "What GEAR is", two sentences (v0.105.0; it was "Two statements we will defend") | none |
| The licenses, the repository, the license texts and credits | `/about#licenses` (v0.105.0) | `/adopt` "Using GEAR's name and words" points at it; `/about#as-is` "Changed copies" points at it |
| What the site loads and what it sends | `/about#privacy` (v0.105.0) | the assessment intro screen, for the person answering |
| Release gates, versioning, the roadmap | `docs/RELEASE_POLICY.md` and the repository (v0.105.0: "The standing controls" left the site) | each principle's "What keeps it" line on `/about` |
| Rights, nondiscrimination, survivor safety, language access, accessibility, reporting a barrier | `/about#rights` | the "Where to look next" list on the landing page points at it. The proxy reasoning is `docs/PROXY_MODE_POLICY.md`; the page keeps one line of it in the as-is notice |
| This community's configuration | `/about#community-settings` on a COMMUNITY build only, generated from `configs/<deployment>/` into an empty marked block (v0.105.0: the public site shows none) | `docs/DEPLOYMENTS.md` is the schema |
| Who this site is for, and where each reader starts | the landing page, "What brings you here?": four doors, one line each (v0.104.0) | none; each door points at the page that holds its subject |
| How to get GEAR: the ways to adopt it sorted by technical help, the comparison, the adoption kit, the rules for reusing its name and words, the credit line (v0.104.0) | `/adopt` | the landing page's third door; the public README's "Set up a copy for your community", which is the step-by-step for way 3 that `/adopt` links to. The licenses themselves are on `/about#licenses`, which `/adopt` points at and does not restate |
| How to pilot GEAR: the four shadow-pilot steps a community runs itself | `/adopt`, "Before real use, test it beside your current tool". The maker offers no pilot of his own (owner, 2026-12-02: "I'm not piloting anything"); the meeting link and way 4 were removed in v0.104.1 | none. It was on the landing page, "Do not replace your assessment", until v0.104.0 |
| What changed and why | the GitHub release notes, written in `configs/release-notes/<version>.md` (v0.105.0; the old history is kept by the publisher, not served) | every page footer carries the version; `/adopt` "Which version this is", `/about` "What GEAR is" and the landing page link the release notes |
| Checking GEAR's work: the reference pages (`/evidence`, `/crosswalk`, `/hmis`, `/study`) | each page itself (v0.105.0: none has a menu slot) | `/adopt` "Check GEAR's work", `/about` "What GEAR is", the landing page's "Where to look next" |
| Offered as is: intended use and misuse, status, what checking was done, who is responsible, no warranty and no liability, no support, who makes GEAR, changed copies (v0.101.0, owner 2026-12-01) | `/about#as-is` (moved from `/governance#as-is` in v0.105.0) | the footer link on every page; one sentence on the result page and on its printed copy; one sentence in the downloaded record's notice. Where it touches privacy, no score or declining, it points at their homes (principles 1, 2, 10 and `#rights`) and restates none of them |
| The tool's old name (HEAT until 2026-11-30) | the release notes of v0.100.0 (the permanent changelog line went with the changelog page in v0.105.0) | until 2027-01-29 only: one line under the beta badge on every other page, the assessment intro screen, and "(formerly HEAT)" on every title (`configs/rename.json`, held by `tools/name-check.mjs`) |
| What to do about this result | the result page's action plan card | nowhere else on that page: the record card's own "Next steps" band was folded into it in v0.78.0 |

---

## What v0.78.0 folded into what

| Was | Is now |
|---|---|
| Landing: a row of four output cards | the sample result card above it already names all six determinations, with the same marks |
| Landing: a two-column boundary block | principle 7, and `/governance` "Where the line is" |
| Landing: a four-point list of what makes GEAR checkable | principles 1, 4, 5 and 10; determinism and the software note moved to `/governance` "Two statements we will defend" |
| Landing: a seven-bullet participant block | four lines and one line of pointers, tier 1, in the principles section |
| Landing: seven reference links plus a roadmap line | five links; the roadmap moved to `/governance` "The standing controls" |
| Landing: a 212-word pilot section | 106 words: the four steps and the meeting |
| Governance: five "Where the line is" bullets | three; the screening-out list and the missingness vocabulary moved into the two rights bullets that already made the same promise with the citations |
| Result page: the record card's "Next steps" band | the action plan card that follows it, which was already building the same four orders from the same four inputs. The HUD citation came with it |

---

## What v0.105.0 removed, and where its readers go now (D-178)

Owner, 2026-12-02: "strip the site down to what's absolutely useful to a new
community wanting to check it out or adopt it."

| Was | Is now |
|---|---|
| `/governance`, about 9,100 words in ten sections | `/about`, about 2,000 words in six: what GEAR is, the ten principles, privacy, rights and accessibility, licenses and credit, offered as is. `/governance` redirects there, and `#principles`, `#rights` and `#as-is` kept their names |
| `/governance` "Where the line is" | one sentence in "What GEAR is": "GEAR establishes facts; the community's adopted written standards decide priority" |
| `/governance` "Two statements we will defend", "Color, and five words that stay separate", "The standing controls", "How feedback becomes change" | removed from the site. The determinism and bias sentences are two lines of "What GEAR is"; the color rules stay in `docs/DESIGN_SYSTEM.md` and `statusColors.test.ts`; the release rules stay in `docs/RELEASE_POLICY.md` |
| `/governance` "This community's settings" on the public site | nothing on the public site; the same section on a community build's `/about`, where it tells that community's staff what is on and off |
| `/register` and the home page callout with its count | removed on both sites; `/register` redirects to `/adopt` |
| `/revision`, the Spanish review page | removed on both sites; `/revision` redirects to `/` |
| `/changelog` | the GitHub release notes; `/changelog` redirects there. The old page is kept by its publisher as history; it is not served and not part of a copy |
| Nav: Home, Assessment, Questions, Governance, HUD alignment, Register, Changelog | Home, Assessment, Questions, Get GEAR, About |

---

## What v0.104.0 folded into what

| Was | Is now |
|---|---|
| Landing: two hero buttons ("Try the assessment preview", "See how a pilot works") and a sample-results note | one button, "Start the assessment", with how many questions there are, that answers are never saved or sent, and the printable questions as the other way in (the GOV.UK start-page pattern) |
| Landing: the participant card, four bullets and a line of pointers | the person's door, one line and the Spanish line, still tier 1. Privacy and declining are in the start note above it; "nothing to pass" is the plain-words box and principle 1 |
| Landing: the shadow-pilot section, four steps and the meeting link | `/adopt`, the same four steps word for word. The meeting link (way 4 in v0.104.0) was removed in v0.104.1 |
| Landing: "GEAR is free to use and to change: get the code and the questions" | the fourth door, and `/adopt` "Using GEAR's name and words" |
| Landing: "Questions" in "Where to look next" | the hero's second link and the nav slot it already had |

Visible text in the landing page's `<main>`, measured as rendered at 1440 with every service connected, went from 6,691 characters (1,164 words) to 5,702 (998 words), and the page from 3,837 to 3,524 pixels tall at 1440 and from 6,903 to 6,253 at 390. The rule this repeats is the one at the top of this document: a section a reader has to DO something with gets a door; everything else is a pointer.

---

## What v0.94.0 folded into what

| Was | Is now |
|---|---|
| Register: a three-paragraph introduction above the list | one sentence, the beta badge and the plain-words box, which is now the explanation rather than a summary of one (`docs/DESIGN_SYSTEM.md` 5f) |
| Register: three explanatory sections above the proposals, about 430 words | one folded "How this works" section BELOW them, 240 words, grade 6 |
| Register card: the proposal body, the quoted current wording, the prior ruling and an open assessment panel, all on the card front | the plain title, "Now it says" / "It would say", one reason each way, and one drawer holding every word of the rest (`docs/DESIGN_SYSTEM.md` 5e) |
| Register card: the filing key (`item_ref`) in the label row | inside the drawer, with the rest of the reference material |

---

## What v0.94.1 added back, and where it had to fit

| Was | Is now |
|---|---|
| Register card: a question and two reasons, with the situation behind them only inside the drawer | "What happened", at most 35 words, under the title and above "Now it says" (`docs/DESIGN_SYSTEM.md` 5e) |
| Register card: two buttons saying what a reader presses, and nothing saying what happens next | "Your vote", at most 20 words, on the line directly above them, written for the row and never generic |

Nothing was unfolded to make room: both are plain paragraphs in the existing
card, not a second drawer, and the drawer still holds every word it held.

---

## Adding a section

Three questions, in this order.

1. **Does this concept have a home already?** If it does, and this is not that
   home, what you are adding is a pointer of one line. The tables above are
   the answer to the question.
2. **Does a reader have to DO anything with it?** A decision, an instruction, a
   promise, or a link that is not already in the nav or the footer. If not, it
   is not a section; it is a sentence somewhere else.
3. **Can the section be said in one sentence?** If it cannot, it is two
   sections, and one of them probably has a home already.

If the answer to all three says the section is new, add its row to the map in
the same commit. A concept that is on a page and not in this document is how
the last four sections got there.
