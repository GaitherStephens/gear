# Deployment configuration

What a community can change about GEAR, where it lives, who can change it, and
who can see it.

## The short version

GEAR is a static tool. There is no admin screen, no login and no hidden switch,
and there is not going to be one, because a setting a single account can flip in
private is a setting nobody can audit. A community's settings live in ONE
configuration file that ships with the build, they are changed by the maintainer
under the same review as any other change, and they are **printed on the
community's own About page** (`/about#community-settings`, v0.105.0; it was the
governance page), read-only, so the community and the people it assesses can
both see what is on and what is off. The public site configures no community
and shows no settings section.

That page section is generated, never hand-written, in both directions:
`tools/build-deployment.mjs` renders it from the deployment's own
`local-config.json`, and `tools/build-community-settings.mjs` renders the public
site's copy from `configs/beta-public/local-config.json` on every `npm run
gate`. One function, two callers. A settings page that disagrees with the
configuration it describes is the one failure this whole feature exists to
prevent, and two renderers would produce it eventually.

## The files

```
configs/<deployment>/
  local-config.json   what the ASSESSMENT does here (schema: LocalConfig)
  deployment.json     what the BUILD does here (host, project, banner, noindex)
```

`configs/site-version.json` is the release version and label, and belongs to
nobody's deployment.

## `local-config.json`, field by field

| Field | Required | What it is |
|---|---|---|
| `localConfigVersion` | yes | A version string for this file. It is stamped into every payload, so a change here is visible in every record produced after it |
| `cocName` | yes | The community's name, as it names itself |
| `proxyMode` | yes, and no default | `"preparation"` (a session where the person is not there is offered, collects, and concludes nothing) or `"off"` (not offered at all). There is deliberately no default: a community that never thought about it would otherwise get whichever setting the tool preferred. See `docs/PROXY_MODE_POLICY.md` |
| `participantLanguages` | no | Which languages the ASSESSMENT is offered in here, e.g. `["en", "es"]`. English is not removable: it is the language every question is authored in. Absent means every language the build ships. The informational pages keep every language they have, everywhere |
| `appealsContact` | before real households | Who a person contacts to ask for a review of a result, under the CoC's own written coordinated entry grievance and appeal process. The requirement that a CoC's written policies include a process for appealing coordinated entry decisions is CPD-17-01 II.B.3; this row cited II.B.13, which is data security, until v0.86.0 |
| `scenarioTesting` | no, and absent means false | A COPY of the flag of the same name in `deployment.json`, and the only reason it is here is that `apps/web/src/app.ts` is compiled against this file and nothing else. It is what every call to action in the assessment reads to decide whether it may invite a REAL assessment or a test one. `tools/build-deployment.mjs` refuses to build when the two files disagree, so it is one setting written twice rather than two settings |
| `writtenStandards` | before real households | A REFERENCE to the CoC's adopted written standards: `{ title, adoptedDate?, url? }`, with at least one of the last two. GEAR does not host, parse or interpret them and must not look as though it does. Every result page says these decide the order; this is where the tool learns they exist |
| `interventions` | no | Which kinds of housing GEAR may name here. See below |
| `hiddenOptions` | no, and absent means every answer is shown | Answer choices this community does not draw, keyed by item id, for a kind of place it does not have. See below |
| `hiddenTerms` | no, and absent means every sentence is shown | Terms this community does not use, e.g. `["safe haven"]`. Every sentence of help that names one is left out on this deployment. See below |

The build REFUSES to produce a deployment that names neither `appealsContact`
nor `writtenStandards`, unless its `deployment.json` says
`"scenarioTesting": true`, in which case it builds and prints a block saying
exactly what has to exist first. The made-up demo community in `configs/example-community/` that the tests use is a scenario-testing build: it names an appeals contact and does not yet name written
standards, so the build warns, and that warning is correct.

## `interventions`: what this community actually offers

Added v0.76.0, on the owner's ruling of 2026-09-07: "why recommend shelter if
the community doesn't have it?" It replaces the old `inventory` block, which
said `available` plus a note.

```json
"interventions": {
  "psh":                  { "offered": true },
  "rrh":                  { "offered": true,
                            "localName": "Rapid Re-Housing (Demo CoC)",
                            "localNote": "Waitlist through the CE lead." },
  "th":                   { "offered": false,
                            "localNote": "Demo CoC runs no transitional housing." },
  "emergency_shelter":    { "offered": true },
  "safe_haven":           { "offered": false },
  "prevention_diversion": { "offered": true },
  "street_outreach":      { "offered": true }
}
```

**The keys are the intervention types a configuration may list**, and there are
exactly seven: `psh`, `rrh`, `th`, `emergency_shelter`, `safe_haven`,
`prevention_diversion`, `street_outreach`. **Five of them can appear on a
result today**: `psh`, `rrh`, `th`, `emergency_shelter` and
`prevention_diversion`. No rule produces `safe_haven` or `street_outreach` yet
(`buildInterventionDiscussionSet.ts`), so marking either one offered or not
offered changes nothing a person sees; the community's settings list still
shows the line. An unknown key is a BUILD ERROR, not
a warning, for the reason every anchor in the deployment builder fails loud: a
community that types `safehaven` and gets a silent no-op has configured nothing
and believes it has configured something.

Two things a reader will look for and not find, both stated rather than omitted.
A **DV shelter** is not a project type GEAR names: safety routing reaches a
victim service provider on the fleeing answer alone, it never depends on a
category or on an inventory, and it is not something a configuration may switch
off. **Services-only (SSO)** is not one either: GEAR discusses places to live,
and a services-only project is not one. Neither is an oversight to be fixed by
adding a key; adding a key means adding a rule that can produce it.

| Setting | Meaning |
|---|---|
| `offered` | Whether this community has this kind of project AT ALL. Required when the type is named. Named for what it is: GEAR holds no bed count and never will, and "available" reads as a claim about tonight, which is precisely what a static tool must not appear to know |
| `localName` | The community's own name for it, shown instead of the HUD label, with the HUD label in brackets after it so a worker comparing two deployments has the join |
| `localNote` | One plain sentence a worker needs beside the option, such as how the queue is entered. Displayed. Never read by a rule |

**Absent means offered.** A community that has not configured a type has not
said it does not exist, and a tool that read silence as absence would hide
options from the communities that have written down the least. Public GEAR
configures nothing per type and names them all.

**A type marked `offered: false` is left off the list of interventions to
discuss AND recorded in the reasoning trace**, as
`Transitional housing: not offered in <CoC> per configuration (localConfig
<version>).` plus the community's own note. The record stays honest about what
it did: a community that never sees how often the fitting intervention was one
it does not run cannot plan for it, and that count is planning data no
assessment otherwise produces. The worker view carries one quiet line, "This
community's configuration hides N intervention types", linking to the settings
section on the About page.

`localName` and `localNote` are display only. Every rule reasons in
`projectType`, which is HUD's vocabulary, and a test asserts that the rule half
of the discussion-set builder names neither field.

## `hiddenOptions`: an answer for a kind of place the community does not have

Added v0.98.0, for a community that has no safe haven and wants that answer off its screens.

```json
"hiddenOptions": {
  "living_situation": ["safe_haven"]
}
```

It is display and nothing else. On that deployment the answer is not drawn on
the question screen, in Easy Read, in Spanish, in any voice, or on the
questions page, so it is never picked and never read back on the review screen
or the printed record. The instrument, the option values, every engine and the
HUD mapping are the same file on every deployment, so the question records the
same thing everywhere.

**Only an answer with a twin can be hidden.** `apps/web/src/hideable-options.json`
lists each hideable answer beside the answer every engine treats exactly the
same way (`safe_haven` beside `emergency_shelter`: both are literally homeless
and both are qualifying time under 24 CFR 578.3 "chronically homeless"
(1)(i)). `packages/test-scenarios/src/hiddenOptions.test.ts` runs the whole
answer sweep both ways and fails if a single determination differs. That is
what makes the line under the question true: a person who did stay in one
somewhere else picks the twin, and nothing about their result changes.

The build REFUSES: an item the instrument does not have or one with no answer
list; an answer the item does not have; `unknown` or `declined` (the two ways
out of every question, which no community may remove); an answer with no twin;
hiding a twin together with the answer it stands in for; and a list that
leaves fewer than two answers.

What the deployment shows instead, all generated from this one setting:

- a line under the question, in English and Spanish and in both registers,
  saying what to pick instead and why;
- a reasoning-trace line on every result that reached the question,
  `CFG-HIDDEN`, saying the answer choice was hidden in this community per
  configuration, so a choice never offered never reads as a choice refused;
- a note on that question's card on the questions page;
- the "Answer choices hidden here" list in the About page's settings
  section, on that community's build.

## `hiddenTerms`: the help text about that kind of place

Added v0.98.1, as the companion setting. Hiding the answer left the help
text explaining what a safe haven is and saying that one counts, in standard
words, Easy Read and Spanish, on five questions and on `/questions`. When the answer comes out of a community's assessment, the help can go too.

```json
"hiddenTerms": ["safe haven"]
```

The configuration names the term. `apps/web/src/hideable-terms.json` holds
every form it takes in the instrument, in English and Spanish ("safe haven",
"safe havens", "refugio seguro", "refugios seguros"), and the continuation
sentences that only finish a dropped one ("It is for people coming from the
street."). `apps/web/src/hidden-terms.mjs` is the one filter, used by the
question screen at render time and by the build for `/questions`, so both
drop the same sentences (`/revision` did too, until it was removed in v0.105.0):

- whole sentences only, split after ". ", "? " or "! " and on line breaks,
  never part of one;
- a list written with "; " loses only the clause that names the term;
- a help block left with nothing in it is not drawn at all;
- the line that says what to pick instead, and the reasoning trace, are not
  filtered.

The build REFUSES a term the table does not have (a typo), a term listed twice,
and a term none of whose forms occurs in the instrument's help. It prints how
many sentences it dropped per language, and it fails if `/questions` still
names the term anywhere but the guidance line. The instrument
is not edited; the public site passes no terms and every sentence there is
byte for byte what it was.

## `deployment.json`

| Field | What it is |
|---|---|
| `deployment` | The directory name, repeated so the file is self-describing |
| `host` | The hostname this build serves from |
| `pagesProject` | Optional. A name for the static-hosting project the build is published to; the build only prints it |
| `displayName` | The community name shown in the identity band above the header |
| `bannerTail` | The rest of that band's sentence |
| `noindex` | Adds a robots noindex meta to every page |
| `scenarioTesting` | Says out loud that this build is for walking made-up households through the tool. It is what turns the governance refusal above into a warning, and it is also what makes every call to action in the assessment read as a test. This file is the DECISION; `local-config.json` carries the copy the pages are compiled against, and a disagreement between the two fails the build |

## Building and deploying one

```
node tools/build-deployment.mjs <deployment>
```

Publish `dist/<deployment>/` with a static host that serves each page at its
short address (`/assessment` for `assessment.html`) and applies the response
headers in `_headers`. Cloudflare Pages and Netlify read `_headers` as it is;
other hosts need the same headers set by hand.

`dist/<deployment>/` is generated output. Never hand-edit it: change the
configuration, or change the generator.

## What a community CANNOT change

Everything that decides anything. The instrument wording, the answer values, the
gates, every rule in every engine, the reading-level tiers, the colour contract,
the privacy behaviour and the output schema are the shared core, and a
community-only change never lands in any of them (`docs/RELEASE_POLICY.md`,
"Two piles of feedback"). Configuration affects WORKFLOW; it does not affect
MEASUREMENT. That boundary is what makes it possible to say that two GEAR
results from two communities mean the same thing.

The one exception to "a community cannot change the answer list" is
`hiddenOptions` above, and it is drawn so it stays on the right side of that
line: it can only hide an answer whose twin produces the identical result, on
every session the sweep enumerates, so it changes what is drawn and never what
is measured.
