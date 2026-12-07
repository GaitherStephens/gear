# The GEAR principles

Ten of them. One page.

This document exists because the question "what is this, and how is it
different" kept being answered a paragraph at a time, differently, in whatever
room it was asked in. A tool that assesses people in a housing crisis owes a
straighter answer than that, and it owes one that can be checked rather than
believed.

So each principle below is written three ways, and the third one is the point:

1. **A name.** Short enough to say in a meeting.
2. **Plain words.** One or two short sentences, held to the reading level the
   rest of the site is held to, and they appear on the landing page and on
   `/about` (it was `/governance` until v0.105.0) byte for byte, in both places. Where a principle restates one
   of the four canonical phrasings in `docs/DESIGN_SYSTEM.md` it uses that
   sentence and does not invent a fifth wording for the same promise. Three of
   them do, and each of those three opens with a plainer sentence first,
   because the canonical wording is precise rather than easy and the tier the
   landing page is held to is the one that decides which comes first.
3. **What keeps it.** The concrete mechanism in this repository that would have
   to be removed before the principle could quietly stop being true, with the
   file, rule or citation named. A principle with no mechanism is a slogan, and
   this section is what stops the list from becoming ten of those.

Nothing here is new policy. Every one of these was already true of GEAR and
already enforced somewhere; what was missing was the list.

*Held by:* `tools/coherence-check.mjs` check 12, which reads the names and the
plain sentences out of THIS file and fails the build if either page has
reworded one or dropped one. This document is the source; the two pages are
copies of it.

**Language.** The list is in English on both pages, which is the state of the
reference pages generally: GEAR's Spanish covers the assessment and the page
written to the person being assessed, and `tools/i18n-check.mjs` holds parity
over the UI string tables that produce those two. The landing page and
`/about` are read by the people who RUN coordinated entry, and neither has
a translation table to be short by one. When the reference pages are
translated, these ten sentences are part of that work and not a special case.

---

### 1. Placement, not a score

> You are never turned into a number. No vulnerability score, no rank, and no queue position exists anywhere in GEAR.

**What keeps it.** There is no scoring code to remove, because none was ever
written: no engine in `packages/assessment-engine/src/` returns a number that
orders one person against another, and every determination is a named category
or a documented status. `PROHIBITED_SCORING_TERMS` and the guards in
`packages/test-scenarios/src/guards.test.ts` fail the build if a scoring
vocabulary appears. This is the Model 3 architecture: GEAR establishes facts, and something else
does the ordering.

### 2. Person-centered

> You choose what to answer, and you can stop at any time.

**What keeps it.** Every one of the 38 items in the instrument carries
`allowUnknown` and `allowDecline`, and they are not defaults: they are
`z.literal(true)` in `ItemSchema` (`packages/instrument-schema/src/index.ts`),
so a question that a person cannot decline does not parse and the instrument
does not load. A declined answer is reported as declined and never coerced to
"no" (`packages/assessment-engine/src/decline-semantics.test.ts`), and the
honesty floor in `packages/test-scenarios/src/honestAnswers.test.ts` proves an
honest answer is never treated worse than "I do not know" would have been.
CPD-17-01 II.B.11.

### 3. Trauma-informed

> Safety answers stay off the printed page, and an emergency gets live help first.

**What keeps it.** The safety screen runs first and routes an emergency to live
help before anything else is asked; it is workflow, and no determination reads
it for allocation. Safety-related fields are suppressed from the printed page
and from the downloaded record unless the opt-in box is ticked, and that is
measured rather than asserted: `assurance/print-safety.mjs` walks a session to
a Category 4 result, prints it, downloads it, and fails if a safety term
survives either artifact. No field jargon is put in front of the person: the
tier-1 reading level in `packages/test-scenarios/src/readability.test.ts`
governs every string they read.

### 4. Every determination explains itself

> Ask why, and the page tells you. Every rule it uses is published.

**What keeps it.** `reasoningTrace` is a required field on the output schema
(`packages/output-schema/src/index.ts`), so a result that cannot say what
produced it is not a valid result. The trace is rendered on the page, rule by
rule, with the answers each rule read; the audit-trail section on the result
page prints the whole of it. Every question is published at `/questions` with
its evidence and known risks at `/evidence`, and a question with no register
entry fails the build.

### 5. Honest about doubt

> When the answers cannot settle it, GEAR says so instead of guessing.

**What keeps it.** `unable_to_determine` and `indeterminate` are real
determination values, not error states: they are returned by
`evaluateHousingSupportNeed.ts` and read by `buildInterventionDiscussionSet.ts`
and `prioritizationFacts.ts` like any other value. Missing information is named
as declined, unknown or not asked rather than counted as absence, and
`packages/test-scenarios/src/missingnessGate.test.ts` holds that. A record can
also carry a bounded answer (a floor rather than a point) and the trace says
which it is.

### 6. Nothing you say can screen you out

> No answer you give can push you down a list or shut a door.

**What keeps it.** `packages/test-scenarios/src/screeningOut.test.ts` runs on
every commit and proves that none of HUD's banned factors (too little or no
income, substance use, criminal record, domestic violence history, evictions or
poor credit, service resistance) changes any determination, that no banned
factor is even asked, and that no module gate references one. CPD-17-01 II.B.4.

### 7. The community decides

> GEAR does not pick who comes first. Your community's adopted written standards decide who is prioritized, and in what order.

**What keeps it.** The boundary is architectural, not a disclaimer: with no
score to compete with it, a community's written standards are the only
prioritization layer there is. A community's configuration lives in
`configs/<deployment>/` and can never reach a shared engine
(`docs/RELEASE_POLICY.md` section 6), and `tools/build-deployment.mjs` refuses
to build a deployment whose configuration names neither its adopted written
standards nor a contact for asking that a result be reviewed, unless that
deployment declares itself scenario testing. 24 CFR 578.7(a)(9); CPD-17-01
II.B.3.

### 8. HUD's rules, named

> GEAR follows HUD's rules for these questions, and names them on the page.

**What keeps it.** Chronic homelessness is computed to the definition at 24 CFR
578.3, with the arithmetic shown and the documentation still needed listed
beside it (`docs/CHRONICITY_RULES.md`). Every requirement in HUD Notice
CPD-17-01 is mapped to what GEAR does, and to where a reviewer can check it, in
`docs/COMPLIANCE_CROSSWALK.md` and on the public `/crosswalk` page. That
mapping is our reading of the notice and not HUD's ruling, and the page says
so. GEAR is not approved or endorsed by HUD.

### 9. Plain words

> Every page says what it means in words a person can read.

**What keeps it.** Three reading tiers, one machine:
`packages/test-scenarios/src/readability.test.ts` fails the build on any
client-facing string above grade 6.0 or averaging more than 16 words a
sentence, and on any caseworker-facing or landing string above grade 8.0 or
running past 20 words. Every page also carries a plain-words box under its
opening, which `tools/coherence-check.mjs` check 7 requires and check 10
positions. `tools/language-check.mjs` holds the person-first rule and
`tools/no-emdash.mjs` the punctuation one.

### 10. Your answers stay with you

> Your answers stay on your device. They are never saved and never sent, and closing the page erases them. GEAR sends two bare counts: one that the assessment page was opened, one that it was finished. No answers are in them. The other pages record that a page was opened, when, and whether anyone read it. None of that says who you are. Google Analytics and an error reporter also run on these pages, never on the assessment. The About page has the details. Anything you print or save is your own copy and outlives the page.

**What keeps it.** There is no server to store an answer in: the assessment
runs in the browser and the record lives in memory only. That claim is measured
rather than asserted. `assurance/telemetry-off.mjs` walks a whole assessment in
all three ways of answering with every network request intercepted, and fails
if one goes anywhere but the page's own origin and the bare first-party
counter. The three site scripts return early on `/assessment`, and none of them
loads at all when a browser sends Global Privacy Control. From v0.90.0 the
page-view record the rest of the site keeps is named in that gate too, and one
request to it from `/assessment` fails the release. What that record holds, and
the two random ids in it that die with the page and with the tab, is set out on
`/about#privacy`. CPD-17-01 II.B.12.

---

## What this list is not

It is not a claim to be unbiased. No instrument can honestly make that one, and
`/about` says so, in "What GEAR is".

It is not a claim that GEAR is validated. It is a public beta, offered as is,
and the badge on every page says that before anything else on the page does.

It is not a settlement. A principle here can be argued with through the public
register like any other change, and a change to one of these ten is a `network`
scope change under `docs/RELEASE_POLICY.md` section 6, which means the full
rubric before anything is built.
