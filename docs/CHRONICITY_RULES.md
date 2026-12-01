# CHRONICITY_RULES

Plain-language specification of the GEAR statutory policy package: the chronic
homelessness determination (24 CFR 578.3, Final Rule 2015-12-04) and the HUD
homeless-definition category (24 CFR 576.2). Version stamps:
`24CFR578.3-2016.01.15/r0.5.0` and `24CFR576.2-homeless/r0.2.0`.
Machine encoding: `packages/chronicity-engine/`. Test corpus:
`packages/chronicity-engine/src/corpus.test.ts` (seed set, **reviewed
2026-07-27**: 51 rows verified against verbatim primary text (24 CFR Part 578
as of 2025-01-29; CPD-14-012 FAQ Q18/Q21/Q22; HUD 2016 chronic-definition
flowchart; 2015 final-rule webinar; 2023 Institutional Stays guidance; HMIS
Standard Reporting Terminology Glossary FY2024 CH decision table; LSA
Programming Specifications FY2024 §5.9–5.10), and 3 policy rows ruled by the
instrument owner, recorded below).

A determination here is preliminary and never replaces recipient documentation
procedures (24 CFR 578.103). Every result carries a documentation checklist.

## Chronic homelessness: what the rule says

A person is chronically homeless when ALL THREE hold:

1. **Disability.** They are a "homeless individual with a disability"
   (McKinney-Vento §401(10), 42 U.S.C. 11360(10); it was §401(9) until Pub.
   L. 116-260 renumbered the section on 2020-12-27, and 24 CFR 578.3 and
   578.103(a)(4)(i) still cite the old number). GEAR collects only a yes/no
   long-continuing condition item (HMIS 3.08 style), never a diagnosis.
   The definition has three ALTERNATIVE pathways, and the four tests belong to
   the first one only. Verbatim, as codified on 2026-09-01:

   > (A) In general. The term "homeless individual with a disability" means an
   > individual who is homeless, as defined in section 11302 of this title, and
   > has a disability that (i)(I) is expected to be long-continuing or of
   > indefinite duration; (II) substantially impedes the individual's ability to
   > live independently; (III) could be improved by the provision of more
   > suitable housing conditions; and (IV) is a physical, mental, or emotional
   > impairment, including an impairment caused by alcohol or drug abuse, post
   > traumatic stress disorder, or brain injury; (ii) is a developmental
   > disability, as defined in section 15002 of this title; or (iii) is the
   > disease of acquired immunodeficiency syndrome or any condition arising from
   > the etiologic agency for acquired immunodeficiency syndrome.
   > (B) Rule. Nothing in clause (iii) of subparagraph (A) shall be construed to
   > limit eligibility under clause (i) or (ii) of subparagraph (A).

   The worker's documentation card states each pathway separately (outside
   review 2026-10, finding 11; until v0.99.0 it applied the four tests to all
   three). The acceptable evidence, and who may write it, is 24 CFR
   578.103(a)(4)(i)(B).
2. **Current situation.** They CURRENTLY live in a place not meant for human
   habitation, a safe haven, or an emergency shelter (present tense in the
   rule), or are in an institution for under 90 days having met the criteria
   at entry.
3. **Duration.** Either **continuous**: the current episode is 12+ months; or
   **episodic**: 4+ separate occasions in the past 3 years totaling 12+
   months, where breaks are 7+ nights housed and institutional stays under 90
   days do NOT break an episode (they count toward the total).

## How GEAR decides (rule order is normative)

| Order | Rule | Condition | Outcome |
|---|---|---|---|
| 1 | CH-R1 | Entered episode length contradicts entered 3-year total by more than the tolerance band below | Unable to determine; reconcile in session; nothing silently corrected |
| 1a | CH-R1d | The entered 3-year total is a FLOOR rather than a point (an HMIS ceiling code, or the person's own "more than a year, I am not sure how many months"), and the episode figure falls inside the range it holds | No conflict: two answers that overlap do not disagree. Recorded in the trace, with both figures, and the determination runs on the bottom of the range |
| 1b | CH-R1b | The same disagreement, inside the tolerance band | Conflict RECORDED as an answers conflict; the determination proceeds on the lower of the two figures (the person's own estimate) |
| 1c | CH-R1c | The same disagreement, inside the band, AND the lower figure fails the 12-month test while the higher one passes it | Unable to determine, with both numbers named. A tolerance rule may never produce a definite negative |
| 2 | CH-R2 | Disabling condition answered "no" | Does not currently appear to meet |
| 3 | CH-R7 | Duration data complete (parseable start + occasions + total, and the total is a point rather than an unresolved floor) and neither pathway met | Does not currently appear to meet (regardless of situation or disability) |
| 3b | CH-R7b | The 3-year total is a FLOOR below 12 months and the occasion count could carry the episodic pathway | Unable to determine. A floor is not a complete duration picture, and ruling someone out on the bottom of a range the record never closed is the CH-R1c conversion arriving through a bound |
| 4 | CH-R8 | Currently housed / doubled up | Does not currently appear to meet (can change the day the situation changes) |
| 4b | CH-R8b | Currently in a transitional housing program | Does not currently appear to meet. Transitional housing is a HUD homeless situation (24 CFR 578.3 "homeless" (1)(ii)) and is absent from the chronic definition at (1)(i): the time does not count toward the twelve months and entering it ends an earlier street or shelter period |
| 5 | CH-R9a | Currently in an institution, stay under 90 days, entered from street / ES / SH | The stay does not break the episode AND its months are ADDED to the 3-year total (578.3 (1)(ii)); falls through to the pathway rules. Evaluated BEFORE CH-R7 |
| 5b | CH-R9b | Currently in an institution, stay 90 days or more | Does not currently appear to meet. A break with no credit |
| 5c | CH-R9c | Currently in an institution, entered from a housed situation | Does not currently appear to meet. Not a continuation, so no credit |
| 5d | CH-R9d | Qualifying stay, but its LENGTH is not on the record, and the months it would add are what decides the 12-month total | Unable to determine; checklist adds the stay length |
| 5e | CH-R9 | Currently in an institution, stay length or prior situation missing, and the duration could still reach a pathway | Unable to determine; checklist adds those items |
| 6 | CH-R4 | Pathway met + disability yes + qualifying situation | Meets, based on entered information |
| 7 | CH-R10 | Pathway met + disability yes + situation unknown | Likely meets; verify current situation |
| 8 | CH-R3 | Pathway met + disability missing | Unable to determine (disability is a required criterion) |
| 9 | CH-R5 | 3-year total ≥ 12 months but occasion count missing (disability yes) | Unable to determine (r0.4.0; matches HMIS missing-occasions handling); reasoning names the occasion count as the deciding item |
| 10 | CH-R6 | Anything else (insufficient to rule in or out) | Unable to determine |

Defined behaviors, non-negotiable: a malformed or future episode start is
MISSING information (never a clean ruling either way); "unable to determine"
is an honest outcome, not a failure; declined and unknown answers are treated
as missing, never as "no"; a partial month counts as a month (entry
validation enforces minimums when currently homeless).

**What reaches the engine as an episode start (0.23.0-pilot).** The table
above is unchanged and the arithmetic is unchanged; what changed is which
answers are an episode start at all. `episode_start` asks, in its street
wording, when the period the person is IN began, and elapsed months since that
date is the continuous-pathway duration. For someone who answered that last
night was spent staying with family or friends, or in their own housing, the
item asks a different question in its past-tense wording (when the most recent
such period STARTED), and that period ended: elapsed time since it began is
not a duration, so extractChronicityInput passes `null` and the answer is
history for the plan rather than an input. It is not reported as missing for
them either, because this determination never wanted it. No determination
moves: they are ruled out by CH-R8 on their current situation either way, and
an instrument-stripping inertness sweep in guards.test.ts proves the payload is
byte-identical for every respondent whose situation can still qualify,
including anyone in a facility. Two false outputs stop: a continuous-month
figure for a person who cannot meet the pathway, and a CH-R1 "answers conflict"
raised whenever a remembered past period was shorter than the time since it
began, which is the ordinary case. The same condition silences XC-R1, XC-R2 and
XC-R3 at the point of entry, for the same reason.

## Operational rules, verified against primary sources (2026-07-23)

Encoded directly from HUD's own text; each row cites its source. These
resolve what the bare CFR leaves open.

| Rule | Source (exact language verified) |
|---|---|
| A partial current month counts as a full month | HMIS Data Standards FY2024 p.74 / FY2026 p.79, element 3.917: "The current month, even if a partial month, should be counted as a full month." |
| Counting is by calendar month: one qualifying encounter in a month counts the whole month, absent evidence of a 7-night break in that month | 24 CFR 578.103(a)(4)(iii)(A): "an encounter on May 5, 2015, counts for May 1–May 31, 2015" |
| A break is 7+ consecutive nights not in street/ES/SH; doubled-up or TH for 7+ nights IS a break; under 7 nights is NOT and counts within the occasion | 80 FR 75791 preamble pp.75793-75800; FAQ 2752 |
| Institutional stay fewer than 90 days, entered from street/ES/SH: counts toward the 12 months, not a break. Exactly 90 days or more: a break, zero credit | 24 CFR 578.3(1)(ii); preamble p.75802 ("fewer than 90 days"); HMIS operationalization "breaks that are 90 days or more in an institution" |
| No minimum occasion length: one night is an occasion | FAQ 2752: "does not establish a minimum number of days that each occasion must total" |
| The 4 occasions must COMBINED total 12+ months | 24 CFR 578.3(1)(ii); preamble p.75799 |
| Approximate episode start dates are permitted | HMIS 3.917: "Approximations are permitted." |
| Documentation order: third-party, then intake-worker observation, then self-certification | 24 CFR 578.103(a)(4) |
| Self-certification limits: for 75%+ of a project's households, at most 3 of the 12 months self-certified (9+ months third-party); up to 25% may be fully self-certified in rare unsheltered/out-of-contact cases; breaks may be 100% self-reported | 24 CFR 578.103(a)(4)(iii)(D); HUD Exchange Virtual Binder, Recordkeeping Requirements for Chronic Status; Flowchart of HUD's Definition of Chronic Homelessness |
| Current-situation requirement is present tense; TH/doubled-up/housed now cannot be chronic regardless of history (HUD-VASH intake-lock carve-out excepted) | 24 CFR 578.3(1)(i), (2); preamble pp.75801-75802 |

Instrument alignment note (fixed in instrument 0.2.0-pilot): the three history
questions now ask specifically about street / emergency shelter / not-meant-
for-living time, because doubled-up time does NOT count toward 578.3 duration.
Earlier wording ("without your own housing") would have inflated counts.

## Institutional time, and the half of 578.3 (1)(ii) that was missing until 0.32.0-pilot

The clause has two halves and GEAR implemented one of them. In full: homeless
continuously for at least 12 months, "including any time living or residing in
an institutional care facility for fewer than 90 days, as long as the
individual was living or residing in a place not meant for human habitation, a
safe haven, or an emergency shelter immediately before entering the
institutional care facility."

| Half | What it requires | Status before 0.32.0-pilot |
|---|---|---|
| The BREAK half | a qualifying stay under 90 days does not end the episode | implemented since the institutional module shipped |
| The INCLUSION half | the time IN that stay counts toward the 12 months | **not implemented, and not implementable** |

Two things made it unimplementable and both are fixed.

**The item carried no length.** `inst_stay_length` was a two-way bin (under 90
days / 90 or more). It answers the break question and contains no duration, so
there was never a number to include. The item now asks a LENGTH in four bands,
because a person in the middle of a stay can answer a band honestly where a day
count forces a guess dressed up as precision:

| Band | Months credited |
|---|---|
| Less than one month | 0 |
| About one to two months | 1 |
| About two months, but less than 90 days (labelled "up to 90 days" until v0.99.0, which overlapped the next band at day 90) | 2 |
| 90 days or more | none: a break, no credit (80 FR 75791 p.75802) |

The credit is always the band's LOWER bound. An approximation that can open a
pathway may only ever round down, or the tool is inventing duration.

**CH-R7 ran first.** The short-duration ruling was evaluated before the facility
branch, so CH-R9a, the rule that says a qualifying short stay counts toward the
twelve months, could not fire in the one situation it was written for. The
branch is now evaluated first and CH-R7 reads the credited total.

**Which figure gets the credit, and why not both.** The continuous figure is
elapsed months since the episode date, and the instrument tells the person that
a facility stay under 90 days does not restart the period, so that figure
already spans the stay: adding the months again would count them twice. The
person's own 3-year total is the figure that does not include them, because the
three history questions ask about street, shelter and safe-haven time by name.
So the credit lands on the cumulative figure, and the ordinary consequence is
that the two figures stop disagreeing, which is the same defect seen from the
other side (CH-R1b). The total is capped at 36: a three-year window is three
years, and a stay straddling the boundary cannot lift it.

**When the length is not on the record, nothing is guessed.** The engine asks
whether the missing months could have changed the determination. If they could,
the answer is unable to determine (CH-R9d or CH-R9) and the stay length is named
in the documentation checklist. If they could not, a clean ruling is still
honest and CH-R7 gives it. Every result carries a trace field saying which
happened: `institutionalTime` is `included`, `excluded`, `unavailable`, or
`not_applicable`, with `institutionalMonthsCounted` beside it.

**The instrument now says all of this to the person.** `months_homeless_3yr`
tells them a short stay in jail, a hospital or a treatment center counts toward
the months on the regulation's own condition, and that a stay they are in right
now does not need to be counted, because the engine adds that one.
`occasions_3yr` tells them a short stay does not start a new time. Both in
English and in Spanish, both inside the tier-1 reading level.

**What is still a gap.** The instrument collects the CURRENT stay only. Earlier
short stays live inside the person's own 3-year total, which is why the help
text now names them; a stay-by-stay timeline is not collected. Occasion
counting with breaks is likewise still carried by the person's own count.

## Answers that are not a number (instrument 0.26.0-pilot)

Owner ruling, 2026-08-28, from practitioner flag #225. Two of the items this
document's arithmetic reads are a counted or dated box with no answer list, and
for one truthful state each there was nothing on the screen to select. The
instrument now carries those answers as data (`Item.namedAnswers`), and this
section is the rule-by-rule reasoning behind what each one means here. The
statement that travels with the data is on the Evidence Register under "Answers
that are not a number"; this is the longer form.

**The floor, which governs both.** An honest answer may never be treated worse
than "I do not know" would have been. A person who tells the truth must not pay
for it. Every decision below was made against that constraint first and the
rule's own purpose second, and `packages/test-scenarios/src/honestAnswers.test.ts`
checks the floor over a matrix of surrounding sessions rather than one example.

### `months_since_permanent_housing` = "I have never had a permanent place"

Declared `order: above_every_number`.

| Reader | What it does with the value | Why |
|---|---|---|
| `isMissing()` | Not missing. It is an answered value. | This is the defect being fixed. The person knew; the record must not say nobody did. |
| `evaluateCompleteness` | Counts as answered; the item never appears in `missingItems`. | Same reason. Completeness measures what the interview got, and the interview got this. |
| `evalCondition` `gte` | Satisfied, at any threshold. | Never having had a permanent place is more time since a permanent place than any number the box accepts. A threshold rule asking "at least N months?" that answered no here would be skipping the single clearest instance of the thing it looks for. |
| `evalCondition` `lte` | Not satisfied, at any threshold. | The mirror image. Nothing this large is at most anything. |
| chronicity documentation module gate | Opens, exactly as an answer of 12 or more does. | The gate exists to ask about a disabling condition when the history already points to long or repeated homelessness. This is the strongest such history the item can report. Effect: the answer to `disabling_condition` now reaches the record instead of being pruned as never asked. |
| `answeredNumber()` | `null`. No arithmetic reads a quantity from it. | There is no number. Inventing one (600, or 1200, or infinity) would put a fabricated figure into a determination that shows its arithmetic. |
| XC-R3 (episode longer than time since a permanent place) | Silent. | The rule compares two numbers and there is only one. Accusing the plainest answer on the screen of contradicting something would be the worst possible reward for giving it. |
| XC-R7 (longer than the person has been alive) | Silent. | Same. There is no length of time to be longer than a life. |
| Support need, HUD category, intervention discussion, flags, soft supports | Read nothing from this item, before or after. | Unchanged. |
| The worker card | Prints "They report never having had a permanent place to stay." | It printed nothing before, because the fact had nowhere to live. |

Floor check: every row is either identical to what a missing answer did, or
strictly better for the person. Nothing is worse.

### `episode_start` = "I have never stayed in any of those places"

Declared `order: no_number`. There is no quantity here in either direction, so
every order comparison is simply false, which is what a missing answer already
produced.

| Reader | What it does with the value | Why |
|---|---|---|
| `isMissing()` | Not missing. | An answer, not a gap. The question was asked, and it was answered. |
| `extractChronicityInput` | `episodeStartMonth = null`, and the item is NOT added to `missingItems`. | Missing means an input the determination wanted and did not get. This determination asked, and was told the thing it asked about never happened. |
| `monthsBetween()` / `continuousMonthsFromEpisodeStart` | `null`. | There is no month to measure from. |
| CH-R4 continuous pathway | Cannot be met. | Correct on the merits, not a side effect of the encoding: a person who has never stayed outside, in an emergency shelter, or in a place not meant for people to live in has no continuous period of it. |
| CH-R7 (clean rule-out on complete duration data) | Unchanged: `continuous === null` still means the duration picture is not complete, so a lone answer never rules anyone out. | This is the standing owner ruling (review record item 2 below), and the honest answer does not get to weaken it. |
| RA-R1 (continuous-pathway horizon) | Does not fire, because there is no date to project from. | Unchanged from a missing answer. |
| RA-R5 (reassess when the missing answers arrive) | Stops firing on this item. | Nothing is coming. Telling a worker to wait for an answer that does not exist is a false instruction. |
| XC-R1, XC-R2, XC-R3, XC-R8 | Silent. | All four read the date as a length or as a point in time, and there is neither. |
| The results prose | Prints no "most recent period started around ..." line. | The line needs a date. It is now gated on the value actually being one. |

Floor check: the determination is identical to what a missing answer produced
in every corpus case, and the missingness report and the reassessment guidance
are both strictly more accurate.

### Why the ceilings moved with them

Two numeric ranges were excluding truthful answers, which is the same defect
arriving through a bound instead of through help text.

- `occasions_3yr` capped at 36, which is the number of MONTHS in a three-year
  window, borrowed for a question that counts TIMES. The item's own rule is
  that seven housed nights make the next time separate, so one separate time
  costs at least eight nights and at most 136 fit in three years. The cap is
  136. No determination reads a count above four, so no result moves for
  anyone; what changes is that the question stops asking a shelter-cycling
  respondent to under-report.
- `months_since_permanent_housing` capped at 600, which is fifty years. Someone
  in the 62-or-older band could truthfully have gone longer and cannot answer
  "never" either. The cap is 1200, and XC-R7's lifetime bands were extended to
  45 to 54 (660), 55 to 59 (720) and 60 to 61 (744) because the reason those
  bands had no bound was precisely that the old cap put them out of reach.
  62 or older has no top and so can have no bound.

## HUD homeless-definition category (24 CFR 576.2)

| Order | Rule | Condition | Category |
|---|---|---|---|
| 1 | HC-R1 | Street, emergency shelter, safe haven, or a motel or hotel paid for by a program or charity, now | Category 1, literally homeless |
| 1b | HC-R1b | Transitional housing program now | Category 1, literally homeless (24 CFR 578.3 "homeless" (1)(ii) names transitional housing). Recorded under its own id because the chronicity engine reaches the opposite conclusion about the same answer at CH-R8b, and both are correct |
| 2a | HC-R2a | Institution now, stay under 90 days, entered from street / ES / SH | Category 1, literally homeless |
| 2b | HC-R2b | Institution now, stay 90 days or more, or entered from a housed situation | Not HUD-homeless right now (status: determined) |
| 2 | HC-R2 | Institution now, stay details missing | Unable to determine (needs stay details) |
| 3 | HC-R3 | **All three** elements of 578.3 "homeless" (4): fleeing or attempting to flee, AND no other residence, AND lacking the resources or support networks to obtain other permanent housing | Possible Category 4, needs confidential verification. **Sensitive: on screen only, never on ANY printed copy in ANY view, and out of the JSON download unless the worker ticks the opt-in box** |
| 3a | HC-R3a | Element (i) holds and element (ii) or (iii) is missing | Unable to determine, naming the missing element. Never Category 4 on an element nobody answered |
| 3b | HC-R3b | Element (i) holds and element (ii) or (iii) is answered YES | Category 4 does not apply; another paragraph may. Safety routing is unchanged either way |
| 4 | HC-R4 | Housing loss within 14 days reported | Possibly Category 2 (status: **provisional**); verify no subsequent residence and no resources/support networks |
| 5 | HC-R5 | Housed / doubled up, no imminent loss, both questions answered | Not HUD-homeless right now (status: determined) |
| 6 | HC-R6 | The outcome would be "not HUD-homeless", but the violence answer or the imminent-loss answer was declined, not known, or never asked | Unable to determine, naming the missing input. Declining is never scored as absence |
| 7 | HC-R7 | Situation unclear | Unable to determine |

**Every category result carries a `status`** (`determined`, `provisional`,
`unable_to_determine`) as of 0.32.0-pilot. Before that the engine had one word,
`not_hud_homeless`, for two different situations: "the inputs are in and no
paragraph applies" and "an input this category depends on was declined, unknown,
or never asked". The second is not a determination, and printing it as one turns
a person's silence into a finding against them, which CPD-17-01's participant
autonomy rule exists to prevent. HC-R6 is that fix.

**Category 4 is conjunctive and GEAR used to read one third of it.** 24 CFR
578.3 "homeless" (4) requires (i) fleeing or attempting to flee, AND (ii) no
other residence, AND (iii) lacking the resources or support networks to obtain
other permanent housing. Until 0.32.0-pilot HC-R3 read the two safety items and
printed a sentence asserting (ii) and (iii), which is the tool putting words in
the regulation's mouth about facts nobody had collected. Element (ii) is now
read from `natural_support`, which asks whether there is somewhere safe to stay
tonight; element (iii) is a new item, `safety_other_housing_resources`, asked
only on the DV path.

**Safety routing is independent of the category and stays that way.** IA-R2, the
DV provider-preference question and every soft support key on
`safety_fleeing_violence` alone. Nothing a survivor receives depends on whether
the paragraph is satisfied, which is why narrowing the category costs nothing at
the point of help.

Category 3 (homeless under other federal statutes) is informational only;
GEAR never asserts it. **Education definition note:** children doubled up
count as homeless under McKinney-Vento (Dept. of Education) even when HUD
Category 1 does not apply; the result says so whenever children are present
in a doubled-up household, because school enrollment, transportation, and
liaison rights attach.

## The CH-R1 tolerance band (pre-registered, instrument 0.30.0-pilot)

Registered here BEFORE any pilot data exists, per VALIDATION_PLAN section 2.
Source: IR-36, sized by the subgroup gap study of 2026-09-02 on synthetic populations.

**What CH-R1 compares.** The months implied by `episode_start`, capped at 36
because the window is three years wide, against the person's own
`months_homeless_3yr` estimate. A genuine disagreement between two answers is
something GEAR may never silently reconcile, so it voids the determination.

**What the study measured.** 132 profiles per 10,000 in population A and 178 in
population B were chronic on a COMPLETE record, every answer present, and came
back unable to determine for this reason and no other. In 114 of the 132 the two
figures were 2 to 4 months apart. 25 sat inside a saturated window.

**The band. Two cases are soft; everything else still voids.**

1. **Recall band: a gap of 3 months or less.** Derived from the arithmetic, not
   chosen for effect. The instrument asks for an approximate month ("An estimate
   is fine"), so the date carries up to a month of rounding at each end; a
   partial month counts as a whole month in the cumulative answer (HMIS Data
   Standards 3.917), which can add another; and the two answers are collected on
   different screens about different quantities. Two months is inside the
   instrument's own stated precision and the third is the tolerance for it. The
   previous value of one month was the rounding of a single date and never
   covered the pair.
2. **Saturated window: the first figure is the 36-month ceiling AND the person's
   own estimate is itself 12 months or more.** At 36 the first figure has
   stopped being a computation and become the edge of the window. "Longer than
   three years" and "about 30 of the past 36 months" are two true statements
   about one life, not two claims that disagree, and both of them clear every
   threshold the rule reads. A saturated window with an estimate BELOW 12 months
   is a disagreement about the criterion itself and stays hard; corpus row x01
   (42 months implied, 6 entered) pins it.

**What a soft conflict does and does not do.** It is recorded, printed, and
shown to the worker exactly as before, with `resolution: documentation_follow_up`
rather than `reconcile_in_session`. Nothing is silently corrected. The
determination proceeds on the LOWER of the two figures, which is always the
person's own estimate, so the band can only ever be conservative: it cannot
manufacture a pathway that estimate does not support. The property suite asserts
that directly.

**What a soft conflict may NEVER do (CH-R1c, added 0.32.0-pilot after the
external review verification).** It may never produce a definite negative. The
original pre-registration above says the band "can only ever be conservative",
and it was written about the direction of the number: the lower figure cannot
manufacture a pathway. It was silent about the other half, which is what
happens when the lower figure is what FAILS the test. Collapsing to the lower
number and then ruling the person out on it converts "the engine does not know
which of these two numbers is right" into "no", which is the exact conversion
CH-R1 exists to prevent, performed by CH-R1's own tolerance.

So: where the lower figure fails the 12-month test and the higher figure passes
it, the difference decides the determination, and the answer is unable to
determine with both numbers named. The worker reconciles two answers instead of
reading a determination neither of them supports. Where both figures clear the
threshold, or neither does, the band still decides quietly on the lower one and
nothing about the pre-registration changes. Measured at 16 sessions per 10,000
in one simulated population and 50 in the other, every one of them previously a definite no.

**Rollback condition.** Any corpus row where a real conflict between an episode
date and a cumulative count reaches a determination, or where a tolerance rule
produces `does_not_currently_appear_to_meet`. Corpus rows x03 and x07 to x12
hold both edges of the band in both directions; x03 is the CH-R1c case.

## CH-R1d and CH-R7b: an answer can be an interval, and the gate compares intervals (instrument 0.36.0-pilot, IR-46)

Built 2026-09-07, v0.76.0.
The improvement register requires the full ten-part justification before any
logic change; this is it, and the register entry points here rather than
repeating it.

**1. Classification and priority.** Logic change, during-pilot. It moves
determinations, so nothing about it is cosmetic and nothing about it may be
quiet.

**2. Source.** The HMIS retrospective study of 2026-09-07, over about 300,000 head-of-household enrolments in real HUD HMIS CSV exports.

**3. Affected component.** `packages/chronicity-engine/src/index.ts` (the CH-R1
gate, and CH-R7's completeness test); `packages/assessment-engine/src/answers.ts`
(the answer model); `packages/instrument-schema/src/index.ts` (a third named
answer order); `packages/output-schema` (`cumulativeMonthsBound`);
the study's record mapping; the results screen, the printed record and
the downloaded record.

**4. Exact behaviour before.** CH-R1 compared the months implied by
`episode_start`, capped at 36, against `months_homeless_3yr` as a NUMBER. A gap
of more than one month was a conflict; inside the tolerance band it was soft and
the determination proceeded on the lower figure; outside it, the determination
was void.

**5. The demonstrated problem.** 3.917 Field 5 code 113 means "more than 12
months". That is an interval, 13 to 36, and a pre-fill has to pass a point. The
honest point is the bottom of the interval, 13. So a person whose episode date
implied twenty months and whose record said "more than twelve" arrived at the
gate as "20 against 13" and was told they had contradicted themselves. They had
not: 13 was a floor. Measured, about 17,000 of about 39,000 hard conflicts in the study involved code 113, and CH-R1 was the single largest cause of no determination, about 39,000 of about 81,000, on records where 47 percent had no absent HMIS field at all.
The same problem arrives in human form: people do not count months, and an
instrument that offers only a number box and "I do not know" is making them
invent a figure or be recorded as having said nothing.

**6. The replacement.** An answered value may declare that it is a LOWER BOUND.
Two things produce one, and both resolve to the same shape before any rule sees
them: a pre-fill from a ceiling code, and the person's own new answer on
`months_homeless_3yr`, "More than a year, I am not sure how many months", which
carries a declared floor of 13 (`NamedAnswer.order: "at_least"`).

- **CH-R1d.** The gate compares what the two answers can HOLD. A point holds
  itself. A floor holds everything from the floor to the edge of the window. An
  episode figure inside that range is not a disagreement, and the record says so
  in the trace rather than falling silent.
- **CH-R7b.** A floor that has not yet cleared the 12-month criterion is not a
  complete duration picture, so it cannot rule anyone out where the episodic
  pathway is otherwise open. Collapsing to the floor and then ruling the person
  out on it is the conversion CH-R1c already forbids, arriving through a bound
  instead of through a tolerance.

Nothing about the tolerance band changes. The band stops being asked to absorb
a unit-of-measure problem, which was never its job.

**7. Benefit, measured.** About 16,000 determinations move, 5.3 percent of all sessions, every one of them OUT of `unable_to_determine`: about 11,000 to `meets_on_entered_information`, about 4,900 to `does_not_currently_appear_to_meet`, about 280 to `likely_meets_documentation_incomplete`. Not one moves the other way, and
no session that already carried a determination changes to a different one.
Hard conflicts fall from about 39,000 to about 23,000, a difference of about 17,000, all of it attributable to code 113. Re-measured after the build.

**8. Harm and risk, and what is done about each.**

- *A bounded record could read as a claim.* This is the real risk and it is
  answered structurally rather than editorially. The payload carries
  `chronicity.arithmetic.cumulativeMonthsBound`, so a reader can never see a 13
  without being told which kind of 13 it is. The engine renders every statement
  through one helper, the reference UI renders every surface through one
  function, and the corpus asserts that no statement in a bounded record puts
  the number next to "cumulative months" without "at least" in front of it.
  **A bounded record must say "at least 13 months" or "more than a year"
  wherever the value appears: on screen, in the reasoning trace, on the printed
  record and in the downloaded record. That is a requirement of this rule, not
  a preference of a page.**
- *A new concept in the answer model.* Every consumer has to be taught it, so
  the floor is what a consumer that has never heard of a bound reads, and the
  floor is the safe reading for every rule: it can only ever ask for more
  evidence, never less.
- *A bound could open a pathway the record does not support.* It cannot. The
  pathway arithmetic reads the floor and nothing above it.

**9. Affected population.** Anyone whose 3-year total is bounded: in this study,
about 95,000 sessions, about 32 percent, and a large fraction of the longest-homeless
people in the data. It reaches a community in proportion to how often its HMIS
holds "more than 12 months" rather than a count, and that varies widely between communities. A session
where a person typed a number is untouched.

**10. Test cases, pilot metric, rollback, and whether history changes.**
The corpus carries the four corners at
`packages/chronicity-engine/src/corpus.test.ts` (rows y01 to y07), and the
fourth of them is a proof that it cannot exist: **a floor can never be too small
for an episode date**, because the gate reads one direction only, the top of a
bounded total is the edge of the three-year window, and the date's own figure is
capped at that same edge. y04 is the widest gap the arithmetic can produce and
still no conflict; y05 is the same session with the total entered as a figure,
and it still voids. Pilot metric: the share of pre-filled sessions returning
`unable_to_determine` with a recorded answers conflict, before and after.
Rollback condition: any case where a bounded reading produces a `meets` that the
worker's own reconciliation contradicts, or any surface found rendering a floor
as a figure. Historical results change for pre-filled sessions, and the change
is the roughly 16,000 above; no hand-entered session moves.

| Rule | Condition | Outcome |
|---|---|---|
| CH-R1d | The 3-year total is a floor, and the months implied by the episode date fall inside the range it holds | No conflict. The trace records that the two answers were compared as ranges, names both figures, and says the determination runs on the bottom of the range |
| CH-R7b | The 3-year total is a floor below 12 months, and the occasion count could carry the episodic pathway | Unable to determine, naming the months as the deciding item. A floor never rules anyone out |

## Expert review protocol

The corpus is the review artifact. Each row is one claim; the instrument owner
reviews rows, adds cases (especially break counting, institutional stays,
household-member variations), and disputes outcomes by editing expectations.
A disputed row that fails CI is a specification conversation, which is the
point.

## Review record (2026-07-27)

Documentary verification: every corpus expectation was cross-checked against
the verbatim regulation and HUD guidance listed in the header. Notable direct
confirmations: "If 1, 2, or 3 times, CH = NO. STOP processing." (HMIS Glossary
decision table, confirms e03); "If someone stays in an institution for 90 days
or more, they are no longer considered homeless or chronically homeless
immediately upon discharge." (2023 Institutional Stays guidance, confirms
i04). The archive also contains a pre-2015 chronic-definition document
(no 12-month episodic total, individuals only); GEAR was checked against it
and traces to the current rule, not the obsolete one.

Three rows are policy choices the documents cannot settle. Owner rulings
(Gaither Stephens, 2026-07-27), all confirming encoded behavior:

1. **Occasions gap (m01/m02, CH-R5).** Initially ruled "likely meets,
   documentation incomplete." On double-check the HMIS Reporting Glossary
   decision table returns CH = missing when times-homeless is missing,
   regardless of months; the owner re-ruled same day to **unable to
   determine** for strict HMIS alignment (engine r0.4.0). The reasoning
   statement still names the occasion count as the deciding item (1
   occasion meets continuous, 4+ meets episodic; only exactly 2–3 misses).
2. **Never rule out on a lone answer (m03/m07, CH-R6/CH-R7).** A single
   self-reported total that arithmetically excludes chronicity still returns
   "unable to determine"; ruling OUT requires the complete duration picture.
3. **Boundary counting (c01/c02).** Continuous duration uses the HMIS
   365-day-equivalent month comparison (field standard for CH at entry), not
   calendar-months-touched; conservative by at most one month, and the
   recipient documentation process still governs the official record.

Still open for future corpus growth: break counting sequences, household-member
variations (CPD-14-012 FAQ Q22 head-of-household disability rule), and the
HMIS auto-populate disability nuance.
