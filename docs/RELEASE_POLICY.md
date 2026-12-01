# GEAR release and version-freeze policy

Adopted 2026-09-04 with v0.69.0, **Pilot Candidate 1**.

This document answers one question: **when is GEAR allowed to change under a
community's feet, and what has to happen when it does.** It applies to the
instrument, to the engines that read it, and to the rules that produce any
determination on a result page. It does not apply to typography, copy that
carries no rule, or anything the changelog would describe as a fix to a page.

## 1. Why a policy and not a habit

Everything in GEAR is versioned already, and until now nothing said what a
version MEANT to somebody relying on one. A tool that keeps improving is doing
the right thing right up until the moment a community starts making decisions
with it, at which point "we improved it" and "the thing you evaluated is not
the thing you are running" are the same sentence. Two specific harms follow
from an unfrozen version, and both are silent:

- **A person's result depends on the week they walked in.** Two households with
  identical circumstances, assessed a fortnight apart, get different documents
  because a rule moved in between. Nothing on either page says so.
- **The pilot's own findings become uninterpretable.** If the instrument
  changed halfway through, a comparison of the first half with the second half
  is measuring the change and the households at once, and there is no way
  afterwards to separate them.

## 2. Candidate versions: still moving, and labelled as such

A version carrying a **candidate label** may still change. Pilot Candidate 1 is
the first, it is shown beside the version in the footer of every page, and it is a statement to a reader that
what they are looking at is a proposal rather than a settlement.

While a version is a candidate:

- rules, wording and questions may change on any release, under the ordinary
  gates and with a changelog entry;
- no community should be making real decisions with it. The deployment builder
  enforces the governance half of that: a deployment that does not name its
  adopted written standards and an appeals contact does not build unless its
  `deployment.json` says `scenarioTesting: true`;
- scenario testing, training, comparison runs and review are exactly what a
  candidate is for.

## 3. Signing freezes the version

**At the moment a pilot agreement is signed, the version running at that moment
is recorded in the agreement as the pilot version, and it is frozen for the
duration of the pilot.** Recorded means written down: the site version, the
instrument version, the schema version, and the commit. From that point the
candidate label is removed for that deployment and the version does not move.

Freezing is the default and it is the boring choice on purpose. The cost of
freezing is that a known improvement waits. The cost of not freezing is in
section 1, it lands on households rather than on a backlog, and it cannot be
measured after the fact.

## 4. Emergency exceptions, and what each one costs

A frozen version may be changed during a pilot only for a documented emergency:
a defect that produces a wrong determination, a confidentiality or safety
defect, or a change required by law or by HUD. Convenience, polish and
"we found a better wording" are not emergencies and wait for the next pilot.

An emergency change is not allowed to be quiet. **All five of the following are
required, and the change does not ship until all five exist:**

1. **An impact analysis, written before the change ships.** What the defect
   does, which determinations it can move, in which direction, and how many
   households assessed so far could have been affected.
2. **A version bump.** Never a silent patch over a frozen version. The pilot
   record then names two versions and the date the second one started, because
   a frozen version that quietly is not frozen is worse than one that moved.
3. **An affected-case review.** Every household already assessed under the old
   version whose result the change could have moved is identified and reviewed,
   and the community decides what to do about each one. The tool stores nothing,
   so this is the community's own record, and it is the reason the impact
   analysis has to say which determinations can move.
4. **A comparison crosswalk.** Old rule beside new rule, in the same document,
   with the inputs that produce a different output between them. This is what
   lets somebody a year later read a result and know which rule produced it.
5. **A separate analysis stratum.** Results produced before the change and
   results produced after it are analysed as two strata, and every report says
   which stratum each figure comes from.

## 5. Pooling is off by default

**Pre-change and post-change results are not pooled.** Not in a report, not in a
count, not in a chart, unless somebody states in writing that the change could
not have moved the measure being reported and says why. The default is separate,
because pooling across a rule change hides exactly the effect the rule change
was made to have, and a pooled number is unrecoverable once it has been quoted.

Where an emergency change is genuinely orthogonal to a measure (a
confidentiality fix that touches no determination, for instance), that is a
short paragraph to write and it belongs in the report rather than in a decision
nobody recorded.

## 6. Two piles of feedback: "all GEAR" and "this community only"

Adopted 2026-09-07. Every item of feedback is sorted into one of two piles as it
arrives, and every register and changelog entry says which pile it came from
with a `scope` field:

- **`scope: network`.** A change to GEAR itself. The instrument, any engine, any
  rule, the reading-level tiers, the colour contract, the privacy behaviour, the
  output schema, the shared pages. It reaches every community and every future
  one, so it goes through the published five-test rubric and a change-control classification (Clarify, Reorder, Additive, Logic change), and a Logic change carries
  the full ten-part justification before anything is built.
- **`scope: community:<deployment>`.** A change to how GEAR is CONFIGURED for
  one community. Which intervention types it may name, what the community calls
  them, which languages the assessment is offered in, whether a proxy session is
  offered at all, who a person contacts for a review, which written standards
  are referenced, and (from v0.98.0) which answer for a kind of place it does
  not have is left off the screen, where that answer has a twin every engine
  treats identically, and (from v0.98.1) which sentences of help naming that
  kind of place are left out with it.

**A community-only change lands in `configs/<deployment>/` and never in a shared
engine or instrument file.** That is the whole point of the split and it is not
a convention: it is what lets two GEAR results from two communities mean the
same thing. A request that cannot be satisfied inside `configs/<deployment>/` is
not a community-only change, whatever pile it arrived in, and it goes back
through the network pile with the rest. The configuration schema and the exact
list of what a community can and cannot change is `docs/DEPLOYMENTS.md`.

**A public register, where a site connects one, keeps the same split (v0.93.0):** `network` items appear on every GEAR site, `community:<deployment>` items on that community's site only, and each card says in plain words which it is. Where the feedback came from does not decide the pile: a flag raised by one community's reviewer that changes a question every community asks is a `network` proposal.

## 7. What a reader can check

- The footer of every page: the version and, while it is one, the candidate
  label.
- `apps/web/changelog.html`: what changed, when, and why.
- `configs/site-version.json`: the version and label the release tooling holds.
