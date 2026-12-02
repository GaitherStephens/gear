# GEAR: Gaither Entry Assessment Record

GEAR is a set of questions about a person's housing situation, and a web page
that asks them. It runs in the browser. It works out what the answers mean
under HUD's homeless definitions and chronic homelessness rules, and it shows
every rule it used, so anyone can check the result. It gives no score and no
rank, and it does not decide who gets housing. A person can skip any question.
The answers stay on the device: they are never saved and never sent.

GEAR is a beta. It has not been validated against housing outcomes, and it is
not approved or endorsed by HUD. It is offered as is, and each community
decides how to use it.

It is offered as is, with no support. Read [`docs/INTENDED_USE.md`](docs/INTENDED_USE.md)
and the notice at <https://housingtriage.org/about#as-is> before you use it.

## Try it first

You do not need to install anything to try GEAR. Open
<https://housingtriage.org/assessment> in a browser. That preview runs the same
code as this repository, and nothing you enter is saved or sent.

To run your own copy you need a computer with Node.js 22 to build it and a
static web host to publish it. There is no server and no database.

If your organization runs GEAR, it owns its copy: the hosting, the local review
contact, security fixes, and keeping up with changes to HUD's rules. This
repository is an unsupported beta.

## Who made it

GEAR is made by Gaither Stephens. Its public home is <https://housingtriage.org>.
GEAR was named HEAT until 2026-11-30; some file names and storage keys still use
the old name on purpose.

## Status

**Status:** v0.105.2, **Pilot Candidate 1**, instrument 0.43.0-pilot. A beta: not
validated against housing outcomes, and not approved or endorsed by HUD.

- **Release:** v0.105.2, Pilot Candidate 1. What a candidate version means is in
  [`docs/RELEASE_POLICY.md`](docs/RELEASE_POLICY.md).
- **Instrument:** 0.43.0-pilot. Every question is in
  [`instruments/core/0.1.0-pilot/`](instruments/core/0.1.0-pilot/) and on the
  site's Questions page.

## Read these first

Each one opens with a short plain-words summary.

| Document | What it says |
|---|---|
| [`docs/INTENDED_USE.md`](docs/INTENDED_USE.md) | What GEAR is and is not, its intended use and named misuses, its status, who is responsible, and that it comes as is with no support |
| [`docs/HOW_THIS_WAS_MADE.md`](docs/HOW_THIS_WAS_MADE.md) | Who made it, the AI assistance and how it was directed and reviewed, field feedback, and how it is checked |
| [`docs/BEFORE_YOU_CHANGE_ANYTHING.md`](docs/BEFORE_YOU_CHANGE_ANYTHING.md) | What breaks GEAR's promises, what is safe to change through configuration alone, and the one rule for a changed copy |
| [`docs/DEPLOYMENT_CHECKLIST.md`](docs/DEPLOYMENT_CHECKLIST.md) | What a community does itself before real use, and how to check a copy against its manifest |
| [`docs/WRITTEN_STANDARDS_TEMPLATE.md`](docs/WRITTEN_STANDARDS_TEMPLATE.md) | Blank fields for the decisions a CoC writes down to use GEAR's facts |

The rules themselves are written out in [`docs/CHRONICITY_RULES.md`](docs/CHRONICITY_RULES.md),
[`docs/SUPPORT_NEED_RULES.md`](docs/SUPPORT_NEED_RULES.md),
[`docs/CONSTRUCT_MAP.md`](docs/CONSTRUCT_MAP.md) and [`docs/PRINCIPLES.md`](docs/PRINCIPLES.md).
The questions are in [`instruments/core/0.1.0-pilot/`](instruments/core/0.1.0-pilot/),
with the reason for each one in `evidence.json`.

## Licenses

| What | License |
|---|---|
| The software: the engines, the web app's code, the tools and tests | Apache License 2.0 ([`LICENSES/Apache-2.0.txt`](LICENSES/Apache-2.0.txt)) |
| The instrument: the questions, rules and wording, the Spanish, the page text and the documents | Creative Commons Attribution 4.0 ([`LICENSES/CC-BY-4.0.txt`](LICENSES/CC-BY-4.0.txt)) |
| The icon shapes, from Lucide and Feather | ISC and MIT ([`LICENSES/ISC.txt`](LICENSES/ISC.txt), [`LICENSES/MIT.txt`](LICENSES/MIT.txt)) |
| Federal text quoted from HUD rules, notices and data standards | Public domain (a U.S. government work) |

[`REUSE.toml`](REUSE.toml) says which license covers which file, and
[`NOTICE`](NOTICE) lists the work of others included here.

To credit GEAR, write:

> GEAR (Gaither Entry Assessment Record) by Gaither Stephens, https://housingtriage.org, CC BY 4.0

A copy you have changed, in its questions, rules, wording or code, must say
that it was changed. [`CITATION.cff`](CITATION.cff) gives the same details for
citation tools.

## Run it on your own computer

You need Node.js 22 and npm. From the folder that holds this file:

```
npm ci
npm run gate
npm run serve
```

`npm ci` installs the exact versions in `package-lock.json`. `npm run gate`
builds the pages and runs every fast check: the type check, the test suite,
the page generators, and the checks on wording, reading level, colour
contrast and consistency between pages. It stops at the first failure.
`npm run serve` shows the site at <http://127.0.0.1:8080/>.

The browser checks (accessibility in four colour palettes, text size and
reflow, print safety, that the assessment page sends nothing, the language
switch, and behaviour when storage or the network fails) need a browser:

```
npm i --no-save playwright @axe-core/playwright
npx playwright install chromium
npm run gate:browser
```

## Set up a copy for your community

Try the online preview first, with made-up households. For a local evaluation,
give this section to the person who manages your website or HMIS. Your
community decides when to use it for real, after its own testing.

1. Copy `configs/example-community/` to `configs/<your-name>/`. In
   `deployment.json` set the folder name, your host, your display name, and
   `"demo": false`. In `local-config.json` set what your community offers,
   who a person contacts for a review, and your written standards.
   [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md) explains every field, the
   seven intervention types GEAR can name, and what a community may and may
   not change.
2. Decide what your copy sends out, if anything. Every outside service is
   named in one file, [`apps/web/services.js`](apps/web/services.js), and in
   this copy every value is empty, so it sends nothing to anybody. If you fill
   one in, add that service's host to the security rule in
   [`apps/web/_headers`](apps/web/_headers) and say so in the privacy section
   of your own About page (`apps/web/about.html#privacy`).
3. Build it with `node tools/build-deployment.mjs <your-name>`. The result is
   in `dist/<your-name>/`. Look at it with `node tools/serve.mjs dist/<your-name>`,
   then publish that folder with a static host that serves each page at its
   short address (`/assessment`) and applies the headers in `_headers` and
   the redirects in `_redirects` (Cloudflare Pages and Netlify do all three;
   other hosts need the headers and redirects set by hand). Every built copy carries the license texts and credits in
   `licenses/`.
4. Work through [`docs/DEPLOYMENT_CHECKLIST.md`](docs/DEPLOYMENT_CHECKLIST.md)
   before any real use.

To see a made-up community first, run
`node tools/build-deployment.mjs example-community` and then
`node tools/serve.mjs dist/example-community`.

## Check that a copy is unchanged

[`MANIFEST.sha256.json`](MANIFEST.sha256.json) lists every file in this
release with its SHA-256 fingerprint. Run `node tools/verify-manifest.mjs` to
see whether any file was changed, removed or added since. It leaves out the
`node_modules`, `dist` and `.git` folders, which are not part of a release.

## Questions, issues and pull requests

This project is released and let go. Issues and pull requests here are not
monitored, and nothing sent here is promised a reply, a fix or a new version.
You are welcome to take a copy and make it your own under the licenses above.
See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`SECURITY.md`](SECURITY.md).
