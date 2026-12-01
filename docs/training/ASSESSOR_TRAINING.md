# GEAR Assessor Training

> GEAR was named HEAT until 2026-11-30. This document is pinned to a version released under the old name; the name in its text has been updated, and nothing else in it moved.

**A working guide for the people who sit with the person.**

| Item | Value |
|---|---|
| Site version | GEAR v0.66.0 |
| Instrument version | 0.31.0-pilot (status: placeholder, before cognitive testing) |
| Chronic homelessness rules | 24 CFR 578.3, version stamp `24CFR578.3-2016.01.15/r0.4.0` |
| HUD homeless category rules | 24 CFR 576.2, version stamp `24CFR576.2-homeless/r0.1.0` |
| Public site | https://housingtriage.org |

**This package is tied to the versions in the table above. When any one of them
changes, this package has to be regenerated and re-checked.** Every factual
claim below was checked against the instrument file, the engine code, or a
published page in the repository on the day it was written. A training document
that drifts from the tool is worse than no training document, because people
will trust it.

**Nothing in GEAR today is validated, and nothing here may be used for
production coordinated entry decisions.** The tool says so on every page. Say it
out loud in training too.

---

## 1. How to use this package

Read it once end to end. Then work the six practice scenarios in section 20 on
the live tool, and take the knowledge check in section 21.

The exit criterion for this training is **not** the knowledge check. It is the
interpretation check described in VALIDATION_PLAN section 11.4: given a
completed result, can you say in your own words what the support planning level
is, what it is not, and confirm out loud that it is not a priority rank. If a
whole group fails that check the same way, that is a wording defect in the
product, not a training failure, and it should be flagged.

Training is expected at least annually. HUD Notice CPD-17-01 II.B.14 puts that
duty on the CoC, not on the tool. GEAR supports it; it does not discharge it.

---

## 2. What GEAR is

GEAR is a branch-gated deterministic assessment. Four words, and each one
matters.

- **Branch-gated.** Some questions open other questions. Nobody answers all of
  them.
- **Deterministic.** The same answers always produce the same result. No model,
  no weights, no AI takes part in any determination.
- **Assessment.** It gathers facts and explains what they mean under published
  rules.
- **Not adaptive.** Never call it an adaptive assessment. The branching is
  written down and published, not learned.

GEAR does four things:

1. **Assess.** Collect the facts, in the person's own words, with a real place
   for "I do not know" and "I prefer not to answer."
2. **Explain.** Every determination prints its own reasoning, rule by rule, on
   the page that produced it.
3. **Recommend a conversation.** It names housing options worth discussing, and
   says why.
4. **Support the plan.** It lists documents to gather, supports worth offering,
   and when to reassess.

## 3. What GEAR is not

**GEAR never produces a score.** There is no number, no rank, and no queue
position anywhere in the tool. The support planning level is set by rule
floors: a rule fires and raises the level to a named band. Nothing is added up.
If someone asks you "what did she score," the honest answer is that GEAR does
not score people, and you can show them the reasoning trace to prove it.

**GEAR does not decide priority.** Your community's adopted written standards
decide who is prioritized and in what order (24 CFR 578.7(a)(9); CPD-17-01
II.B.3). GEAR hands over facts. The policy does the ordering.

**GEAR cannot screen anyone out.** Too little income, no income, substance use,
domestic violence history, service resistance, evictions, credit, and criminal
record can never lower anyone's standing. An automated test proves it on every
change (CPD-17-01 II.B.4).

**GEAR does not place or deny anyone.** Every result carries a human-review
notice. A person decides what happens next.

**GEAR does not diagnose.** It records events and needs, never conditions. The
one disability question is a yes or no long-lasting-condition item, because
HUD's chronic homelessness definition requires it. It never asks what the
condition is.

### The four outputs, and what each one is not

| Output | What it is | What it is not |
|---|---|---|
| Immediate action | Crisis workflow routing: emergency now, urgent same day, or no immediate emergency identified | Not an allocation decision. It routes the next hour, nothing else |
| HUD homeless category (24 CFR 576.2) | Which federal homeless category the answers point to | Not an eligibility determination. Programs and documentation still govern |
| Chronic homelessness status (24 CFR 578.3) | A preliminary reading of the statutory test, with the arithmetic shown | Not a documented determination. Recipient documentation under 578.103 still governs |
| Support planning level | How much support planning to expect after housing | Not a score, not a rank, not a diagnosis, not deservingness |

The support planning levels are named in workflow language, never in
deservingness language:

- **Standard support planning** (lower)
- **Enhanced support planning** (moderate)
- **High service coordination** (high)
- **Intensive stabilization planning** (very high)
- **Indeterminate (missing information)**

### The five words that stay separate

Need, eligibility, priority, availability, allocation. GEAR establishes **need**
and the facts that **eligibility** is decided on. Priority, availability, and
allocation belong to the community. Merging any two of these into one indicator
is how a tool starts making policy without saying it did.

---

## 4. The three modes, and when to use each

You pick the mode on the first screen. The tool then changes its wording, its
help text, and its on-screen hints to match. The mode prints on the result and
travels in the record.

| Mode | On the intro screen | Use it when |
|---|---|---|
| Self-administered | "I am answering for myself" | The person is filling it in alone, on their own device |
| Assessor-administered | "I am helping someone who is here with me" | You are sitting with the person. This is most assessments |
| Proxy-administered | "I am answering for someone who is not here" | You are answering about a person who is not present |

On the printed record these appear as **Self-completed**, **Completed
together**, and **Completed on their behalf**.

### What actually changes between modes

**Voice.** Assisted and self mode use "you." Proxy mode uses "they." This is not
cosmetic. A proxy assessment that says "your only time without housing" about
someone who is not in the room is a defect, and it was one: six practitioner
flags reported it, and an automated voice test now fails the build if a mode
selects the wrong string.

**Help text.** Some questions carry a third version of the help for
self-administered mode, because there is no assessor in the room to be told
anything. The question about somewhere safe to stay tonight is the clearest
example. Assisted help says "The assessor can help figure out what it would
take, like a ride or a phone call." Self help says "Getting there can be part of
the help."

**On-screen hints.** In assisted mode the tool prints "Read this question aloud
to them" above each question. On the safety questions in assisted mode it prints
"Ask this privately, never within earshot of others. Asking directly is safe and
recommended. They can skip it." In proxy mode it prints "Answer for them, as
well as you know."

**A quiet mode line.** Every question screen and the check-your-answers screen
carry one sentence saying who the assessment is about, in the same words you
picked on the intro screen. It prints.

### Choosing badly

If you pick assisted when the person is not there, the tool will address them in
the second person on a page they never saw. If you pick proxy when they are
sitting with you, the read-aloud hints disappear and the help text stops telling
you how to bring them into the answer. Neither changes a determination. Both
make the record read wrong. Start over if you picked the wrong one; nothing is
saved anyway.

---

## 5. Before you start

**Safety comes first, always.** GEAR is not an emergency service, and every page
says so. If someone is in danger right now: 911. Crisis support any hour: 988.
The assessment can wait. It will wait: nothing is lost while you deal with the
emergency.

The first two questions are the danger question and the medical question. A yes
to either one stops the flow right there with a full-screen page telling you to
get help first. It does not eject the person from the assessment. It interrupts,
offers the number, and lets them continue if they choose to. Forcing people out
would teach the most endangered people to answer no.

**A quick-exit button sits on every screen.** One press leaves for a neutral
page and erases everything. Pressing Escape twice does the same. Show it to the
person before you begin if there is any chance they need it.

**Notice the language you use.** The tool's own wording has been worked over
many times, in the field's plainest possible English. Read the question as
written. Then, if you need to, explain it in your own words. Do not paraphrase
the question itself into something narrower or broader.

**There are no wrong answers.** Say that out loud, more than once. Every
question in the instrument accepts "I do not know" and "I prefer not to answer,"
and that is enforced by an automated test. The tool never asks for a diagnosis,
criminal history details, or anything self-incriminating.

**Declining is never a no.** This is the single most important sentence in this
package. A refusal is recorded as a refusal. It is never converted into a "no,"
it never lowers a level, and no determination is made worse by it (CPD-17-01
II.B.11 and II.B.12). The tool distinguishes four kinds of absence on the
record: **declined**, **did not know**, **not asked**, and **conflict**. A
worker reading the record later can tell which is which, because the three read
very differently and only one of them is a task for the person.

### Neutral probing, and the prohibition on suggesting answers

You may:

- Read the question again, exactly as written.
- Read the help text.
- Ask an open follow-up: "Can you tell me more about that?"
- Offer a unit or a frame: "This one counts months. So two years would be 24."
- Say plainly that an estimate is fine, where the question says so.
- Say that skipping is fine.

You may not:

- Suggest an answer, in any direction. Not toward yes and not toward no.
- Tell a person what a given answer would get them.
- Re-ask a question until the answer changes.
- Coach an answer to open a program door.

A binary item can be coached, and a coached instrument measures the assessor,
not the person. This is why assessor practice is the mitigation GEAR chose,
rather than documentation demands. Documentation demands become barriers for
exactly the people most at risk.

### What must never be written down

GEAR collects no names and nothing that identifies a person. The only places
free text can be typed are the assessor judgment note, the message to the next
worker, and the optional name box. Keep all three clear of:

- A specific diagnosis, or the name of any condition.
- HIV status.
- Immigration status.
- Race, ethnicity, national origin, religion, sex, gender identity, sexual
  orientation, marital status, familial status.
- Anything self-incriminating.
- Details of an abuser, or an address of a safe location.

The instrument itself cannot carry any of these: an automated lexical guard
enumerates the prohibited terms and fails the build if one appears in any item.
Free text is the only surface where an excluded fact can actually be typed, so
it is the only surface where this depends on you.

---

## 6. Walking the question groups

The instrument is 24 core questions and 8 groups of follow-up questions, 13
questions in all across those groups. Twenty-three of the core questions are
asked of every single person. The most anyone is ever asked is 36. Every group
is published, with its wording, its help text, and a plain statement of who is
asked it and why, at https://housingtriage.org/questions.

**Read the who-and-why note for every group before you start.** They are on that
page, and they are short. Three of them exist to correct a defect that made the
record worse, and knowing that changes how you read the group.

### The core, in order

Safety comes first. Then whether there is somewhere safe the person could stay
tonight. Then who they are and who is with them. Then where they stayed last
night, and how long this has been going on. Last come what has worked before and
what would help. The answers in the core are what decide whether any group below
gets asked at all: every group gate reads a core item and nothing else.

One core question is skipped for some people. The question about when the
current street or shelter period started is not asked of someone who stayed with
family or friends, or in their own housing, last night **and** reports no street
or shelter time in the past three years. There is no such period to date, and a
question that cannot apply is skipped rather than answered with a guess. Skipped
counts as not asked, never as a missing answer.

Four core questions are worded differently for someone who has a place tonight,
in the past tense. Wording written for a current street period describes a
situation they are not in.

### The eight groups

| Group | Who is asked | Why |
|---|---|---|
| About your pets | Answered yes to the pet question | A pet changes which options work. Many programs and shelters cannot take animals, and people turn down help rather than give up a pet |
| Adult context | Adults only. Anyone who answers under 18 skips it | Military service and an open eviction case. Neither applies to a minor. A skipped question is not a no, so nobody loses a veteran pathway by not being asked |
| Chronicity documentation | The housing history points to a long or repeated time without housing, **or** one of those answers is missing | The one yes-or-no long-lasting-condition question. It never asks what the condition is |
| About the facility stay | Stayed in a hospital, jail, or treatment facility last night | How long the stay has run, where they were just before, and whether discharge is days away. Nobody leaves a facility to the street |
| Support preferences | Answered yes to the question about someone hurting or scaring them | Whether help leaving is wanted, and whether an advocate would feel better. Both are about what the person wants. Every option stays open either way |
| What worked before | Ever had a stable place for six months or longer | If something worked once, naming it gives the next plan somewhere to start. Neither answer changes any determination |
| About the place you are staying | Still has a place tonight | Whether that place ends within two weeks. This is what opens a prevention conversation rather than a shelter one |
| What kind of help | Answered yes to needing regular help from another person | The only multi-select question in the assessment. Nothing here is scored, no rule reads it, and it is not a disability assessment |

Two of those gates were reversed in 2026 because the old rule did the opposite
of what it should. The adult-context group and the chronicity documentation
group both used to skip people whose gating answer was missing, so a record with
one gap ended with two. An adult veteran who did not answer the age question was
never asked about military service either, and lost the veteran pathway to a
blank field. Both now open when the gating answer is missing. **Nobody is worse
off for being asked.**

### Honest-answer options

Two questions ask for a number or a date and used to have no truthful choice for
one real state. Both now carry a named answer, and both are real answers, never
missing ones.

**"I have never had a permanent place"** on the question about months since a
permanent place. It counts as answered. It satisfies any "at least N months"
threshold, because never having had one is longer than any number the box takes.
No arithmetic reads a quantity from it, because there is no number to read. It
opens the chronicity documentation group, exactly as an answer of 12 or more
would. It prints on the worker card as "They report never having had a permanent
place to stay."

**"I have never stayed in any of those places"** on the question about when the
current period started. It counts as answered, and the item is not reported as
missing. There is no month to measure from, so the continuous pathway cannot be
met, which is correct on the merits and not a side effect. The reassessment
guidance stops telling a worker to wait for an answer that is never coming.

The rule behind both: **an honest answer may never be treated worse than "I do
not know" would have been.** A person who tells the truth must not pay for it.

Two number ranges moved with them, for the same reason. The separate-times
question was capped at 36, which is the number of months in three years borrowed
for a question that counts times; it is now 136. The question about months since
a permanent place was capped at 600, which is fifty years; it is now 1200.

### An estimate is fine

Several questions say it in their own help text, and they mean it.

- The start-date question: "An estimate is fine."
- The emergency room question: "Any reason counts, and an estimate is fine."
- The three-year totals ask "about how many."

Part of a month counts as a whole month. That is HUD's own rule (HMIS Data
Standards element 3.917), not a shortcut. Approximate dates are permitted by the
same standard. Do not push someone toward a precision they do not have. Pushing
produces a confident wrong number, and the rules read a number rather than a
certainty.

### The one-answer-away prompt

When chronic homelessness status comes back **unable to determine**, and one
missing answer is the only thing standing in the way, the tool says so by name.
It appears in two places, in two voices.

On the **check-your-answers** screen, written to the person: "One answer is
missing, so we could not work out one part of your record: whether you have a
condition that lasts a long time." Followed by: "A rough guess is fine. You can
also leave it blank. Nothing here is held against you."

On the **worker result**, inside the Open questions card: "Chronic status could
not be determined, and one missing answer is the only thing standing in the
way," with the question named, and this note: "An estimate is enough here,
because the rules read a number rather than a certainty. Asking again is never a
penalty. The answer may still be left blank or declined: a missing answer never
lowers a band, and a decline is never read as a no."

Asking again is not pressure. Asking again three times is.

---

## 7. Contradiction guards, and how to resolve them

A computer can notice an impossible combination the moment it is typed, so it
does. When you press Continue, GEAR checks the answer against the ones already
given. If two answers cannot both be true, it stops on that screen and says so.

**These rules are arithmetic or definition, never plausibility.** An unusual
answer is not a wrong answer. Nothing in this check ever asks anyone to defend a
life that is merely uncommon.

There are eight of them:

| Rule | What it catches |
|---|---|
| XC-R1 | The current period, measured from its start date, is longer than the three-year total entered |
| XC-R2 | Only one separate time reported, but the three-year total is much larger than this period |
| XC-R3 | The current period is longer than the time since a permanent place |
| XC-R4 | Homeless right now, but zero separate times entered. Tonight counts as one |
| XC-R5 | Homeless right now, but zero months entered. A partial month counts as one |
| XC-R6 | Zero times and some months, or some times and zero months |
| XC-R7 | Longer since a permanent place than the person has been alive |
| XC-R8 | A period that started before the person was born |

The last two are there to catch a year typed into a months box, and a mistyped
year on a date. The message says which unit the box wants.

### How to resolve one

The screen gives you two routes, and both are on the page:

1. **Change the answer you are on.** The message tells you what would fit:
   "Enter 32 or more, or change the start date."
2. **Change the earlier answer.** A second line reads "Or change your earlier
   answer:" and names it. It is a button. It takes you straight there, and
   brings you back.

Ask the person. Do not pick for them. The message is written so you can read it
aloud: "It looks like these two do not fit together. You said this period
started around March, which is about 32 months, but the three-year total we put
down was 6 months. Which one should we change?"

Some of these guards go quiet on purpose. If the person has a place tonight, the
start-date question is asking about a period that **ended**, so elapsed time
since it began is not a duration. XC-R1, XC-R2, XC-R3 and XC-R8 all fall silent
for those people, because otherwise the tool would accuse the ordinary case of a
contradiction.

### A conflict that survives to the result

Some disagreements are not caught at entry, and they reach the result page as an
**answers conflict** note. It is amber, not red. It is a note on the record, not
a form error. Two things can happen:

- **Reconcile in session.** The determination is voided and comes back unable to
  determine. Nothing is silently corrected. Work it out with the person and
  change one of the answers.
- **Documentation follow-up.** The disagreement is inside the published
  tolerance band, so the determination proceeds on the **lower** of the two
  figures, which is always the person's own estimate. The conflict is still
  recorded and still printed.

The tolerance band is narrow and was written down in advance. A gap of three
months or less counts as recall, because the tool asks for an approximate month
(rounding at each end), a partial month counts as a whole one, and the two
answers are collected on different screens about different quantities. The other
soft case is a saturated window: the date implies the full 36 months **and** the
person's own estimate is itself 12 months or more. "Longer than three years" and
"about 30 of the past 36 months" are two true statements about one life.

---

## 8. Check your answers

Before results, every assessment lands on a check-your-answers screen. It reads
back every question and every answer, grouped by the same phase names the
question screens showed. Every row has a **Change** button that takes you to
that question and brings you back.

Use it. Read the answers back to the person if they are with you. This is the
cheapest correction opportunity in the whole session, and the one-answer-away
prompt sits at the top of it.

---

## 9. Reading the result: the worker view

The result page is two documents built from the same facts. The toggle at the
top says **For the person** and **For the case manager**. In assisted and proxy
mode it opens on the case manager view. In self-administered mode it opens on
the person's view.

The worker view is ordered so the top of the page is what to **do**, and
everything explanatory waits below, collapsed.

**1. The card.** The record, at the top, expanded. It follows the SBAR shape a
clinician would recognise:

- **Situation.** One sentence anyone can read.
- **Status band.** The dominant element, like a triage acuity band. It composes
  the safety screen with tonight's housing reality, so a green all-clear can
  never appear next to an active housing crisis. If there is no 911-type
  emergency, the band says nothing about emergencies at all: the person's
  housing status is the story.
- **Background.** Short prose history, then the flag chips.
- **Assessment.** Each determination with a plain-language meaning beside it.
- **Next steps.**

**2. Today's housing action plan.** The order sheet. Today and Upcoming, with
checkboxes for your working copy. Nothing is saved; the boxes are also there to
be ticked with a pen on the printed sheet.

**3. Support to discuss.** Present only when the person named kinds of help. It
is their list, in their order of the options. Nothing here is scored, and the
card says so on the page: it is not a disability assessment and must never be
used as one.

**4. Documentation needed.** Every line starts as **Needed**. Ticking a line
marks it **In hand** on your working copy only.

**5. Open questions before the housing discussion.** Decision blockers, not
documents. This is where the one-answer-away prompt lives on the worker side.

**6. Facts commonly used by CE prioritization policies.** See section 11.

**7. Assessor judgment.** See section 14.

**8. Want more detail?** Everything below this line is collapsed on purpose:

- Which homeless definition applies
- HUD chronic homelessness status (the arithmetic, shown)
- Support planning level (with an "Explain why" fold)
- Disposition: options to discuss with an access point
- Supports worth offering
- Suggested reassessment
- Audit trail: every rule that fired, tied to its published text

**Printing opens all of them.** The printed record is complete.

---

## 10. The color vocabulary

Five families, one meaning each, on every screen. A color is a sentence about
the record, so a color with two meanings is a sentence nobody can read.

| Color | Meaning | Where you will see it |
|---|---|---|
| **Red** | **Act now.** Something is unsafe right now | Safety only. Nothing else, ever |
| **Amber** | **Look here.** The record is incomplete, conflicting, or waiting on something | Information quality, an answers conflict, a confidence line below high, a needed document, an imminent housing loss, an open eviction case |
| **Green** | **Ready.** A workflow requirement is satisfied, or a step is settled | The action plan, the person's "next step ready" zone |
| **Cyan** | **Information.** A stated fact or a determination | Every determination chip, the facts card, the audit trail |
| **Neutral** | No active status. Context that changes nothing on its own | Background facts on the card that ask nothing of anyone |

Two rules ride on top of that, and they are enforced by an automated test, not
by good intentions:

**Color never ranks people.** Every value a determination can take is drawn
identically. "Meets" and "does not currently appear to meet" get the same chip.
All five support planning levels get the same chip. A page that colored one HUD
category and greyed the others would have taught you an order over people before
you read a word.

**Amber never lands on a determination, and never on an attribute of a person.**
Older adult, unsheltered, and high crisis-system use all carried amber once,
because each one reads as a worry when you say it out loud. That is exactly the
reasoning the rule exists to stop. They are facts, so they are cyan. Amber says
"look at this record," not "look at this person."

**Nothing reports a state in color alone.** Every colored state carries a glyph
and a word. A colorblind mode redefines both red and amber. If you are reading
the record aloud, read the word.

---

## 11. The facts card, for your CoC's policy

The card is titled **Facts commonly used by CE prioritization policies**. It
gathers, in one place, the facts a community's written standards actually read:
chronic homelessness status, whether the chronic documentation is complete and
how many documents are outstanding, months homeless in the past three years,
episodes in the past three years, current living situation, veteran household,
and disabling condition.

Two sentences on that card are the whole point of it, and neither is decoration:

> Which of these matter, and in what order, is set by your community's adopted
> written standards, not by GEAR. A community may use some, all, or none of
> them.

> GEAR does not order anyone. Your CoC's adopted written standards decide who is
> prioritized, and in what order.

Every value on the card is drawn with the same chip, for the same reason as the
determinations. An absent value names **which kind** of absent it is: declined,
did not know, or not asked. A blank cell is not a fact.

The card appears in the worker view only, in every mode and on every sample. The
person's own page never carries it. Their page must never look like they are
being sorted against anybody.

If GEAR ever displays a community's priority groups, all groups will get
identical visual treatment, and priority will never be traffic-light colored. A
color scale on priority is a score, whatever the labels say.

---

## 12. Documentation flags, confidence lines, and open questions

### Documentation flags

The **Documentation needed** card lists what a HUD file has to contain. Each
line carries a word and a glyph, never color alone. Two states only:

- **Needed.** What the record actually knows about every line. Nothing tells the
  page what is already on hand.
- **In hand.** Your own tick, on your own working copy. It is never saved.

There is no "not started" and no "unknown," because there is no field that could
tell the truth about either.

Counting rules and self-certification limits are separated out of that list and
live in the chronic homelessness section below it. They are rules, not documents
to collect.

### Confidence lines

Under each determination's verdict sits one line: `Confidence: <level>:
<reason>.` The level is **high**, **moderate**, or **low**, and the word carries
the state; the color only helps you find it. High is the ordinary case and is
quiet. Anything below high is amber.

The sentences were written to name **missing evidence**, never doubt about a
person. Read them that way and read them aloud:

- "the living-situation answers that decide the category are complete"
- "self-report basis; third-party documentation still needed"
- "a key detail was declined; that choice never counts against them"
- "a key detail was not known; nothing missing counts against them"
- "self-certification is sufficient by rule (VAWA); no proof may be demanded"

Notice the last one. A moderate confidence line there is about paperwork
procedure, not about belief.

### Open questions

**Decision blockers, not documents: close these before the housing conversation,
or bring them to it.** The card is built mechanically from three sources: an
incomplete safety screen, the open eligibility questions the discussion set
raised, and the unanswered items the discussion set read.

Each open item is headed by **which kind** of non-answer it is, never a flat
"not answered." The three read very differently to a worker, and only one of
them is a task for the person. When any of them is a decline, the card adds:
"'Chose not to answer' is listed so the next worker knows what is still open.
Declining never counts against them, and it is never treated as a 'no.'"

---

## 13. The client page, and safe printing

The person's page is written to them, at a grade 8 reading level or below,
checked automatically on every change. It carries:

- **Their situation**, in one sentence.
- **What has worked before**, when they told us. A real strength, named as one.
- **What happens next**, as numbered steps. In our field we say "coordinated
  entry access point." Their page says **housing help office**, and mentions the
  jargon once in brackets so they recognise it later.
- **Why it matters.**
- **In their own words**, if they typed a message.
- **Three zones**: green (next step ready), yellow (warning, with the trigger
  written for their actual situation), red (urgent tonight: 211, 911, 988).
- **A fine-print line** saying what the page is, the date, the instrument
  version, the mode, and the suggested reassessment date.

### Safe printing

**Domestic violence lines never print.** This is not a preference.

The safety-related HUD category (Category 4) is shown on the screen only and is
never on the printable card. As of v0.65.0 the same rule covers the rest of the
safety box on the person's page. This page is one we tell people to keep and
carry, and a printed sheet naming a domestic violence referral is exactly the
artifact that puts a survivor at risk if the wrong person finds it.

Everything stays on the screen, where the person reads it. The printed copy
still routes them to help, using the general numbers.

Health-history reasons behind a support planning level are also screen-only. The
level itself prints; the reasons do not. The same is true of the note about a
suicide attempt in the past year.

**The design rule to remember: the printed page is the only artifact that
exists, and it is designed for the worst case, that a survivor can be handed
one.**

### The write-in name

There is an optional box for a name or a local reference. In the person's view
it says "Put your name on this page?" In the worker view, "Put a name or
reference on this page?"

The contract, in full:

- It is **memory only**. It lives in this browser tab.
- It is **never saved** and **never sent**.
- It is **never included in the downloaded record**.
- It is **gone** when the page is closed or you start over.
- It **prints**, at the top of the page and on the card.

A first name is plenty. Use whatever ties the page to the right household.

The same contract covers the optional message to the next worker, and the
assessor judgment note. All three are typed, held in memory, printed, and never
stored.

---

## 14. Assessor judgment, and the case conference flag

If your professional judgment sees something the rules did not capture, record
it. The card is titled **Assessor judgment** and it sits in the worker view, in
assisted and proxy mode. It does not appear in self-administered mode or on the
samples, because there is no assessor there.

It asks for two things and offers a third:

**1. A reason, from a closed list.**

- Safety concern not covered by the questions
- Health concern not captured
- Situation has changed since these answers
- What I observed conflicts with an answer
- Other concern

**2. Your own words.** Required, and limited to 300 characters.

**3. A checkbox: Flag for case conference review.**

Both the reason and the text are required. The card will not accept one without
the other.

**It changes no determination.** That is the design, and it is why GEAR never
has to defend an override's accuracy. It prints as one self-labelled paragraph:
"Assessor judgment (changes no determination): ..." so it can never be mistaken
for a determination. Until you record something, the whole card is set not to
print, so an untouched record never prints an empty box.

### Judgment note or case conference?

**Use the judgment note** when the record is missing a fact or a nuance that the
next worker needs, and the plan does not have to change today.

**Tick the case conference box** when the decision itself needs more than one
person. A named body beats a numeric allowance: this is the honest design at
pilot scale, and it is why GEAR gives you an escalation marker rather than an
override slider.

A recurring reason code is evidence of a rule GEAR is missing: a recurring policy code points to a candidate rule, a recurring discretionary code to a wording problem.

---

## 15. Disagreement channels

There are three, and they are different tools.

**1. Change an answer.** Any answer, any time, from the result page. The result
recomputes in front of you. Nothing is erased and nothing is held against
anyone. This is the first route offered to a person on their own page.

**2. "Would you have decided differently?"** A card in the worker view. Record what you would have done, why, and which question caused it. Where a site has connected a feedback service, it is sent there under the category "disagreement".

**3. The appeal route.** Where your community has configured its own review
contact and grievance process, that contact appears on the result. Where it has
not, the section still renders, because the right to question a coordinated
entry decision does not depend on whether a deployment filled in a field. Every
route lands somewhere. There are no dead ends.

Disagreement is how these rules improve. A scenario where GEAR reaches the wrong determination belongs in the regression suite **before** any fix is written.

---

## 16. Documentation follow-up: the chronic homelessness arithmetic, in plain words

GEAR's chronic status is **preliminary** and never replaces your recipient
documentation procedures under 24 CFR 578.103. Every result carries a
documentation checklist for that reason.

### The three pieces of 578.3

A person is chronically homeless when **all three** hold.

**1. A disabling condition.** They are a homeless individual with a disability.
GEAR collects a yes or no long-lasting-condition item and never a diagnosis.

**2. Where they are now.** Right now, they live in a place not meant for people
to live in, a safe haven, or an emergency shelter. Or they are in an institution
for **under 90 days** having met the criteria when they went in. This is present
tense in the rule. Someone housed, doubled up, or in transitional housing
tonight cannot be chronically homeless tonight, whatever their history, and that
can change the day their situation changes.

**3. Long enough.** Either the current period is **12 months or more**, or there
have been **4 or more separate times** in the past three years that **add up to
12 months or more**.

### How the counting works

- **A partial month counts as a whole month.** HUD says so (HMIS 3.917).
- **Counting is by calendar month.** One qualifying night in a month counts the
  whole month, unless there is a 7-night break in it. HUD's own example: an
  encounter on May 5 counts for all of May.
- **A break is 7 or more consecutive nights** not on the street, in an emergency
  shelter, or in a safe haven. Doubled up or in transitional housing for 7 or
  more nights **is** a break. Under 7 nights is not, and counts inside the
  occasion.
- **There is no minimum occasion length.** One night is an occasion.
- **Approximate dates are permitted.**

### The 90-day institution rule

An institutional stay of **fewer than 90 days**, entered from the street, an
emergency shelter, or a safe haven, **counts toward the 12 months** and is not a
break. **Exactly 90 days or more is a break, with zero credit**, and the person
is no longer considered chronically homeless immediately on discharge.

This is why the facility questions ask how long the stay has run and where the
person was staying just before they went in. Without both, GEAR returns unable
to determine and names those two items on the checklist.

### Transitional housing does not count

Transitional housing is a HUD homeless situation. It is named in the homeless
definition at 24 CFR 578.3 paragraph (1)(ii). It is **absent** from the chronic
definition at (1)(i). Two consequences follow, and they are both correct at
once:

- For the **HUD homeless category**, a person in transitional housing tonight is
  Category 1, literally homeless.
- For **chronic status**, time in transitional housing does not count toward the
  twelve months, and entering it **ends** an earlier street or shelter period.

The two engines reach opposite conclusions about the same answer, and each has
its own rule id so you can see that it was on purpose.

### The documentation order

Third-party documentation first. Then intake-worker observation. Then
self-certification, last (24 CFR 578.103(a)(4)).

**Self-certification limits.** For 75 percent of a project's households in an
operating year, at most **3 of the 12 months** may be self-certified, meaning at
least 9 months third-party. Up to 25 percent may be fully self-certified in rare
unsheltered or out-of-contact cases. **Breaks between occasions may be fully
self-reported.**

The checklist on the result prints all of this, in these words. It is the same
list on every result, because it is what a HUD file has to contain.

### The education definition

Children who are doubled up count as homeless under McKinney-Vento (Department
of Education) even when HUD Category 1 does not apply. When children are present
in a doubled-up household, the result says so, because school enrollment,
transportation, and liaison rights attach. Category 3 is informational only, and
GEAR never asserts it.

---

## 17. Privacy

**Answers never leave the device.** There is no account, no server, and no
database. The assessment runs entirely in the browser, nothing is saved, and
closing the page erases it. That claim was verified on 2026-09-01 by instrumenting the browser's own network layer.

**What a site may load**, stated plainly rather than buried. A site that runs GEAR can switch on, in one settings file, anonymous page counts, anonymous page-speed measurements, and error reporting. A copy switches none of them on until whoever runs it names a service. All three start
only after you interact with the page, and none of them can see the answers.
Session recording is switched off across the entire site and is not loaded at
all on the assessment, because a recording of an assessment could capture a
vulnerable person's answers. If the browser sends a Global Privacy Control
signal, none of the three load at all.

**One counter, where a site connects one.** When a real assessment reaches the result page, the tool posts a single message that reads, in full, `{"kind":"completed"}`. No answers. No
identifiers. It never fires on a sample. If the counter service is down, nothing
about the assessment changes.

**The downloadable record contains no raw answers.** It is the payload and a
notice, and the notice says what it is: an unsigned self-generated record that
proves nothing about accuracy, and documentation rules still apply.

**GEAR collects no personally identifying information at all.** There is no
database of survivors to protect, because there is no database. The printed page
is the only artifact that exists.

Tell the person all of this. It is a reason to answer honestly, and they are
entitled to know it before they do.

---

## 18. Accessibility

The target is WCAG 2.1 AA, the standard Section 508 adopts, and the automated
scan also runs the 2.2 AA rule set. Every page, all four sample results, and a
complete walk through the assessment are scanned in four color palettes on every
change, and the build fails on any violation. Color contrast is measured
numerically from the design tokens themselves.

What you can offer a person, today:

- **A colorblind mode**, on every page, in the top bar.
- **A light, dark, or system theme**, on every page.
- **Keyboard-only completion.** The whole assessment works without a mouse.
- **Reduced motion**, honored from the operating system setting.
- **Reflow to a 320px viewport at 200 percent zoom**, so a phone at large text
  still works.
- **Nothing signalled by color alone.** Every state carries a word and a shape,
  so a screen reader announces the same record a sighted reader sees.
- **One question per screen**, with the question as the page heading, and focus
  moved to that heading on every screen change.
- **Errors listed once at the top** under "There is a problem," with links that
  jump to the field.

**Reporting a barrier.** Where a site has connected a feedback service, the feedback tool on every page takes it, with no email account and no name. A barrier is a defect, not a suggestion. No reply and no fix is promised: GEAR is offered as is. An
accommodation during an assessment is yours, the community's, to provide.

Roughly a third of WCAG is machine-testable. The rest is walked by hand, and the
record of that walk is kept in the repository.

**Language access.** The assessment is offered in English and in a Spanish draft that has not been certified. Until a certified translation exists, the community adopting GEAR is responsible for interpretation at the point of assessment and should plan for it in writing before it starts.

---

## 19. Feedback: how what you notice becomes a change

**The flag tool.** Where a site has connected a feedback service, a Feedback button sits at the bottom left of every page, including every question screen. On a question screen it carries that question's id, so a report about wording lands attached to the wording. No reply is promised.

**The five-test rubric.** A suggestion passes five tests before it becomes a
question or a rule:

1. **Construct fit.** Does it belong to what GEAR measures, or is it policy that
   belongs to the CoC?
2. **Necessity.** Does it change a determination or drive a concrete action, or
   is it information for its own sake?
3. **Question cost.** The instrument has a hard cap of 36 questions. An addition
   has to earn its place against everything already asked.
4. **The screening-out rule.** Anything added must be provably unable to lower
   anyone's standing (CPD-17-01 II.B.4), enforced by an automated test.
5. **Evidence and traceability.** Adopted changes ship as new item versions with
   an Evidence Register entry naming the source. Declined suggestions get their
   reasoning recorded too.



---

## 20. Six practice scenarios

Work each one on the live tool at https://housingtriage.org. The first four are
the published samples and open directly from the Samples page. The last two you
enter yourself.

**Every expected outcome below was produced by running the answers through the
real engines** at instrument 0.31.0-pilot with the public beta configuration, on
2026-09-03. Determinations are stable. Month counts computed from a date move as
time passes, because the samples recompute their dates so they never go stale.

### Scenario 1: Long-term homelessness (published sample: "Long-term")

Mid-forties, sleeping outside for about 13 months since leaving a treatment
program, 30 months since a permanent place, 2 separate times and 14 months in
the past three years, a long-lasting condition, no income, needs regular help, 5
emergency room visits in 12 months, once hurt by the cold.

**Expected:**

- Immediate action: **No immediate emergency identified** (determined)
- HUD category: **Category 1, literally homeless**
- Chronic homelessness: **Meets, based on entered information** (rule CH-R4,
  continuous 12-month pathway)
- Support planning: **Intensive stabilization planning** (rules SN-R1, SN-R4,
  SN-R5, SN-R7, SN-R8, SN-R9)
- Information quality: **Sufficient**
- Discussion: PSH **discuss first**, emergency shelter **discuss first**, RRH
  **consider**
- Flags: no income, unsheltered, high crisis-system use, ID documents missing

**What it teaches.** The chronic pathway with the arithmetic shown, and four
mortality-related rules stacking to the top level. Note that the cold-injury
rule fires on a single lifetime event, and that the level is a workflow
category, not a rank.

### Scenario 2: Veteran household (published sample: "Veteran")

Mid-thirties, sleeping in a car for about 2 months since losing an apartment, 3
months since a permanent place, 1 separate time and 2 months in three years, has
income, no long-lasting condition reported, military service yes.

**Expected:**

- Immediate action: **No immediate emergency identified**
- HUD category: **Category 1, literally homeless** (a car is a place not meant
  for people to live in)
- Chronic homelessness: **Does not currently appear to meet** (rule CH-R7, the
  duration data is complete and neither pathway is met)
- Support planning: **Enhanced support planning**
- Discussion: RRH **discuss first**, emergency shelter **discuss first**, PSH
  **consider**, TH **consider**
- Flags: veteran, unsheltered, first time experiencing homelessness

**What it teaches.** Category 1 without chronic status, and that the veteran
pathway opens on service history rather than on how long someone has been
homeless. Note that the disabling-condition question was **not asked** here, and
the facts card says "not asked" rather than leaving a blank.

### Scenario 3: Young adult (published sample: "Young adult")

Twenty-one, in a youth shelter about 3 months, first time homeless, never had a
place of their own, 4 months since a permanent place, someone they could safely
stay with tonight, no income, assisted mode with shelter staff.

**Expected:**

- Immediate action: **No immediate emergency identified**
- HUD category: **Category 1, literally homeless**
- Chronic homelessness: **Does not currently appear to meet** (CH-R7)
- Support planning: **Standard support planning** (SN-R12, the baseline: no
  elevating rule fired)
- Discussion: **Prevention / diversion conversation discuss first**, PSH
  **consider**, RRH **consider**, TH **consider**
- Flags: youth 18 to 24, no income, first time homeless, has a safe option
  tonight

**What it teaches.** A safe option tonight moves the diversion conversation to
the front, before any program. Also that "standard support planning" is a real,
honest determination with its own rule id, not an absence of one.

### Scenario 4: Family losing housing (published sample: "Family")

A parent and two children, lost their own apartment 8 months ago, staying with a
friend since, asked to leave within two weeks, never stayed outside or in a
shelter, so both three-year counts are 0.

**Expected:**

- Immediate action: **No immediate emergency identified**
- HUD category: **Possibly Category 2 (imminent loss), verify**
- Chronic homelessness: **Does not currently appear to meet** (rule CH-R8,
  current situation)
- Support planning: **Enhanced support planning**
- Discussion: **Prevention / diversion conversation discuss first**, RRH
  **discuss first**, PSH **consider**
- Reassessment triggers: reassess right away if they return to the street or a
  shelter; reassess the same day if they actually lose the place

**What it teaches.** Most families reach a housing help office looking exactly
like this. They are not homeless tonight under the federal rules, so the first
conversation is about keeping them housed. Note that the start-date question is
**not asked** of them at all, and nothing about them is treated as missing. The
children have school rights under McKinney-Vento whichever HUD category applies.

### Scenario 5 (new): The disabling-condition question was declined

Late fifties, in an emergency shelter, this period started about 16 months ago,
26 months since a permanent place, 1 separate time and 16 months in the past
three years, no income, no regular help needed, 1 emergency room visit. On the
long-lasting-condition question the person **chose not to answer**.

**Expected:**

- Immediate action: **No immediate emergency identified**
- HUD category: **Category 1, literally homeless**
- Chronic homelessness: **Unable to determine**, rule **CH-R3**: "Duration
  criteria appear met, but disabling-condition status is missing; the disability
  criterion cannot be evaluated from entered information."
- Arithmetic shown anyway: 16 continuous months, 1 occasion, 16 cumulative
  months, continuous 12-month pathway
- Support planning: **Enhanced support planning** (SN-R9)
- Discussion: RRH **discuss first**, PSH **insufficient information**
- The one-answer-away prompt names exactly one item: the long-lasting-condition
  question
- Facts card shows disabling condition as **declined**, not blank
- Flags: no income, first time homeless, ID documents missing

**What it teaches.** This is the most important scenario in the package.

The decline **did not** become a "no." If it had, the status would have been
"does not appear to meet," and the person would have been quietly ruled out of
the strongest housing option they have. Instead the tool says unable to
determine, prints the duration arithmetic that **is** met, names the single
question standing in the way, and marks PSH as insufficient information rather
than dropping it.

Your job here is not to persuade. Read the one-answer-away note out loud. It
ends with: an estimate is enough, asking again is never a penalty, and the
answer may still be left blank or declined. If they decline again, that is the
answer, and the record carries it correctly.

### Scenario 6 (new): Fleeing violence, staying with a friend, answered by proxy

A parent with one child, someone is hurting or scaring them, they want help
leaving and would rather work with an advocate. Staying with a friend tonight,
lost their own place 2 months ago, never stayed outside or in a shelter, about
to lose the place within two weeks, no income. **A worker is answering on their
behalf; the person is not present.**

**Expected:**

- Immediate action: **Urgent, same day** (rule IA-R2)
- HUD category: **Category 4 (safety-related)**, and marked **sensitive: shown
  on screen only, never on the printable card**
- Chronic homelessness: **Does not currently appear to meet** (CH-R8, current
  situation)
- Support planning: **Standard support planning** (SN-R12)
- Discussion: **Prevention / diversion conversation discuss first**, PSH
  **consider**, RRH **consider**
- Reassessment: **3 days**, with same-day triggers if the place is lost
- Every string on the page is in the third person, because the mode is proxy
- Flags: family with children, no income, imminent housing loss, has a safe
  option tonight

**What it teaches.** Three things at once.

**First, the constructs are genuinely separate.** This person is routed urgent
same-day and comes back at the lowest support planning level. Those two facts do
not contradict each other. Immediate action is workflow routing for tonight.
Support planning is about how much help keeping housing will take. Anyone who
reads the support level as "how much does this person need help" will get this
person wrong.

**Second, safe printing.** Print the result and check it: the Category 4 line is
not on the printed page, and neither is the domestic violence referral box. The
person can carry the page to a housing help office without carrying evidence of
what they are leaving. The general routing (211, 911, 988) still prints.

**Third, proxy voice.** Read the page. It says "they" everywhere, including in
the conflict messages if you trigger one. If it says "you" about the absent
person, that is a defect.

---

## 21. Knowledge check

Ten questions. Answers follow. This is a check on the material, not the exit
criterion for training; the interpretation check in section 1 is.

**1.** A person declines the question about a long-lasting condition. What does
GEAR record, and what happens to the chronic homelessness determination?

**2.** True or false: the support planning level is calculated by adding up
points from the answers.

**3.** Where on the result page is the color amber allowed to appear, and where
is it forbidden?

**4.** A person stayed in jail for 70 nights, having been on the street the
night before they went in. Does that stay break their episode, and does it count
toward the twelve months?

**5.** A person is in a transitional housing program tonight, after two years on
the street. What does GEAR say about their HUD homeless category, and what does
it say about chronic status? Why are both correct?

**6.** You are answering for someone who is not present. Which mode do you pick,
and name two things on the screen that change because of it.

**7.** A person tells you they have never had a permanent place of their own.
What do you enter, and is the record then less complete than it would be with a
number?

**8.** The tool stops you and says the current period, measured from its start
date, is longer than the three-year total you entered. Name the two ways to
resolve it that are on the screen, and say which one you choose.

**9.** Name the three ways a professional disagreement with a result can be
recorded, and say which of them changes the determination.

**10.** A person asks: "Does putting my name on this page mean it gets saved
somewhere?" What is the accurate answer?

### Answer key

**1.** The decline is recorded **as a decline**, never as a "no," and it never
lowers anything. The chronic homelessness status comes back **unable to
determine** under rule CH-R3, with the duration arithmetic still printed and the
long-lasting-condition question named as the one item standing in the way. PSH
shows as insufficient information rather than being dropped. If the decline were
read as a no, the person would be ruled out; that is the failure the rule exists
to prevent.

**2.** **False.** No score is computed anywhere in GEAR. Rules fire and set a
**floor**: each one raises the level to a named band, and the highest floor
wins. There is no number, no rank, and no queue position anywhere in the tool.

**3.** Amber means "look here: this record is incomplete, conflicting, pending,
or running out of time." It is allowed on **information quality, an answers
conflict, a confidence line below high, a needed document, an imminent housing
loss, and an open eviction case**. It is **forbidden on any determination** (HUD
category, chronic status, support planning level) and on **any attribute of a
person** (age, where they slept, how often they reached a crisis system). Those
are facts, so they take cyan.

**4.** It does **not** break the episode, and it **does** count toward the
twelve months. Fewer than 90 days, entered from the street, an emergency
shelter, or a safe haven, counts toward the total and is not a break. At exactly
90 days or more it becomes a break with zero credit.

**5.** HUD homeless category: **Category 1, literally homeless**, because 24 CFR
578.3 names transitional housing in the homeless definition at (1)(ii). Chronic
status: **does not currently appear to meet** (rule CH-R8b), because
transitional housing is absent from the chronic definition at (1)(i). The time
does not count toward the twelve months, and entering the program ended the
earlier street period. Both are correct because they are two different rules
reading two different parts of the same regulation. Each carries its own rule id
so you can see that it was deliberate.

**6.** **Proxy-administered** ("I am answering for someone who is not here").
Any two of: every question and every result string switches to the third person
("they"); the on-screen hint becomes "Answer for them, as well as you know"
instead of "Read this question aloud to them"; the mode line under the question
says "You are answering for someone who is not here"; the printed record is
labelled **Completed on their behalf**; the contradiction messages switch their
subject clauses to the third person.

**7.** Choose the named answer **"I have never had a permanent place."** The
record is **not** less complete. It counts as answered, it is never listed as
missing, it satisfies any "at least N months" threshold (never having had one is
longer than any number the box takes), and it opens the chronicity documentation
group exactly as an answer of 12 or more would. No rule invents a number from
it. The governing principle: an honest answer may never be treated worse than "I
do not know" would have been.

**8.** Either **change the answer you are on** (the message says what would
fit), or press the **"Or change your earlier answer"** button, which names the
earlier question and takes you straight to it. **You choose neither.** You read
the message to the person and ask them which one should change. The rule is
arithmetic, not plausibility: it is telling you two numbers cannot both be true,
not that the person is wrong about their life.

**9.** (a) **Change an answer** and let the result recompute. (b) The **assessor
judgment card**, with a reason from the closed list, your own words, and
optionally the case-conference flag. (c) The **"Would you have decided
differently?"** report, or the appeal route where the community has configured
one. **None of them changes a determination.** The judgment note prints as a
self-labelled paragraph that says so out loud. Changing an answer changes the
inputs, which is a different thing from overriding an output.

**10.** No. The name lives in that browser tab only. It is never saved, never
sent, and never included in the downloaded record, and it is gone when the page
is closed or you start over. It **does** print, at the top of the page and on
the card, which is the whole point: so the page can be filed against the right
household. The same contract covers the message to the next worker and the
assessor judgment note. More broadly: no answers leave the device at all, and
that was verified on 2026-09-01 by instrumenting the browser's network layer.

---

## 22. Keeping this package true

This package is pinned to GEAR v0.66.0 and instrument 0.31.0-pilot.

**Regenerate it when any of these change:**

- The instrument version (question wording, help text, options, ranges, gates)
- The chronicity or HUD category rules version
- The support-need rule table
- The result page's sections, color contract, or print rules
- The published feedback rubric or the question cap

Everything in sections 2 through 19 was checked against the repository on the
day it was written. The six scenarios in section 20 were produced by running the
answers through the real engines, not by transcribing a screen. When you
regenerate, run them again: an expected outcome that has quietly changed is the
most valuable thing this document can tell you.

**Where to check a claim yourself:**

| Claim | Where it lives |
|---|---|
| Question wording, help text, who is asked and why | https://housingtriage.org/questions |
| Why each question exists, and what was rejected | https://housingtriage.org/evidence |
| Color contract, five words, rights, privacy, accessibility | https://housingtriage.org/governance |
| HUD requirement crosswalk | https://housingtriage.org/crosswalk |
| What changed and when, including mistakes | https://housingtriage.org/changelog |
| The chronic homelessness rules in plain language | `docs/CHRONICITY_RULES.md` |
| The support-need rules, with evidence tiers | `docs/SUPPORT_NEED_RULES.md` |
| What GEAR measures, and the policy boundary | `docs/CONSTRUCT_MAP.md` |
| What GEAR is and is not for | `docs/INTENDED_USE.md` |
| What is being measured and how | `docs/VALIDATION_PLAN.md` |

**One closing rule, from the top of the project and worth repeating at the end
of training:** when uncertain, preserve auditability and expose uncertainty.
Never convert uncertainty into a score, a "no," or a confident placement
recommendation.
