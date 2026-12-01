# Proxy mode is preparation only

**Status:** adopted 2026-09-04. Implemented in
`packages/assessment-engine/src/proxyPreparation.ts`, configured per deployment
by `LocalConfig.proxyMode`, and gated by
`packages/test-scenarios/src/proxyPreparation.test.ts`.

**The decision, in one sentence.** A GEAR session in which a helper answers and
the person being assessed is not present produces no determination of any kind:
it collects, it lists the documentation the file will need, it names what is
still unanswered, and it says so on its own first line. Deployments may switch the mode off entirely.

---

## 1. What HUD's coordinated entry guidance says about proxies

Nothing. That is the finding, and it is worth stating plainly rather than
paraphrasing into an implied permission or an implied ban.

Notice **CPD-17-01** (Notice Establishing Additional Requirements for a
Continuum of Care Centralized or Coordinated Assessment System), the
**Coordinated Entry Core Elements** brief, and the **Coordinated Entry
Management and Data Guide** are the three documents a CoC builds an assessment
process from. None of the three uses the word "proxy", and none of the three
contemplates an assessment conducted with somebody other than the person
seeking assistance. There is no paragraph to comply with and no paragraph to
point at.

A silence is not a permission. What settles the question is the surrounding
rules, which are not silent, and which constrain a proxy assessment from four
directions at once.

## 2. The four constraints

### 2.1 Category 4 cannot be established by anyone but the person

**24 CFR 576.500(e)(5)** sets out the evidence for the fourth category of the
homeless definition (fleeing or attempting to flee domestic violence, dating
violence, sexual assault, stalking, or other dangerous or life-threatening
conditions). Where the victim service provider route is not used, the required
evidence is an **oral statement by the individual or head of household seeking
assistance** that they are fleeing, that no subsequent residence has been
identified, and that they lack the resources or support networks to obtain
other permanent housing.

A person who is not in the room has not made an oral statement. The helper's
account of what that person said is a third party's report; the regulation
names the individual, and it names them because the whole paragraph turns on
the account being the person's own. A proxy session therefore cannot establish
Category 4, and a tool that recorded one from a proxy session would be
asserting the existence of evidence that does not exist.

GEAR's response is stronger than declining to record the category: in a proxy
session the HUD category value, its reasoning and its notes are all emptied, so
the payload carries no trace of a safety determination at all. See section 2.4
for why the trace matters as much as the value.

### 2.2 HMIS has no row for a proxy assessment

**HMIS FY2026 element 4.19 (Coordinated Entry Assessment)** records
**Data Collected About** as the head of household, and **Assessment Type** with
exactly three values: **Phone**, **Virtual**, and **In Person**. There is no
fourth value, and there is no field anywhere in the element that records that
somebody other than the person supplied the answers.

The consequence is concrete rather than theoretical. A proxy session entered
into HMIS as an assessment is entered as an assessment of the head of
household, conducted by phone, virtually or in person with that head of
household, because those are the only things the element can say. That is not a
gap in the record; it is a false statement in the record, and it is invisible
downstream, because everything that reads element 4.19 reads it as the person's
own assessment.

A tool cannot fix a data standard. What it can do is refuse to produce the
artifact that would be misfiled, which is what preparation-only means.

### 2.3 The rights CPD-17-01 gives cannot be exercised by somebody else

**CPD-17-01 II.B.11** requires that a participant be permitted to refuse to
answer any question, and **II.B.12(b)** requires that the process respect the
participant's control over what is disclosed and to whom.

Both are rights of the person, and neither is transferable. When a helper
answers a question the person would have declined, the decline never happens
and nobody knows it did not: the record shows an answer, and the one signal
that the person exercised a right is exactly the signal that was overwritten. A
proxy cannot decline on somebody's behalf in any way the record can distinguish
from that person having simply answered.

This is the constraint that rules out the tempting middle position, in which a
proxy session produces a "provisional" determination that the person confirms
later. A provisional determination made from answers the person never had the
chance to refuse is not provisional about the right thing.

### 2.4 VAWA requires survivor-directed confidential access

**34 U.S.C. 12291(b)(2)** (the VAWA confidentiality provision), **24 CFR
578.103(b)** (the CoC Program's record-keeping rule for victim service
providers), and **CPD-17-01 II.B.10** together require that a survivor's
information be handled under the survivor's own direction, that it not be
disclosed without their informed, written, time-limited consent, and that a CoC
offer a safe and confidential route into coordinated entry.

Safety questions asked of an unknown third party are the disclosure those rules
exist to prevent, in both directions. The proxy learns from the question what
the assessment is asking about, and the record learns from the answer something
the survivor never chose to tell it. Neither of those is undone by the answer
being "no".

So GEAR does two things in a proxy session, and both are unconditional:

1. every **survivor-directed** module (help leaving, other resources, whether
   the person would rather work with an advocate) is **never asked**,
   regardless of the answer to the safety screen; and
2. if the safety screen is answered **yes, "I do not know", or "I prefer not to
   answer"**, the session shows a neutral handoff screen and continues as
   preparation. All three answers mean the same thing here, which is that the
   one person who can safely answer what comes next is not present. Only "no"
   continues without the screen.

Since instrument 0.37.0-pilot those questions live in TWO modules, not one.
IR-55 moved the follow-up that asks what the person wants to happen next up
beside the disclosure it belongs to, and left the two planning questions at the
end. The rule above did not change and it did not need to be restated, because
it is no longer written as a module id: `survivorDirected` is a property a
module carries in the instrument, the reference client drops every module that
has it, and a safety module written tomorrow is protected on the day it is
written. An id would have protected one half of the split and quietly stopped
protecting the other, which is the failure this flag exists to make impossible.

The handoff screen names nothing and accuses nobody. It says that the next part
is the person's own, asks for it to happen privately with them, and offers to
carry on with the rest. It is written this way because a person is often
standing behind the helper who is holding the device.

## 3. What collateral information IS for

The constraints above rule out proxy assessment. They do not rule out
third-party information, and GEAR does not either.

**24 CFR 578.103(a)(4)(iv)(A)** contemplates an oral referral from another
housing or service provider, **recorded by the intake worker**. **24 CFR
576.500(b)** sets out the evidence hierarchy (third-party documentation first,
then intake worker observation, then a certification by the person seeking
assistance) that the whole documentation regime runs on. Collateral information
is normal, expected, and often the strongest evidence in a file.

The distinction that matters is between collateral information as
**documentation** and collateral information as **the interview**. The
regulations contemplate the first everywhere and the second nowhere. A
caseworker who telephones a shelter to confirm a date of entry is doing what
576.500(b) describes. A caseworker who answers twenty-six assessment questions
about somebody from memory is conducting an assessment of a person who is not
there, and no rule in the corpus contemplates that.

Preparation-only is the line drawn at exactly that distinction. Everything a
proxy session produces is documentation-shaped: what papers to get ready, what
is still unanswered, which single answer would settle the chronic-homelessness
arithmetic. Nothing it produces is interview-shaped.

## 4. What this means in the product

### 4.1 In the payload

The engines run normally. Before the payload is assembled, four constructs are
suppressed:

| Construct | Status | Value | Also emptied |
|---|---|---|---|
| `chronicity` | `not_determined_proxy` | `null` | nothing |
| `hudCategory` | `not_determined_proxy` | `null` | `reasoning`, `notes`, `sensitive` set false |
| `housingSupportNeed` | `not_determined_proxy` | `null` | `reasoning` |
| `interventionDiscussion` | `not_determined_proxy` | n/a | `options`, `suppressed` |

`immediateAction` is **not** suppressed. It is safety triage, it routes to 911
and 988, and a helper who has just learned that somebody is in danger is
exactly the person who needs it. It concludes nothing about eligibility or
need.

`chronicity` keeps its documentation checklist, its arithmetic and its
reasoning, because those are what a preparation session exists to produce and
none of them is a conclusion about the person. `hudCategory` does not, for the
VAWA reason in section 2.4: a reasoning line naming the safety path re-discloses
what the value's absence was protecting.

`prioritizationFacts.chronicHomelessness` reports `missing:
"not_determined_proxy"`, a fourth kind of absent alongside declined, unknown and
not asked. Nobody withheld the fact and nobody failed to ask; the session was
the wrong kind of session to conclude from.

The reasoning trace is built **after** suppression, so it carries only the
constructs that survived. The payload cannot contradict itself.

### 4.2 On screen

The intro screen asks a proxy two required questions before the assessment
starts: **how they know the person** (family member, friend, outreach worker,
shelter staff, case manager, someone else) and **how they know these answers**
(they told me recently, I have seen it myself, records or paperwork, I am not
sure). Both are closed lists, both are session-only, and neither is stored,
transmitted, printed, or included in the downloaded record. Nothing reads them.
They exist so that the person answering has to stop and say what they are doing
before they do it.

The result page is a different document from the ordinary one rather than the
ordinary one with parts removed, because a page with holes in it is a page a
reader fills in. It carries, in order: the notice that nothing has been decided
and what has to happen before anything can be; the documentation checklist; the
open questions; and the one-answer-away prompt when there is one. It does not
carry the facts card (that card exists to be read by a prioritization policy,
and there is nothing here a policy may read), any determination, the
case-manager view, the action plan, or the JSON download. The download is left
off because it is the one artifact that travels, and a preparation session
should not produce a file that can arrive somewhere looking like a record of an
assessment.

### 4.3 Per deployment

`LocalConfig.proxyMode` is required and has two values and no default.

- **`"preparation"`** offers the mode, with everything above. This is the public
  beta (`configs/beta-public`) and the demo configuration.
- **`"off"`** does not render the option at all: the intro shows two ways to
  answer instead of three, with one line saying why. A community about to meet real households for the first time may reasonably set it to `off` (the made-up demo community the tests use does), because a preparation session is still a session somebody can misread as a result, and the surest way it is not misread is for it not to exist.

A default was deliberately not provided. A community that never thought about
this question would otherwise get whichever answer the tool preferred, and this
is exactly the kind of question a community is entitled to have answered out
loud in its own configuration file.

## 5. What would change this

Stated so that the decision can be reversed on evidence rather than defended
out of habit:

- HUD publishing guidance that contemplates proxy or collateral-conducted
  assessment, with an evidence standard for it;
- an HMIS data standard that can record who supplied the answers, so the record
  stops being false rather than merely incomplete;
- a consent mechanism through which a person can authorise a named individual to
  answer on their behalf, in advance, revocably, and recorded, which would
  address section 2.3 and might address section 2.1 for categories other than
  Category 4 (Category 4 would still fail on the plain words of
  576.500(e)(5)).

None of the three exists today.

## 6. Citations

- 24 CFR 576.500(b) - ESG documentation, evidence hierarchy
- 24 CFR 576.500(e)(5) - Category 4 evidence, oral statement by the individual
  or head of household seeking assistance
- 24 CFR 578.3 - CoC Program definitions (homeless, chronically homeless)
- 24 CFR 578.103(a)(4)(iv)(A) - oral referral recorded by the intake worker
- 24 CFR 578.103(b) - victim service provider record-keeping
- 34 U.S.C. 12291(b)(2) - VAWA confidentiality
- HUD Notice CPD-17-01 II.B.4, II.B.10, II.B.11, II.B.12(b) - screening,
  survivor access, right to refuse, control over disclosure
- HUD Coordinated Entry Core Elements; HUD Coordinated Entry Management and
  Data Guide - neither mentions proxy or third-party-conducted assessment
- HMIS Data Standards FY2026, element 4.19 - Data Collected About, Assessment
  Type (Phone, Virtual, In Person)

This is GEAR's reading of the rules, not HUD's ruling on them. A CoC's own
counsel and its written standards govern.
