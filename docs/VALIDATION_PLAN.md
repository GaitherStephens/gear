# GEAR Validation Plan

Status: draft r1 (2026-07-24). Owner: Gaither Stephens. This plan governs how
GEAR's instrument and engines move from `placeholder`/`pilot` review status to
`expert_reviewed` and eventually `production`.

## 1. Question audit (every item, every release)

Derived from the HUD Coordinated Entry Equity Initiative's criteria for
evaluating assessment questions ("How to Evaluate and Reimagine CE Assessment
Processes and Tools Using a Racial Equity Lens"). Each core and module item
must pass all five tests, recorded in a per-item audit row:

1. **Necessity.** Does the answer change a determination (immediate action,
   chronicity, HUD category, support planning level, discussion set, soft
   support, or reassessment trigger)? If no engine reads it, it is removed.
   Each item's `purpose` field must name the determination it feeds.
2. **Invasiveness.** Is the item the least probing form that still resolves
   the determination? Event history is acceptable; diagnoses, treatment
   details, and test results are not (see `PROHIBITED_SCORING_TERMS`).
3. **Response bias.** During pilots, disaggregate answer distributions by
   race, ethnicity, and gender. An item whose answers differ starkly by group
   in ways that reflect differential disclosure (not differential need) is
   rephrased, re-derived from a less bias-prone fact, or dropped.
4. **Cultural and infrastructure alignment.** Does the item assume local
   infrastructure (ambulance use, clinic access) that differs by community?
   Flag such items for local review in the adoption checklist.
5. **Emotional experience.** Cognitive testing includes an explicit prompt on
   how the question felt to answer. An item that consistently produces a
   negative experience is reworded or eliminated even if predictive.

## 2. Construct v2 outcome validation

The support-need construct claims to track mortality risk. That claim is
testable and must be tested before `production` status:

- Shadow-pilot linkage: with CoC consent and proper governance, link band
  assignments to later mortality/morbidity and housing outcomes (HMIS +
  vital records where lawful). Target: bands must be monotone in observed
  risk; publish the result either way.
- Comparison baseline: VI-SPDAT scores where available (LA CESTTRR found
  AUC 0.54; GEAR must beat that to justify itself, and the comparison design
  should mirror CESTTRR's).
- Pre-registered rule changes only: any rule threshold change (e.g. crisis
  contacts >= 4) requires a logged rationale and re-run of the golden corpus.

**Pre-registrations on the record.**

| Threshold | Registered in | Release |
|---|---|---|
| CH-R1 recall tolerance band (3 months, plus the saturated-window case) | `docs/CHRONICITY_RULES.md`, "The CH-R1 tolerance band" | v0.64.0, instrument 0.30.0-pilot, 2026-09-02, before any pilot data exists. Rationale derived from the instrument's own stated precision rather than from an outcome; corpus rows x03 and x07 to x12 hold both edges in both directions; effect measured in `docs/archive/RESULTS-v0.64.md` |

## 3. Cognitive testing and reading level

- Every item: plain-language read-aloud testing with people with lived
  experience of homelessness, compensated (HUD PLEE guidance), before
  `readingLevelStatus`/`cognitiveTestingStatus` flip to `passed`.
- Sensitive items (`sensitivity: high`) additionally tested for: comfort
  answering in each administration mode, clarity that skipping is safe, and
  whether the "why we ask" help text reads as honest.

## 4. Expert review gates

- Chronicity corpus (54 rows + institutional): practitioner ruling pass
  on every row.
- Clinical review of the three mortality-history items and their rule
  weights by a clinician with homeless-healthcare experience.
- Legal/compliance review of the CPD-17-01 crosswalk (docs/COMPLIANCE_CROSSWALK.md).

## 5. Standing guards (already automated)

- Screening-out prohibition suite (`screeningOut.test.ts`): banned factors can
  never change a determination; runs on every commit.
- Decline semantics: declines are never coerced; property-tested.
- Determinism: byte-identical canonical output, property-tested.

## 6. Continuous quality improvement (adopted from healthcare QI, 2026-07-24)

- **Disagreement capture.** Results pages shown to professionals carry a
  structured "I would have decided differently" channel (flag category
  `disagreement`: what they would have done, why, which question caused it).
  Disagreement rates per rule are the primary signal for rule revision.
- **Recommendation regret.** During pilots, ask the receiving agency at
  placement and again at ~90 days: was this determination excellent /
  acceptable / poor / dangerous. Regret at 90 days is outcome data, not opinion.
- **M&M-style case conference.** Monthly, a panel independently re-derives
  determinations for a random sample of completed pilot assessments
  (non-punitive, systems-focused). Panel-vs-engine disagreement above a
  threshold triggers a rule-review ticket. Cases, not blame.
- **Never edit an item in place.** Wording changes create a new item version;
  every payload already records instrument + rules versions, so results remain
  reconstructable forever.
- **Public change log** (the release notes, https://github.com/GaitherStephens/gear/releases; the site's /changelog page until v0.105.0): every change with reason and
  evidence, mistakes included.

## 7. Regression and edge sweeps (automated, every commit)

- Simulated-client panel (`personas.test.ts`): fictional people the system
  must never mishandle (fleeing survivor, jail release, hospital discharge,
  elderly unsheltered, veteran youth, overdose disclosure, doubled-up family);
  invariant-based, so a rule edit that silently changes an outcome class fails.
- Impossible users: all-yes, all-declined, all-unknown; declining everything
  must yield no determination, no denial, and zero soft-support inferences.
- Screening-out prohibition suite (see §5).

## 8. Fairness monitoring (requires data GEAR itself never collects)

GEAR deliberately asks no protected-characteristic questions, so disparity
analysis joins engine outputs to demographic data held by an adopting CoC's
HMIS, under their governance. Analyze determination distributions by race,
ethnicity, gender, age, veteran status, and disability. Disparities are not
automatically defects, but every unexplained disparity triggers the §1
response-bias review of the items involved. Confidence/probability numbers
remain rejected in the UI (false precision); status + missing-item lists are
the honest equivalent.

## 9. Assessor practice and gaming mitigation (round-3 review)

A binary item can be coached. The mitigation is assessor practice, never
documentation demands (documentation requirements become barriers for exactly
the people most at risk):

- Standardized assessor training with examples of acceptable neutral probing
  and an explicit prohibition on suggesting answers.
- Periodic inter-rater reliability exercises (same vignette, independent
  assessors, compare answers).
- Audit samples: a random fraction of assessments re-reviewed against the
  disagreement channel and flag stream.
- In-flow guardrails already shipped: read-aloud hints, ask-privately hints,
  "asking directly is safe" note.

## 10. External validation challenge

Anyone may look for a scenario where GEAR reaches the wrong determination. A confirmed case belongs in the regression suite (personas/golden corpus) before any fix is written, so the failure stays pinned. Disagreement is refinement fuel,
never an implementation error.

## 11. Reliability and calibration (planned before pilot completion)

Added 2026-07-30 after external clinical-decision-support review. Determinism
proves the engine returns the same answer for the same input; it proves nothing
about whether two humans put the same input in, whether the same person
produces the same input twice, or whether the questions mean to a respondent
what they mean to us. Those are separate measurements and they are not yet
done. Nothing in this section may be reported as complete until it is.

### 11.1 Inter-rater reliability

Two assessors, the same person, independently, within the same session or same
day, neither seeing the other's entries.

- Unit of agreement: the four determinations (immediate action value, HUD
  category, chronicity value, support planning band), reported separately.
  Never a single pooled "agreement" number; a tool can agree perfectly on the
  easy output and disagree on the one that decides PSH.
- Statistic: percent agreement plus a chance-corrected coefficient
  (Cohen's kappa for the two-rater case, weighted where the categories are
  ordered, as the support planning band is). Report the confidence interval,
  not just the point estimate, and report the marginal distributions, because
  kappa is unstable where one category dominates.
- Also recorded per disagreement: which ITEM the raters answered differently,
  since a determination disagreement is almost always an item disagreement and
  the item is the thing that can be fixed.
- Pre-registered target for pilot completion, not a pass/fail gate at this
  stage: substantial agreement on chronicity and HUD category, where the rules
  are statutory and disagreement points at question wording rather than
  judgment. Support planning is expected to be noisier; the number is the
  finding, not the failure.
- Relationship to §9: the vignette-based exercises there train assessors; this
  is measurement on real assessments and is analyzed separately from training.

### 11.2 Test-retest stability

The same person, re-assessed 48 to 72 hours later, by the same mode, ideally by
a different assessor so rater and occasion effects can be separated.

- Tolerance: determinations should be identical unless a legitimately changed
  fact explains the difference. The pre-specified list of items that MAY change
  in 48 to 72 hours, and whose change is therefore not instability:
  `living_situation`, `safety_danger_now`, `safety_medical_now`,
  `safety_fleeing_violence`, `safety_leave_help`, `imminent_housing_loss`,
  `income_any`, `barrier_active_eviction`, `barrier_missing_id`,
  `crisis_contacts_12mo` (an emergency room visit can happen between the two
  sittings), `household_adults`, `household_children`, and any module item
  gated by one of these.
- Items that should NOT move in 72 hours, where a change is a measurement
  problem to investigate: `age_category`, `military_service`,
  `disabling_condition`, `episode_start`, `occasions_3yr`,
  `months_homeless_3yr`, `months_since_permanent_housing`,
  `housing_trajectory`, `housing_worked_before`, `health_cold_injury`,
  `health_heat_injury`, `health_overdose_year`, `health_suicide_attempt_year`,
  `pets_any`.
  The recall-burden items (`episode_start`, `occasions_3yr`,
  `months_homeless_3yr`) are expected to show the most drift; the ±1 month
  tolerance already built into the cross-checks (XC-R1..R5) is the working
  hypothesis for how much drift is normal, and this study tests it.
  One exception belongs with `living_situation` rather than here:
  `episode_start` is asked conditionally (instrument 0.23.0-pilot), so a person
  who moves from a shelter into a friend's spare room between the two sittings
  can be asked it at the first and not at the second. That is a gate following
  a legitimate change, not measurement instability, and the analysis excludes
  it the same way it excludes the change in `living_situation` that caused it.
  The two counts are still asked of everyone, in past-tense wording for the
  second sitting, so their agreement rate stays comparable.
- Sensitive-disclosure items are analyzed with the direction of change
  recorded, because a "no" that becomes a "yes" at the second sitting is very
  likely growing trust rather than instability, and that finding belongs in the
  assessor guidance rather than in an error rate.
- Statistic: percent exact agreement per item, plus the determination-level
  stability rate after legitimate changes are excluded.

### 11.3 Cognitive interviewing

Think-aloud protocol with people with lived experience of homelessness,
compensated (HUD PLEE guidance), conducted by someone who did not write the
items. General coverage is in §3; this section names the specific questions
that already have a recorded reason to be tested first.

- **`safety_danger_now` versus `safety_fleeing_violence`.** Two independent
  practitioner reports (Evidence Register, flags #109 and the earlier merge
  suggestion) say these read as duplicates. The items were kept separate on the
  reasoning that danger-at-this-moment is a 911 triage fact and the violence
  situation is a category and routing fact, with different responses and
  different consequences. That reasoning is ours, not the respondent's.
  Protocol: ask each item, ask the person to say back in their own words what
  each one is asking, ask directly whether the second one felt like being asked
  the same thing twice, and ask what they think happens differently depending
  on which one they say yes to. Decision rule fixed in advance: if respondents
  cannot articulate a difference, the wording is revised (new item versions)
  before either item is considered for removal, because the two facts drive
  genuinely different routing and losing either one loses a real capability.
- **The sensitive health items** (`health_cold_injury`, `health_heat_injury`,
  `health_overdose_year`, `health_suicide_attempt_year`, plus
  `disabling_condition` and `functional_support_need`). Probes: what the
  question is asking, whether the boundary is clear (the overdose item is tied
  to drinking or drug use so an unrelated emergency cannot read as a yes; the
  cold-injury item is tied to not being able to get warm so a recreational
  injury cannot read as a yes; the heat-illness item is tied to not being able
  to get out of the heat so a sports or workplace heat illness cannot read as
  a yes), whether it was clear that skipping is safe and
  costs nothing, whether the "why we ask" text reads as honest or as a
  justification, and how the question felt to answer (§1 test 5). The
  suicide-attempt item additionally tests whether the on-screen response after
  a "yes" lands as care rather than alarm.
- Every session produces item-level dispositions using the §1 five tests, and
  each disposition lands in the Evidence Register with the source credited.

### 11.4 Assessor usability

Measured during the shadow pilot, on real assessments, not in a lab.

- Time to complete, by mode and by whether modules fired.
- Task success without help: can an assessor find the documentation checklist,
  the reasoning trace, and the confidence line for a determination.
- Error opportunities observed: back-edits, cross-check conflicts triggered and
  how they were resolved, abandoned assessments and where they stopped.
- Interpretation check, the one that matters most: given a completed result,
  can the assessor state in their own words what the support planning band is
  and is not, and confirm that it is not a priority rank. Systematic failure
  here is a wording defect in the product, not a training defect.
- A standard instrument (SUS or equivalent) for comparability, reported with
  the qualitative findings, never instead of them.

### 11.5 Participant usability

With people being assessed, in both self-administered and assisted modes,
compensated.

- Comprehension of the result page written for them: what they were told, what
  they think happens next, and whether they believe anything was decided about
  them (it was not, and the page has to make that land).
- Whether the process felt safe: could they skip, did skipping feel penalized,
  did any question feel like a test they could fail.
- Whether the printed page is something they would actually carry to an access
  point, and whether they would object to any line on it being read by staff.
- Reading level verified with real readers, not only a formula.
- Dropout points in self-administered mode, by item.

### 11.6 Outcome validation

Already specified in §2 (mortality and housing outcome linkage, VI-SPDAT
comparison baseline, pre-registered rule changes) and §6 (regret at 90 days,
monthly re-derivation). Not duplicated here. The relationship between the two
is worth stating once: reliability is the ceiling on validity. An instrument
that two assessors score differently cannot predict anything stably, so §11
must produce usable numbers before §2's outcome analysis can be interpreted at
all. The per-output error analysis those numbers test is in
[HARMS.md](HARMS.md), which states, for each determination, which direction
the design is deliberately built to fail in.

## 12. What a small shadow pilot can and cannot measure

Added 2026-07-30 (classification: Clarify plus Reorder, no logic touched). Sections 1 through 11 list every measure this plan
intends to produce. They do not say which of them a shadow pilot of fewer than
about 100 participants can honestly produce, and that omission is how a plan
gets asked mid-flight for an outcome number it cannot deliver. This section
splits them. Sources are in
the cross-field research notes of 2026-07-30 (not published).

### 12.1 CAN be measured at n under ~100

Every item here is proximal: it measures something the instrument itself
touches. Camden's 2024 follow-up is the precedent, having found real effects on
the things its program actually did after a null on the distal thing it did not
control.

1. **Usability, assessor side.** §11.4 in full: task success without help, error
   opportunities, back-edits, abandoned assessments and where they stopped, and
   the interpretation check (can the assessor say what the support planning band
   is and is not).
2. **Administration time**, by mode and by whether modules fired.
3. **Participant comprehension signals.** §11.5: what they were told, what they
   think happens next, whether they believe anything was decided about them,
   whether skipping felt penalized.
4. **Per-item decline and did-not-know rates**, reported as separate rates, not
   pooled as "missing." The instrument now distinguishes them at the display
   layer (chose not to answer / did not know / not asked), so the distribution
   is directly countable per item and per site. This is itself an equity signal:
   an item with a high decline rate at one site and not another is a question or
   a setting problem, never a client-population finding.
5. **Action completion.** Action-plan and documentation-checklist items
   completed, from the printed working copy.
6. **Disagreement-channel and assessor-judgment usage rates**, with the reason
   distribution from the closed reason list. The comparison norm is child
   welfare, the only field in this review that publishes one: Evident Change /
   California Department of Social Services, *The Structured Decision Making
   System in Child Welfare Services* (2020) reports discretionary risk overrides
   at 4 to 5 percent per year and describes 5 to 10 percent as the typical band,
   with a permanency recommendation overridden 18 to 20 percent flagged as a
   fidelity problem requiring state guidance. Borrowed
   from an adjacent field and therefore provisional. Two directions of breach
   matter: a rate far below the band is as informative as one above it, because
   it suggests the mechanism is undiscoverable or that assessors do not believe
   it is safe to use. GEAR's note alters no determination, so the band is a
   quality-assurance trigger and a design input, never a correction rate.
7. **Qualitative equity signals from structured client sessions.** Named
   verbatim findings from §11.5 sessions, reported as findings and never as
   rates.
8. **Inter-rater reliability, by shared-case-set design only.** Not by paired
   live assessments alone. The design is Baird, Wagner, Healy & Johnson (1999),
   *Child Welfare* 78(6): 723-748: 80 cases, 4 sites, 12 trained case readers,
   all reading the same set. Its case count is in the range of a small shadow pilot.
   The complementary protocol is Hirdes, Ljunggren et al. (2008), *BMC Health
   Services Research* 8:277: 783 paired blinded assessments inside a 72-hour
   window, with country cells as small as 28 to 29 pairs and an explicit
   author's disclaimer against site comparison. Report agreement only on rules
   that fire commonly. The same paper carries the hard constraint: binary items
   with under 5 percent prevalence give unstable kappa "even with sample sizes
   of several hundred," so kappa on any rule firing in under 5 percent of pilot
   cases is not reported at all, in any form. This supersedes nothing in §11.1;
   it names the design §11.1 must use at this sample size.
9. **Documentation-checklist completion**, per assessment and by item.
10. **Prohibited-factor inertness**, by counterfactual replay of the audit
    trail. Sample size is irrelevant to a proof of invariance; this is already
    automated in §5 and the pilot only extends it to real records.

### 12.2 CANNOT be measured at n under ~100, and why

Named with the reason, because an unnamed exclusion gets requested anyway.

1. **Predictive validity of any kind**, including the §2 mortality claim.
   Requires linked outcome data over time and a sample that can carry a
   confidence interval. No field in this review claims predictive validity at
   small n and several warn against trying.
2. **Retention and exit outcomes.** Same reason, plus they depend on housing
   supply and program operation, neither of which the instrument controls.
3. **Disparity statistics by band.** Subgroup cells at n under 100 are too small
   to support a rate, and a rate published from a cell of four people is worse
   than no rate. Equity work at this size is qualitative (12.1 item 7) and
   item-level (12.1 item 4). §8 fairness monitoring begins at scale.
4. **Differential item functioning.** DIF requires group sizes per item response
   that a sub-100 pilot cannot produce for any grouping worth testing.
5. **Any pre-post service-utilization claim.** Excluded by name and permanently
   at this size, not merely underpowered: regression to the mean guarantees an
   apparent improvement whenever people are selected at a measured peak.
   Chakravarty & Cantor (2016), *Medical Care* 54(9): 860-867 measured a 70
   percent fall in inpatient superuser costs and 38 percent among emergency
   department superusers with no intervention at all, n = 289,060. Finkelstein,
   Zhou, Taubman & Doyle (2020), *NEJM* 382(2): 152-162 randomized 800 patients
   to the Camden Core Model: the intervention arm showed a large pre-post drop
   that an uncontrolled design would have reported as success, and the control
   arm dropped identically. Any GEAR metric of the form "outcomes improved after
   we started using it" is uninterpretable and is not in this plan.
6. **Kappa on rare determinations**, per the interRAI constraint in 12.1 item 8.
   Listed again here so it is not read as merely a caveat on the IRR protocol.

### 12.3 Decision rule for acting on pilot findings

Using four change-control classes (Clarify, Reorder, Additive, Logic change):

- Pilot findings may drive **Clarify**, **Reorder** and **Additive** changes
  freely. Wording, ordering, display, documentation and new non-determinative
  output are exactly what a sub-100 pilot is powered to inform, and the measures
  in 12.1 are the evidence for them.
- Pilot findings may **not**, on their own, drive a **Logic change**: any change
  to a rule, band, disposition, eligibility result or recommendation requires
  either evidence at scale or the full ten-part justification (exact current behavior, demonstrated problem, proposed replacement,
  benefit, harm, affected population, test cases, pilot metric, rollback
  condition, and whether historical results change). Where the case is strong
  but the evidence is not, the honest route is **Experimental / shadow mode**
  until it is.
- Nulls are published. Camden published a null on its own flagship program and
  gained standing by it; the same norm binds this plan.

## 13. Simulation harness (added 2026-09-02)

A simulation harness ran large synthetic populations through the real engines. Two populations were built for the first study, both at 10,000 sessions: population A, whose marginals come from a CoC's published aggregate reporting, and population B, from HUD public national reporting (2025 PIT, FY2022 AHAR Part 2, FY2024 System Performance Measures). The harness and its population specifications are not published with GEAR; the findings below are recorded so the behaviour they justify can be checked against the tests that pin it.

This is not validation and does not become validation at any sample size. The
ground-truth chronic tag is constructed by the same definition the chronicity
engine applies, so agreement between the two measures implementation fidelity
and the cost of missing answers, never whether a determination is right about a
person. No outcome exists in a simulation, so nothing in section 12.2's excluded
list becomes reachable through it.

What the harness does support, and what it is kept for:

- **Invariance evidence.** Determinations must not move when something GEAR
  never asks about changes. The harness flips race, gender, a domestic-violence
  history that is not current flight, an age band inside the 25-to-59
  equivalence class, and a veteran answer to a question the record says was
  never asked, and requires the canonicalized payload to be byte-identical. Any
  violation is a defect, not a finding.
- **Missingness sensitivity.** Reruns each population at zero, observed, and
  twice-observed non-response rates, plus a single-item knockout that sets one
  item missing for everyone, to show which gap moves determinations most.
- **Anomaly search at volume.** Throws, empty determinations, and internally
  contradictory results (a chronic determination whose own arithmetic does not
  meet either pathway) are reported with the seed that reproduces them.
- **Question burden.** The distribution of how many questions a session puts on
  screen, against the instrument's cap.

Everything the harness assumes is written down in each population spec's
`provenance` array, entry by entry, with the source cell or table it came from.
Entries marked ASSUMPTION, MODELED, PROXY, or NO SOURCE EXISTS are not grounded
in data and any result that leans on them has to be read that way.

The real HMIS exports a later retrospective study read are not part of GEAR and are not identified anywhere in it; only pooled, rounded results are published, on the study page. `tools/source-hygiene.mjs` runs in `npm run gate` and fails on any CoC number in the tracked files and on an HMIS vendor named next to an export or a CoC.

### 13.1 Addendum, 2026-08-28: what the first study found, and what was fixed

The first run found a defect in the product, not in the harness, and it was fixed the same day.

**The defect.** `chronicity_documentation`, the module that holds the
disabling-condition question, opened only when a duration ANSWER crossed a
chronicity threshold: twelve months in three years, four separate times, or
twelve months since a permanent place. Every branch was a threshold on a
number, and a missing answer is not a number, so the gate stayed shut for
exactly the person whose record was already incomplete. The determination came
back "unable to determine" carrying two gaps where the record only ever had
one, and the second gap was manufactured by the first: nobody had asked. In
population A, 141 profiles that were chronic by construction were never asked
about a disabling condition at all. 24 CFR 578.3 rests on two load-bearing
facts, the current living situation and the disabling condition, and a missing
timeline answer was silently deleting one of them.

**The fix (instrument 0.28.0-pilot).** A fourth entry branch, ORed with the
three that were there: the living situation on the record is unsheltered, an
emergency shelter, a facility, or somewhere else, AND at least one of
`months_homeless_3yr`, `occasions_3yr`, `months_since_permanent_housing` is
missing. Wording, options, thresholds and every engine rule are unchanged; what
changed is who is asked. Asking is never a penalty, the answer may still be
skipped or declined, and a decline is still never read as a no.

**Measured, paired, same seeds.** Never-asked-about-disability among the truly
chronic: 141 to 5 in population A (0 of the 1,325 whose living-situation answer
is on the record), 9 to 0 in population B. Chronic sensitivity 24.1% to 26.3%
and 56.2% to 56.5%. Unable-to-determine 33.35% to 28.76% and 12.31% to 11.64%.
Question burden mean 28.66 to 28.85 and 28.85 to 28.88, median and max
unchanged, cap unchanged at 36. Specificity 100% and false positives 0 in both,
before and after. Invariance violations 0, anomalies 0.

**A display change went with it, and it changes no determination.** When
chronicity comes back unable to determine, the check-your-answers screen and
the worker result now name the specific missing answer that would settle it,
with the reassurance that an estimate is fine and the answer may be left blank.
The list is derived from the chronicity engine's own terminal rule and its own
missing-input report, intersected; nothing is recomputed on a screen.

**What the fix does not do.** Answers that stay missing still cannot be
resolved. The compounding is fixed, the gap is not. Three residuals remain: a session whose living-situation answer
is itself missing still does not open the gate, `episode_start` is not one of
the three items the branch reads (the schema forbids a module gate from reading
a conditionally-asked core item), and 819 truly chronic profiles in population A
still return unable to determine because a timeline number nobody has is still
a number nobody has. None of that makes this validation, and section 12.2's
excluded list is unchanged.

Mechanical justification for
the behaviour change: `packages/test-scenarios/src/missingnessGate.test.ts`.

### 13.2 Addendum, 2026-09-02: the subgroup gap study

The follow-up to 13.1: are there other populations, or other
determinations, where GEAR differs from what the record says, and are there
other gaps. The subgroup study answers it by measuring every
determination the payload carries, broken out by the subgroups a CoC reports on,
over the same two population specs at the same seeds and the same 10,000
sessions each.

It uses two comparators, because one of them is circular and the other is not.
The COMPLETE-RECORD comparator runs the same engines on the same person's record
with no non-response applied; a difference there is the price of a gap in the
record and, read by subgroup, it is an equity signal. The
INDEPENDENT-DEFINITION comparator reads 24 CFR 576.2 and 24 CFR 578.3 out again
in the harness, from the regulation rather than from the engine, and applies
them to the complete record; a difference there is a candidate defect. The
second comparator is subject to the standard's own pruning rule, so it reads
only the questions the instrument would actually have put on screen.

**Two defects found and fixed.**

*HUD Category 4 was unreachable from a facility bed.* The category engine
returned out of the facility branch before the fleeing test was ever reached, so
a person who had just said they were fleeing violence, and who was sleeping in a
hospital, a jail or a treatment bed, was told they do not meet a HUD homeless
category, or that it could not be determined, on the strength of a question
about how long they had been in the building. 24 CFR 576.2(4) asks whether they
are fleeing, whether they have no other residence, and whether they lack the
resources to obtain one. A facility stay answers none of the three. Category 4
is now evaluated inside the facility branch, after Category 1 (which still wins
where it applies, because both are homeless and Category 1 can be printed
without disclosing that someone is fleeing) and before the two negative
outcomes. Measured, paired: 30 sessions per 10,000 in population A and 33 in
population B moved from a denial or a shrug to Category 4, and nothing moved in
any other direction. The whole 7,776-input space of the function is enumerated
against the old branch order in `hudCategory.test.ts`.

*The veteran question was lost to a blank age field.* `adult_context`, holding
the military-service and active-eviction questions, opened on an affirmative age
band, so a declined, unknown or never-asked age closed it and the veteran
question was never put on screen: no veteran flag, no SSVF / HUD-VASH / HCHV
offer, no veteran discussion option, for an adult veteran who did not answer a
question about their age. Same shape as the chronicity gate in 13.1. Instrument
0.29.0-pilot ORs in one branch, `age_category IS MISSING`, so the module now
closes on exactly one thing: an ANSWERED "under 18". A minor is protected by
what she said, never by a gap in her record, and the two questions she might now
be asked reach flags and offers only, which `screeningOut.test.ts` already holds
byte-identical across that boundary. 24 sessions per 10,000 in population A and
12 in population B. Question burden mean 28.85 to 28.88 and 28.88 to 28.92,
median, max and cap unchanged. `adultContextGate.test.ts` proves the moved set
is exactly the missing-age set, and the three affected sweep cases are named in
`honestAnswers.test.ts` with both digests rather than absorbed by regenerating
the fixture.

**One defect found and deliberately not fixed.** ID-R8 offers transitional
housing to 18-to-24-year-olds and to veterans, so an unaccompanied minor with
identical answers is offered neither: an age cliff at the boundary the youth
system exists to bridge, 721 sessions per 10,000 in population A. The fix was
attempted and the existing suite refused it, correctly: `screeningOut.test.ts`
holds that the under-18 answer routes and never decides, and a minor-only
discussion option breaks that. The finding is a tension between two rules GEAR
already holds, and it is filed as IR-38 rather than resolved unilaterally.

**What was checked and is clean**, zero violations over both populations:
doubled up with imminent loss reaches Category 2; the 90-day rule points the
right way in both directions; a minor never gets a worse determination than an
adult twin on the same facts; veteran routing fires in all three administration
modes whenever the answer is yes; the support-need band never falls when a need
indicator is added, over nine escalations on 3,000 drawn records per population;
administration mode changes no determination on identical facts; and the engines
never name a category or a chronic finding the facts do not support. Invariance,
anomalies, specificity and false positives are unchanged at 0, 0, 100% and 0.

**What is data, not defect.** Chronicity agreement with the same person's
complete record, population A: 97.1% for doubled up and 97.5% for own housing,
against 53.4% unsheltered, 56.7% in emergency shelter and 62.0% for people with
a disabling condition. The people most likely to be chronically homeless are the
people whose determination is most often lost to a missing answer, and the band
follows: it comes out lower than a complete record would give in 10.8% of
unsheltered sessions against 3.4% of family sessions. No rule change closes
that. It is the same residual as 13.1, measured by subgroup.

**Recorded for decision:** IR-36 (the CH-R1 contradiction tolerance at the
top of the three-year window, which returns 132 people per 10,000 in population
A and 178 in population B as unable to determine on a complete record, over a
disagreement of 2 to 4 months in a three-year estimate), IR-37 (SN-R5 and SN-R6
do not reach a person HUD calls literally homeless through a short facility
stay), IR-38 (the youth transitional-housing cliff), and new measured numbers on
the existing IR-25 (575 sessions per 10,000 in population A answer "somewhere
else", where a transitional-housing or motel resident lands today, and 42.4% of
them get no determinable HUD category).



### 13.3 Addendum, 2026-09-04: the full confusion matrix, and what the external review verification moved

**The reporting defect first, because it shaped every number before it.** The
harness collapsed FOUR outcomes into a 2x2. `meets_on_entered_information` was
the positive column and everything else was the negative one, which put
`likely_meets_documentation_incomplete`, a provisional yes that tells a worker
to verify one thing, in the same column as `does_not_currently_appear_to_meet`,
a no; and it put `unable_to_determine`, which is the tool declining to answer,
there as well. Two consequences: the sensitivity figure understated the tool
against people it had not failed, and the first question any reviewer of a
screening instrument asks, how often does it refuse, had no answer in the
report at all.

Three tables were produced for each population, before and after:

1. **The full confusion matrix**, two rows of constructed ground truth by four
   outcome columns, with `likely_meets_documentation_incomplete` as its own
   column rather than folded into a negative.
2. **Missingness causes**, keyed by the TERMINAL rule that ended the session
   (CH-R1, CH-R1c, CH-R3, CH-R5, CH-R6, CH-R9), because a rule id is a thing
   that can be fixed and a summary word is not.
3. **Outcomes by living situation**, row percentages, both truth classes
   together, which is the subgroup question this harness exists to answer.

**Headline of the matrix, population A:** of the 1,375 sessions the generator
tagged chronic, GEAR says yes outright to 406, provisionally to 22, no to 172,
and refuses to answer for 775. Population B: 1,046, 97, 257 and 277 of 1,677.
The refusal rate is the number to read first and it is concentrated exactly
where the chronic definition matters, in the unsheltered and emergency-shelter
rows. That is the same residual sections 13.1 and 13.2 measured, now stated in
the shape a reviewer can act on.

**What the five engine-side fixes moved**, same seeds, same populations, the
generator's draw order preserved so the same people come out of it:

| Measure | Population A | Population B |
|---|---|---|
| Chronic sensitivity | 28.15% to 29.53% | 61.96% to 62.37% |
| True positives | 387 to 406 | 1039 to 1046 |
| False positives | 0 to 0 | 0 to 0 |
| Specificity | 100.00% to 100.00% | 100.00% to 100.00% |
| HUD Category 4 | 211 to 92 | 276 to 119 |
| HUD possible Category 2 | 2336 to 2386 | 1687 to 1753 |
| HUD not homeless | 2201 to 2069 | 1618 to 1595 |
| HUD unable to determine | 580 to 794 | 700 to 838 |
| Definite negatives produced by the recall tolerance (CH-R1c) | 16 to 0 as negatives | 50 to 0 as negatives |
| Question burden, mean | 28.88 to 28.92 | 28.92 to 29.00 |
| Worst-case cap | 36 to 37 | 36 to 37 |

**Reading the Category 4 movement correctly.** 24 CFR 578.3 "homeless" (4) is
conjunctive: fleeing or attempting to flee, AND no other residence, AND lacking
the resources or support networks to obtain other permanent housing. GEAR read
the first element and printed a sentence asserting all three. The category
therefore narrows, and a whole-input-space enumeration proves that no session
moves INTO Category 4 and that a session leaving it lands on
`unable_to_determine` unless an element was answered yes. **Nothing a survivor
receives narrows**: safety routing, the advocate-preference question and every
soft support key on the fleeing answer alone, and the immediate-action
distribution is identical before and after. The rate for the new element is an
ASSUMPTION (25%) and is labelled one in the population specs and in the report,
because no public marginal exists for it and, under VAWA, nobody is entitled to
verify it.

**A harness assumption that had to change, and how the deltas stay
attributable.** `inst_stay_length` now carries a length, so the generator draws
one; it is a single four-way `pick` with `ninety_plus` first at exactly its old
weight, because `pick` and `bool` each consume one value from the stream and a
two-step draw would have produced a different set of people. The new safety item
is drawn last for the same reason. One residual is stated rather than hidden:
the non-response pass runs per item, so a session with one more item draws one
more non-response value, and counters unrelated to these rules move by up to 8
sessions per 10,000. Anything larger is a rule.

**One anomaly detector was wrong and is fixed.**
`chronic_meets_without_pathway_arithmetic` read the entered 3-year total rather
than the figure the pathway rule reads, so it reported 24 CFR 578.3 (1)(ii)'s
own institutional-time arithmetic as an anomaly. It reads
`cumulativeMonthsForPathway` now. Anomalies are 0 in both populations, before
and after, and invariance violations are 0.

**What this study cannot see.** The Category 4 print leak and the proxy privacy
hint change no determination and appear in no number here. The print leak is
measured instead by `assurance/print-safety.mjs`, which walks a survivor session
in a real browser, opens every drawer, emulates print media, and fails the
release on a single DV or Category 4 string surviving into either view. It was
watched failing on the exact defect the verification named before it was watched
passing, which is the only honest way to turn a gate on.


