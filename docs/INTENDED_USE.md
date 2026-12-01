# GEAR: intended use, and what it is not

> **In plain words.** GEAR is a set of housing questions and the rules that
> read the answers. It writes down facts and explains each one. It does not
> decide who gets housing. It gives no score. It has been tested, but no one
> has shown yet that it leads to better housing. HUD has not approved it. It
> comes as it is, with no help and no promise of updates.

This document stands on its own: it is the notice for this copy of GEAR,
whatever happens to any website. The published site says the same things in
its governance section "Offered as is" (`/governance#as-is`). The legal
no-warranty and no-liability terms are the licenses' own: sections 7 and 8 of
`LICENSE` (Apache 2.0, for the software) and section 5 of
`LICENSES/CC-BY-4.0.txt` (for the questions, rules, wording and documents).
They are not restated here.

## What GEAR is

GEAR (Gaither Entry Assessment Record) is a structured housing triage
assessment for coordinated entry. It asks about a person's housing situation,
establishes facts from the answers with rules that are published in full, and
explains every fact it reaches. Its results are named facts and documented
statuses, for example a HUD homeless category, whether the person meets the
chronic homelessness definition and what documentation is still needed, the
interventions worth discussing, and the support a person may need after
housing. Every result carries the reasoning that produced it.

It runs entirely in the browser. The answers are not saved and not sent. A
printed page or a downloaded record is the person's own copy.

## What GEAR is not

- **It is not a decision.** It does not decide who gets housing. None of its
  results is an eligibility decision or a prioritization decision. A
  community's adopted written standards, and the people who apply them,
  decide those (24 CFR 578.7(a)(9); HUD Notice CPD-17-01).
- **It is not a score.** There is no vulnerability score, no rank and no queue
  position anywhere in it, and none should be built from it.
- **It is not advice.** It is not legal, medical or clinical advice.
- **It is not an emergency service.** Danger: 911. Crisis: 988, any hour.

## Intended use

- Asking a person about their housing situation in a way they can follow,
  with every question able to be declined.
- Writing down the facts a coordinated entry process needs, with the
  reasoning shown, so a worker and the person can both see why.
- Feeding a community's own written prioritization rules with facts, where
  those rules, and not GEAR, set the order.
- Training and testing, in scenario mode, with made-up households.

## Named misuses

These go against what GEAR was built for. They are named so nobody has to
guess.

1. Turning a result into a score, a rank or a cutoff.
2. Using a result, a missing answer or a declined question to turn someone
   away or to give them less.
3. Deciding anything about a person from a session they were not part of.
   (A session answered on someone's behalf concludes nothing, by design.)
4. Presenting a changed copy as GEAR as published (see
   `docs/BEFORE_YOU_CHANGE_ANYTHING.md`).
5. Using GEAR for real households before the community has done what
   `docs/DEPLOYMENT_CHECKLIST.md` lists.

## Status

GEAR is a beta. It has not been validated against housing outcomes: nobody
has yet shown that people assessed with GEAR end up better housed than they
would have otherwise. GEAR is not approved or endorsed by HUD. It is a beta
decision-support tool, offered as is. Each community decides how to use it,
after its own testing. The instrument
version is in `instruments/core/`, and the site version in
`configs/site-version.json`.

Up to this release, the checking done was: an automated suite that ran on
every change, accessibility checks that ran on every change, outside readers,
and a look back over real HMIS records using earlier instrument versions, whose
pooled, rounded results are on the published site's study page. None of that is a promise that GEAR is right for a
particular person or a particular community.

## Who is responsible

- **Gaither Stephens** made GEAR, as an individual and as a personal project.
  He publishes a new version when he chooses to. No company stands behind it.
- **A community that uses GEAR** is responsible for checking it against its
  own adopted written standards, the laws that apply to it and its own data
  rules, for testing it with its own staff before any real use, for its own
  decisions, and for its own privacy practices once a record leaves the
  screen.
- **Whoever changes a copy** is responsible for that copy.

## No warranty, and no support

GEAR is provided as is. The formal terms are in the licenses in this
repository (sections 7 and 8 of `LICENSE`, section 5 of
`LICENSES/CC-BY-4.0.txt`); nothing here adds to them or takes from them.

There is no support. Nobody is promised help setting it up, answers to
questions, fixes, or new versions.
