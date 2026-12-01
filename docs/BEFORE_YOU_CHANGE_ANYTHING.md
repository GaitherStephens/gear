# Before you change anything

> **In plain words.** You may change your copy of GEAR. But some changes break
> what it promises people. A tool like this can turn into a score that ranks
> people, if people bend it. Do not do that. If you change your copy, say so
> plainly. Do not present a changed copy as GEAR as published.

## Why this page exists

The maker's worry, in his own terms: a tool like this can turn into the next
VI-SPDAT if people bend it.

Some history, briefly. The VI-SPDAT was a widely used homeless services
assessment that produced a numeric score. It was given away for free, with
the user assuming all risk, and over time it came to be used in many places as
a way to rank people for housing, and changed locally in ways that were not
labeled. Its makers later ended support for it. GEAR was built so that the
same thing cannot happen to it quietly: it has no score to rank by, and its
rules are published so a changed copy can be told apart from the original.

## What breaks GEAR's promises

Each of these turns GEAR into something it was built not to be. A copy that
does any of them is no longer GEAR as published.

1. **Turning results into a score, a rank or a cutoff.** Adding up answers,
   weighting facts into a number, sorting people by a result, or setting a
   line below which someone is turned away.
2. **Adding a question that can lower someone's standing.** Nothing a person
   says may push them down a list or shut a door. Every question added has to
   be unable to do that, and the tests check it (HUD Notice CPD-17-01 II.B.4).
3. **Removing "I prefer not to answer"** (or "I do not know") from any
   question. Every question must be able to be declined.
4. **Using a declined or missing answer against someone.** A decline is
   recorded as declined. It is never read as "no", and never counted against
   the person.
5. **Dropping the explanations.** Every result says why. A copy that shows
   results without their reasoning has removed the thing that lets a person
   check it.
6. **Deciding about a person who was not there.** A session answered on
   someone's behalf concludes nothing.

## What is safe to change through configuration alone

A community's settings live in its own folder, `configs/<name>/`, and never in
the shared engines or the instrument. Through `local-config.json` a community
can, without touching any rule:

- name its appeals contact and its adopted written standards;
- say which interventions it offers, with its own names and notes;
- choose the languages the assessment is offered in;
- hide an answer choice for a kind of place it does not have, where the rules
  treat that answer exactly like another one (`hiddenOptions`), and keep that
  term out of its help text (`hiddenTerms`);
- switch off answering on someone else's behalf (`proxyMode`).

`docs/DEPLOYMENTS.md` describes every setting. The outside services a copy
connects to (feedback, counters and the rest) are set in one file,
`apps/web/services.js`, and are off when left empty.

## The one rule for a changed copy

If you change your copy, in its questions, its rules, its wording or its
software, say plainly that it was changed, on the copy itself, where the
people using it will see it. Do not present it as GEAR as published. A changed
copy is the work, and the responsibility, of whoever changed it.

The licenses allow changes (`NOTICE` says which license covers what), and the
content license requires that changes be indicated. This page asks for the
same thing in plain words, because the people a changed copy assesses deserve
to know.

### A statement you can copy

This is a request from the project, not a license term. Show it before the
assessment starts and on every printed or exported result:

> Based on GEAR v[version]. This copy was changed by [organization].
> Changes that affect the assessment or referrals: [short summary].
> The original GEAR project has not reviewed or endorsed this copy.

### How a reviewer can tell

Anyone checking a copy can do two things:

1. Download the original tagged release from
   <https://github.com/GaitherStephens/gear/releases> and compare against its
   `MANIFEST.sha256.json`. Use the manifest from the original release, not one
   that came with the copy: a changed copy can carry a regenerated manifest.
2. Ask whether the HMIS or referral workflow around the copy uses GEAR's
   output to rank or score people anywhere. A copy can leave every GEAR file
   untouched and still sort people by its output somewhere else.
