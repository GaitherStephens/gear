#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   EVERY CPD-17-01 CITATION ON THIS SITE IS IN AN ALLOWLIST, AND EVERY ENTRY IN
   THE ALLOWLIST CARRIES A ONE-LINE PARAPHRASE READ OUT OF THE NOTICE ITSELF.
   Blocking. Added 2026-09-15 with v0.86.0.

   WHY. An outside reviewer read the live site against HUD Notice CPD-17-01 and
   found three citations pointing at the wrong section: the appeal requirement
   was cited to II.B.13, which is data security, and again to II.B.12(g), which
   is the nondiscrimination complaint notice. Both are in II.B.3. A wrong
   citation is worse than no citation, because it is the thing a reader checks
   when they have decided to trust the page, and it was wrong for four months
   on the page whose whole argument is "open the citation and disagree with us
   on the record".

   Nothing mechanical could have caught it, because the old rule was a person
   promising to have read the notice. This is the mechanical version: a section
   number may appear on a page only if it is in the table below, and every row
   of the table says in one line what that section actually says. Adding a
   citation means reading the notice and writing the line, which is the work
   the citation was claiming had been done.

   WHAT IT DOES NOT DO, stated rather than implied. It proves a cited section
   EXISTS and that somebody wrote down what it says. It cannot prove the
   sentence beside the citation is a fair use of it. That is still a reader's
   job, which is why the paraphrases are here in the open.

   Source: Notice CPD-17-01, January 23, 2017, "Notice Establishing Additional
   Requirements for a Continuum of Care Centralized or Coordinated Assessment
   System", https://www.hud.gov/sites/documents/17-01cpdn.pdf. Every line below
   was read out of that PDF on 2026-09-15.
--------------------------------------------------------------------------- */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Section => what the section actually says, in one line, verified. */
const NOTICE = {
  "I.C.4": "assessment, scoring, prioritization and determining eligibility are four distinct elements; scoring derives an indicator of risk, vulnerability or need from assessment responses, and the score alone does not necessarily determine the relative order (b); prioritization ranks all persons in order of priority under policies the CoC establishes (c)",
  "I.D": "the non-discrimination requirements that apply across the coordinated entry process",
  "II.A": "the minimum coordinated entry requirements a CoC must conform to under 24 CFR 578.7(a)(8)",
  "II.B.1": "full coverage: coordinated entry must cover the entire geographic area the CoC claims",
  "II.B.3": "prioritization must follow documented, publicly available policies consistent with the written standards, and the CoC's written policies and procedures must also include a process by which individuals and families may appeal coordinated entry decisions",
  "II.B.4": "lowering barriers: written standards must prohibit screening people out of coordinated entry for perceived barriers, including too little or no income, substance use, domestic violence history, service resistance, the extent of disability-related supports needed, evictions or poor credit, lease violations or not having been a leaseholder, and criminal record",
  "II.B.5(d)": "reasonable steps to ensure coordinated entry can be accessed by persons with limited English proficiency",
  "II.B.7": "emergency services operate with as few barriers to entry as possible, are not prioritized on severity of need or vulnerability, and are reachable independent of the hours coordinated entry intake and assessment operate",
  "II.B.10": "safety planning: people fleeing domestic violence and victims of trafficking must have safe and confidential access, including immediate access to emergency services",
  "II.B.11": "participant autonomy: participants may freely refuse to answer assessment questions and refuse housing and service options without retribution or limiting their access to assistance",
  "II.B.12": "privacy protections: the process must ensure adequate privacy protection of all participant information",
  "II.B.12(b)": "participants must be free to decide what information they provide during the assessment",
  "II.B.12(c)": "a CoC may not deny assessment or services because a participant refuses to provide certain pieces of information, unless that information is necessary to establish or document program eligibility under the applicable program regulation",
  "II.B.12(f)": "the assessment and prioritization process cannot require disclosure of specific disabilities or diagnoses",
  "II.B.12(g)": "participants must be informed of the ability to file a nondiscrimination complaint",
  "II.B.13": "data security protections: a community recording coordinated entry information in a system other than HMIS must meet 24 CFR 578.7(a)(8) and Section II.A and comply with HUD's HMIS Privacy and Security Notice",
  "II.B.14": "assessor training: training protocols and at least one annual training opportunity for staff who conduct assessments",
  "III.B": "incorporating cultural and linguistic competencies in assessment questions and staff practice",
  "III.C": "assessment tools should gather only the information necessary to determine severity of need and eligibility, and assessment may be phased",
};

/* The shape a section number takes anywhere on this site. "II.B.12(g)",
   "II.B.12.f", "I.D", "III.C", "II.A". Normalised to the parenthesised form
   before it is looked up, so one section is one row here however it was typed
   on the page. */
const CITE = /\b(I{1,3})\.([A-E])(?:\.(\d{1,2}))?(?:\.([a-g])\b|\(([a-g])\))?/g;

const files = [];
const web = join(ROOT, "apps", "web");
for (const f of readdirSync(web).sort()) {
  if (f.endsWith(".html")) files.push([`apps/web/${f}`, readFileSync(join(web, f), "utf8")]);
}
for (const f of ["apps/web/src/app.ts", "docs/COMPLIANCE_CROSSWALK.md", "docs/PRINCIPLES.md",
                 "tools/build-deployment.mjs", "tools/build-crosswalk.mjs"]) {
  files.push([f, readFileSync(join(ROOT, f), "utf8")]);
}

const fail = [];
let checked = 0;
const seen = new Set();
for (const [name, text] of files) {
  for (const m of text.matchAll(CITE)) {
    const [, roman, letter, num, dotted, parens] = m;
    const sub = dotted ?? parens;
    const key = `${roman}.${letter}` + (num ? `.${num}` : "") + (sub ? `(${sub})` : "");
    checked++;
    seen.add(key);
    if (!(key in NOTICE)) {
      fail.push(`${name}: cites CPD-17-01 ${key}, which is not in the verified allowlist in ` +
        "tools/hud-citation-check.mjs. Open the notice, read the section, and add a row saying " +
        "what it says. A citation nobody has read is worse than no citation.");
    }
  }
}

/* And the table does not grow rows nobody uses. A paraphrase of a section the
   site never cites is a claim with no reader, and it rots unnoticed. */
for (const key of Object.keys(NOTICE)) {
  if (!seen.has(key)) {
    fail.push(`tools/hud-citation-check.mjs: the allowlist carries ${key}, which no page cites. ` +
      "Remove the row or cite the section.");
  }
}

if (fail.length) {
  console.error("HUD CITATION CHECK FAILED:");
  for (const f of new Set(fail)) console.error("  - " + f);
  process.exit(1);
}
console.log(`hud citation check passed: ${checked} CPD-17-01 citation(s) across ${files.length} files, ` +
  `${seen.size} distinct sections, every one paraphrased from the notice`);
