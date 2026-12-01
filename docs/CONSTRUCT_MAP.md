# CONSTRUCT_MAP

Normative. Derived from spec v4 §§4-7. The boundary in §3 below is the project's central design commitment.

## 1. The four constructs

| Construct | Nature | Engine | Output values | May influence |
|---|---|---|---|---|
| **Immediate Action** | Crisis workflow routing (ESI-style) | `evaluateImmediateAction` | emergency now / urgent same-day / no immediate emergency | Workflow only. Never allocation. |
| **Chronic-Homelessness Status** | Statutory determination (24 CFR 578.3; recordkeeping 578.103) | `evaluateChronicity(input, policyVersion)` | meets / likely meets, documentation incomplete / does not currently appear to meet / unable to determine | Eligibility documentation; local policy layer as the CoC's written policy directs |
| **Housing Support Need** | The measured construct (universal core only) | `evaluateHousingSupportNeed(input, instrumentVersion)` | lower / moderate / high / very high / indeterminate | Discussion set; local policy layer per CoC policy |
| **Intervention Discussion** | Decision support (not treatment selection) | `buildInterventionDiscussionSet(input, localConfig)` | per option: discuss_first / consider / insufficient_information + reasons, unresolved eligibility, cautions, availability | Case conference discussion only |

Cross-cutting: `evaluateCompleteness` (determined / provisional / unable_to_determine + affected items) and `buildReasoningTrace` (every conclusion resolves to rule IDs and source items).

**Never collapsed.** No function combines these into a single value. No monolithic `calculateScore()` exists or ever will.

## 2. Output taxonomy

1. Immediate Action Status (workflow)
2. HUD Chronic-Homelessness Status + documentation checklist (statutory, rules-version stamped, arithmetic shown)
3. Housing Support Need + completeness statement (measurement)
4. Intervention Discussion Set (decision support; availability-aware with documented suppression)
5. Local Priority Group (policy computation: reproduces the CoC's written policy verbatim, qualifying facts cited; **no numeric value**)
6. Reasoning trace (audit)

Surfaces: participant summary (plain language, non-stigmatizing, no color-coding of people); assessor/case-conference summary; machine-readable JSON (raw answers only by user choice); chronicity documentation checklist. All carry mode, date, versions, signature status, human-review notice. Sensitive safety flags render only in the controlled view.

## 3. Policy-vs-measurement boundary

Three independently versioned domains. Nothing crosses without an explicit, versioned interface.

| Domain | Contains | Changes when | Version stamp |
|---|---|---|---|
| **Measurement core** (locked) | Item wording, response semantics, branching, Housing Support Need scoring, missing-data behavior, output schema, safety logic | Instrument revision (cognitive testing, validation evidence) | `instrumentVersion` |
| **Federal policy package** | Chronicity decision tables (578.3), HMIS mapping (FY-versioned), statutory definitions | HUD notice / rule / data-standards change | `chronicityRulesVersion`, mapping version |
| **Local configuration** | Inventory, access points, referral contacts, priority-group policy encoding, tie rules, pre-screens, reassessment interval, languages, branding | CoC policy or inventory change | `localConfigVersion` |

Rules:

- Local configuration affects **workflow, never measurement**. Any change to a scored element (wording, options, weights, thresholds, branch exposure affecting the core, missing-data treatment) creates a new visibly labeled instrument variant; core validation evidence does not transfer. Enforced by schema tests, not policy prose.
- Federal policy changes update the policy package only; the measurement core is untouched. No administration's funding incentives enter the need construct.
- HMIS, if connected, is a **provenance source**, never an engine dependency. Confirm-don't-re-ask; contradictions surfaced, never silently resolved.
- AI is in no determination path (spec v4 §17); the engines are pure functions over typed inputs and the property suite asserts no other entry points.

## 4. Data semantics (binding on all engines)

- Provenance enum: participant-reported / assessor-observed / document-reviewed / HMIS-confirmed / external-admin-confirmed / unknown / declined. "Verified" only with a recorded source.
- Missingness states never coerced: declined / unknown / not-asked / not-applicable / no / zero. Declining is never absence. No low-confidence "low need" labels.
- Cliff rules: single safety item may trigger urgent workflow routing; no single non-safety item alone determines project type, denial, or priority tier; single statutory criteria bind only where the governing rule requires.
- Protected characteristics (race, ethnicity, gender, national origin, religion), specific diagnoses, and self-incriminating behavior items are permanently excluded from scoring; property-tested.

## 5. Universal core (v4 §5, 16 items)

Safety; current living situation; housing trajectory; time since last permanent housing; episode start; occasions + cumulative months (3 yr); household composition; minor children elsewhere; age category; military service (gate for SSVF/HUD-VASH/HCHV pathway); income/employment; natural support (diversion gate); functional support needs; crisis-system contacts; practical/legal barriers; imminent loss/diversion opportunity. Modules per v4 §5. Pregnancy in family module (local-config restorable).
