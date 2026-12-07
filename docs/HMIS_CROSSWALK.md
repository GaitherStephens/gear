# GEAR to HMIS Crosswalk (FY2026 HMIS Data Standards)

> GEAR was named HEAT until 2026-11-30. This document is pinned to a version released under the old name; the name in its text has been updated, and nothing else in it moved.

Status: r1, 2026-09-03. Pinned to GEAR v0.66.0, instrument 0.31.0-pilot.
r3, 2026-12-07: the one item added since (`safety_other_housing_resources`) is
mapped and the summary counts in section 6 are for instrument 0.43.0-pilot; see
the r3 note at the end. r4, 2026-12-07: 4.12 Dependent D is the same element as
`safety_other_housing_resources`, in HUD's own words; see the r4 note at the end.
**Read the r2 revision note at the end before using this document against
instrument 0.36.0-pilot or 0.37.0-pilot: three rows have moved, and two of them
will corrupt a pre-fill if the old text is followed. Sections 5.4 and 5.5 were added at
v0.76.0 and are current: what a pre-fill may and may not do to a session
(IR-49), and every 3.917 ceiling or range code with what a pre-fill passes for
each (IR-46).**
Written for an HMIS lead or HMIS system administrator who is asked to record a
GEAR result in HMIS, or to pre-fill GEAR from HMIS, and needs to know exactly
which data element and which value code each answer belongs to.

**Regenerate this document when the instrument version moves.** Every GEAR-side
statement below was checked against the shipped instrument definition and the
shipped determination logic at the version named above. An item that gains an
option, or a rule that changes what it reads, changes rows in these tables.

## What was verified, and how

| Source | Status |
|---|---|
| FY 2026 HMIS Data Dictionary, U.S. Department of Housing and Urban Development, released October 2025, aligned with the FY 2026 HMIS Data Standards, for reporting beginning October 1, 2025 | **Fetched and read.** Every HMIS field number, response label and numeric value code in this document was read directly from that publication |
| GEAR instrument items, options, help text, named answers and gating conditions | **Verified** against the shipped instrument definition at instrument 0.31.0-pilot: 24 core items and 13 module items across 8 modules, 37 items in total |
| GEAR determinations and the facts they carry | **Verified** against the shipped determination logic for chronic homelessness, HUD homeless category, housing support need, intervention discussion, case-worker flags and completeness, and against the published output definitions those determinations resolve to |

**Nothing in this document is marked UNVERIFIED.** The FY2026 Data Dictionary was
retrieved successfully, so no value code below is a guess. Where a mapping is
uncertain, the uncertainty is in the mapping itself and is stated in the fidelity
column, not in the code.

Two FY2026 changes are worth flagging to any HMIS lead reading this, because they
interact with what GEAR does and does not collect:

- **3.06 Gender is retired** in FY2026, and **4.21 Sex is a new data element**.
  The Data Dictionary states that data previously collected for 3.06 will not be
  mapped to 4.21. GEAR collects neither, and the retirement does not change that.
- **R3 Sexual Orientation is retired**, and **4.05 through 4.10 are retired for
  VA-funded programs**. GEAR collects none of these.

## How to read the tables

Mapping direction is always **GEAR answer to HMIS value**. A row tells you what to
write in HMIS when a person gave a particular GEAR answer. The reverse direction
(HMIS to GEAR, for pre-fill) is not symmetric and is not claimed here: several
HMIS elements carry distinctions GEAR never asked about, so an HMIS value can
pre-fill a GEAR item only where the fidelity column says EXACT or CLOSE.

| Fidelity | Meaning |
|---|---|
| **EXACT** | The two questions ask the same thing and the answer sets correspond one to one. Safe in both directions |
| **CLOSE** | The same construct, with a wording or scope difference that matters at the edges. Safe to write with a note; check before pre-filling |
| **LOSSY** | GEAR's answer does not determine a single HMIS value, or HMIS's answer does not determine a single GEAR value. Something has to be asked again |
| **NONE** | No HMIS data element asks this. The answer has no coded home and belongs in a locally defined field or a case note |
| **DO NOT MAP** | A mapping is technically available and would be wrong. The reason is stated in every case |

## The three absence codes, which are the same in both systems

This is the cleanest correspondence in the whole crosswalk and it applies to every
element below that carries the codes. GEAR records five answer states, of which
four are kinds of absence.

| GEAR answer state | HMIS value | Note |
|---|---|---|
| `declined` (the person chose not to answer) | **9** Client prefers not to answer | GEAR requires every item to permit this. A decline is never read as "no" and never lowers a support need band |
| `unknown` (the person did not know) | **8** Client doesn't know | A distinct fact from a decline, in both systems |
| `not_asked` (a gate did not open, or the session ended) | **99** Data not collected | |
| `not_applicable` (resolved, not a gap) | **99** Data not collected | GEAR treats this as a resolved state rather than missing information. HMIS has no code for it, so 99 is the honest write |
| `answered` | The mapped value | A "no" and a zero are answers, not absences, in both systems |

Two things in GEAR have **no HMIS code at all** and must not be flattened into 99:

- The **answers conflict** note that GEAR records on a chronic homelessness
  determination when the episode start date and the cumulative months answer
  disagree. GEAR records the conflict, prints both numbers, and proceeds on the
  lower figure. There is no HMIS field for "these two answers disagree."
- The two **named answers** described in the lossy section below ("I have never
  had a permanent place" and "I have never stayed in any of those places"). Both
  are real answers in GEAR, not missing ones, and neither has an HMIS value.

---

# 1. GEAR items to HMIS data elements

## 1.1 Safety items

| GEAR item | What it asks | HMIS element | Fidelity |
|---|---|---|---|
| `safety_danger_now` | Are you in danger right now, or is someone hurting or threatening you? | none | NONE |
| `safety_medical_now` | Do you have a medical emergency right now (care within minutes)? | none | NONE |
| `safety_fleeing_violence` | Is someone hurting you, scaring you, or making you do things you do not want to do? | **4.11 Domestic Violence**, Field 2 and Dependent B | LOSSY |
| `safety_leave_help` (module) | Do you want help leaving the unsafe situation? | none | NONE |
| `dv_provider_pref` (module) | Would you rather work with an advocate? | see below | DO NOT MAP |
| `safety_other_housing_resources` (module, added r3) | Could you get into another safe place to live, with your own money or with help from people you know? | see below | DO NOT MAP |

**`safety_fleeing_violence` value mapping.**

| GEAR answer | 4.11 Field 2 (Survivor of Domestic Violence) | 4.11 Dependent B (Are you currently fleeing?) |
|---|---|---|
| `yes` | **1** Yes | **1** Yes |
| `no` | **do not write 0** (see below) | not applicable |
| unknown | **8** Client doesn't know | **8** |
| declined | **9** Client prefers not to answer | **9** |
| not asked | **99** Data not collected | **99** |

Three cautions on this row, and they are the reason the fidelity is LOSSY.

1. **A GEAR "no" is not a 4.11 "No."** GEAR asks a present-tense, behavior-based
   question, deliberately, so that a person never has to identify themselves as a
   victim in order to be routed safely. 4.11 Field 2 asks whether the person is a
   survivor of domestic violence, which includes experiences that ended years ago.
   Someone can honestly answer "no" to GEAR's question and still be a survivor.
   Writing 0 would be the HMIS record asserting something the person was never
   asked. Write 99 unless 4.11 was asked separately.
2. **Dependent A, "When experience occurred," is not collected by GEAR.** Its
   values are 1 (within the past three months), 2 (three to six months ago), 3
   (six months to one year ago), 4 (one year ago or more), 8, 9, 99. GEAR's
   question is about now, which makes response 1 look defensible, but GEAR never
   establishes when the experience began. Leave Dependent A at 99 unless a worker
   asks.
3. **GEAR treats a missing answer as still fleeing** for the purpose of its own
   HUD Category 4 determination, and treats an explicit "not right now" on
   `safety_leave_help` as not fleeing. That asymmetry is a safety choice inside
   GEAR and has no bearing on what you write in 4.11.

**`dv_provider_pref` is DO NOT MAP.** It records whether the person would rather
work with an advocate, the main housing team, or both. No HMIS element asks it.
More importantly, if the person is served by a victim service provider, that
provider records in a comparable database rather than HMIS. A routing preference
written into a locally defined HMIS field is a disclosure with no protection
around it. GEAR already keeps this off the printed sheet the person carries. Keep
it out of HMIS as well.

**`safety_other_housing_resources` is DO NOT MAP** (r3, 2026-12-07: the item
arrived at instrument 0.32.0-pilot and this table did not have a row for it until
then). It is the third element of 24 CFR 578.3 "homeless" (4): whether the person
lacks the resources or support networks to obtain other permanent housing. GEAR
asks it only after a yes to `safety_fleeing_violence`, so any answer to it, a
decline included, tells a reader of the record that the person said they are
fleeing. 4.12 Dependent D asks the same element in the regulation's own words
("Does individual or family have resources or support networks to obtain other
permanent housing?"), but only on a contact record, only when 4.12 Field 2 is a
non-homeless situation, and only after a yes to leaving within 14 days (section
2.3). Read the other way, a Dependent D answer already on a record is element
(iii), and the HMIS study reads it (r4 note). Writing a GEAR answer out to it is
a different matter: for the same reason as `dv_provider_pref` and the Category 4
value in section 2.3, keep it out of HMIS.

## 1.2 Living situation, history and the chronic homelessness arithmetic

This is the densest part of the crosswalk and the part most likely to be got
wrong, so the element numbers first.

- **3.917A Prior Living Situation** applies to persons entering a project typed as
  Street Outreach (4), Emergency Shelter Entry Exit (0), Emergency Shelter
  Night-by-Night (1), or Safe Haven (8).
- **3.917B Prior Living Situation** applies to every other project type,
  **including project type 14, Coordinated Entry**. If GEAR is run inside a CE
  project, 3.917B is the sub-element in play, and 3.917B is the one that carries
  the institutional-stay dependency logic.
- The two sub-elements share Fields 3, 4 and 5 (the chronic homelessness fields),
  and the Data Dictionary requires the internal field numbers to be identical
  across them.

| GEAR item | HMIS element and field | Fidelity |
|---|---|---|
| `living_situation` (Where did you stay last night?) | **4.12 Current Living Situation** Field 2, and **3.917A/B** Field 1 Type of Residence | LOSSY |
| `housing_trajectory` (Where were you staying just before this time without housing began?) | do not map to 3.917 Field 1 | DO NOT MAP |
| `months_since_permanent_housing` | none | NONE |
| `episode_start` | **3.917** Field 3, approximate date this episode of homelessness started | LOSSY |
| `occasions_3yr` | **3.917** Field 4, number of times on the streets, in ES or SH in the past three years | LOSSY |
| `months_homeless_3yr` | **3.917** Field 5, total months homeless on the street, in ES or SH in the past three years | LOSSY |
| `inst_stay_length` (module) | **3.917B** Field 2A, did you stay less than 90 days? | CLOSE |
| `inst_prior_situation` (module) | **3.917B** Field 2C, on the night before did you stay on the streets, ES, or SH | CLOSE |
| `inst_discharge_soon` (module) | none | NONE |
| `imminent_housing_loss` (module) | **4.12** Dependent B, leaving current living situation within 14 days | CLOSE |

### `living_situation` value mapping

GEAR asks where the person stayed **last night**. 4.12 Current Living Situation
records the situation as of the date of contact, so GEAR's question is a closer fit
to 4.12 than to 3.917. 3.917 requires the situation **as of the Project Start
Date**, which for a person assessed before enrollment is not necessarily last
night. Use the same codes, but decide deliberately which element you are filling.

| GEAR option | GEAR label | HMIS code (Appendix A) | Fidelity |
|---|---|---|---|
| `unsheltered` | Outside, in a vehicle, or a place not meant for people to live in | **116** Place not meant for habitation | EXACT |
| `emergency_shelter` | An emergency shelter | **101** Emergency shelter, including hotel or motel paid for with emergency shelter voucher, Host Home shelter | CLOSE |
| `safe_haven` | A safe haven program | **118** Safe Haven | EXACT |
| `motel_paid` | A motel or hotel that a program or charity paid for | **101** or **314**, and GEAR cannot tell you which | LOSSY |
| `transitional_housing` | A transitional housing program | **302** Transitional housing for homeless persons (including homeless youth) | EXACT |
| `doubled_up` | Staying with family or friends | **335** (family member's room, apartment or house) or **336** (friend's), and GEAR cannot tell you which | LOSSY |
| `institution` | A hospital, jail, or treatment facility | one of **206**, **207**, **204**, **205**, **225**, **215**, and GEAR cannot tell you which | LOSSY |
| `own_housing` | My own housing | one of **410**, **435**, **421**, **411**, and GEAR cannot tell you which | LOSSY |
| `other` | Somewhere else | **17** Other is valid for **4.12 only**. Appendix A does not list 17 for 3.917 | LOSSY |
| unknown / declined / not asked | | **8** / **9** / **99** | EXACT |

Notes that matter for data quality:

- **Codes 312 and 313** ("Staying or living with family / friends, temporary
  tenure") are **Destination-only** in the FY2026 Appendix A. For 3.917 and 4.12
  the doubled-up pair is **335 and 336**. Do not reach for 312 or 313 here.
- **Code 17 Other has no 3.917 column** in Appendix A. If a person answered
  "somewhere else" in GEAR and you are filling 3.917, you must ask again. There is
  no legal code to write.
- **Code 37 Worker unable to determine** exists for 4.12 and not for 3.917. GEAR
  never produces it, because GEAR records the person's answer rather than a
  worker's conclusion.
- **Dependent A, Rental Subsidy Type**, fires on code 435 only. GEAR never reaches
  435 unambiguously, so that dependent is never GEAR-fillable.

### `episode_start` to 3.917 Field 3

GEAR collects an approximate **year and month** (the response type is an
approximate year-month, and the question asks about the time the person is in
now). 3.917 Field 3 is a **date field**. The mapping therefore requires choosing a
day, and GEAR does not choose one. Recommended practice: write the first of the
month and record in the local note that the day is a convention, not an answer.

Two further constraints, both verified in the shipped logic:

- GEAR does **not ask** `episode_start` of a person whose living situation is
  "staying with family or friends," "my own housing," or "a transitional housing
  program" **unless** they reported at least one occasion in the past three years.
  And even when the item is answered, GEAR sends **no date at all** into its own
  arithmetic for a person currently in their own housing, staying with others, or
  in transitional housing, because the period the date describes has ended and
  elapsed months since it started is not the length of anything. For those people,
  GEAR has no Field 3 value to give you.
- The named answer **"I have never stayed in any of those places"** has no HMIS
  representation. Field 3 is a bare date field with no don't-know code. Leave it
  empty and do not infer.

### `occasions_3yr` to 3.917 Field 4

GEAR collects an integer from 0 to 136. HMIS caps the answer at four.

| GEAR integer | 3.917 Field 4 code |
|---|---|
| 0 | **no code exists.** Field 4 counts times "including today," so its minimum meaningful value is one. A GEAR answer of 0 cannot be written |
| 1 | **1** One Time |
| 2 | **2** Two times |
| 3 | **3** Three times |
| 4 or more | **4** Four or more times |
| unknown / declined / not asked | **8** / **9** / **99** |

The collapse at four is one-way and permanent. A person who reported eleven
occasions in GEAR is indistinguishable in HMIS from one who reported four.

### `months_homeless_3yr` to 3.917 Field 5

GEAR collects an integer from 0 to 36. HMIS runs 101 to 113.

| GEAR integer | 3.917 Field 5 code |
|---|---|
| 0 | **no code exists.** The list starts at one month |
| 1 | **101** One month (this time is the first month) |
| 2 through 12 | **102** through **112**, that is, 100 plus the number |
| 13 through 36 | **113** More than 12 months |
| unknown / declined / not asked | **8** / **9** / **99** |

The collapse above twelve is the significant one. GEAR's own chronic homelessness
arithmetic reads the exact number (its recall tolerance band compares the episode
date against this figure, and its saturation case tests whether the figure is
itself twelve or more), and every distinction above twelve is lost on the way into
HMIS. If a GEAR result is later re-derived from the HMIS record, it will not
reproduce the original arithmetic.

### The institutional-stay module and 3.917B

This is the closest structural match in the whole crosswalk, and it also carries a
semantic trap.

| GEAR answer | 3.917B field | HMIS value |
|---|---|---|
| `inst_stay_length` = `under_90` (Less than 90 days) | Field 2A, did you stay less than 90 days? | **1** Yes |
| `inst_stay_length` = `ninety_plus` (90 days or more) | Field 2A | **0** No |
| `inst_prior_situation` = `yes` | Field 2C, on the night before did you stay on the streets, ES, or SH | **1** Yes |
| `inst_prior_situation` = `no` | Field 2C | **0** No |

The trap: **GEAR asks about the facility the person is in right now.** 3.917B asks
about the **prior** living situation as of project start. If the person is enrolled
while still in the facility, the facility is their current living situation (4.12),
and 3.917B Field 1 should carry whatever came before it. The 90-day arithmetic GEAR
performs and the 90-day dependency in 3.917B are the same rule from 24 CFR
578.3(2), applied at two different moments. Do not copy across without deciding
which moment the enrollment record is describing.

The lossy half: 3.917B Field 2A response 1 (Yes, less than 90 days) opens Field 2
response options **10** (one night or less), **11** (two to six nights), **2** (one
week or more but less than one month) and **3** (one month or more but less than 90
days). GEAR's single `under_90` option does not tell you which of the four. Also
note that 3.917A, used by Street Outreach, Emergency Shelter and Safe Haven
projects, has **no Field 2A at all**: the institutional 90-day dependency exists
only in 3.917B.

One small wording difference worth knowing: HMIS Field 2C names the streets, ES or
SH; GEAR's question says "staying outside or in an emergency shelter," with "a
place not meant for people to live in counts too," and does not name a safe haven
in the question text. A person who was in a safe haven immediately before entering
a facility may answer GEAR's question "no" and the HMIS question "yes."

### `housing_trajectory` is DO NOT MAP

GEAR asks where the person was staying **just before this time without housing
began**. 3.917 Field 1 asks the situation **immediately prior to project start**.
For anyone who has been homeless for more than one night, those are two different
places, and writing the first into the second corrupts the element that HUD's
chronic homelessness reporting reads.

GEAR's own logic is explicit about this: the item's stated purpose says its answer
is read by the institutional-exit support rule and by the discharge and tenancy
supports, and **never by the chronic homelessness arithmetic**. Its help text tells
the person that naming a shelter or the street here is never counted as time
without housing. Treat it as a case-planning fact. If a CoC wants it in HMIS, it
belongs in a locally defined 4.19 question and answer pair, not in 3.917.

For reference only, and not as an instruction to write these codes: the options
correspond loosely to Appendix A families as follows. `own_housing_eviction` to the
400 series, `doubled_up` to 335 or 336, `institutional_discharge` to the 200 series,
`motel_hotel` to 314, `shelter_or_transitional` to 101 or 302 (GEAR collapses two
situations HMIS keeps apart), `unsheltered` to 116, and `other` to nothing.

### `months_since_permanent_housing` has no HMIS home

GEAR asks roughly how many months since the person had a permanent place, and
offers the named answer "I have never had a permanent place." No FY2026 element
asks this. 3.917 Field 5 is a different quantity (months homeless in a three-year
window), and mapping one to the other would be arithmetic GEAR never performed. The
"never" answer is discussed in the lossy section below.

## 1.3 Household, age and veteran status

| GEAR item | HMIS element | Fidelity |
|---|---|---|
| `age_category` | **3.03 Date of Birth** | LOSSY |
| `household_adults` | **3.15 Relationship to Head of Household** (household composition) | LOSSY |
| `household_children` | **3.15** (household composition) | LOSSY |
| `children_elsewhere` | none | NONE |
| `military_service` (module) | **3.07 Veteran Status** | LOSSY |

### `age_category` to 3.03

GEAR collects a band, never a date, and offers eight bands: under 18, 18 to 24, 25
to 34, 35 to 44, 45 to 54, 55 to 59, 60 to 61, and 62 or older.

3.03 has two fields: Field 1 is the date of birth, and Field 2 is DOB Data Quality
with values 1 (Full DOB reported), 2 (Approximate or partial DOB reported), 8, 9 and
99. The Data Dictionary states that 8, 9 and 99 are **valid only in conjunction with
a null DOB**.

The only correct write is therefore **Field 1 null, Field 2 = 99 Data not
collected**. Response 2, "Approximate or partial DOB reported," is not available to
GEAR: a band is not a partial date, and choosing a representative year would be
manufacturing data. The band itself has no HMIS field.

If a CoC needs the band recorded, put it in a locally defined 4.19 question and
answer pair as text, and set 3.03 by asking the person separately.

### Household counts to 3.15

GEAR collects two integers: adults in the household right now (1 to 20), and
children under 18 who will live with the person once they have housing (0 to 15).
3.15 is a **per-person** element with values 1 (Self, Head of Household), 2 (Head of
Household's child), 3 (spouse or partner), 4 (other relation member) and 5 (other,
non-relation member), and there must be exactly one value of 1 per household.

GEAR collects no roster: no names, no relationships, and no ages for anyone but the
respondent. It therefore cannot produce a single 3.15 value. The counts are useful
for household sizing and for GEAR's own family-with-children flag, and they are not
a substitute for enrolling household members.

Note the difference in tense, which matters if anyone tries to reconcile the two:
GEAR's children count is **prospective** (children who will live with the person
once housed), while an HMIS household is the people actually enrolled together.

`children_elsewhere` (children under 18 not staying with the person) has no HMIS
element and should not acquire one locally. GEAR's own help text tells the person it
is asked only so help with family connection can be offered, is never required, and
never affects who gets housing first. A field in HMIS that records it invites
exactly the use the help text disclaims.

### `military_service` to 3.07

| GEAR answer | 3.07 Veteran Status |
|---|---|
| `yes` | **1** Yes, but **for the veteran, once the interview identifies who that is** |
| `no` | **0** No, defensible for every adult in the household because GEAR asked household-wide |
| unknown | **8** Client doesn't know |
| declined | **9** Client prefers not to answer |
| not asked | **99** Data not collected |

The lossiness is the household scope. GEAR asks "Have you, or anyone in your
household, ever been in the United States military?" 3.07 is collected about each
adult. A GEAR "yes" identifies a **veteran household**, not which member is the
veteran, so it may not be written to the head of household's 3.07 without asking.
GEAR's own veteran flag is a household flag for the same reason.

GEAR's help text ("Going to boot camp or basic training counts too") matches the
inclusive reading HUD applies, and is a small improvement in recall over a bare
"are you a veteran" prompt.

## 1.4 Disability

| GEAR item | HMIS element | Fidelity |
|---|---|---|
| `disabling_condition` (module) | **3.08 Disabling Condition** | CLOSE |
| nothing | **4.05 Physical Disability** | not collected |
| nothing | **4.06 Developmental Disability** | not collected |
| nothing | **4.07 Chronic Health Condition** | not collected |
| nothing | **4.08 HIV/AIDS** | not collected |
| nothing | **4.09 Mental Health Disorder** | not collected |
| nothing | **4.10 Substance Use Disorder** | not collected |

The value mapping for the one element GEAR does fill:

| GEAR answer | 3.08 Disabling Condition |
|---|---|
| `yes` | **1** Yes |
| `no` | **0** No |
| unknown | **8** Client doesn't know |
| declined | **9** Client prefers not to answer |
| not asked | **99** Data not collected |

**Why this is CLOSE rather than EXACT, and why it is nevertheless compatible.** GEAR
asks "Do you have a condition that is expected to be long-lasting and makes it
harder to live on your own? You do not need to say what it is." That wording tracks
the dependent question shared by 4.05, 4.07, 4.09 and 4.10 ("expected to be of
long-continued and indefinite duration and substantially impairs ability to live
independently") and the 24 CFR 578.3 disability definition. It does not ask which
condition, and it explicitly tells the person they need not say.

The FY2026 Data Dictionary makes this workable rather than a problem. Its system
logic for 3.08 states that an HMIS end user **must be able to set the value of this
data element to Yes independent of any other data element**, and that 3.08 may
either be entered independently or inferred from the four "ability to live
independently" dependents plus a Yes on 4.06 or 4.08. GEAR uses exactly the first
path. A GEAR "yes" is a legitimate, standards-compliant 3.08 = 1.

What is lost: nothing GEAR collects can populate any of the six specific elements,
and nothing should be inferred into them. See the lossy section for why that is a
design decision rather than a gap.

Separately, 3.08 is self-report in HMIS too. Documentation of disability for chronic
homelessness eligibility is a recordkeeping duty under 24 CFR 578.103(a)(4), which
GEAR surfaces in its documentation checklist and which no HMIS field discharges.

## 1.5 Income

| GEAR item | HMIS element | Fidelity |
|---|---|---|
| `income_any` | **4.02 Income and Sources**, Field 2 Income from Any Source | CLOSE |

The value mapping:

| GEAR answer | 4.02 Field 2 |
|---|---|
| `yes` | **1** Yes |
| `no` | **0** No |
| unknown | **8** Client doesn't know |
| declined | **9** Client prefers not to answer |
| not asked | **99** Data not collected |

4.02 Field 1 is the Information Date, which the GEAR assessment date supplies.

The caveat that makes this CLOSE and not EXACT: GEAR asks "Do you have any money
coming in each month?", which a person may answer yes to on the strength of money
that is not one of the fourteen HMIS income sources. Confirm before writing 1 if the
record will be used for an income report.

**GEAR collects none of Fields 3 through 16 and none of Dependents A through N**: no
earned income, unemployment insurance, SSI, SSDI, VA service-connected disability
compensation, VA non-service-connected disability pension, private disability
insurance, worker's compensation, TANF, general assistance, Social Security
retirement, pension from a former job, child support, alimony, and no monthly dollar
amounts. If Field 2 is 1, the entire "indicate all sources and dollar amounts"
branch is still to be collected. That is deliberate: GEAR excludes income and
employment from its housing support need determination entirely, following the HUD
coordinated entry equity work, because they are program-fit facts rather than
vulnerability and they carry differential-disclosure bias.

## 1.6 Health event history, function, and barriers

Every item in this group is **NONE**, and three of them are **DO NOT MAP**. The
reasons are the most important content in this section.

| GEAR item | HMIS element | Fidelity |
|---|---|---|
| `health_cold_injury` (ever needed care because you could not get warm) | none | NONE |
| `health_heat_injury` (ever needed care because you could not get out of the heat) | none | NONE |
| `health_overdose_year` | do not map to 4.10 Substance Use Disorder | DO NOT MAP |
| `health_suicide_attempt_year` | do not map to 4.09 Mental Health Disorder | DO NOT MAP |
| `crisis_contacts_12mo` (emergency room visits in 12 months) | none | NONE |
| `functional_support_need` (would you need regular help from another person to keep housing) | do not map to the 4.05 / 4.07 / 4.09 / 4.10 independent-living dependents | DO NOT MAP |
| `natural_support` (someone you could safely stay with tonight) | none | NONE |
| `housing_worked_before`, `housing_worked_factor`, `housing_worked_when` | none | NONE |
| `barrier_missing_id` | none | NONE |
| `barrier_active_eviction` (module) | none | NONE |
| `pets_any`, `pet_paperwork` (module) | none | NONE |
| `support_types_needed` (module) | none | NONE |

**Why the three DO NOT MAP rows are DO NOT MAP.**

- `health_overdose_year` asks about an **event** in the past year (an overdose, a
  Narcan administration, or a 911 attendance for drinking or drug use). 4.10 asks
  about a **disorder**, with values 1 (alcohol use disorder), 2 (drug use disorder)
  and 3 (both). One event does not establish a disorder, and writing one into the
  other is inferring a diagnosis. GEAR's stated non-goals forbid inferring
  diagnoses; more practically, this is the kind of inference that follows a person
  through a system for years.
- `health_suicide_attempt_year` asks about an event in the past year. 4.09 asks
  whether the person has a mental health disorder. Identical reasoning.
- `functional_support_need` asks a **prospective** question: given housing tomorrow,
  would regular help from another person be needed to keep it. The 4.05, 4.07, 4.09
  and 4.10 dependents ask whether **a named condition** is expected to be of
  long-continued and indefinite duration and substantially impairs the ability to
  live independently. GEAR never named a condition. A person who says yes may need
  help for reasons that are not a disability at all. Writing it into a disability
  dependent creates a disability record from a question about support.

None of the four health items appears on the participant's printed sheet, and all
four are marked high sensitivity in the instrument. If a CoC records them locally,
apply the same restraint.

`barrier_active_eviction` asks whether there is an eviction case against the person, or one a judge
has already ruled on (an old case that ended years ago does not count).
The nearest thing in FY2026 is a dependency inside the SSVF homelessness prevention
targeting screener, which asks about **prior** rental evictions in the past seven
years and is specific to that funder's screener. It is a different question and is
outside the scope of this crosswalk. Treat `barrier_active_eviction` as having no
counterpart.

---

# 2. GEAR determinations to HMIS

The single most important fact in this section: **none of GEAR's determinations has
an HMIS data element.** HMIS has no chronic homelessness field, no HUD category
field, no vulnerability field and no emergency field. Chronic homelessness status
and HUD homeless category are **derived** in HUD reporting from the underlying
elements (3.08 plus 3.917 Fields 1 through 5; and 3.917, 4.12 and 4.11
respectively).

The consequence is a clean rule for an HMIS lead:

> **Write GEAR's answers into the elements. Do not write GEAR's conclusions into the
> elements.** If a community wants the conclusions visible, they belong in the
> locally defined result fields of 4.19, as text, and never as a number.

## 2.1 Immediate Action

GEAR returns one of three values: `emergency_response_now`, `urgent_same_day`, or
`no_immediate_emergency_identified`, with a status of determined, provisional or
unable to determine.

| GEAR value | HMIS | Note |
|---|---|---|
| `emergency_response_now` | none | No element records an emergency. If a referral follows, record the referral as a 4.20 event |
| `urgent_same_day` | none for the determination. The underlying fact goes to **4.11** as in section 1.1 | This value is reached on a report of current violence, so the value itself discloses that. Treat it as sensitive |
| `no_immediate_emergency_identified` | none | This is the absence of a finding, not a finding. Nothing to record |

GEAR never treats a missing safety answer as "no": a missing answer degrades the
determination to provisional. There is no HMIS equivalent of that degradation.

## 2.2 Chronic homelessness

GEAR returns one of four values, plus the arithmetic it used, plus a documentation
checklist, plus any recorded answers conflict.

| GEAR value | What to write in HMIS |
|---|---|
| `meets_on_entered_information` | The underlying facts only: 3.08, and 3.917 Fields 1, 3, 4 and 5. HMIS derives chronic status from those |
| `likely_meets_documentation_incomplete` | The same. HMIS has no "likely" state, and flattening it to "meets" would overstate the record |
| `does_not_currently_appear_to_meet` | The same |
| `unable_to_determine` | The same, with the absence codes 8, 9 or 99 in whichever fields were missing |

The arithmetic GEAR shows on the record traces back to these HMIS fields:

| GEAR arithmetic field | HMIS source |
|---|---|
| `disablingCondition` | 3.08 Field 1 |
| `continuousMonthsFromEpisodeStart` | Derived from 3.917 Field 3, and lossy, see the year-month note |
| `occasions` | 3.917 Field 4, and lossy above four |
| `cumulativeMonths` | 3.917 Field 5, and lossy above twelve |
| `pathway` (continuous 12 months, episodic 4 in 3 years with 12 months, none, indeterminate) | none. Derived, not stored |
| `documentationChecklist` | none. This is a 24 CFR 578.103(a)(4) recordkeeping artifact, not HMIS data |
| `contradictions` (answers conflict) | none. No code exists |

Three GEAR determinations that an HMIS record cannot reproduce, and that an HMIS
lead should know about because they will look like discrepancies later:

- **Transitional housing.** GEAR holds that a person in transitional housing is
  Category 1 literally homeless (24 CFR 578.3 names transitional housing in the
  homeless definition) **and** that transitional housing time does not count toward
  chronic homelessness and ends an earlier street or shelter period (the chronic
  definition names only the street, a safe haven and an emergency shelter). Both
  statements are in GEAR's output at once, under separate rule references,
  deliberately. HMIS code 302 carries neither reading; the reporting logic supplies
  them.
- **The program-paid motel.** GEAR treats a motel or hotel paid for by a program or
  charity as shelter-equivalent for the chronic homelessness clock. HMIS splits that
  situation across 101 and 314 on a voucher question GEAR does not ask. See the
  lossy section.
- **The recall tolerance band.** When the episode date and the cumulative months
  answer disagree by three months or less, or when the date implies the 36-month
  ceiling and the person's own estimate is itself twelve months or more, GEAR
  records the conflict and proceeds on the lower of the two figures. Nothing is
  silently corrected and both numbers are shown. An HMIS record holds only the Field
  5 value, so a later re-derivation from HMIS will not see the conflict.

## 2.3 HUD homeless category

| GEAR value | What to write in HMIS |
|---|---|
| `category_1_literal` | The underlying facts: 3.917 Field 1 or 4.12 Field 2, code 116, 101, 118 or 302, or the institutional dependency in 3.917B |
| `possible_category_2_imminent` | **4.12 Dependent B = 1** (leaving within 14 days). See below |
| `category_4_safety` | **Do not record the category.** Record 4.11 as in section 1.1 and nothing more |
| `not_hud_homeless` | The underlying facts only |
| `unable_to_determine` | The absence codes in whichever fields were missing |

**Why `possible_category_2_imminent` is only "possible," and why that is exactly
right against 4.12.** 24 CFR 576.2 Category 2 requires three things: imminent loss
of the primary nighttime residence, no subsequent residence identified, and no
resources or support networks to obtain other permanent housing. GEAR asks only the
first (its `imminent_housing_loss` module item), which is why it returns "possible"
rather than "meets."

4.12 asks all four of the relevant follow-ups as Dependents C, D, E and F, and
**GEAR collects none of them**:

| 4.12 dependent | Question | GEAR |
|---|---|---|
| Dependent B | Going to have to leave current living situation within 14 days? | **Collected.** yes to 1, no to 0, unknown to 8, declined to 9, not asked to 99 |
| Dependent C | Has a subsequent residence been identified? | Not collected |
| Dependent D | Resources or support networks to obtain other permanent housing? | Not collected for 4.12. `safety_other_housing_resources` asks the same element, 24 CFR 578.3 "homeless" (4)(iii), on the safety path only, and writing it here is DO NOT MAP (section 1.1). Read into GEAR, a Dependent D answer on a record is element (iii) (r4 note) |
| Dependent E | Lease or ownership interest in a permanent housing unit in the last 60 days? | Not collected |
| Dependent F | Moved 2 or more times in the last 60 days? | Not collected |

Note that Dependents B through F fire only when 4.12 Field 2 is a non-homeless
situation, that is, codes 17, 37, and everything from 200 to 499 inclusive.

**Why `category_4_safety` must not be recorded as a category.** The value discloses
that the person is fleeing. GEAR marks it sensitive and keeps it off the printed
sheet the person carries, because the printed sheet is the only artifact GEAR
creates and therefore the only one that can be found by the person being fled. A
locally defined 4.19 result field carries none of the protection that 4.11 and a
comparable database carry. Write 4.11 as the standards intend and leave the
conclusion out of the record.

**4.12 Field 3, "Living situation verified by," is Coordinated Entry projects
only.** GEAR is self-report throughout and verifies nothing. Leave it to the worker.

## 2.4 Housing support need

GEAR returns one of five values: `lower`, `moderate`, `high`, `very_high`, or
`indeterminate`.

**HMIS element: none, and this is not a gap to be filled.** The band is not a score,
is not a rank, is not a queue position, and no numeric priority value exists
anywhere in GEAR. It is derived from named rules over event-history binaries and
exposure facts, not from an arithmetic total.

If a community records it, the only defensible location is 4.19 Field 6 and
Dependent B, as a named text result: result type "GEAR housing support need," result
"high." It must not be written into a numeric field, must not be converted to a
number, and must not be used as Field 7 Prioritization Status. See section 5.2.

The four items that can independently raise the band to high (a cold injury, a heat
injury, an overdose or overdose response in the past year, and a suicide attempt in
the past year) are all marked high sensitivity, and their reasoning statements are
marked sensitive and are never printed. If a community records the band, do not
record the reasoning that produced it.

## 2.5 Intervention discussion set

GEAR returns, for each project type in the local inventory, a disposition of
`discuss_first`, `consider` or `insufficient_information`, plus documented
suppressions for project types the local inventory does not contain.

**A GEAR disposition is not a referral.** 4.20 Coordinated Entry Event records
events that occurred. Record a 4.20 event when a referral is actually made, by a
person with the authority to make it, and never because GEAR listed a project type
for discussion.

When a referral does follow, this is the correspondence:

| GEAR project type | 4.20 Field 2 Event code, only if a referral is actually made |
|---|---|
| `psh` | **14** Referral to PSH project resource opening |
| `rrh` | **13** Referral to RRH project resource opening |
| `th` | **11** Referral to Transitional Housing bed/unit opening (**12** for a Joint TH-RRH project, unit or resource opening) |
| `emergency_shelter` | **10** Referral to Emergency Shelter bed opening |
| `safe_haven` | **10**. Safe Haven (project type 8) appears in the Dependent C project list under the Emergency Shelter bed opening referral |
| `prevention_diversion` | **1** Referral to Prevention Assistance project, or **2** Problem Solving / Diversion / Rapid Resolution intervention or service |
| `street_outreach` | **6** Referral to Street Outreach project or services |

Other FY2026 event codes a CE workflow may need, none of which GEAR produces: **3**
and **4** (referral to a scheduled Crisis Needs or Housing Needs Assessment), **5**
(post-placement or follow-up case management), **7** (housing navigation), **8** and
**9** (non-continuum services, ineligible or no availability), **15** (other
permanent housing project, unit or resource opening), **16** (emergency assistance,
flex fund or furniture assistance), and **18** (Housing Stability Voucher).

Dependent D on referral events 10 through 15 and 18 records the referral result: **1**
successful referral, client accepted; **2** unsuccessful, client rejected; **3**
unsuccessful, provider rejected. GEAR produces none of these. Dependent A (diversion
result, client housed or re-housed in a safe alternative) and Dependent B (aftercare
enrollment) likewise.

**Suppressed options have nothing to record.** When GEAR suppresses a project type
because the local inventory does not contain it, that is a fact about the
community's inventory. A project that does not exist cannot be referred to, so there
is no 4.20 event and no field to write.

## 2.6 Everything else GEAR produces

| GEAR output | HMIS |
|---|---|
| Soft supports (leans toward what a person might welcome, never an eligibility factor and never a condition of housing) | none. Case notes |
| Reassessment interval and stale-after date | none. 4.19 permits one or more assessments per enrollment and its collection point is "at occurrence," so the stale-after date is when the next 4.19 record would be created. The date itself has no field |
| Completeness (sufficient, some missing, insufficient) and the list of missing items | none as a value. The individual absences map to 8, 9 and 99 as in the table near the top |
| Reasoning trace (every conclusion resolved to a rule reference and its source items) | none. It is the audit artifact, not HMIS data |

## 2.7 Case-worker flags

GEAR derives fifteen flags from answered facts only. A missing answer never creates
or suppresses a flag. Safety is deliberately not a flag: it surfaces only through
Immediate Action, so it never sits casually on a printed card.

| GEAR flag | HMIS element it can be derived from | Note |
|---|---|---|
| `veteran` | 3.07 = 1 | Household-scoped in GEAR. See section 1.3 |
| `family_with_children` | 3.15 household composition | GEAR's count is prospective |
| `children_elsewhere` | none | |
| `minor` | 3.03 | GEAR reads the under-18 band. No rule anywhere in GEAR reads this flag; it is routing information for a worker |
| `youth_18_24` | 3.03 | |
| `older_adult` | 3.03 | GEAR's rule reads age 60 or older. The 62 split exists because communities fund against it, and no rule keys on 62 |
| `zero_income` | 4.02 Field 2 = 0 | |
| `unsheltered` | 3.917 Field 1 or 4.12 Field 2 = 116 | |
| `first_time_homeless` | 3.917 Field 4 = 1 | |
| `high_utilizer` | none | Four or more emergency room visits in 12 months. No HMIS element |
| `imminent_housing_loss` | 4.12 Dependent B = 1 | |
| `id_documents_missing` | none | |
| `active_eviction` | none | |
| `diversion_candidate` | none | |
| `pet_household` | none | |

## 2.8 The prioritization facts

GEAR carries a small, named set of facts that coordinated entry prioritization
policies commonly read. It is display-only, no field in it is ordered, weighted,
combined or scored, and no determination depends on it. It is the cleanest mapping
surface GEAR offers, so it is worth its own table.

| GEAR fact | HMIS source |
|---|---|
| `chronicHomelessness` | Derived from 3.08 and 3.917 Fields 1, 3, 4, 5. No element |
| `chronicDocumentationComplete` and its outstanding count | none. 24 CFR 578.103(a)(4) recordkeeping |
| `monthsHomelessPast3Years` | 3.917 Field 5, lossy above twelve |
| `episodesPast3Years` | 3.917 Field 4, lossy above four |
| `currentLivingSituation` | 3.917 Field 1 or 4.12 Field 2, Appendix A codes |
| `veteranHousehold` | 3.07, with the household caveat |
| `disablingCondition` | 3.08 |

Every one of these carries, when it is absent, **which kind of absent** it is (chose
not to answer, did not know, not asked), which maps to 9, 8 and 99 respectively.

---

# 3. The lossy mappings, listed

Each of these loses information in at least one direction. They are gathered here so
a community can decide once, in writing, how it will handle each.

**1. GEAR bands and counts against the 3.917 categories.**

- `occasions_3yr` accepts 0 to 136. 3.917 Field 4 tops out at "4 or more" and has no
  code for 0. Everything from four upward is one value in HMIS.
- `months_homeless_3yr` accepts 0 to 36. 3.917 Field 5 has no code for 0, gives a
  distinct code to each of one through twelve, and collapses everything from thirteen
  upward into "113 More than 12 months."
- Consequence: GEAR's chronic homelessness arithmetic is not reproducible from the
  HMIS record, because its recall tolerance band compares the exact figures.

**2. Transitional housing.** Code 302 is a single value. GEAR gives the same answer
two different meanings on purpose: Category 1 literally homeless under the homeless
definition, and **not** qualifying time under the chronic homelessness definition,
which names only the street, a safe haven and an emergency shelter. Entering
transitional housing ends an earlier qualifying period rather than continuing it.
Nothing in the HMIS value carries that. The reporting logic supplies it, and a person
reading the raw record will not see it.

**3. Safe haven.** Code 118 maps cleanly and is one of the few EXACT rows. It is
listed here only because GEAR treats a safe haven as shelter-equivalent for the
chronic clock, which is correct under 24 CFR 578.3 and is worth confirming against
local reporting logic rather than assuming.

**4. The organization-paid motel.** GEAR's option reads "A motel or hotel that a
program or charity paid for," and GEAR treats it as shelter-equivalent, following the
homeless definition's inclusion of hotels and motels paid for by charitable
organizations. HMIS splits the same situation on a question GEAR does not ask:

- **101** covers a hotel or motel paid for **with an emergency shelter voucher**.
- **314** covers a hotel or motel paid for **without** an emergency shelter voucher.

A charity-paid motel with no voucher is 314 in HMIS and shelter-equivalent in GEAR.
**Do not auto-map this option.** Ask the voucher question at the point of HMIS entry.

**5. The 90-day institution rule against 3.917 length of stay.** Both systems
implement 24 CFR 578.3(2). GEAR asks one binary about the current facility stay (less
than 90 days, or 90 days or more) and one binary about the situation just before
entry. 3.917B asks the same two, as Field 2A and Field 2C, and then asks a finer
length-of-stay band (10, 11, 2 or 3) that GEAR does not collect. Two further
differences: GEAR asks about the facility the person is in **now** while 3.917 records
the situation as of project start, and 3.917A (Street Outreach, Emergency Shelter,
Safe Haven) has no Field 2A at all.

**6. "I have never had a permanent place."** A named answer on
`months_since_permanent_housing`, and a real answer rather than a missing one: no GEAR
output lists the item as missing or counts the person as less complete for giving it.
Inside GEAR it satisfies the twelve-month-or-more test that opens the
disabling-condition question. **No HMIS element asks the question at all**, so there
is no field, no code, and nothing to lose it into. Record it as a locally defined text
answer if at all.

**7. "I have never stayed in any of those places."** A named answer on
`episode_start`, reachable because GEAR still asks the question of anyone in a
facility or in a situation the answers do not settle. Also a real answer, not a
missing one. 3.917 Field 3 is a bare date field with **no** don't-know code and **no**
never option, so there is no legal write. Leave Field 3 empty, and do not substitute
8, 9 or 99, which are not valid for a date field in that element.

**8. Age bands against 3.03 Date of Birth.** Eight bands, no date. The only correct
write is a null date with Field 2 = 99. Response 2, "approximate or partial DOB
reported," is not available, because a band is not a partial date.

**9. Disabling condition yes or no against the six disability elements.** GEAR asks
3.08's question and nothing else, and tells the person they need not say what the
condition is. That is a necessity-test decision and a privacy decision: no GEAR
determination reads which condition, and CPD-17-01 prohibits screening on the extent
of disability-related supports needed. The FY2026 standards explicitly permit setting
3.08 to Yes independently, so nothing is broken. What is lost is 4.05 through 4.10 in
their entirety, and they must be collected separately by a project that needs them.

**10. Where you stayed last night against the situation at project start.** GEAR's
living-situation item asks about last night, which fits 4.12 Current Living
Situation. 3.917 requires the situation as of the Project Start Date. For a person
assessed before enrollment, or assessed on a different day, these are two different
answers and one field cannot serve both.

**11. Doubled up, institutions, and own housing.** Three GEAR options each cover
several HMIS codes: `doubled_up` covers 335 and 336; `institution` covers 206, 207,
204, 205, 225 and 215; `own_housing` covers 410, 435, 421 and 411. GEAR collapses
these deliberately, because no GEAR determination reads the distinction, and the finer
question costs a person time and privacy for nothing. The HMIS record needs the finer
answer, so ask it at entry.

**12. "Somewhere else."** Valid for 4.12 as code 17. **Appendix A does not list 17 for
3.917.** If the person answered "somewhere else" and you are filling 3.917, there is
no code and the question has to be asked again.

**13. Household counts against the household roster.** Two integers against a
per-person 3.15 element that requires exactly one head of household. GEAR collects no
roster and cannot produce a 3.15 value.

**14. Veteran status asked household-wide against a per-person element.** A GEAR
"yes" identifies a veteran household, not a veteran.

**15. The answers conflict.** GEAR can record that two answers about the same three
years disagree, print both, and proceed on the lower figure. HMIS has one field and no
way to say that it is contested.

---

# 4. What GEAR deliberately does not collect, and why

None of the following is an oversight, and none of it is on a roadmap to be added.
Each is excluded for a stated reason, and several are excluded by a test that fails
the build if they reappear.

| Not collected | HMIS element | Why |
|---|---|---|
| **Name** | 3.01 | The public beta is memory-only. GEAR creates no client record and transmits nothing. The printed sheet is the only artifact it produces, and it belongs to the person |
| **Social Security Number** | 3.02 | The same, and no GEAR determination reads it. It is the highest-harm identifier in a homelessness record, and there is no reason for an assessment instrument to hold one |
| **Date of birth** | 3.03 | Every age rule in GEAR reads a band (60 or older, 18 to 24, under 18). A date is more than any rule needs, and CPD-17-01 III.C directs that tools gather only necessary information |
| **Race and ethnicity** | 3.04 | Permanently excluded from items and from any scoring input, and enforced by a property test. GEAR cannot monitor its own disparities in any case: that monitoring belongs to the community's HMIS data, where the demographics actually live |
| **Gender** | 3.06, retired in FY2026 | Never collected. The retirement does not change GEAR's position |
| **Sex** | 4.21, new in FY2026 | Not collected, for the same reason as race and ethnicity: it is a protected characteristic, and no determination may read one |
| **Sexual orientation** | R3, retired in FY2026 | Never collected |
| **Specific diagnoses and the six disability elements** | 4.05 to 4.10 | GEAR asks 3.08's yes-or-no and tells the person they need not say what the condition is. It asks about events, never disorders, and inferring a diagnosis is a stated non-goal |
| **Income sources and dollar amounts** | 4.02 Fields 3 to 16 | GEAR asks only whether any money comes in each month. Income and employment are excluded from the housing support need determination entirely, following the HUD coordinated entry equity work: they are program-fit facts, not vulnerability, and they carry differential-disclosure bias |
| **CoC code** | 3.16 Enrollment CoC | GEAR is location-agnostic and runnable at any access point, so it never narrows coverage. The CoC code is a deployment fact, not something a person answers |
| **Project start, exit, destination, move-in date** | 3.10, 3.11, 3.12, 3.20 | GEAR is an assessment, not an enrollment. It has no project |
| **Relationship to head of household, per person** | 3.15 | GEAR collects counts, not a roster. See the lossy section |
| **Verification of living situation** | 4.12 Field 3 | GEAR is self-report throughout and verifies nothing. Verification is the worker's act |

One point that follows from all of the above and is worth saying plainly to an HMIS
lead: **a completed GEAR cannot be used to create a client record.** It contains no
name, no date of birth and no Social Security Number, so it cannot be matched or
de-duplicated. It is an assessment that a worker attaches to a client record that
already exists, or that a worker creates by asking the identity questions separately.

---

# 5. A 4.19 Coordinated Entry Assessment record shape for a GEAR result

This is a proposal, not a standard. A community adopting it should write it into its
own coordinated entry policies and its HMIS data entry guidance.

## 5.1 The fields, one at a time

**Field 1, Date of assessment.** The date the GEAR assessment was run. GEAR's
determinations are computed against an as-of date that is an input rather than a clock
read, so the two are the same date by construction.

**Field 2, Assessment location.** A local value from the list the HMIS administrator
maintains, or a text box if the HMIS does not support a managed list. **GEAR does not
supply this.** It is the access point, not anything a person answered.

**Field 3, Assessment Type: 1 Phone, 2 Virtual, 3 In person.** Set this from the actual
contact channel. **Do not derive it from how GEAR was administered.** GEAR records
three administration modes: self-administered, where the person answers for themselves;
assessor-administered, where a helper and the person answer together; and
proxy-administered, where a helper answers and the person is not present. Those
describe **who answered**, not the channel, and none of the three determines 1, 2 or 3.
An assessor-administered GEAR at an access point is 3. The same GEAR conducted over a
video meeting is 2. A self-administered GEAR that a person completed on their own
device is not a coordinated entry assessment conducted by the CoC at all, unless and
until a worker adopts it as one, which is a decision for the community's policy.

If the community wants the administration mode recorded, put it in Field 5 and
Dependent A as a question and answer pair. It is a real fact about the record and it
belongs somewhere.

**Field 4, Assessment Level: 1 Crisis Needs Assessment, 2 Housing Needs Assessment.**
GEAR produces both crisis routing and housing-planning outputs from one administration,
so neither value is automatically right.

Recommended default: **2, Housing Needs Assessment**, because GEAR's four
determinations are about housing pathways, documentation and support planning. Use **1,
Crisis Needs Assessment**, when GEAR was run at a crisis access point and the purpose of
the contact was the immediate-safety screen and a bed tonight.

A community that uses GEAR at both stages should create **two 4.19 records**, one at
each level. The FY2026 Data Dictionary explicitly contemplates this: it states that an
HMIS might have more than one type of assessment, crisis needs, housing needs, or
multiples of each. **The community's coordinated entry policy decides which level
applies. GEAR does not, and cannot, decide it.**

**Field 5 and Dependent A, the assessment questions and answers.** These are key-value
pairs, local determination, and this is where a GEAR administration maps almost
perfectly. The Data Dictionary's own worked example is "Where did you sleep last night"
paired with "On the streets," which is close to word-for-word one of GEAR's items. GEAR's
items are stable, versioned identifiers with fixed option values.

Recommended key format: the GEAR item identifier plus the instrument version, for
example `heat:living_situation@0.31.0-pilot`. Version-stamping the key is what makes the
record auditable when the instrument moves, because an item can gain an option between
versions and a bare item name would silently change meaning.

Recommended value: the raw option value (`unsheltered`), not the display label, for the
same reason. A label is a display decision and belongs to the screen, not the record.

Absences use the standard codes: 9 for a decline, 8 for a did-not-know, 99 for not
asked.

**A do-not-record list for Field 5.** GEAR marks eight items high sensitivity and keeps
several of them off the printed sheet entirely. A locally defined 4.19 question and
answer pair has none of the protections that 4.11 has, and no reporting logic will treat
it carefully. Recommend excluding from Field 5:

| Item | Why |
|---|---|
| `safety_danger_now` | Discloses current danger |
| `safety_medical_now` | Discloses a medical emergency |
| `safety_fleeing_violence` | Belongs in 4.11, which is the protected place for it |
| `safety_leave_help` | Discloses that the person is planning to leave |
| `dv_provider_pref` | Discloses a domestic violence routing preference. Already kept off the participant's printed sheet |
| `health_overdose_year` | Discloses substance use, and creates a de facto diagnosis record with no diagnosis behind it |
| `health_suicide_attempt_year` | The same, for a suicide attempt |
| `health_cold_injury`, `health_heat_injury` | High sensitivity, and each can independently raise the support need band, which makes the pair legible as a vulnerability score if both are stored |

**Field 6 and Dependent B, the assessment result types and results.** Also key-value
pairs, local determination. This is where GEAR's determinations belong, **as text, never
as a number**. The Data Dictionary's own example for these fields is a scoring one
("Total score" paired with "81"). GEAR's results are deliberately not that.

Recommended pairs:

| Result type | Result |
|---|---|
| `GEAR chronic homelessness` | One of: meets on entered information; likely meets, documentation incomplete; does not currently appear to meet; unable to determine |
| `GEAR chronic documentation outstanding` | The count of outstanding documentation items, which is the same number the documentation checklist shows |
| `GEAR HUD homeless category` | Category 1 literally homeless; possible Category 2 imminent; not a HUD homeless category; unable to determine. **Omit the Category 4 value entirely.** See section 2.3 |
| `GEAR housing support need` | lower, moderate, high, very high, or indeterminate |
| `GEAR completeness` | sufficient, some missing, or insufficient |
| `GEAR reassessment due` | The stale-after date |
| `GEAR instrument version` | The instrument version, for example 0.31.0-pilot |
| `GEAR rules versions` | The chronic homelessness rules version and the HUD category rules version, both of which GEAR stamps on every result |

Deliberately **not** recommended as results: the Immediate Action value, because its
urgent value discloses violence; the support need reasoning, because those statements
are marked sensitive and are never printed; and anything numeric derived from a band.

## 5.2 Field 7, Prioritization Status: GEAR must not set this

Field 7 has two values: **1** Placed on prioritization list, and **2** Not placed on
prioritization list. The Data Dictionary states that Fields 1 through 4 and Field 7 are
required for reporting purposes, so **the CoC must set it**. The point here is narrower
and firm: **GEAR must not be what sets it, and no GEAR output may be mapped to it.**

Three reasons, in increasing order of importance.

1. **GEAR has nothing to map.** No numeric priority value exists anywhere in GEAR.
   There is no score, no rank and no queue position, and no output that could be
   thresholded into a 1 or a 2 without someone inventing the threshold. Its stated
   non-goals include ranking participants numerically and automatically placing or
   denying a participant.
2. **Field 7 records what the CoC did, not what an instrument concluded.** "Placed on
   prioritization list" is a description of an action taken on a list the community
   owns. An assessment instrument does not take that action and cannot describe it.
3. **The community's written standards decide, and HUD requires that they do.**
   CPD-17-01 II.B.3 requires prioritization to follow documented, publicly available
   policies consistent with the CoC's written standards. Placement on the prioritization
   list is the application of those standards, by a person with the authority to apply
   them. A tool that wrote Field 7 would be substituting its own logic for adopted local
   policy, and would do so invisibly, inside a field that looks like a data element
   rather than a decision.

This is the same boundary GEAR enforces everywhere else, stated in one line: **GEAR
assesses. The community decides.**

## 5.3 How a CoC records a GEAR result without a score

The sequence, in order, and it is not complicated:

1. **Run GEAR.** It produces four determinations, a documentation checklist, a
   reasoning trace and a completeness report. No number.
2. **Write the underlying facts into the standard elements**, using section 1 of this
   document: 3.917 or 4.12 depending on which moment the record describes, plus 3.08,
   3.07, 4.02 Field 2, and 4.11 where it applies. These are the fields HUD reporting
   derives chronic status and homeless category from, and they are what makes the record
   useful to anyone outside the community.
3. **Create the 4.19 record.** Fields 1 through 4 as in section 5.1. Field 5 and
   Dependent A carry the questions and answers, minus the do-not-record list. Field 6 and
   Dependent B carry GEAR's determinations as named text results.
4. **Stop.** Leave Field 7 unset at this point.
5. **Apply the community's written standards.** A worker, or the community's documented
   prioritization policy, reads the facts (chronic homelessness status, months and
   episodes, current living situation, veteran household, disabling condition, and
   whatever else the local standards name) and decides whether this household is placed
   on the prioritization list.
6. **Set Field 7 as a separate, human, recorded act**, with a note of which written
   standard was applied. The Data Dictionary permits this explicitly: it states that data
   must be able to be added in multiple stages to complete a client record for a single
   assessment. Field 7 does not have to be set at the same moment as Fields 1 through 6.
7. **Record 4.20 events as they occur**, using the table in section 2.5, when actual
   referrals are made.

What this gets a community: a 4.19 record that is complete for HUD reporting, an audit
trail from every conclusion back to the answers that produced it, and a prioritization
decision that is visibly the community's own, taken by a person, against a written
standard, and separable from the assessment that informed it.

If a community's HMIS or its reporting requires a numeric score in Field 6, that number
has to come from the community's own written standards applied to these facts, and it
has to be labeled as the community's number. It is not a GEAR output and should not be
recorded as one.

---

# 5.4 Pre-fill: what a record may and may not do to a session (v0.76.0, IR-49)

GEAR's pre-fill mode confirms what a record already holds instead of asking for
it again. The reason to want that is real: a person in a housing crisis should
not have to recite their own history to the third worker in a week. The reason
to be careful about it was measured on 2026-09-07, in the HMIS retrospective study.

About 18,000 sessions in that study carried a report of currently fleeing violence. About 13,000 never reached the Category 4 test because Category 1 applied first, which
is correct. **About 5,000 reached it and returned `unable_to_determine` under
HC-R3a**, on elements (ii) "has no other residence" and (iii) "lacks the
resources or support networks to obtain other permanent housing". No FY2026 HMIS
element holds either one. The record had nothing to say and the session
inherited that nothing as though it were a finished answer: about 27 percent of every fleeing report in the study, on the one paragraph of the definition
written for survivors.

So two rules govern pre-fill, and neither is optional.

**1. Nothing pre-filled is silently trusted.** An answer that arrives from a
record is marked `source: "record"` on its `AnswerRecord`, and it appears on the
worker's check-your-answers screen as **"From the record. Confirm it or change
it before the results."**, with a Confirm control beside the Change control. It
does not count as the person's answer until somebody has seen it, and the
results wait for the last one to be confirmed. `source` is not `provenance`:
provenance says what kind of evidence stands behind an answer, source says how
it got into this session.

**2. An absence is never inherited on the elements a record does not hold at
project start.** Where a session carries a report of fleeing, `natural_support`
and `safety_other_housing_resources` are ASKED. (Element (iii) can arrive on a
4.12 contact record as Dependent D; then it is an answer from a record and goes
on the confirmation list like any other. Element (ii) has no HMIS element.) A record-sourced absence on either
is dropped back to unanswered by `runAssessment` itself, at the pipeline entry
and beside the pruning rule, so the guarantee belongs to the standard rather
than to whichever client remembered it. The payload names them in
`recordPrefill.mustAskRatherThanInherit`.

Both questions are optional and safe to skip. Each carries, in every voice and
in both languages, the sentence "This one can be skipped. Skipping is never
written down as a no.", and on those two screens the decline control reads
**"Skip this one"** rather than "I prefer not to answer": asking a survivor to
frame something they may not be able to say as a preference is the wrong word
for the right state. The state recorded is `declined`, which every engine has
always treated as an absence and never as a no. The Category 4 result is
sensitive, so it stays off every printed copy in both views and out of the
downloaded record unless the worker ticks the opt-in.

**What this deliberately does not do.** It does not map 4.12 Current Living
Situation Dependent C onto `natural_support`. Dependent C asks whether a
SUBSEQUENT RESIDENCE HAS BEEN IDENTIFIED; GEAR asks whether there is someone the
person could SAFELY STAY WITH TONIGHT. They are near neighbours and they are not
the same question, and this is the one element that decides whether a fleeing
report is recorded as Category 4 at all. Mapping one onto the other would put an
answer in the person's mouth on exactly the question where doing so is least
defensible. Recorded as non-recommendation NR-14; it stands, and the study reports it only as a labelled variant.

# 5.5 Ceiling and range codes in 3.917, and what a pre-fill does with each (v0.76.0, IR-46)

A code that names a RANGE is not a value, and passing one as a value is what
IR-46 fixed. Every such code in element 3.917 is enumerated here so a reader can
check the list rather than trust it. 

| Field | Code | What it means | What a pre-fill passes |
|---|---|---|---|
| 5, Months Homeless in the Past 3 Years | 101 to 112 | one month to twelve months | The point, code minus 100 |
| 5 | **113** | **more than 12 months** | **13, MARKED AS A LOWER BOUND.** The interval is 13 to 36 and its bottom is the only figure the record establishes. Every rule reads 13; the CH-R1 gate compares the range; every surface says "at least 13 months" |
| 5 | 8, 9, 99 | client does not know, client refused, not collected | An absence, in the matching kind. Not a range and not a value |
| 3, Times Homeless in the Past 3 Years | 1, 2, 3 | one, two, three times | The point |
| 3 | 4 | **four or more times**, a ceiling code | The point, 4, deliberately. Every rule that reads the occasion count reads "four or more", so no value above the floor can move a determination. Written down here rather than left for a reader to wonder about |
| 2, Length of Stay | 10, 11, 2, 3 | ranges; code 3 straddles two GEAR bands | The LOWER band, which is the same rule arriving a release earlier: an approximation that can open a pathway may only ever round down |
| 2 | 4, 5 | 90 days or more | A break under 24 CFR 578.3, with no credit |

# 6. Summary of coverage

| | Count |
|---|---|
| GEAR items in the instrument at 0.43.0-pilot (r3) | 38 (24 core, 14 across 9 modules) |
| Items with a CLOSE mapping to an FY2026 element | 5 |
| Items with a LOSSY mapping | 9 |
| Items with no HMIS counterpart | 18 |
| Items marked DO NOT MAP | 6 |
| GEAR determinations with a direct HMIS element | 0 |
| Distinct lossy mappings called out in section 3 | 15 |
| FY2026 elements or element groups GEAR deliberately does not collect | 13, listed in section 4 |

No GEAR **item** is EXACT end to end, because even the closest ones carry a wording or
scope difference. Four individual **option values** are EXACT: unsheltered to 116, safe
haven to 118, transitional housing to 302, and the three absence codes.

The shape of that table is the honest summary of the whole document. GEAR and HMIS
overlap in a small, well-defined region: living situation, the three chronic
homelessness history fields, disabling condition, veteran status, income yes-or-no, the
domestic violence element, and the institutional dependencies. Outside that region,
GEAR asks things HMIS does not ask, and HMIS records things GEAR deliberately never
asks. The overlap is enough to enroll from and to report from. It is not enough to
reconstruct a GEAR result from an HMIS record, and this document does not claim
otherwise.

---

## Revision notes

**r1, 2026-09-03.** First publication. Value codes read from the FY 2026 HMIS Data
Dictionary (released October 2025). GEAR-side statements verified against instrument
0.31.0-pilot and the shipped determination logic at v0.66.0.

**r2 note, 2026-09-07.** Not a regeneration. Three corrections, all found by
running GEAR over real HUD HMIS exports (about 300,000 head-of-household enrolments). The body of this document is otherwise
unchanged and still describes instrument 0.31.0-pilot.

1. **`inst_stay_length` is no longer a two-way question.** At instrument
   0.32.0-pilot it became four bands, and at 0.35.0-pilot it still has them:
   `under_1_month`, `one_to_two_months`, `two_to_90_days`, `ninety_plus`. The
   section 1.2 table that shows `under_90` against 3.917B Field 2A is stale.
   The current correspondence, in both directions:

   | 3.917 Field 2 (Length of Stay) | GEAR option | Months the chronic total may include |
   |---|---|---|
   | 10 one night or less | `under_1_month` | 0 |
   | 11 two to six nights | `under_1_month` | 0 |
   | 2 one week to under one month | `under_1_month` | 0 |
   | 3 one month to under 90 days | `one_to_two_months` **or** `two_to_90_days` | 1 or 2 |
   | 4 90 days to under one year | `ninety_plus` | none, the stay is a break |
   | 5 one year or longer | `ninety_plus` | none, the stay is a break |

   HMIS code 3 spans two GEAR bands and HMIS cannot tell you which. Reading
   HMIS into GEAR, take the lower band: an approximation that opens a pathway
   may only ever round down. Reading GEAR into HMIS, `one_to_two_months` and
   `two_to_90_days` both write code 3, and the distinction is lost.

2. **3.917 Field 5 code 113 and Field 4 code 4 are INTERVALS, not figures, and
   a pre-fill that passes their lower bounds will manufacture contradictions.**
   Code 113 means "more than 12 months", so the honest point value is 13 and the
   true value is anywhere in 13 to 36. GEAR's CH-R1 gate compares the months
   implied by the episode start date against the cumulative months answer, and a
   person whose date implies twenty months and whose Field 5 says 113 arrives at
   that gate as "20 against 13". That is not a disagreement, and GEAR reads it
   as one. Measured on real data: **about 17,000 of about 39,000 hard contradictions in the study involve code 113**, and reading the code as the interval it is would move about 16,000 determinations, every one of them out of "unable to
   determine". Field 4 code 4 ("four or more times") has the same shape, and
   costs nothing today only because every rule that reads it tests four or more.

   Until GEAR can carry a bounded answer, an HMIS lead pre-filling GEAR should
   know that a code 113 record will often produce "unable to determine" with a
   recorded answers conflict, and that the conflict is an artifact of the
   ceiling rather than something the person said.

3. **Two GEAR answers are unreachable from an HMIS record**, which matters when
   a pre-filled session looks complete: `occasions_3yr` = 0 (Field 4 counts
   times including today and has no code for zero) and `months_homeless_3yr` = 0
   (Field 5's list starts at one month).

### What 0.37.0-pilot changed, and why no row below moves (2026-09-10)

Nothing in this document is affected, and saying so is worth a paragraph
because the instrument version in the header moved again.

- **IR-55** split the safety follow-ups across two modules, `safety_leaving`
  and `safety_routing`, so that the question asking what a person wants to
  happen next is asked beside the disclosure. Every ITEM ID is unchanged, every
  gate condition is unchanged, and this document maps items and values, not ask
  order. There are 9 modules now instead of 8, holding the same 14 module
  items; the count of 8 in the verification table above describes 0.31.0-pilot
  and is left as written, because a pinned document that quietly updates one
  number is worse than one that is honestly out of date.
- **IR-58** changed one answer LABEL, `housing_worked_factor` option
  `support_person`, from "A person who supported me" to "A person who gave
  support". The stored value is still `support_person` and this item is on the
  do-not-map list: it has no HMIS element and never had one.
- **IR-56** added a `sensitive` flag to soft supports. Soft supports are not
  written to HMIS by any mapping in this document.

### r3 note, 2026-12-07: the item the tables missed

A claims check of the published page found the coverage line still reading
37 items, 13 across 8 modules, while the running instrument (0.43.0-pilot) has
38: 24 core and 14 across 9 modules. The extra item is
`safety_other_housing_resources`, added at 0.32.0-pilot for the third element of
the Category 4 definition, and no table here had a row for it, so the four
fidelity counts added up to 37. It now has a row in section 1.1 (DO NOT MAP, with
the reason), the 4.12 Dependent D row in section 2.3 says where the same idea is
asked, and section 6 counts 38 items and 6 DO NOT MAP. No other row moved. The
page generator (`tools/build-evidence-pages.mjs`) now counts the items from the
instrument file, prints the instrument version beside the count, fails the build
if the four fidelity counts do not add up to that count, and fails it if any
item has no row in section 1, so this cannot drift quietly again.

### r4 note, 2026-12-07: 4.12 Dependent D is element (iii) in HUD's own words

24 CFR 578.3 "homeless" (4)(iii) reads "Lacks the resources or support networks,
e.g., family, friends, and faith-based or other social networks, to obtain other
permanent housing." FY2026 Data Dictionary 4.12 Dependent D asks "Does individual
or family have resources or support networks to obtain other permanent
housing?" The same element in the same words, asked as "have" rather than
"lacks" and without the examples. The r3 note called it a similar question; it is
the same one. Two things limit it, and both are in the dictionary: it is on a
contact record (4.12 is collected at the time of contact, not at project start),
and it is asked only when Field 2 is a non-homeless situation and Dependent B
(leaving within 14 days) is yes.

What changed: the HMIS study now reads Dependent D into
`safety_other_housing_resources` in its base mapping, from the 4.12 record
nearest project start, within 30 days (pooled result on /study). Dependent C
still is not read into `natural_support` in the base mapping (NR-14 stands):
"Has a subsequent residence been identified?" is element (ii) of paragraph (2),
the imminent-loss category, and paragraph (4)(ii) asks something else, "Has no
other residence." No FY2026 element asks that.

What did not change: writing a GEAR answer to Dependent D stays DO NOT MAP
(section 1.1), and in GEAR itself a record's silence on either element is still
never inherited (section 5.4, rule 2).
