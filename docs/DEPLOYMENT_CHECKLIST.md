# Deployment checklist: what a community does before real use

> **In plain words.** Before you use GEAR with real people, your community has
> to do some work. Write down your own rules. Set up your copy. Decide what
> your copy sends out, if anything. Keep printed and saved results safe. Test
> it with your staff using made-up people. You do all of this yourselves. No
> one is promised to help.

GEAR comes with no support (`docs/INTENDED_USE.md`). Everything below is the
community's own work, and none of it needs the maker. Tick each item off in
writing, with a date and who did it, and keep that record with your written
standards.

## 1. Adopt written standards

- [ ] Your CoC has adopted written standards that say how GEAR's facts are
      used, if at all, in prioritization, and the CoC adopted them through its
      normal process. GEAR does not set an order; your standards do.
- [ ] The standards were filled in from `docs/WRITTEN_STANDARDS_TEMPLATE.md`
      or an equivalent, with every blank decided by your community.
- [ ] Your grievance and appeal process covers results produced with GEAR.

## 2. Set your configuration

All of this lives in your own folder, `configs/<name>/`, never in the shared
engines or the instrument. `docs/DEPLOYMENTS.md` describes every field.

- [ ] `deployment.json`: your host, your display name, and the line that
      appears in the identity band on every page.
- [ ] `local-config.json` → `appealsContact`: a role or office a person can
      actually reach, not a placeholder. The build refuses to produce a
      deployment without it unless it is marked as scenario testing.
- [ ] `local-config.json` → `writtenStandards`: the title of your adopted
      standards and their adoption date or address.
- [ ] `interventions`: which project types you offer, with your own names.
- [ ] `participantLanguages`: the languages the assessment is offered in. The
      Spanish is a draft that has not had certified review; decide whether
      that is acceptable for your community, and say so in your standards.
- [ ] `proxyMode`: whether answering on someone's behalf is offered at all.
- [ ] `scenarioTesting` is removed only once every item on this list is done.

## 3. Outside services: connect your own, or leave them off

Every outside service a page may use is named in one file,
`apps/web/services.js`. A copy starts with every value empty, which means it
sends nothing to anybody: no feedback form, no counters, no page-view record,
no page-speed beacon, no error reporting, no analytics, no register and no
Spanish review form.

- [ ] Decide, service by service, whether to connect one you run yourself.
- [ ] For each one you connect, add its host to the security rule in
      `apps/web/_headers` (`connect-src`, and `script-src` for a loaded
      script), and nothing else.
- [ ] Rewrite the privacy section on the About page (`/about#privacy`) so it says exactly
      what your copy sends, to whom, and for how long it is kept. The page's
      own text assumes nothing is connected.
- [ ] Keep `/assessment` sending nothing but what you have written down. The
      browser test `assurance/telemetry-off.mjs` checks the assessment page.

## 4. Privacy and data, once a record leaves the screen

GEAR keeps nothing. A printed page, a downloaded record, or anything typed
into another system is in your community's hands from then on.

- [ ] Your privacy and data security rules (HUD Notice CPD-17-01 II.B.12, and
      your HMIS policies) cover printed and downloaded GEAR results.
- [ ] Staff know that safety answers are left off the printed page and the
      download unless someone ticks the box that includes them, and when that
      is allowed.
- [ ] You have decided where results may be stored, who may see them, and
      when they are destroyed.

## 5. Test with your own staff, in scenario mode

- [ ] Staff have walked made-up households through the assessment in every
      way of answering your configuration offers.
- [ ] Case conference has compared GEAR's results with its own decisions on
      made-up or past cases, writing down its own decision first.
- [ ] Staff have read `docs/training/ASSESSOR_TRAINING.md` or your own
      equivalent.
- [ ] Anything that surprised you is written down and settled before real use.

## 6. Accessibility and language access

- [ ] You have a way to give the assessment differently (read aloud, another
      language, another format) when a person asks. That accommodation is
      yours to provide.
- [ ] Interpretation is available for languages GEAR does not offer.
- [ ] You have read `docs/ACCESSIBILITY_STATUS_REPORT.md`, including what has
      not been tested yet.

## 7. Verify what you are running

- [ ] You know the exact release you are running: the version in
      `configs/site-version.json` and the instrument version in
      `instruments/core/`.
- [ ] Where a release manifest of file fingerprints is published, you have
      checked your copy against it, so you know whether your copy is GEAR as
      published or a changed copy (see "Checking a copy against its manifest"
      below).
- [ ] If you changed anything beyond configuration, your copy says so plainly
      (`docs/BEFORE_YOU_CHANGE_ANYTHING.md`).
- [ ] `npm run gate` passes on your copy.

## 8. Hand-off check, once the copy is live

Whoever set the copy up does this before handing it over, and leaves the
answers with the community:

- [ ] The live `/assessment` page loads and walks a made-up household through
      to a result.
- [ ] The security headers in `apps/web/_headers` are really applied: check one
      page's response headers in a browser's developer tools. Some hosts ignore
      that file, and the site still looks fine without them.
- [ ] The result page names your local review contact, and that person or
      office knows they are named.
- [ ] Your community owns the copy: the repository, the hosting account, the
      configuration and these instructions.

## Checking a copy against its manifest

A released copy of GEAR carries `MANIFEST.sha256.json` at its top level: the
version, the instrument version, and the SHA-256 fingerprint of every other
file in the release. To check a copy, run this from its top folder:

```
node tools/verify-manifest.mjs
```

It needs nothing installed beyond Node.js. It recomputes every fingerprint and
lists, in plain words, any file that was changed, any that is missing and any
that was added. It leaves out `node_modules`, `dist` and `.git`, which are
installed, built or version-control files and not part of a release. It exits
with 0 when everything matches and 1 when anything differs.

What it can and cannot tell you: it says whether the folder still matches the
list it came with. It cannot say who changed a file or why, and whoever changes
files can change the manifest too, so compare the manifest itself against the
one published with the release you meant to get. Running `npm run gate`
rebuilds some generated pages; if a page then differs, run the check on a fresh
copy before building, or look at what the gate changed. GEAR's own pages do not
check this for you: there is no built-in warning in the app when a copy has
been changed.
