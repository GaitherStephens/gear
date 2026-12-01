# HARMS: per-output error analysis

Status: r1 (2026-07-30). Owner: Gaither Stephens. Written in response to an
external clinical-decision-support review, in the form a medical device
submission uses: for every output, name the false positive, name the false
negative, say what each one costs a real person, and state which of the two
the design is built to minimize and why.

The reason to write it down is that every decision-support tool minimizes one
error at the expense of the other, whether or not its builders admit it. An
undeclared preference is still a preference; it is just unreviewable. What
follows is GEAR's, declared, so a reviewer can disagree with it specifically.

The anchor for every trade below: GEAR exists to help identify the people most
likely to die in homelessness. Where the two errors are not equally bad, the
design accepts over-serving someone who did not need it over under-serving
someone who did.

Scope note. GEAR produces decision support, never placement, never denial, and
never a priority rank; a person reviews every determination (spec v4). That
does not make errors harmless, but it does shape which ones are recoverable,
and the analysis says so where it matters.

---

## 1. Immediate action (IA-R1, IA-R1b, IA-R2, IA-R3)

Routes an active emergency out of the assessment and into a live response.

**False positive.** The assessment routes someone to emergency response when no
emergency is happening: a "yes" given to end a question, a misread item, a
worry about tonight read as danger right now. Consequence: an interruption and
a conversation the person did not need, a few minutes of assessor time, and a
small erosion of trust in the tool if it happens repeatedly. Nothing is denied,
nothing is recorded against them, and the assessment resumes.

**False negative.** Someone in danger, or with an emergency medical need, is
carried through 25 more questions instead of reaching help. Consequence:
potentially fatal delay. This is the worst single failure in the system.

**Minimized: false negatives.** Three separate low-threshold items (danger now,
medical emergency now, fleeing violence), any one of which routes; a declined
or unanswered safety item is never read as "no danger" but drops the status to
provisional and raises a visible "safety screen incomplete" notice; the crisis
banner appears on every page regardless of any answer. The accepted cost is
over-routing. The cost is a conversation; the alternative cost is a death.

---

## 2. HUD homeless definition category (HC-R1 to HC-R7)

States which category of the federal homeless definition appears to apply.

**False positive.** GEAR names a category the person does not actually meet,
usually from a misclassified living situation or an institutional stay whose
length was mis-entered. Consequence: an eligibility expectation that documentation
review later contradicts, which wastes staff time and, worse, raises then
withdraws hope. Recoverable, because category is verified at enrollment by
the recipient's own documentation process, never by GEAR.

**False negative.** GEAR says a category does not apply when it does, most
dangerously for Category 4 (fleeing violence) or Category 2 (imminent loss).
Consequence: a person eligible for help today is treated as ineligible, and
the survivor case additionally means a safety-specific route is not offered.

**Minimized: false negatives, with an explicit refusal to guess.** Missing or
ambiguous inputs yield `unable_to_determine` rather than `not_hud_homeless`,
so absence of information never reads as absence of eligibility. Wanting help
to leave, being unsure, and leaving the question unanswered are all treated as
"attempting to flee"; only an explicit "not right now" removes Category 4, and
safety routing continues either way. Self-certification is sufficient for
Category 4 and no proof may be demanded (VAWA), so the design never converts
a documentation gap into a category denial. The education definition
(McKinney-Vento) is stated as a note whenever children are doubled up, because
the HUD answer and the school-rights answer differ and only one of them is
what the family needs to hear.

---

## 3. Chronic homelessness status (CH-R1 to CH-R10)

The PSH-eligibility clock: duration, occasions, disabling condition, current
situation, and how HUD counts documentation.

**False positive.** GEAR indicates chronic status where the record will not
support it. Consequence: a PSH priority claim the documentation review rejects.
The cost is concentrated at enrollment, where a household is told at the last
step that the basis was not there. It also risks displacing another household
from a scarce unit if a CoC acts on the preliminary result, which is exactly
why GEAR states in the drawer, on the printed record, and in the checklist that
a preliminary determination never replaces required documentation.

**False negative.** GEAR misses chronicity that in fact holds: an institutional
stay wrongly treated as a break, an under-counted occasion, a disabling
condition undisclosed because the question felt unsafe. Consequence: the person
is not considered for the intervention that most reliably ends homelessness for
people in their situation, and the miss is invisible, so no one contests it.

**Both errors are costly, and the design refuses to guess.** Where the errors
are asymmetric elsewhere, here they are not: the false positive is caught by a
documentation review that exists for exactly this purpose, and the false
negative is not caught by anything. So chronicity does not resolve uncertainty
in either direction. It returns `unable_to_determine` plus a documentation
checklist naming what would settle it, shows its arithmetic on screen so a
worker can see the disputed number, and surfaces contradictions instead of
silently reconciling them. Two specific choices follow from this stance:
duration information that clearly fails both pathways rules out cleanly (a
short history is a real "no," not an "unable"), and a missing occasion count
with 12+ cumulative months returns no determination rather than assuming,
because the count alone decides the case. The one asymmetry the design does
accept is in reassessment: RA-R1 through RA-R4 tell a worker the date or the
event that would change the answer, which converts a "no" that may become a
"yes" into a scheduled return rather than a closed file.

---

## 4. Support planning level (SN-R1 to SN-R10)

How much support planning to expect after housing. A service-planning category,
never a priority rank, never a score.

**False positive.** GEAR sets the level higher than the person's situation
warrants. Consequence: over-planning. Support offered that is not needed, staff
time allocated that could have gone elsewhere, and a real risk of a
paternalistic plan if a worker treats the band as a verdict about the person
rather than a starting point. Mitigations: every band is stated as planning
language with independent housing and supports as the default, and no band
gates any housing option or discussion.

**False negative.** GEAR sets the level lower than the situation warrants, and
someone at genuine mortality risk is housed with routine support. Consequence:
in the population this instrument is about, under-support is how people die
after being housed, and how they lose the housing that was supposed to be the
end of the story.

**Minimized: false negatives.** The construct is mortality-anchored: a single
mortality-event binary (cold injury needing care, a drug- or alcohol-related
emergency, a suicide attempt in the past year) sets a floor of "high" on its
own, because the event is the evidence and binaries outperform counts in the
literature GEAR relies on. Missing and declined answers never lower a band;
they degrade the status to provisional or indeterminate, so silence cannot be
read as wellness. Income and employment are excluded from the construct
entirely: they are program-fit facts carrying differential-disclosure bias, not
vulnerability. The accepted cost is occasional over-planning, and the reason
is plain: over-planning spends staff time, under-planning spends lives.

---

## 5. Intervention discussion set (ID-R1 to ID-R8)

What to raise with the person at an access point, with reasons and open
eligibility questions.

**False positive.** An option is surfaced that turns out not to fit, locally or
by eligibility. Consequence: a conversation that ends in "not this one," which
is the ordinary content of an access-point meeting.

**False negative.** An option that would have fit is not raised. Consequence:
a possibility that never enters the conversation. Worse than the false
positive, but bounded by the fact that a worker and a person are both in the
room and neither is limited to this list.

**Classification errors here are recoverable by design.** The outputs are
discussion starters, not placements and not denials. There is no
"not_recommended" disposition anywhere in the schema; the three dispositions
are discuss first, consider, and insufficient information, so nothing is ever
ruled out by the tool. An option removed for local unavailability is suppressed
with a written reason rather than silently dropped, so a worker can see that
the option exists somewhere even where it does not exist here. GEAR cannot see
local openings and says so on the drawer.

---

## Cross-cutting: what a missing answer is allowed to do

One rule governs every output above: **missing information degrades a status,
it never lowers a person's standing.** A declined or unanswered item can move a
determination to provisional, indeterminate, or unable to determine, and can
add a line to the documentation checklist. It can never produce a denial, never
lower a support band, never remove an option from discussion, and never
generate a soft-support inference. This is enforced by an automated suite that
runs on every commit (declining everything must yield no determination, no
denial, and zero inferences), not only by intent.

The confidence line shown under each determination follows the same rule. It
reports evidence quality, in words, and every reason it can give names missing
evidence: an unanswered item, a document not yet collected. None of them names
the person's credibility, and Category 4 self-certification is never treated as
weak evidence, because by rule it is sufficient.

---

## These are design intentions, not findings

Everything above states what the design is trying to do and why. None of it is
evidence that the design succeeds. Which errors GEAR actually makes, how often,
in which direction, and for whom, is an empirical question that field data answers and nothing else does: outcome validation against a published baseline,
disagreement and 90-day regret capture, monthly non-punitive re-derivation of
sampled assessments, reliability and calibration testing, and disparity monitoring on an adopting community's own data. All of it is specified in
[VALIDATION_PLAN.md](VALIDATION_PLAN.md). If field data contradicts a trade-off declared here, the trade-off should change.
