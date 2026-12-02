# The GEAR design system

One page. It exists so that the next round cannot rebuild the site out of
parts again.

GEAR is one product. A reader moves between the landing page, the assessment,
the questions, the evidence behind them, the HUD alignment page, the HMIS and
study pages, the adoption page (`/adopt`, v0.104.0) and the About page
(`/about`, v0.105.0; it was the governance page) in a single sitting, and every
one of those has to feel like the same thing made by the same people. Up to
v0.75.0 it did not: the same page section was written four different ways, one
per page; the plain-words box existed on four pages and not on the other four;
two pages put a mark on every heading and two put one on none; and each of the
four promises GEAR makes most often was spelled three or four different ways
on pages a reader compares side by side.

None of that is visible to somebody reading one page at a time, which is why
it survived two simplification passes. The rules below are the fix. Each one
is held by a machine as well as by this document, and the check is named
beside it, because a convention nobody can fail is a convention that drifts
back one sentence at a time. That lesson is the em-dash rule's (89 of them on
this repo alone) and the person-first rule's, and it is written into
`tools/no-emdash.mjs` and `tools/language-check.mjs` for the same reason.

---

## 1. Containers: the whole allowed set

A container is a thing with an edge: a rule above it, a border around it, or a
background behind it. There are five, and there may not be a sixth without an
argument made here first.

| Container | What it is | Where |
|---|---|---|
| `.sect` | **A section of a page.** One hairline above it, one rhythm. The only divider any reference page uses. | Every page |
| `.sect--entry` | The one modifier: a section that is a **record in a list of records** rather than part of an argument. Tighter, because ninety of them at the full rhythm is a page of air. | none served since v0.105.0 (it was `changelog.html`, now removed); the rule stays for the next list of records |
| `.card` | **A bordered box holding one thing**: one output, one question, one proposal, one action. Modifiers exist (`.door`, `.way`, `.creditcard`, `.dcard`, `.qitem`, `.evd`, `.scard`) and each adds one edge or one accent, never a new shape. `.door--person` carries the safe-green top rule the participant card had (v0.104.0). | Landing, questions, evidence, results, adoption page |
| `.plain` | **The plain-words box.** One rule down the left, the label "In plain words", one short paragraph. Nothing else is ever drawn this way. | Every page |
| `.warn` | **A boxed notice inside a card.** Amber. The record is incomplete or waiting on something, or the reader is being told a limit of the tool. | Results, and once on a reference page: the formal no-warranty paragraph at `/about#as-is`, which opens with its label in bold (v0.101.0). A limit of the tool is exactly what this container says, so it is the existing container and not a sixth one, and it is conspicuous without a wall of capitals |

Everything else on a page is prose, a list, a chip or a heading. Those are not
containers and do not get an edge.

**A table is a list with columns, not a container (v0.104.0).** The adoption
page's comparison (`table.cmp`) has hairlines between its rows, the same line a
`.sect` draws, and no box around it. Below 700px it stops being a grid and
becomes one block per row, each cell carrying its column's name, so nothing
scrolls sideways at 320px. A second table anywhere takes the same class.

Six landing-only shapes were removed in v0.78.0 with the four sections they
drew (`.cardgrid`, `.twocol` with `.tside` and `.tlist`, `.plist--four`,
`.morelist`, `.exline`, `.roadline`). Each existed for one block on one page,
which is how the front page ended up as four different shapes saying the same
four things. `docs/CONTENT_MAP.md` records where each of those concepts lives
now, and it is the document to read before adding a section anywhere.

**No inline `style=` attribute inside a `<main>`, anywhere, ever.** There were
120 of them across four pages before v0.75.0, and every one was a rule no
stylesheet could see and no reviewer could diff: that is exactly how the same
page section ended up at 30px on one page, 22px on another, 18px on a third
and 18px-with-no-rule on a fourth. If a block needs space, it gets a class.
The one spacing utility is `.spaced`; the one text utility is `.lead`, the
bold that opens a paragraph and names what the paragraph is about.

*Held by:* `tools/coherence-check.mjs` check 9. It fails the build on any
inline style inside a `<main>` and on any `<section>` whose class is not in
the allowlist.

---

## 2. The page opening: four things, in this order

Every page a person can read opens the same way, and nothing else comes first.

1. **`<h1>`**, carrying the page's own mark (see the icon rule).
2. **One sentence** saying what this page is for. Not a slogan. If the page
   cannot be summarised in one sentence, the page is doing two jobs.
3. **The beta badge**, in the canonical wording (see canonical phrasings).
4. **The plain-words box**: the same sentence again, in plain language, for a
   reader who is in a housing crisis rather than running one.

**The badge row may carry one quiet line under the badge** (`.badgenote`, a
plain paragraph with no edge: it is text, not a sixth container). It exists for
one thing: from v0.100.0 until 2027-01-29 it says, once per page, that GEAR was
called HEAT, for readers who knew the old name.
`tools/name-check.mjs` reads the sentence and its end date from
`configs/rename.json` and fails the gate once the date has passed and the line
is still there.

Only then does content start. An `<h2>` before step 4 is a page that starts
talking before it has said what it is.

The h1 is the page's purpose, not its mood. "Trust the process, not the
designer" was the governance page's h1 for months, until the h1 said what the
page was for. The page is `/about` since v0.105.0 and its h1 says "About GEAR":
a reader arriving from a nav slot labelled About lands on a title that agrees
with it.

`assessment.html` is the one exception, stated rather than assumed: its
`<main>` is an empty div the app fills at runtime, so it has no markup to hold
this. The app's own intro screen does the same job.

*Held by:* `tools/coherence-check.mjs` check 10 (all four, in order),
`packages/test-scenarios/src/readability.test.ts` (every page has exactly one
page-level box, above its first `h2`).

### The header says where you are

The page shell is byte-identical on every page except the three things that
are *about* the page: the label beside the wordmark, the `<title>`, and which
nav slot is marked current.

- **The label is the words the reader clicked.** If they clicked a nav slot
  called Questions they land on a page whose header says Questions. It may add
  to that ("Assessment &middot; beta preview") and may not replace it.
- **The title is that label plus `· GEAR`.** Nothing else, except that until
  2027-01-29 every title also ends `(formerly HEAT)`, read from
  `configs/rename.json` (v0.100.0).
- Two exemptions, both stated: the landing page's label is the wordmark's own
  expansion, because "Home" is not the name of the site; and the reference
  pages (the Evidence Register, HUD alignment, HMIS, the study) have no nav
  slot since v0.105.0 (they are reached from `/adopt`, `/about` and each
  other), so each names itself.

*Held by:* `tools/coherence-check.mjs` check 11.

### The same nav, twice, top and bottom (v0.80.0)

> "navigation menu should also be available at bottom of page in footer"

The five slots (v0.105.0: Home, Assessment, Questions, Get GEAR, About; there
were seven), in the header's order, with the header's marks, above the
footer's own content and leaving its link order rule intact. A reader who has
read to the bottom of a long page should not have to travel back up to move.

Three things it is, and one it is not. It is **chrome**, so it is
byte-identical on all eight pages and check 4 compares it that way. It is a
**labelled landmark**, "Site sections, footer", because two navigations with
one name read as "navigation, navigation" in a screen reader's landmark list.
And it **marks the current page the same way the header does**, with
`aria-current="page"` on the same slot, which check 5 now verifies in both
navs at once. It is not a second, longer list: a footer that offers more than
the header is a site with two answers to what it contains.

---

## 3. The plain-words box

One component. Same markup, same glyph, same label, whether it was typed by
hand or emitted by a generator.

- It **opens the block it summarises**: directly under that block's heading,
  or as the last item of the page opening. Never at the foot of an
  introduction, which is a summary a reader meets after the thing it was meant
  to save them from.
- The label is **"In plain words"**, those three words, everywhere. The
  Evidence Register's entry boxes said "What this question is for, in plain
  words" until v0.75.0, which is how one component quietly becomes two.
- It is held to **grade 6.0 and 16 words a sentence**, the same tier as
  everything a person being assessed reads.
- Levels it is allowed at: under the `h1` (the page, mandatory on every page),
  under an `h2` (a section: mandatory on About, HUD alignment and the
  Evidence Register's groups), and under an `h3` (one record: the Evidence
  Register's 38 entries). Nowhere else.

*Held by:* `tools/coherence-check.mjs` check 7 and the `plain words` blocks in
`readability.test.ts`.

---

## 4. The icon rule

Marks are a map of the page, not decoration.

- **Every `h1` and every `h2` inside a `<main>` opens with exactly one
  `svg.hicon`,** as its first child.
- **`h3` and below never carry one.** If everything has a mark, nothing is
  marked.
- **One exception:** a heading that titles one **record in a list of records**
  carries none (`.sect--entry`). The changelog's 90 release headings and the
  register's proposal titles were that case until both pages were removed in
  v0.105.0; ninety copies of one icon would say nothing.
- The mark is drawn from the page's or the section's own vocabulary
  (`SECT_ICONS` in `apps/web/src/app.ts`, `MARKS` in the generators), in the
  cyan accent, at 20px on an `h1` and 22px on an `h2`. The hero `h1` scales its
  mark with the headline.
- **A mark is never the only carrier of meaning.** Every state that is drawn
  in colour or as a glyph also carries a word. That rule is older than this
  document and was on `/governance` (until v0.105.0) under "Color, and five words that stay
  separate".

Inside the assessment the rule applies to CARDS, which is section 5. A
question screen's `h1` is the question itself and carries no mark: it is a
prompt a person is being read, not the title of a page, and a cyan glyph in
front of "Are you in danger right now?" would be decoration on the one screen
that can least afford any.

*Held by:* `tools/coherence-check.mjs` check 8, over every `h1` and `h2` on
every served page.

### 4b. The third kind of mark: the sprite (v0.77.0)

Two kinds of mark were enough while there were two jobs: `svg.hicon` maps the
page (an `h1` or an `h2`), and `svg.picon` labels a control in the chrome (a
nav slot, a theme button, the plain-words label, the feedback button). The
owner asked for a third: "more icons on the site to help people visually
understand different sections and stuff. Icons are free, I don't want clutter."

Both halves of that are the rule. A third kind of mark is where an icon system
usually stops being a vocabulary and becomes decoration, one nice touch at a
time, so it arrives with a fixed set, a table saying what each one means, and
an allowlist of the places one may appear.

- The set is `tools/sprite.mjs`, and it is the ONLY place a new mark is drawn.
  `tools/build-sprite.mjs` injects it, byte for byte, into every served page
  between its `<!-- sprite:start -->` markers, the way the shell is identical
  everywhere else.
- One instance is one line, and it carries its size as ATTRIBUTES as well as
  CSS, because an `svg` with nothing but a class fills its container the moment
  the stylesheet is late (the register callout rendered at 1040px square on the
  homepage that way):

  ```html
  <svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-out-chronic"/></svg>
  ```

- **A mark is never the only carrier of meaning.** The words are always beside
  it, in the same element (WCAG 1.1.1, 1.4.1). Every `.uicon` is
  `aria-hidden`, so a screen reader reads the row and never the glyph.
- **No mark is ever drawn in a traffic-light colour.** Status colour is a
  separate contract owned by the four status words of the colour contract (section 4c). A mark in
  a list is `--cyan`, or `--muted` where the row is a record rather than a
  claim, and `tools/contrast-check.mjs` measures both as glyphs in all four
  palettes.
- **One determination is one shape, everywhere it is drawn.** The six output
  marks are the same path data in the sprite, in `SECT_ICONS` in
  `apps/web/src/app.ts`, and in `MARKS` in `tools/build-questions.mjs`. Check
  13d compares them and fails the build if one of the four surfaces starts
  drawing chronic homelessness as something other than the calendar.

**The set.** Fifty-four symbols, and a symbol with no row here does not exist.

| Symbol | What it means | Where it is drawn |
|---|---|---|
| `i-out-immediate` | Immediate action, the safety screen | Landing sample row, result page (`siren`) |
| `i-out-category` | Which HUD homeless definition applies | Landing sample row, result page (`book`) |
| `i-out-chronic` | Chronic homelessness, and its documentation | Landing sample row, result page, questions page group (`calendar`) |
| `i-out-docs` | Documentation still to collect | Landing sample row, result page (`clipboard`) |
| `i-out-support` | Support planning level | Landing sample row, result page (`layers`) |
| `i-out-options` | Interventions to discuss | Landing sample row, result page (`chat`) |
| `i-pr-noscore` | Placement, not a score | Principle 1 |
| `i-pr-person` | Person-centered | Principle 2 |
| `i-pr-safety` | Trauma-informed (the safety group's own shield) | Principle 3 |
| `i-pr-explain` | Every determination explains itself | Principle 4 |
| `i-pr-doubt` | Honest about doubt | Principle 5 |
| `i-pr-door` | Nothing you say can screen you out (the quick exit's door) | Principle 6 |
| `i-pr-community` | The community decides (the boundary section's scale) | Principle 7 |
| `i-pr-hud` | HUD's rules, named (the HUD alignment nav mark) | Principle 8 |
| `i-pr-plain` | Plain words (the plain-words label's own bubble) | Principle 9 |
| `i-pr-private` | Your answers stay with you | Principle 10 |
| `i-st-beta` | Public beta, offered as is | The beta badge, on every page |
| `i-st-offered` | This community offers this | Community settings |
| `i-st-not-offered` | This community does not offer this | Community settings |
| `i-st-record` | This answer came from a record and is not confirmed yet | The review screen |
| `i-ans-yes` | The person answered yes | Question screens and the review screen, on yes/no items only |
| `i-ans-no` | The person answered no | Question screens and the review screen, on yes/no items only |
| `i-iv-psh` | Permanent Supportive Housing | The options-to-discuss list |
| `i-iv-rrh` | Rapid Re-Housing | The options-to-discuss list |
| `i-iv-th` | Transitional Housing | The options-to-discuss list |
| `i-iv-shelter` | Emergency shelter | The options-to-discuss list |
| `i-iv-safehaven` | Safe Haven | The options-to-discuss list |
| `i-iv-prevention` | Prevention or diversion conversation | The options-to-discuss list |
| `i-iv-outreach` | Street outreach engagement | The options-to-discuss list |
| `i-ui-textsize` | The size of the text on the page | The header's text size button, once per page (v0.82.0) |
| `i-door-help` | A person who needs help with housing (a house with a heart) | The home page's first door (v0.104.0) |
| `i-door-assessor` | Someone who assesses people (a clipboard with a person) | The home page's second door |
| `i-door-coc` | A CoC or an agency (a group of people) | The home page's third door, and the adoption page's `h1` |
| `i-door-build` | Someone who builds or studies tools (code brackets) | The home page's fourth door |
| `i-way-online` | Use GEAR online now (a browser window) | Way 1 on the adoption page, its card and its table row |
| `i-way-host` | Host your own copy (an upload to a cloud) | Way 2, card and table row |
| `i-way-setup` | Set it up for your CoC (settings sliders) | Way 3, card and table row |
| `i-row-way` | Which way (a signpost) | The comparison table's first column head, and the ways section's `h2` |
| `i-row-fits` | Who a way fits | A way card's first row, and its column head |
| `i-row-takes` | What a way takes: time, tools, setup (a clock) | A way card's second row, and the Setup column head |
| `i-row-change` | What a copy may change, and saying that a copy was changed (a pencil) | A way card's third row, its column head, and reuse rule 3 |
| `i-row-fixed` | What stays the same (a lock) | A way card's fourth row |
| `i-row-cost` | What a way costs (a price tag) | The Cost column head |
| `i-kit-checklist` | The deployment checklist | The adoption kit |
| `i-kit-template` | The written standards template (a page of blanks) | The adoption kit |
| `i-kit-training` | Assessor training | The adoption kit |
| `i-kit-hmis` | GEAR and HMIS (a database) | The adoption kit |
| `i-kit-print` | The questions, to print | The adoption kit |
| `i-kit-use` | Intended use (a target) | The adoption kit |
| `i-kit-caution` | Before you change anything (a caution triangle, in cyan, never a status colour) | The adoption kit |
| `i-rule-free` | Free to use, no permission needed (an open lock) | Reuse rule 1 |
| `i-rule-credit` | Give credit (quotation marks) | Reuse rule 2, and the reuse section's `h2` |
| `i-release` | A released version of GEAR (a package) | The adoption page's version line and its `h2`; the version history row on `/about` |
| `i-ab-check` | Check GEAR's work: a published reference page (a magnifier with a tick) | `/about`, "What GEAR is" |
| `i-ab-send` | Something this site sends, and what is in it (a paper plane) | `/about`, privacy |
| `i-ab-language` | Language access (a globe) | `/about`, rights |
| `i-ab-access` | Accessibility (a figure with open arms) | `/about`, rights |
| `i-ab-maker` | Who makes GEAR (a heart: a labor of love) | `/about`, the as-is notice |
| `i-ab-about` | The About page itself (an i in a circle), where another page points at it | `/adopt`, "Check GEAR's work" |

**One mark, at one size (v0.81.1), and now on one button (v0.82.0).** The
control used to draw a bare wire letter A on each of three radio options at 11,
13 and 15px: self-demonstrating, and it broke the icon rule three times in one
control, because a 24-unit box at a fixed 2-unit stroke renders that stroke at
about 0.9px in an 11px frame and 1.25px in a 15px one, so the three marks were
three weights of ink. The mark is now the international convention, a large
letterform beside a small one, drawn once at the size every other header mark
is drawn, and the percentage beside it carries the difference in words that the
accessible name announces. The small letter is a lowercase a rather than a
second A: two triangles merge into one smudge at 15px, a bowl beside a triangle
is still two shapes. `i-ui-textsize` is the one symbol a `.picon` references
rather than a `.uicon`: it was drawn 24 times on the served site when it had
three options on eight pages, which is the arithmetic the sprite exists to
answer, and it is drawn eight times now that the control is one button. It sits
in no slot, because the slot allowlist governs `.uicon` inside `<main>` and
this is chrome.

**The slots.** A `.uicon` may appear inside these classes and nowhere else.
The list is in `SLOTS` in `tools/sprite.mjs` and check 13c walks the tag stack
of every page to enforce it, which is what stops "one more icon here" from
being a one-line change.

| Slot | What it is |
|---|---|
| `.badge` | The beta badge |
| `.pri` | One principle in the principles list |
| `.srow__k` | One determination in a sample result card |
| `.cardh` | A card heading on a result page. It was the landing page's row of four output cards too, until v0.78.0 folded them into the sample result card above them |
| `.cset` | One community setting that is offered or not offered |
| `.recnote` | An answer from the record, waiting to be confirmed |
| `.catline` | The HUD homeless definition category named on a result (v0.80.0) |
| `.ivrow` | One intervention type in the options-to-discuss list (v0.80.0) |
| `.ansg` | The neutral yes / no mark beside a person's own answer. The one entry where the class is on the MARK rather than on a container, because the pair is a mark and not a box (v0.80.0) |
| `.chip` | A determination pill whose colour says which KIND, or says nothing at all. The mark names which output it is and replaces the pill's generic dot, so one pill never draws two glyphs (v0.81.0). A pill whose colour says which STATE keeps its family's own glyph and takes no mark |
| `.dval` | A value the person GAVE rather than a determination GEAR reached, where that value was a yes or a no (v0.81.0) |
| `.door__t` | The title of one of the home page's four doors, naming who the door is for (v0.104.0) |
| `.way__t` | The title of one way to use GEAR on the adoption page (v0.104.0) |
| `.irow` | One labelled row in a list on the adoption page (a fact about a way, a kit item, a reuse rule, the version line; v0.104.0) or on `/about` (a reference page, a thing sent, a right, a license, a part of the as-is notice; v0.105.0) |
| `.tabh` | A heading cell of the adoption page's comparison table: a column head, or a row's way (v0.104.0) |

**Four places that were considered and left alone**, because the point of a
list like this is what it excludes:

- The footer. Two links and a copyright line do not need marks, and the footer
  is the quietest thing on the page on purpose.
- The plain-words label and the assessment's mode chooser. Both already carry a
  mark from the same family, held byte for byte by check 7 and by the app's own
  `ICONS` map, and converting them to the sprite would have been churn with no
  change on the screen. They are in the table's spirit and named here so the
  next round does not "fix" them. The text size mark went into the sprite in
  v0.81.1 for the opposite reason: it was being redrawn, and a mark that is
  changing is a mark that should have one definition before it changes.
- The `h3` headings inside the Evidence Register's entries and the register's
  proposals. They are records in a list of records, which is the exception the
  icon rule has always carried.
- Body prose. A mark inside a sentence is decoration, always.

*Held by:* `tools/coherence-check.mjs` check 13 (a: the sprite is on every
page; b: the sprite and this table name the same symbols; c: every instance
names a real symbol and sits in a slot; d: one determination, one shape).

---

### 4c. The colour contract (v0.80.0)

This supersedes the one line that used to say "no mark is ever drawn in a
traffic-light colour, determinations are uniform cyan". That line was right
about half the problem and it was the half the owner pushed back on:

> "I don't want to look at an assessment or category or info on the site and
> think, oh, they are both cyan, so they are equal. I want to be able to gauge
> things by color and icons when it doesn't go against best practice."

Uniform cyan is an anti-ranking promise, and it was also flattening things
that are not ranks at all. The contract now draws the line where the
difference actually is, in five rules. The evidence behind each one, with the
citations and with the places the evidence is thin, is
`docs/VISUAL_ENCODING_RESEARCH.md`.

**a. NOMINAL things may carry a categorical hue.** Kinds, not ranks. Today
that is the four HUD homeless-definition categories and nothing else. They are
four legal routes under 24 CFR 578.3, not four rungs, so a hue adds a layer
without adding an order.

**b. ORDINAL things stay uniform cyan. This does not move.** The four
support-planning bands, and anything that reads as rank, priority or queue
position. Colouring a rank teaches a reader the order before they have read a
word of it, and the order would be over people. This is principle 1 and it is
older than this document.

**c. RECORD AND WORKFLOW STATE keeps the status families it already had.**
Document collected or still needed, an intervention this community does or
does not offer, an answer confirmed from a record or not yet confirmed, a
question answered or skipped, flag states. Red, amber, green and cyan, exactly
as the four status words of the colour contract (section 4c) define them. This is where a tick
and a cross legitimately live, because a document really can be missing.

**d. THE PERSON'S OWN ANSWERS GET A NEUTRAL GLYPH PAIR, NEVER A VALENCED
ONE.** A check for yes, a short bar for no, both in the same neutral ink, and
never an X and never red or green. GEAR promises "Nothing you say can screen
you out"; a red X beside somebody's own answer tells them they failed a
question that cannot be failed, and it would be the loudest thing on the
screen. Shape does the differentiating the owner asked for, and valence would
undo a promise. Drawn only where an item's options are exactly yes and no: an
item with a third option is not a yes/no question, and marking two of its
three options is a hint about which two answers matter.

**e. COLOUR NEVER CARRIES MEANING ALONE, ANYWHERE.** Icon, then full text
label, then colour, in that order of reliance (WCAG 1.4.1). Colour is the last
and the least of the three, and removing it must cost a reader nothing.

#### The palette

Taken from the **UK Analysis Function categorical palette**
(https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-colours-in-charts/),
which was chosen over ColorBrewer and IBM Carbon for one reason a reviewer can
check: it is the only one of the three that publishes hex values together with
a contrast matrix and a statement that the set is distinct in greyscale.
Lightness is tuned per theme and hue is not, because `#12436D` reads on white
and disappears on `#0f1419`.

| Token | Category, and the palette colour it is | Light | Dark |
|---|---|---|---|
| `--cat1` | Category 1, Literally Homeless. Palette dark blue | `#12436D` | `#7AB0E2` |
| `--cat2` | Category 2, Imminent Risk of Homelessness. Palette turquoise | `#0F7268` | `#8FE9DB` |
| `--cat3` | Category 3, Homeless Under Other Federal Statutes. Palette dark pink | `#8E1A5A` | `#DE7BAB` |
| `--cat4` | Category 4, Fleeing or Attempting to Flee Domestic Violence. Palette light purple | `#6A4C9C` | `#B195EE` |

Four things about that table.

- **The mapping rule is written down** because an unwritten one drifts: the
  palette's published order maps to the categories' regulatory paragraph
  order. Nothing is assigned by severity.
- **`--cat3` is declared and held empty.** Category 3 turns on eligibility
  under another federal statute, which GEAR does not assess, so no
  determination value reaches it. Its hue exists so the set stays four and a
  later release cannot invent a fifth.
- **The palette's orange (`#F46A25`) is deliberately not used.** GEAR's status
  system already owns amber for "this record needs a second look", and an
  orange category badge beside an amber documentation flag would put a status
  meaning on a person's category, which is the exact failure rule (b) exists
  to stop. The palette's light purple is taken in its place, which keeps the
  greyscale and colour-blind checks the source performed. Do not "restore" the
  orange.
- **The colour-vision palettes do not remap these four.** Every other family
  is remapped there because the defaults confuse; this set is already checked
  against colour-blindness simulators by its publisher, so overriding it would
  replace a tested set with an untested one.

#### Where a hue may be spent

One component, `.catline`, and one builder, `categoryLine()` in
`apps/web/src/app.ts`. It draws the shared HUD-category mark, the category
number and HUD's own name for that paragraph, and the hue only confirms what
those three already say. A category GEAR could not name takes no hue at all,
because "unable to determine" is not a fifth kind and a fifth colour would
read as one.

**Two shapes, and the second one is the point (v0.81.0).** `.catline` is a
block line inside the reasoning drawer and `.catline--chip` is the same
component at pill size, on the record card, on the drawer's own summary row,
and on the landing page's sample. It exists because v0.80.0 spent the hue in
the block variant only, which is inside a `<details>` that is closed by
default, so the record card a reader meets first still said "Category 1:
literally homeless" in exactly the cyan it said everything else in. The rule
that was written and the rule that reached the screen were different rules.
The pill's words are the determination's own label, which already opens with
the category number, so the colour still only confirms what the words say.

The check that used to hold this said `categoryLine()` may be called **once**,
which was a proxy for "only on the HUD category" and was the proxy that cost
the change its point. It now says: at least once, every call reads the HUD
category, a pill variant exists, and the class is never written by hand
outside the builder.

#### Intervention types get a shape, not a hue

The owner's request named categories and intervention types together, and the
answer is different for the two. Four is the published maximum for a
categorical palette, distinctness degrades past it, and seven colour-blind
safe hues that also avoid GEAR's four status families do not exist. So the
seven intervention types are told apart by **shape**: one sprite mark each,
in the icon table above, with the full name always beside it. Shape is the
categorical channel Okabe and Ito name second after colour, and this is
following the guidance rather than ignoring it.

*Held by:* `tools/encoding-check.mjs` (the hues are declared once, spent only
inside `.catline`, match this table value for value, and `categoryLine()` is
called on the HUD category and on nothing else), `tools/contrast-check.mjs`
(every hue at 4.5:1 as ink and 3:1 as a glyph, on both backgrounds, in all
four palettes), and the greyscale pass in
`assurance/visual-encoding.mjs` (every state still readable with colour
removed).

---

## 4f. The pill rule: what earns one, and what does not (v0.81.0)

The owner, looking at a screenshot of the record card that section 4c was
supposed to have fixed:

> "I don't want to look at an assessment or category or info on the site and
> think, oh, they are both cyan, so they are equal."

That is the same sentence 4c was written for, said a second time about the
same screen, because 4c's answer had been a colour and the colour landed
inside a drawer. What the card actually showed was eight rows in one
treatment: a chronic-homelessness determination, a document count, the number
14, the number 2, where somebody slept, a No, a Yes. GEAR decided one of
those eight.

**More colour was not the fix. Hierarchy was.** The evidence is
`docs/VISUAL_ENCODING_RESEARCH.md` section 7, and the sharpest part of it is a
boundary two GOV.UK components draw between them: the Tag component is for
"the status of something", and a person's own responses go in a Summary list,
as plain key and value rows with no tag at all.

### The rule, in two sentences

**A pill is GEAR's own output.** A determination the tool reached, or a state
of the record the tool is tracking. Those two things, and nothing else, get the
border, the weight and the mark.

**A value the person gave is not an output.** A count, a yes, a no, where they
stayed last night: the tool decided none of it, it was told. It renders as
`dataValue()`, plain in the row, one weight quieter than the pill beside it.
Dressing an answer as a determination is how a tool that decides nothing ends
up looking like a tool that decided seven things.

### What earns a pill

| Row | Pill? | Why |
|---|---|---|
| HUD homeless definition | Yes | A determination. Nominal, so it carries its category's hue |
| Immediate action | Yes | A determination, and workflow urgency, so it carries the status family |
| Chronic homelessness status | Yes | A determination. Uniform, with its own mark |
| Support planning level | Yes | A determination. Uniform, and it stays uniform: see below |
| Documentation still to collect | Yes | A state of the FILE. The status family, with a tick or the record mark |
| Information quality | Yes | A state of the RECORD. The amber family, as it always was |
| Interventions to discuss, and each disposition | Yes | GEAR's own output, one sprite shape per type |
| Months without housing, separate times, any count | **No** | A number the person gave |
| Where they stayed last night | **No** | An answer the person gave |
| Veteran in the household, disabling condition reported | **No** | An answer the person gave, with the neutral yes / no mark |
| Anything read back from the review screen | **No** | Answers, all of them |

### One pill, one mark, never two

Which mark a pill carries is decided by what its colour is doing, which is the
only version of this rule that stays consistent across all six outputs.

- **Colour says WHICH KIND (the category hue), or says nothing at all (the
  uniform cyan determination):** the pill carries its OUTPUT mark, `.chip--mk`
  drops the generic dot, and the pill's STATE is in its words.
- **Colour says WHAT STATE (`ok`, `alert`, `flagged`):** the pill keeps the
  glyph that family already owns (the tick, the bang, the triangle) and takes
  no output mark, because the row's own name has already said which output it
  is.
The mark goes in the pill even where the row's NAME already carries the same
one, and that repetition is deliberate rather than an oversight. Two of the six
outputs are uniform cyan and always will be, because one is a documentation
screen and one is a rank, so on the record card's assessment band the shape
inside the pill is the ONLY thing that tells "meets the duration test" from
"intensive stabilization planning" at a glance. A mark on the name says which
row you are in; a mark in the pill says what kind of thing the value is. On a
record somebody reads under pressure, that is a lab panel's redundancy and not
clutter.

Every family's glyph is a different SHAPE, which is what keeps the four apart
when the colour is removed. `tools/encoding-check.mjs` fails the build if two
of them ever draw the same one.

### Per output, as shipped

| Output | Treatment |
|---|---|
| **HUD homeless definition** | `.catline--chip`: the category's own hue from section 4c, the book mark, and the determination's words. On the record card, the drawer summary and the landing sample, not only in a drawer |
| **Immediate action** | The status family. Identified: red, filled, with the bang. None identified: the quietest pill on the page, a muted outline with the ring. Never a green all-clear, which was the v0.55 mistake |
| **Documentation still to collect** | The status family, because it describes the FILE. Clear: green with the tick. Outstanding: amber with the record mark, and the count in the words |
| **Chronic homelessness** | Uniform cyan, one class for every value it can take, told apart from its neighbour by the calendar inside its pill. Meeting the chronic definition is never styled as good news and never as bad |
| **Support planning level** | **Uniform cyan, with the layers mark inside the pill. No hue, no ramp, no fill, ever.** This is the one entry in this table that is not a design decision but a published promise: the bands are a rank, the rank would be over people, and GEAR's first principle is that no such ranking exists. It is written here beside the others so that a later round reads it as deliberate rather than as the one output somebody forgot to differentiate |
| **Interventions to discuss** | One sprite shape per type, from section 4c. Unchanged |

### What still holds, unchanged

Colour never carries meaning alone: icon, then full text label, then colour
(WCAG 1.4.1). Contrast passes in all four palettes at every text size step.
The greyscale render still distinguishes every state. 320 pixels at 150 per
cent still reflows without clipping.

*Held by:* `tools/encoding-check.mjs` check 7 (a plain value exists, is quieter
than a pill, and can reach no status or category colour; one pill carries one
mark; the four status glyphs are four different shapes; the neutral answer pair
reaches a displayed answer and not only a question screen),
`packages/test-scenarios/src/statusColors.test.ts` (what earns a pill, row by
row, on the facts card and on the landing page's copy of it), and
`assurance/visual-encoding.mjs` (the greyscale pass and the reflow pass).

---

## 4d. The disclosure, one pattern for the whole site (v0.80.0)

The owner, on the drawers headed by a count chip:

> "the area with like 3 option, 9 offers, etc., it's hard to tell that those
> expand/collapse and what's supposed to be happening in those sections."

He is describing a measured failure mode, not a preference. NN/g's 2020
first-click study (n=136) found that a header with **no** icon is
significantly more likely to be read as a link to another page than as
something that opens in place, and a bare count chip does not even say that
anything happens when you press it. GOV.UK hit the same defect on its own
accordion and fixed it with an arrow **plus** visible Show and Hide words.

Every disclosure on this site carries the same four things.

1. **A chevron** that points right when closed and turns down when open.
2. **A label naming the action and the object**, never a bare count: "Show the
   3 options to discuss" and "Hide the 3 options to discuss". The count is
   kept, because a count is useful; it moved inside the sentence instead of
   standing in for it.
3. **A target of at least 44 by 44 CSS pixels.** That is WCAG 2.5.5 Enhanced
   (AAA), not the 24 the AA line allows, and the whole summary row is the
   target rather than the chevron alone.
4. **A visible focus ring**, from the site-wide `:focus-visible` rule.

Three builders exist and there may not be a fourth: `dsection()` for a record
drawer, `fold()` for a small explanatory fold inside one, and the register's
own analysis panel, which carries the identical markup.

**They stay native `<details>` and `<summary>`.** The ARIA Authoring Practices
Guide asks for role `button`, and a `<summary>` is exposed as a button with an
expanded state by every current browser, so the requirement is met. Rebuilding
these as scripted buttons would cost the one property GEAR cannot lose: the
print stylesheet opens every drawer with no script running, which is what
keeps the "prints the full reasoning" promise on paper. A scripted disclosure
that fails to open on a printer is a broken promise where nobody can see it
fail.

*Held by:* `tools/encoding-check.mjs` (the chevron rotates on `[open]`, the
target is 44px, and every `<details>` in the source carries the pattern).

---

## 4e. The text size control (v0.80.0, one button since v0.82.0)

> "A font size button would be great too that showed changed based on the font
> size. Make sure the font size button works for the entire site. I've seen
> terrible font size buttons that only do titles or stupid stuff."

> "Can we combine into one button?"

Three steps, 100, 125 and 150 percent, in the header's display group beside the
theme and colour-vision controls, in the same box as the colour-vision toggle.
It is **one button that cycles**: it shows `Aa` and the percentage in force,
one press moves to the next step, and the third press comes back to 100.

**Why a cycling button is acceptable here, when it is usually the worst kind of
control.** A cycling button is a mystery box when the set is open, long, or
invisible: nothing tells you what you are on, what the next press does, or how
many presses get you home. None of that is true of this one. The set is closed
and it is three, so every step is at most two presses away; the current value
is drawn on the button as a percentage and is therefore never inferred; the
accessible name states the current step, the step the next press produces, and
the whole order ("Text size: 100 percent. Activate for 125 percent. Three
steps: 100, 125, 150, then back to 100."); and every change is announced
through the site's one status region. Anything wider than three steps, or any
set whose current value a reader could not see, goes back to a radio group.
This paragraph exists so that a later session does not read "cycling button"
as a defect and rebuild the three radios.

**Two details that are decisions, not implementation.** The percentage is drawn
by CSS from `data-textsize` on the root, which `theme-init.js` writes
pre-paint, so a reader who chose 150% never sees the button claim 100% while
the deferred script loads. And the button carries **no** `aria-pressed`: a
three-step setting has nothing true to say with a boolean, and the percentage
is the state.

**One declaration does the whole site**, and it is a **percentage** on the
root element rather than a pixel value. A px root font-size replaces the
reader's own browser preference instead of multiplying it, so somebody who had
already set 20px would be silently pushed back to 16. Everything else in
`heat.css` is rem, which is why the actual work in v0.80.0 was the pixel
audit: 19 px font-sizes and 87 px glyph and control boxes were converted,
because a control that grows the body copy and leaves the register cards, the
flag panel and every icon behind is the "only does titles" button the owner
told us about.

Nobody requires this control and nobody forbids it. W3C's Technique G178 is
sufficient for SC 1.4.4 and explicitly optional; GDS declined one on GOV.UK
and gave reasons. GEAR builds one because of who uses it: a shared office
computer, a library terminal, a phone handed across a desk, and a reader who
did not choose the machine and may never have changed a browser setting. That
is G178's stated beneficiary almost word for word, it is Inclusion Europe's
electronic standard 10 for Easy Read ("big and clear buttons to change the
size of the writing"), and CPD-17-01 II.B.5(c) names large type as an
accessible format a CoC has to be able to offer.

*Held by:* `tools/encoding-check.mjs` (no px font-size is served, anywhere,
and the root is a percentage); `assurance/visual-encoding.mjs` (every page,
every step, at 320 and at 390, failing on overflow or on overlapping text, and
checking that the button shows the step that is in force); `assurance/
a11y-semantics.mjs` (which presses the button in a browser and measures the
cycle, the name at each step, the announcement, the 44 by 44 target, the focus
ring, Enter and Space, and the root font-size actually moving); and
`packages/test-scenarios/src/prefs-language.test.ts` (the same cycle run
against a store it can inspect, plus the assertion that all eight pages ship
one button and no radios).

---

## 5. The card grammar

Every card on a result page is headed the same way: **one mark, then the
card's title, and nothing else.** A `dsection` drawer adds a verdict chip and a
hint to the summary row; nothing else may be added to a heading.

There is **one function** that builds a card heading, `heading()` in
`apps/web/src/app.ts`, and every card uses it. It was written out five lines at
a time in eight different places before v0.75.0, and two of the eight had
already forgotten the mark, which is how the card header itself and "Want more
detail?" ended up as the only two headings on the results page with no mark.

Card order on a result never changes: the record (`GEAR Assessment Card` or,
in the participant view, `For you`), then what to do, then what is still
needed, then the drawers holding the why.

---

## 5b, 5c, 5e, 5f. The register's card grammar (removed in v0.105.0)

These four sections described `/register`: its two views, its card written for
a tired reader, its folded "How this works" section and its reopened state.
The register was removed from both sites in v0.105.0 (D-178), with its page,
its scripts, its service and its tests, and `/register` now redirects to
`/adopt`. The sections are in the git history of this file. 5d below is not
about the register and stays.

### 5d. One "are you sure", and its safe half goes first (v0.88.1)

**The one line.** When a control is about to destroy a person's work, or hand
them a page that was not written to them, the screen asks in a `.divertcard`
built by `confirmCard()` in `apps/web/src/app.ts`, and there is no second way
of asking anywhere in the product.

There are two of these today, the question before Start over erases an
assessment and the question before a self-administered session opens the case
manager's page, and they were written out by hand one at a time until v0.88.1.
Five rules, and each one is a thing that was wrong with the hand-written one.

- **The brand accent, never the alert colour.** `.divertcard` is what this
  stylesheet uses for "the flow has paused to offer you something". Losing an
  afternoon of answers is a nuisance and not an emergency, and `.alertcard` is
  spent on danger (rule 4c c). An are-you-sure dressed as an alarm teaches a
  reader to read past alarms.
- **The safe half is first in the card and it is the primary button.** First,
  so it is one Tab from the heading and the top button under a thumb; primary,
  so it is the loud one. A confirmation whose destructive half is the easy one
  to hit has taught the reader to hit it.
- **It says what goes, countably.** Not "this cannot be undone": how many
  questions already have answers, and whether the finished page goes with
  them. A number a reader can check against their own screen is the only part
  of the sentence they can weigh.
- **Focus moves onto its heading and the whole card is scrolled into view.**
  Letting `focus()` do the scrolling scrolls the minimum, which put the heading
  on the bottom edge with both buttons below the fold, measured at 390 and at
  1440.
- **Escape presses the card's own cancel button**, so the key and the button
  can never come to mean different things, and that Escape does not count
  toward the two-Escape quick exit, which is the rule a glossary tip and the
  feedback dialog already follow. Cancelling puts the keyboard back on the
  control that raised the card.

Nothing about it is remembered. There is no preference and no "do not ask me
again": a safeguard that can be switched off is one the reader who most needs
it switched off weeks ago.

*Held by:* `packages/test-scenarios/src/proxyPreparation.test.ts`, which reads
all five rules out of the source, `tools/alignment-audit.mjs` (the card is an
audited view), and the tier 1 reading-level gate, which scores every sentence
on it in both languages.

---

## 6. Canonical phrasings

GEAR makes four promises constantly. Each has **one sentence**, and that
sentence appears byte for byte wherever the promise is made on a reference
page. The variants each replaced are in the `RETIRED` list in
`tools/coherence-check.mjs`, so a revert fails a check rather than landing on
a page.

| Concept | The sentence | Where |
|---|---|---|
| **Beta status** | `<b>Public beta.</b> Offered as is.` | The badge, on all seven readable pages |
| **Privacy** | Your answers stay on your device. They are never saved and never sent, and closing the page erases them. GEAR sends two bare counts: one that the assessment page was opened, one that it was finished. No answers are in them. Anything you print or save is your own copy and outlives the page. | Landing, About |
| **No score** | No vulnerability score, no rank, and no queue position exists anywhere in GEAR. | Landing, About |
| **The community decides** | Your community's adopted written standards decide who is prioritized, and in what order. | Landing, About |
| **As is** (v0.101.0) | The formal no-warranty paragraph, held by the fragment `is provided "as is", without warranties or conditions of any kind`. | About only, `#as-is` (it was on Governance until v0.105.0). Every page's footer links to it ("Offered as is: read the limits"), and the result page and the downloaded record point at it in one sentence each. Check 14b fails the build if it is copied anywhere else |

Two things this deliberately does **not** claim.

It does not govern the assessment's own copy. The app states the same four
promises in the plain register its reading-level tier requires, in two
languages, and `readability.test.ts` holds that instead. One English sentence
forced onto a screen written for a person in a housing crisis, in Spanish,
would be worse writing and a worse promise.

And it does not forbid saying more. A page may expand a canonical sentence
with what is specific to it; it may not reword the sentence itself.

**Determinations are named once.** Immediate action, HUD homeless definition,
chronic homelessness, support planning level, interventions to discuss. The
landing page called two of those something else in its own card row than in
its own sample result, one screen apart. A result-page drawer may add a scope
qualifier after the name ("Chronic homelessness documentation screen (not an
eligibility or prioritization decision)"), because that qualifier is a promise
made to an external reviewer; it may not use a different name.

*Held by:* `tools/coherence-check.mjs` check 6 (present, byte for byte) and
check 2 (the variants absent).

---

## 6b. The out-loud test, the rule above readability (v0.97.0)

Owner, 2026-10-02, on the question "Where were you staying just before this
time without housing began?": *"This is a terribly worded question. We need to
go through [both sites] and make sure there are no stupidly worded
questions like that, or just sentences in general."*

That sentence passed every gate this repository had. It is grade 4 and twelve
words long. Reading level measures how long the words and the sentences are,
and nothing else; it cannot hear a stacked time clause, a noun doing a verb's
work, or a question that makes a person hold a condition before they know
what is being asked. So the reading-level tiers are a floor, and this is the
rule above them. It governs every sentence a person being assessed reads or
hears, in English and in Spanish, in every voice (self, assisted, proxy), in
the under-18 and has-a-place-tonight variants, in Easy Read, and in every
answer label.

**The test. All three, every sentence.**

1. **Would a tired shelter worker say this out loud, to a tired person, in one
   breath, without rereading it?** If the worker would paraphrase it before
   saying it, the paraphrase is the sentence.
2. **Would the person understand it the first time?** Not after the help text,
   not after a second reading. A 12-year-old should not have to read it twice.
3. **Does it ask one thing?** Two questions that take one answer are one
   question written badly ("Do you have your ID? Could you get it in a few
   days?" became "Do you have your ID and papers? If not, could you get them
   within a few days?").

**What fails it, as found in the 2026-10-02 pass.**

- Stacked time clauses: "just before this time without housing began".
- Nouns doing the work of verbs: "this time without housing", "being without
  housing is a danger to a person's life", "what made it possible for you to
  stay housed". Say what happened: "right before you ended up with no place to
  live", "a person's life is in danger without housing", "what helped you stay
  housed".
- "This time" and "this period" standing in for "now" or for "since you lost
  your place". Say the thing: "Count from when it started this time", "the
  most recent time".
- A time window or a condition in front of the question: "In the past 12
  months, have you...". Ask first ("Have you ... in the past 12 months?"), or
  give the window its own sentence ("Think about the past 12 months."), which
  is the one form this instrument uses for a recall cue. A short opener is
  fine ("In the next two weeks, will you..."); six words before the question
  is the limit.
- Prepositional chains: "for these questions in English at any time".
- Passive voice where the person is the actor ("a condition that is expected
  to be long-lasting" is "a long-term condition"); abstract nouns for concrete
  things ("the unsafe situation" is "the person or place that is not safe");
  telling the person what an answer is not instead of which one to pick ("is
  not the same answer; that one is somewhere else" is "pick Somewhere else").

**What it never changes.** What an item records. A rewrite keeps the exact
meaning the rules need: the pathway question still means the place immediately
before the CURRENT time without a place to live, not childhood and not an
earlier time, and the start-date question still means the stretch the person
is in now. Read the item's Evidence Register entry and
`docs/CHRONICITY_RULES.md` before rewriting a timeline question, and run the
answer sweep after: a wording change that moves a determination is not a
wording change, and stops the release.

**One wording per idea.** When the same construction is on five items it is
fixed the same way on all five, in both languages, and the option labels are
read again against the rewritten question.

**Spanish by meaning, not word for word**, to a Spanish speaker's ear, held to
the same three questions and to Fernandez-Huerta 70 (85 in Easy Read). Where
the Easy Read ten-word limit makes "esa persona" too long for one sentence, the
proxy form opens with "Piense en esa persona." as its own sentence, which is
how a person asking on someone's behalf would say it.

*Held by:* the human part by this section, by the reader who applies it before
a change ships (the Spanish review page at `/revision`, which asked reviewers
how each line sounds, was removed in v0.105.0). The cheap mechanical part by the out-loud block at
the end of `packages/test-scenarios/src/readability.test.ts`: a denylist of
the exact constructions the pass removed (English and Spanish, each with its
reason), a prepositional-chain check, and a front-loaded-question check (more
than six words before the question), over every tier 1 and Easy Read string
in both languages and every answer label, with the time stand-ins also refused
on the worker's half of the results page. Each check is proven to fire on the
sentence it was written for. The exact retired sentences are on the `RETIRED`
list in `tools/coherence-check.mjs`. A sentence can pass all of that and still
fail the test; the test wins.

---

## 7. What a preference is allowed to remember

A preference is a thing the reader set. Where it is kept is a design decision,
not a storage detail, because it decides who inherits it.

**The rule, one sentence.** A preference that changes the **words** a person
reads, or the **mode** they are assessed in, belongs to the **visit**
(`sessionStorage`). A preference that only changes how the page **looks**
belongs to the **device** (`localStorage`).

Why the visit is the right unit for words. GEAR is used on the shared computer
in a housing help office, on a library terminal, on a phone handed across a
desk. The next person at that keyboard must not inherit the last person's
language, and nobody should inherit a click they made days ago. A theme is
different in kind: somebody who set the high contrast they can actually read
wants it again next week, and getting that wrong costs them a squint rather
than a page they cannot read at all.

| Key | Shelf | Why |
|---|---|---|
| `heat.gaitherdyn:theme` | device | Display only: light, dark or system. |
| `heat.gaitherdyn:vision` | device | Display only: the colour-vision palette. |
| `heat.gaitherdyn:textsize` | device | Display only: the text size step, 100, 125 or 150 (v0.80.0). It changes how the page looks and not what it says, and somebody who needed larger text yesterday needs it today. |
| `heat.gaitherdyn:lang` | **visit** | The words. |
| `heat.gaitherdyn:easyread` | **visit** | The words: Easy Read wording. |

**When the browser keeps nothing (v0.96.0).** A Safari private window, some
office browsers and a full disk refuse both shelves: reading throws, or every
write does. Every choice above still works for as long as the page is open,
through one memory copy in `theme-init.js` (`window.__heatStore`) that holds
only what the browser refused to keep; a write the shelf accepts goes to the
shelf alone, so two tabs still read the same value. Nothing on the screen
mentions storage, because the reader has nothing to do about it.
`assurance/resilience.mjs` runs every page and the whole assessment with both
kinds of refusal on every build.

Stored **nowhere**, and listed so the rule is not read as a licence to start:
the Display disclosure's open state (it reopens closed every load, on
purpose); staff/worker view (an in-memory confirmation, re-asked every session
and cleared by Start over, because who is at the keyboard is not a setting);
the "include the staff fields on paper and in the download" tick (in-memory,
default off, reset by Start over); and assessment answers and progress, which
are never stored anywhere at all.

**The Spanish review page kept a reviewer's work on the device** from v0.83.0
until the page was removed in v0.105.0 (D-178). Its key, and the register's
record of which proposals a device rated, are cleared once by `prefs.js` on the
next visit, so neither stays on a shared computer.

## 8. Never trap a reader in a language they cannot read

Whenever the assessment renders in Spanish, one short line of **English** sits
under the `h1`, above the fold at 1440 and at 390: **"Switch to English"**. One
click restores English and *forgets* the stored language rather than writing a
new one, because a person undoing something they did not ask for is not making
a choice worth recording.

Three things this deliberately is and is not.

- **It is not a banner and not a new container.** A paragraph and a link,
  drawn with `.help` and `.linkbtn`, the same as every other quiet control on
  that screen. Section 1 still has five containers.
- **It is drawn only when the screen is Spanish**, so the English intro is
  byte for byte what it was and the length of that page is untouched.
- **Its words are a literal, never a translation key.** A string behind `t()`
  would be rendered in Spanish on the one screen where it has to be English.
  It carries `lang="en"` so a Spanish synthesizer does not read English words
  with Spanish phonemes.

The mirror case needs no second line: a Spanish reader reaches Spanish in one
click from the ES radio in the header on the assessment, and from the
Spanish-named ES link inside the same control on every other page. The trap
only exists in one direction, so only one direction gets a line. The header's
`EN`/`ES` control is not the escape, because a two-letter abbreviation in small
chrome is exactly what somebody scanning a wall of Spanish does not see.

*Held by:* `assurance/language-switch.mjs` (present, above the fold at both
widths, English, operable in one click, and the language cleared) and the
English-escape block in `packages/test-scenarios/src/i18n.test.ts`.

---

## 9. What is already held elsewhere, and not repeated here

- **No em-dashes.** `tools/no-emdash.mjs`.
- **Person-first language.** `tools/language-check.mjs`.
- **Reading level, three tiers.** `readability.test.ts`.
- **The out-loud test** sits above the tiers and is section 6b here; its
  mechanical half is the out-loud block in `readability.test.ts`.
- **Colour vocabulary, and the five words that stay separate.**
  Section 4c here, and `statusColors.test.ts`. (They were also stated on
  `/governance` until v0.105.0; the About page does not repeat them.)
- **One alignment flow per container, one rail per page.**
  `tools/alignment-audit.mjs`.
- **The page shell is byte-identical everywhere.**
  `tools/coherence-check.mjs` checks 4 and 5.
- **Contrast, in four palettes.** `tools/contrast-check.mjs`.

---

## Adding something new

If a change needs a container, a heading treatment or a phrasing that is not
here, the change is to this document first and the code second. Adding the
sixth container is allowed; adding it quietly, on one page, in an inline
style, is what this document exists to stop.
