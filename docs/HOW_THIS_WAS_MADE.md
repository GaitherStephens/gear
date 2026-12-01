# How GEAR was made

> **In plain words.** One person, Gaither Stephens, designed GEAR and directed
> the work. An AI tool helped write much of the code and text. He checked it
> and decided every question, rule and word. People who work in the field gave
> feedback. Tests run on every change.

## Who made it

GEAR was designed and directed by one person, Gaither Stephens, as a personal
project. He decided what GEAR asks, what its rules do with the answers, and how
every sentence a person reads is worded.

## AI assistance

Much of the code and the text in this repository was drafted with AI
assistance (Anthropic's Claude), working under his direction. He reviewed the
drafts and made the decisions: every question, every rule and every piece of
wording that ships was decided by him, and anything he did not accept was
changed or removed. The AI did not decide what the tool asks or concludes.

## Feedback from the field

Practitioners in the field read the questions and the site and sent feedback.
Where that feedback changed a question or a rule, the Evidence Register
(`instruments/core/`, and `/evidence` on the site) records what changed and
why, in this project's own words. Reviewers are credited, if at all, by first
name, initials or last name only.

## A look back over real records

GEAR was run, looking back, over real HMIS records, to see what it says when it
is given facts that real records already hold. That is a description, not a
validation: it does not show that GEAR leads to better housing. Only pooled,
rounded results are published, on the study page (`/study`). No person's record
is in this repository, and neither is any data source or anything that names
one.

## How it is checked

Automated tests run on every change, and a change that fails them does not
ship. They include worked scenarios with expected results, randomized checks
of how the rules interact, a check that none of the factors HUD forbids using
to screen people out can change any result, reading-level checks, and
accessibility checks on every page and through a full assessment. The full
list is the `gate` and `gate:browser` scripts in `package.json`.

None of this is a promise that GEAR is right for a particular person or a
particular community. See `docs/INTENDED_USE.md`.
