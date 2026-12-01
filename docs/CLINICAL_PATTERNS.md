# CLINICAL_PATTERNS

Inventory of medical / psychiatric / ED practice patterns mined for HEAT
(2026-07-23 research pass, primary sources cited). Status: **applied** (in the
tool now), **considered** (described, not built), **rejected** (with reason).

| Pattern | Source | Status | HEAT application |
|---|---|---|---|
| ESI triage acuity banding | Emergency Severity Index | applied | Immediate Action band; workflow only, never allocation (decision #2 r1) |
| SBAR handoff | Joint Commission-endorsed | applied | Client Card structure: Situation / Background / Assessment / Recommendation |
| Chart-header summary | Standard EHR practice | applied | Client Card |
| Documentation checklist | HIM practice | applied | Chronicity checklist with real 578.103 thresholds |
| Stepped screening (PHQ-2→9, AUDIT-C, C-SSRS gates) | validated cutoffs literature | applied + rule adopted | Core + gated modules. **Adopted rule: a gate's screen items must be a strict prefix of the full module (answers carry forward, never re-asked)**; cutoffs documented in spec |
| Cross-field interaction checks | pharmacy interaction checking | applied | XC-R1..R5 point-of-entry contradiction prevention |
| Return precautions / safety-netting | NICE NG12/QS64; BJGP 69:e70; SAEM | **applied (this pass)** | Reassessment engine RA-R1..R7: specific, answer-keyed "reassess sooner if" triggers; never vague |
| Score-driven reassessment clock | NEWS2 (RCP); trend-beats-snapshot evidence | **applied (this pass)** | Interval by band (3/14/30/60/90 days); staleAfter date on card and results. Trend-based escalation across serial assessments is not built. |
| Time-boxed orders / PRN structure | SAEM "time- and action-specific" | partially applied | Next steps carry Now/Tonight framing; triggers carry PRN conditions ("if they lose the place, same day"). Full structured orders {action, owner, deadline, condition} are not built |
| After-Visit Summary split + Ask Me 3 | AHRQ Health Literacy Universal Precautions Toolkit; JAMIA AVS studies | considered, not built | Separate participant summary structured as Ask Me 3 (Your situation / What happens next / Why it matters), distinct from case-worker record |
| Teach-back | AHRQ; OR 0.55 readmission meta-analysis | considered, not built | Closing prompt: "Ask them to say the next step in their own words" + confirmed-understanding field. Promptable, not automatable |
| Medication reconciliation | Joint Commission NPSG.03.06.01 | considered, not built | HMIS confirm-don't-re-ask IS this pattern; add the side-by-side discrepancy screen with explicit confirm/update/resolve per field |
| Rule-out sensitivity gates | Ottawa ankle (98-100% sens), Canadian CT Head, PERC | considered, not built | Each module gate gets a published sensitivity target; audit by running full modules on samples of screen-negatives (Stiell-style validation). Added to VALIDATION_PLAN scope |
| SBIRT middle tier | SAMHSA TAP 33 | considered, not built | Three-way disposition per domain: nothing / brief in-encounter action (diversion conversation, benefits signup done today) / formal referral. The diversion module becomes the "brief intervention" |
| Zone action plans (green/yellow/red) | asthma action plans, Cochrane-reviewed | considered, not built | Personal housing-stability zone card: green = plan on track, yellow = warning signs → contact navigator within N days, red = tonight problem → go here now. Pre-filled from actual answers |
| WHO checklist pause points | Haynes NEJM 2009 (mortality 1.5%→0.8%) | considered, not built | Hard "time-out" confirm screen between assessment-complete and referral-submit. Caveat: Ontario null result: engagement, not ritual |
| Warm handoff tracking | AHRQ warm handoff; mixed evidence | considered, not built | Referral records handoff type (warm/scheduled/cold); dashboard reports completion by type = CoC's own local evidence |
| Safety huddles | hospital practice | rejected as in-tool feature | A team ritual, not an assessment feature. At most: exportable daily huddle sheet (a report, not built) |
| C-SSRS-style suicide screening | Columbia protocol | rejected for public tool | Requires trained administration and response capacity; public anonymous tool routes to 988 instead (decision: no clinical screening without a clinician) |

Design law this table serves (spec v4 §7): the report is the product. Every
applied pattern must answer one of the five questions: what do we know, what
don't we know, what documentation is missing, what should we discuss, what
should happen next.


## Government health-guidance round (2026-07-24)

Applied (concepts only, wording original):
- NIMH ASQ: direct suicide wording is safe and recommended; assessor hint added on sensitive items; euphemisms banned in item copy.
- SAMHSA SAFE-T: crisis history pairs with a protective connection and a concrete follow-up (SS-R16), never a hotline alone.
- SAMHSA SBIRT: unconditional treatment-access information after substance-related disclosure (SS-R15), decoupled from readiness.
- SAMHSA Overdose Prevention Toolkit: proactive naloxone offer (SS-R14).
- HRSA/NHCHC medical respite standards: respite offer on health event or facility exit (SS-R17), where the community has one.
- CMS 42 CFR 482.43 discharge planning: RA-R3 statement now directs contact with the facility discharge planner before discharge.
- AHRQ warm handoff: referral phrasing should introduce the person directly, not hand over a number .

Not built (needs persistence or a worker mode, which the memory-only beta does not have):
- SAMHSA TIP 57 confirm-only reassessment: carry prior crisis-history answers forward as confirmations so nobody is re-asked their history.


## SS-R14, SS-R15, SS-R16 and SS-R17 do not print (2026-09-10, IR-56)

Status: **applied**, v0.85.0, instrument 0.37.0-pilot, schema 0.9.0. This is the
full ten-part justification the register requires before a Logic change is
built. The register entry (IR-56) is the outline; this section is what was built
against.

**1. Exact current behaviour, before this change.** `SoftSupport` in
`packages/output-schema/src/index.ts` had four fields: `id`, `ruleId`,
`suggestion`, `why`. `RuleRef` and `ReasoningTraceEntry` have carried a
`sensitive` flag since 0.32.0-pilot; this one did not. `redactSensitive()` in
`apps/web/src/app.ts` filtered the three reasoning arrays and the HUD category
by that flag and never touched `softSupports`, and nothing marked a soft support
`noprint`. So SS-R16 shipped its own `why` verbatim into the downloaded file
("After a suicide attempt, a named person and a concrete follow-up protect
better than a number alone"), onto the printed action plan, and into the printed
offers drawer. SS-R14 did the same for a drug or alcohol emergency, SS-R15 for
treatment access, SS-R17 for a recent health event or facility exit.

**2. Demonstrated problem.** The downloaded record's own header says
`"sensitiveSafetyFieldsIncluded": false`, and the sentence beside the tick said
sensitive "covers any health reason behind the support level". Both are read by
a worker as a statement that health history is out of the file. A suicide
attempt was in it. The same text was on the worker's printed plan, which is the
sheet the project's own survivor-safe print rule exists for: a printed case
record is handed across a desk and left on it, and the people most likely to
read it are the ones a person has least chosen. Measured, not asserted: the
print-safety gate now walks a session that discloses violence AND three health
events, and before this change it failed on seven terms in the worker print and
on the same seven in the default download.

**3. Proposed replacement, as built.** `SoftSupport` gains
`sensitive?: boolean`. `buildSoftSupports()` sets it on SS-R14, SS-R15, SS-R16
and SS-R17 through a second constructor (`addSensitive`) so that the four are
visibly a set rather than four scattered booleans. Every surface that renders
soft supports keeps a flagged one off paper: the offers drawer draws the row
`noprint` and says why in a `noprint` line under it, and the action plan carries
the flag onto the order it built from that offer. `redactSensitive()` filters
`softSupports` with the same `kept()` helper every other array uses, and
declares the count as `redaction.softSupportsRemoved`. Nothing leaves the
screen: a worker reads all four here, always.

**4. Benefit.** The claim the file makes about itself becomes true. A record
that says the sensitive safety fields were left out no longer carries a suicide
attempt, an overdose, a treatment referral or a medical respite bed in the
offers, and neither does the sheet of paper. It also closes the class rather
than the instance: an offer written next year with the flag is handled correctly
on the day it is written, because what counts as sensitive is set by the engine
and never by a list in the UI.

**5. Harm, stated plainly.** With the tick off, a worker's printed plan stops
carrying "a scheduled follow-up contact within days, and help reconnecting with
one person they trust" after a suicide attempt. That is a protective
instruction, and moving a protective instruction off paper to protect
confidentiality is a real cost, not a free one. Three things bound it: the
instruction is on the screen the worker is looking at when they print; the note
under the drawer says the paper list is shorter and why; and the tick is one
click away and brings the offers back to the file. The same trade was already
made, deliberately, by the DV print rule.

**6. Affected population.** Anyone who reports a drug or alcohol emergency in
the past year, a suicide attempt in the past year, a cold injury needing medical
care, or an exit from a hospital, jail or treatment facility. In the HMIS retrospective the facility-exit path alone is the largest of those. Nobody
is asked anything new and nobody is asked anything less.

**7. Test cases.** `assurance/print-safety.mjs` walks a real session that
answers yes to the violence question and yes to three health items, renders the
result page in the real print stylesheet with every drawer forced open, and
fails the release on `naloxone`, `overdose`, `suicide`, `medical respite`,
`reach treatment`, `drug- or alcohol-related emergency` or `cold injury`
surviving into either view; it asserts the same terms ARE on the worker's
screen, so a fix that went too far fails too; it asserts
`redaction.softSupportsRemoved > 0` and that none of the four rule ids is in the
default download; and it asserts all four come back when the box is ticked.
`packages/assessment-engine/src/softSupports.test.ts` holds which rules carry
the flag. `honestAnswers.test.ts` holds that no determination moved.

**8. Field metric.** Count, per adopting community, of printed plans produced with the tick
ON. A rate near zero says the default is right; a rate near one says workers are
routinely overriding it and the default is wrong for real practice. Paired with
the qualitative half: whether any follow-up after a health event was missed
because it was not on the sheet.

**9. Rollback condition.** A practitioner reporting that a follow-up after a
suicide attempt was missed because it was not on the printed sheet. Rollback is
one line: stop setting the flag on SS-R16. The schema field stays either way,
because removing a field is a breaking change and leaving it is not.

**10. Do historical results change?** **No.** Not one of the 263 sessions in the
committed answer sweep moved. The flag is a fact about paper, not a
determination: no band, gate, threshold, checklist, statement or rule id moved
with it, which rules fire is untouched, and every word of all four offers is
still hashed exactly as written. It is normalised out of the digest by
`legacyShape()` and declared in `ADDED_KEYS_0_85`, on the same terms
`reasoningTrace[].sensitive` was declared in 0.32.0-pilot, and the shape proof
in `honestAnswers.test.ts` fails if `legacyShape()` drops anything else.

**Why SS-R12 is deliberately not flagged.** SS-R12 (a regular health care
connection, offered on four or more emergency room contacts) reads a count that
is already a prioritization fact on the facts card, which obeys the same tick.
Flagging the offer while the number beside it stayed would be a rule that reads
as care and measures as nothing. The support-need rule EXPLANATION also names an
emergency room visit as one of several things that can raise a band, and that
sentence is a description of a rule rather than a statement about a person. The
same reasoning excludes SS-R7 (the daily-help answer IS the support-need band,
and the band prints) and SS-R6 (a housing-history answer, printed as housing
history). Over-redaction has a cost, and part 5 is where it is named.
