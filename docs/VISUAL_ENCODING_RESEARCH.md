# Visual encoding: what the evidence says, and what HEAT does about it

Written 2026-09-08 for v0.80.0, in answer to four owner requests made on the
same day:

> "can we add appropriate icons to the assessments? Any best practice on icons
> in assessments?"
> "can we colorize the categories of homelessness for better readability and
> information layering?"
> "Can we differentiate things like Yes No with more than just letters? icon
> for checkmark or 'x'? Color? I don't want to do this willy nilly, but best
> practice and readability."
> "I don't want to look at an assessment or category or info on the site and
> think, oh, they are both cyan, so they are equal."

This document exists so that the visual decisions in v0.80.0 can be checked by
somebody who did not make them. Every source below was fetched and read on
2026-09-08. Where only an abstract was retrievable, the entry says so. Where
the evidence is thin, the entry says that instead of dressing it up: a HUD TA
reviewer reading this should be able to tell, in every case, whether HEAT is
standing on evidence or on a design judgment we are willing to defend.

**Naming.** The separator in the citation lines is a middle dot, not an
em-dash, because HEAT has no em-dashes anywhere a person reads.

---

## 1. Icons beside response options in an assessment instrument

### What was found

- **Visual Context Effects in Web Surveys** · Couper, Conrad & Tourangeau,
  *Public Opinion Quarterly* 71(4):623-634.
  https://academic.oup.com/poq/article/71/4/623/1822456. Published 2007.
  Accessed 2026-09-08. **Abstract only (paywalled).** Replicated experiments
  put either a photo of a healthy woman exercising or a sick woman in a
  hospital bed beside a self-rated health item. Answers shifted in a contrast
  direction: people shown the fit woman rated their own health lower. A
  decorative image next to a question changes the answer.

- **Color, Labels, and Interpretive Heuristics for Response Scales** ·
  Tourangeau, Couper & Conrad, *Public Opinion Quarterly* 71(1):91-112.
  https://academic.oup.com/poq/article-abstract/71/1/91/1886357. Published
  2007. Accessed 2026-09-08. **Abstract only (paywalled).** Shading response
  options in one hue versus two moved answers toward the high end. Decisive
  detail: the colour effect disappeared when every scale point carried a
  verbal label.

- **Effects of Smiley Face Scales on Visual Processing of Satisfaction
  Questions in Web Surveys** · Stange, Barry, Smyth & Olson, *Social Science
  Computer Review* 36. Open-access author copy:
  https://digitalcommons.unl.edu/cgi/viewcontent.cgi?article=1348&context=sociologyfacpub
  Published online 2016-10-26. Accessed 2026-09-08. Full text read. Two
  eye-tracking experiments (n=59, n=103) added faces next to existing text
  labels. Fixation time on the question stem fell by about 0.5 s and on the
  option text by about 1.4 s, with roughly double the effect for low-literacy
  respondents. **Response distributions did not differ on any item.** The
  authors flag the open risk that faster reading may be shortcutting rather
  than comprehension.

- **Exploring Animated Faces Scales in Web Surveys** · Emde & Fuchs, *Survey
  Practice* 5(1).
  https://www.surveypractice.org/article/3077-exploring-animated-faces-scales-in-web-surveys-drawbacks-and-prospects
  Published 2012-01-31. Accessed 2026-09-08. Full text read. n=611. Face-only
  and animated-face designs produced distributions significantly different
  from a plain radio-button control (p<0.01 and p<0.05). **The
  face-plus-text-label design did not differ.** All face versions took about
  four seconds longer.

- **Let's put a smile on that scale** · Gummer, Vogel, Kunz & Rossmann,
  *International Journal of Market Research* 62(1):18-26.
  https://journals.sagepub.com/doi/10.1177/1470785319858598. Published online
  2019-06-21. Accessed 2026-09-08. **Abstract only (paywalled).** Three
  experiments found no convincing evidence that smiley scales altered response
  behaviour, but did find longer response times, read as added burden. The
  authors advise against smiley scales without a reason and a test.

- **Response biases in interviews of individuals with limited mental ability**
  · Heal & Sigelman, *Journal of Intellectual Disability Research*
  39(4):331-340. https://pubmed.ncbi.nlm.nih.gov/7579991/. Published August
  1995. Accessed 2026-09-08. **Abstract only (PubMed record).** Narrative
  review. Acquiescence is pronounced among people with intellectual
  disability and worsens when a lower-status respondent is questioned by a
  higher-status interviewer. It drops when yes/no items become either/or
  items, and **adding picture representations of each choice increased
  responding and reduced recency bias.** A 1995 narrative review, not an
  experiment.

### The line the evidence actually draws

Three independent studies converge, and they converge on a boundary rather
than on a verdict:

> When a glyph merely restates a text label that is still on the screen,
> response distributions do not move. When the glyph replaces or visually
> dominates the label, they do.

That is the whole finding. It is not "icons are safe" and it is not "icons are
dangerous". It is a condition, and it is testable against any design.

Two limits worth stating plainly. No located study tested icons beside
response options in a homelessness, HUD or coordinated-entry instrument, and
none is claimed. And every study above measured a satisfaction or health
rating, not a yes/no factual item about a person's own housing, which is what
HEAT asks.

### What HEAT adopts

- **Section and domain marks: yes.** Wayfinding marks on a heading are not
  attached to a response option at all and no study above implicates them.
- **Per-response-option icons on the non-binary items: no.** The six
  place-you-slept options, the intervention lists and the multi-select items
  keep text alone. Drawing a bed, a car and a tent beside three options is
  exactly the "picture that carries meaning of its own" the 2007 experiments
  moved answers with, and no evidence supports it for these items.
- **Yes / no items: a neutral shape pair, yes.** A check beside "Yes" and a
  short bar beside "No" restate a label that stays on the screen, which is the
  precise condition under which Stange, Emde & Fuchs and Gummer all found no
  distribution shift. Both glyphs are drawn in the same neutral ink at the
  same weight, so neither is the "right" answer visually.
- **No X, ever, beside a person's own answer.** See section 5.
- **Easy Read gets the same treatment and no more.** The brief this work came
  from anticipated that the research would back richer pictorial support in
  the Easy Read layer. It does not, and saying so is the point of this
  document: see section 2.

**The residual risk we are accepting, named.** A check mark carries a faint
"correct" connotation that a bar does not, and no study we found isolates that
specific asymmetry on a factual yes/no item. It is recorded here as a live risk rather than assumed away, and it is a
question for the cognitive interviews, which are the only instrument that can
answer it.

---

## 2. Easy Read and pictorial support for low literacy

### What was found

- **Information for all: European standards for making information easy to
  read and understand** · Inclusion Europe.
  https://www.inclusion-europe.eu/wp-content/uploads/2017/06/EN_Information_for_all.pdf
  No date printed in the PDF; hosting path indicates June 2017 upload,
  widely dated 2009-2010. Accessed 2026-09-08. Full text read. The canonical
  European Easy Read standard. Standards 34-39 (Images) say that because many
  people find text hard to read, images should be put next to it, permit
  photographs, drawings or symbols, require a consistent style throughout, and
  **require the same image to be used for the same concept**. Two other
  standards bear directly on this release: standard 10 advises avoiding
  colour-coded writing because some people cannot tell colours apart, and
  electronic standard 10 says a homepage should have **"big and clear buttons
  to change the size of the writing"**.

- **Accessible Information Standard: requirements (DAPB1605)** · NHS England.
  https://www.england.nhs.uk/long-read/accessible-information-standard-requirements-dapb1605/
  Updated 2025-06-30. Accessed 2026-09-08. Renumbered from DCB1605 in the June
  2025 revision. It is a **process** standard about identifying and meeting
  individual communication needs. It prescribes pictorial support nowhere.
  Cite it for the duty, never for the design.

- **Accessible communication formats** · GOV.UK Disability Unit.
  https://www.gov.uk/government/publications/inclusive-communication/accessible-communication-formats
  Published 2016-10-20, updated 2026-06-17. Accessed 2026-09-08. Easy Read
  "uses clear images to support the meaning of simple text", carries only the
  most important information, and should be developed in consultation with the
  audience.

- **Plain language guide: Design for understanding: Visuals** · Digital.gov,
  U.S. General Services Administration.
  https://digital.gov/guides/plain-language/design/visuals. Published
  2025-09-26. Accessed 2026-09-08. Note for anyone updating a citation:
  **plainlanguage.gov now redirects to digital.gov** and the original Federal
  Plain Language Guidelines are archived on GitHub only. The guidance is
  permissive rather than prescriptive: selective use of images can help
  understanding, with no evidence citation and no style rules.

- **Plain Writing Act of 2010** · Public Law 111-274, 124 Stat. 2861.
  https://www.govinfo.gov/content/pkg/PLAW-111publ274/html/PLAW-111publ274.htm
  Enacted 2010-10-13. Accessed 2026-09-08. Its statutory definition of plain
  writing is "clear, concise, well-organized" **writing** only. **It imposes
  no pictorial requirement and cannot be cited as authority for one.**

- **CDC Clear Communication Index** · Centers for Disease Control and
  Prevention. https://www.cdc.gov/ccindex/index.html and
  https://www.cdc.gov/ccindex/tool/page-4.html. Last reviewed 2025-05-29 and
  2019-08-07. Accessed 2026-09-08. Three of its twenty scored items concern
  visuals. Item 4 requires words and visuals to reinforce rather than
  contradict each other, and warns against overloading a visual.

- **The role of pictures in improving health communication** · Houts, Doak,
  Doak & Loscalzo, *Patient Education and Counseling* 61(2):173-190.
  https://doi.org/10.1016/j.pec.2005.05.004. Published May 2006. Accessed
  2026-09-08. **Abstract only.** The most-cited pro-picture source: pictures
  closely linked to text increase attention and recall, and low-literacy
  readers benefit most. Caveats a HUD reviewer will ask for: it is a
  **narrative** review with no stated search dates, inclusion criteria or
  quality appraisal, it is twenty years old, it does not address intellectual
  disability specifically, and it warns that emotional response to pictures
  decides whether adherence goes up **or down**.

- **Easy read and accessible information for people with intellectual
  disabilities: Is it worth it? A meta-narrative literature review** · Chinn &
  Homeyard, *Health Expectations* 20(6):1189-1200.
  https://pubmed.ncbi.nlm.nih.gov/27862757/. Published December 2017.
  Accessed 2026-09-08. Across 42 papers: limited evidence for impact, and
  individually tailored information is more likely to meet real needs than
  mass-produced Easy Read.

- **Easy Read Health Information for People With Intellectual Disabilities: A
  Systematic Review of the Evidence** · Wilson, Irvine, Alexander & Mengoni,
  *Journal of Applied Research in Intellectual Disabilities* 39(1):e70195.
  https://doi.org/10.1111/jar.70195. Published January 2026. Accessed
  2026-09-08. **Abstract only** (PMC full text behind a challenge). The most
  current and most rigorous review located: registered protocol, eight
  databases, 29 studies. People with intellectual disabilities **valued** Easy
  Read, but empirical evidence of effectiveness was limited, the base is
  underdeveloped and largely low-quality, and subjective application of the
  guidance produces highly variable quality.

- **Do images aid learning of Easy Read health information for people with
  intellectual disabilities? A cognitive load perspective** · Zhao, Weise &
  Lee, *Journal of Intellectual & Developmental Disability*, ahead of print.
  https://doi.org/10.3109/13668250.2026.2644310. Published 2026-04-02.
  Accessed 2026-09-08. **Abstract only.** The only located study testing the
  question head-on. Nine adults with intellectual disabilities read Easy Read
  health information with images versus text-only. **Including images did not
  produce significantly better learning scores**, though scores were
  substantially less variable with images, and participants said images were
  an important part of the reading experience. n=9: suggestive, not decisive.

### The defensible claim, and the one we refuse to make

Pictorial support is **required or expected by established public-sector
accessibility standards** and is **strongly preferred by the people it serves**.
Those two things are well evidenced.

That it **measurably improves comprehension** for people with intellectual
disability is **not** well evidenced. The strongest positive source is a
twenty-year-old narrative review that warns pictures can hurt as well as help;
the two systematic reviews found the evidence limited and low quality; the one
direct test found no significant benefit. Claiming a demonstrated
comprehension benefit would overstate the literature, and HEAT does not.

### What HEAT adopts

- HEAT's Easy Read layer stays a **wording** layer, which is what it has always
  been: shorter sentences, one idea per line, the same boundaries preserved and
  parity-checked. It does not gain a picture vocabulary in v0.80.0.
- The Inclusion Europe rule that **the same image always means the same thing**
  is adopted as a hard rule and was already HEAT's: the sprite is one set, one
  table, and check 13d fails the build if one determination is drawn as two
  shapes.
- The Inclusion Europe warning about **colour-coded writing** is why the
  categorical hues in section 4 are never applied to running text and never
  carry meaning alone.
- The Inclusion Europe electronic standard 10 (**"big and clear buttons to
  change the size of the writing"**) is the clearest published expectation
  supporting the text-size control in section 6.
- **What we are not doing, and why it is recorded rather than done:** a picture
  vocabulary for Easy Read is a real possibility and a real cost, and building
  one on this evidence base without testing it with the people it is for would
  be exactly the "subjective application producing highly variable quality"
  Wilson et al. describe. It is left undone, on purpose.

---

## 3. W3C WAI and WCAG 2.2

Every criterion below was read from the current W3C Understanding document.
Normative success-criterion text is cited as a requirement; Intent, Examples,
Techniques and the WAI Tutorials are explicitly informative and are cited as
guidance.

- **SC 1.1.1 Non-text Content (A)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html. Updated
  2026-08-10. All non-text content needs a text alternative serving the
  equivalent purpose. Content that is **pure decoration or not presented to
  users** must be implemented so assistive technology can ignore it.

- **SC 1.4.1 Use of Color (A)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html. Updated
  2025-09-16. "Color is not used as the only visual means of conveying
  information." Qualifier that matters here: where content relies on the user
  identifying a **particular** colour, an additional visual indicator is
  required **regardless of contrast**.

- **SC 1.4.4 Resize Text (AA)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html. Updated
  2026-07-12. Text can be resized to 200% without loss of content or
  functionality. The Understanding document is explicit that "the scaling of
  content is primarily a user agent responsibility", and Technique G142
  (relying on a zooming user agent) is **on its own sufficient**.

- **SC 1.4.10 Reflow (AA)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/reflow.html. Updated
  2026-08-10. No two-dimensional scrolling at a width equivalent to 320 CSS
  pixels. 320 CSS px equals a 1280 px viewport at 400% zoom.

- **SC 1.4.11 Non-text Contrast (AA)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html. Updated
  2026-06-15. 3:1 against adjacent colours for information required to
  identify components and states, and for parts of graphics required to
  understand content. A stand-alone icon is a graphical object; for a simple
  single-colour icon the whole image is the object. **This is the criterion a
  chevron and a categorical hue have to clear.**

- **SC 1.4.12 Text Spacing (AA)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html. Updated
  2025-10-01. No loss of content when the user sets line height to 1.5x and
  the three spacing metrics. Failure mode is clipped or overlapped text
  (F104). The author is not required to provide a mechanism.

- **SC 2.5.8 Target Size (Minimum) (AA, new in 2.2)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html.
  Updated 2026-05-11. 24 by 24 CSS pixels, with a spacing exception. The
  Intent section adds that meeting 24 px regardless of spacing is best
  practice.

- **SC 2.5.5 Target Size (Enhanced) (AAA)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html.
  Updated 2026-05-11. 44 by 44 CSS pixels. HEAT takes the AAA line on its own
  controls, which is why the disclosure rule in section 5 is 44 and not 24.

- **SC 4.1.2 Name, Role, Value (A)** ·
  https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html. Updated
  2026-07-12. The Intent section explicitly names **whether an accordion is
  expanded or collapsed** as a control state that must be programmatically
  determinable.

- **Decorative Images (WAI Images Tutorial)** ·
  https://www.w3.org/WAI/tutorials/images/decorative/. Updated 2019-07-27.
  Answers the redundant-icon question directly: an image adds no information
  when the information is already given by adjacent text, and should then
  carry a null alt so assistive technology ignores it, because text values add
  audible clutter. Its Example 2 is exactly the icon-beside-a-redundant-label
  case.

- **Images of Text (WAI Images Tutorial)** ·
  https://www.w3.org/WAI/tutorials/images/textual/. Updated 2017-04-12. Real
  text styled with CSS is preferred because it resizes without losing clarity.

- **Disclosure (Show/Hide) Pattern** · ARIA Authoring Practices Guide.
  https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/. No date on page.
  Accessed 2026-09-08. The control must have role `button`; it carries
  `aria-expanded`; `aria-controls` is **optional**; Enter and Space must both
  toggle. The pattern description states the visual convention: a
  right-pointing arrow or triangle when collapsed, turning downward when
  expanded.

### What HEAT adopts

Everything above, as written, with one deliberate exception recorded here so
it is not mistaken for an oversight. **HEAT's disclosures stay native
`<details>` and `<summary>` elements rather than becoming
`<button aria-expanded>` plus a div.** The APG requires role `button`, and a
`<summary>` is exposed as a button with an expanded state by every current
browser and screen reader combination; going the other way would give up the
one property HEAT cannot give up, which is that a print stylesheet force-opens
every drawer and keeps the "prints the full reasoning" promise without any
script running. A scripted disclosure that fails to open on a printer is a
broken promise on paper, where nobody can see it fail. Every other requirement
of the pattern is implemented: `aria-expanded` (native), a visible chevron that
rotates, an action-and-object label, a visible focus ring, and a 44 by 44 CSS
pixel target.

---

## 4. Categorical versus sequential colour, and colour-blind-safe palettes

### What was found

- **ColorBrewer 2.0, "Color scheme types"** · Cynthia Brewer, Mark Harrower and
  The Pennsylvania State University.
  https://colorbrewer2.org/learnmore/schemes_full.html. No date shown.
  Accessed 2026-09-08. Three scheme families matched to data type: sequential,
  diverging, and qualitative. Qualitative schemes "do not imply magnitude
  differences between legend classes" and rely on hue rather than lightness,
  and are stated to be best suited to nominal data. The live tool exposes a
  **colorblind safe** filter, meaning colour-blind safety is a filter over
  otherwise valid schemes rather than a separate family.

- **ColorBrewer.org: An online tool for selecting colour schemes for maps** ·
  Harrower & Brewer, *The Cartographic Journal* 40(1):27-37.
  https://doi.org/10.1179/000870403235002042. Published 2003-06-01. Accessed
  2026-09-08. **Bibliographic record and abstract only.** The peer-reviewed
  source for the tool: selection proceeds by number of classes, nature of the
  data, and end-use environment.

- **Color Universal Design (CUD)** · Masataka Okabe and Kei Ito, hosted by
  Jfly. https://jfly.uni-koeln.de/color/. Published 2002-11-20, modified
  2008. Accessed 2026-09-08. Three principles: choose schemes identifiable by
  all colour-vision types; **use shape, position, line type and pattern in
  addition to colour**; state colour names explicitly. "Do not convey
  information in color only." **Caveat recorded because it changed what this
  document could cite:** the barrier-free palette exists on that page only as
  a bitmap figure. No hex values for it appear in the page text, and none are
  quoted here. HEAT's existing colour-vision mode is described as Okabe-Ito
  derived and that description is accurate as intent; the specific values in
  `heat.css` are HEAT's, tuned for contrast, not transcribed from that page.

- **Data visualization: Color palettes** · IBM Carbon Design System.
  https://carbondesignsystem.com/data-visualization/color-palettes/. Last
  updated 2026-08-27. Accessed 2026-09-08. Categorical palettes are for
  discrete categories with no inherent correlation and must be applied in the
  published order, because the sequence is curated to maximise contrast
  between neighbours. It reserves red, orange, yellow and green for the
  **alert** palette, which is an independent argument for not spending those
  hues on nominal categories.

- **The misuse of colour in science communication** · Crameri, Shephard &
  Heron, *Nature Communications* 11:5444.
  https://doi.org/10.1038/s41467-020-19160-7. Published 2020-10-28. Accessed
  2026-09-08. Rainbow-like and red-green colour maps distort data and are
  unreadable to people with colour-vision deficiency; a non-uniform map such
  as jet introduces visual error exceeding 7% of total displayed variation.

- **Data visualisation: colours** · Analysis Function, UK Civil Service.
  https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-colours-in-charts/
  Published 2021-11-23, updated 2026-02-12. Accessed 2026-09-08. **The
  strongest single companion to WCAG here, because it is government guidance
  with published, testable hex values.** A section headed "Do not rely on
  colour alone" cites SC 1.4.1 directly and tells authors not to write "the
  green line" in surrounding prose. Its categorical palette is published with
  hex and a full contrast matrix: dark blue `#12436D`, turquoise `#28A197`,
  dark pink `#801650`, orange `#F46A25`, dark grey `#3D3D3D`, light purple
  `#A285D1`. Every colour is at least 3:1 against white, adjacent pairs are at
  least 3:1 against each other in the given order, all are checked against
  colour-blindness simulators, and all are **distinct in greyscale**. It
  recommends a **maximum of four categories** as best practice.

### What HEAT adopts

**The source palette is the UK Analysis Function categorical palette**, and it
was chosen over ColorBrewer and Carbon for one reason a reviewer can check:
it is the only one of the three that publishes hex values together with a
contrast matrix and a statement that the set is distinct in greyscale.

**Four hues, taken from that palette, mapped to the four HUD
homeless-definition categories in their regulatory paragraph order.** The
mapping rule is written down because an unwritten one drifts: paragraph (1)
takes the palette's first colour, and so on. No hue is assigned by severity,
because the four categories are four legal routes and not four rungs.

**One published colour is deliberately not used.** The palette's fourth entry
is orange `#F46A25`. HEAT's status system already owns amber for "this record
needs a second look", and an orange category badge next to an amber
documentation flag would put a status meaning on a person's category, which is
the exact failure the never-rank contract exists to stop. The palette's sixth
entry, light purple `#A285D1`, is taken in its place. Substituting within one
published set keeps the greyscale-distinctness and colour-blind checks the
source performed, and the substitution and its reason are written into
`docs/DESIGN_SYSTEM.md` so the next round does not "restore" the orange.

**Lightness is tuned per theme, hue is not.** `#12436D` is a dark blue that
reads on white and disappears on `#0f1419`. Every categorical token therefore
has a light value and a dark value at the same hue, and every one is measured
by `tools/contrast-check.mjs` at 4.5:1 as ink and 3:1 as a glyph in all four
palettes.

**Seven intervention types are NOT hue-coded, and this is the recommendation
being followed rather than ignored.** The owner's request named categories and
intervention types together. Four is the published maximum for a categorical
palette, distinctness degrades past it, and seven colour-blind-safe hues that
also avoid the four status families HEAT already owns do not exist. The seven
intervention types get the other categorical channel instead: **one shape
each**, in the sprite, in the icon table, with the full name always beside it.
Okabe & Ito's second principle is precisely this, that shape is a categorical
channel alongside colour.

**Ordinal things get no hue at all.** The four support-planning bands and
anything that reads as rank or priority stay uniform cyan. That is HEAT's
anti-ranking promise, it predates this document, and the colour contract in
`docs/DESIGN_SYSTEM.md` now states it as a rule a machine checks rather than
as a habit.

---

## 5. Disclosure affordance

### What was found

- **Accordion Icons: Which Signifiers Work Best?** · Page Laubheimer and
  Raluca Budiu, Nielsen Norman Group.
  https://www.nngroup.com/articles/accordion-icons/. Published 2020-08-23.
  Accessed 2026-09-08. **The most directly on-point research located.**
  Quantitative first-click study, 136 participants, 11 mobile prototypes, five
  conditions: caret, plus, right-facing arrow, a nonsense foil, and no icon.
  For the **no-icon** and foil conditions there was a statistically
  significant expectation that tapping would navigate to a new page rather
  than expand content in place. The caret was significantly better than both.
  Scope caveat the authors state: mobile menus with right-aligned icons.

- **Flat UI Elements Attract Less Attention and Cause Uncertainty** · Kate
  Moran, Nielsen Norman Group.
  https://www.nngroup.com/articles/flat-ui-less-attention-cause-uncertainty/
  Published 2017-09-03. Accessed 2026-09-08. Between-subjects eyetracking, 71
  participants, 9 paired designs differing only in signifier strength. Weak
  signifiers produced 22% longer task times and 25% more fixations (p<0.05).
  In one pair, 9 of 24 participants stopped at a subheading and never looked
  at the actual link below it, believing the heading was the control.

- **Accordions on Desktop: When and How to Use** · Huei-Hsin Wang, Nielsen
  Norman Group. https://www.nngroup.com/articles/accordions-on-desktop/
  Published 2023-07-30. Accessed 2026-09-08. Expert guidance. Names the lack
  of a clear signifier as a chief pitfall, with the consequence that content
  goes unseen, and requires both heading and icon to be clickable.

- **Accordion (component)** · GOV.UK Design System.
  https://design-system.service.gov.uk/components/accordion/. No date shown.
  Accessed 2026-09-08. Warns that accordions hide content and that not all
  users notice them or understand how they work. Its research section flags an
  open gap: for people navigating by element lists it may still not be clear
  enough that section headings are buttons.

- **How we made the GOV.UK accordion component more accessible** · Yoong,
  Nagewadia, Allers & Jones, Inside GOV.UK blog.
  https://insidegovuk.blog.gov.uk/2021/10/29/how-we-made-the-gov-uk-accordion-component-more-accessible/
  Published 2021-10-29. Accessed 2026-09-08. GDS judged the old accordion to
  fail SC 1.3.1 because link-blue heading styling could be mistaken for links.
  The fix was removing the link styling, replacing "+" with an arrow icon
  **plus visible "Show" and "Hide" text**, and a chevron with hover and focus
  states. Honest caveat from the comment thread: it was not lab-tested.

- **Details (component)** · GOV.UK Design System.
  https://design-system.service.gov.uk/components/details/. No date shown.
  Accessed 2026-09-08. Cites research that some users avoid clicking because
  they think it will take them off the page, linking to five user research
  sessions reported at
  https://github.com/alphagov/govuk-design-system-backlog/issues/44#issuecomment-629122091
  (2020-05-15).

### The defensible claim, and the extrapolation

Chevron-less, unstyled headers are demonstrably weaker signifiers: they raise
search cost and they mislead people about whether content expands in place.
That is evidenced.

**No located study tests a bare numeric count as the disclosure trigger.** The
owner's report ("the area with like 3 option, 9 offers, etc., it's hard to tell
that those expand") describes exactly that case, and the inference from the
2020 no-icon condition to a bare count is an **extrapolation**, labelled here
as one. It happens to be an extrapolation from a study to a user report that
agrees with it, which is the strongest form the evidence can take here.

### What HEAT adopts

- One disclosure pattern site-wide. Native `<details>`, for the print reason in
  section 3.
- **An action-and-object label, always.** "Show the 3 options to discuss" and
  "Hide the 3 options to discuss", following GDS's Show/Hide fix, rather than
  a bare count chip. The words change with the state, so the label is never
  stale.
- **A visible chevron that rotates**, pointing right when collapsed and down
  when open, drawn at 3:1 or better (SC 1.4.11), on the title row.
- **44 by 44 CSS pixels** of target, taking the AAA line rather than the AA
  one, and the whole summary row is the target rather than the chevron alone.
- **A visible focus ring**, from the site-wide `:focus-visible` rule.
- The count is kept, because a count is genuinely useful, and it is moved
  **inside** the action label instead of standing in for it.

---

## 6. HUD guidance on the four categories, and on text size

### The four categories

- **24 CFR 578.3, definition of "Homeless"** · eCFR.
  https://www.ecfr.gov/current/title-24/subtitle-B/chapter-V/subchapter-C/part-578/subpart-A/section-578.3
  Source note 77 FR 45442, 2012-07-31; content current as of 2026-09-03.
  Accessed 2026-09-08. The definition is four numbered paragraphs, and **the
  regulation gives them no names, titles or headings**.

- **Defining "Homeless" (Final Rule)** · HUD, *Federal Register*, 76 FR 75994,
  Docket FR-5333-F-02.
  https://www.federalregister.gov/documents/2011/12/05/2011-30942/homeless-emergency-assistance-and-rapid-transition-to-housing-defining-homeless
  Published 2011-12-05. Accessed 2026-09-08. Established the four-part
  definition and its recordkeeping requirements.

- **Criteria and Recordkeeping Requirements for Definition of Homelessness** ·
  HUD, on HUD Exchange.
  https://files.hudexchange.info/resources/documents/HomelessDefinition_RecordkeepingRequirementsandCriteria.pdf
  Published January 2012. Accessed 2026-09-08. **The origin of the "Category
  1/2/3/4" shorthand**, as a staff eligibility reference, not a client-facing
  explainer.

- **Four Categories in the Homeless Definition (CoC and ESG Virtual Binder)** ·
  HUD Exchange.
  https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-esg-homeless-eligibility/four-categories/
  Created 2021-06-16, last modified 2025-09-26. Accessed 2026-09-08. HUD's
  currently maintained naming, and therefore the safer citation for a 2026
  document: 1. Literally Homeless. 2. Imminent Risk of Homelessness. 3.
  Homeless Under Other Federal Statutes. 4. Fleeing/Attempting to Flee
  Domestic Violence.

- **Notice CPD-17-01** · HUD Office of Community Planning and Development.
  https://www.hud.gov/sites/documents/17-01cpdn.pdf. Issued 2017-01-23.
  Accessed 2026-09-08. Section II.B.5(c) requires effective communication with
  individuals with disabilities including appropriate auxiliary aids and
  information in accessible formats, naming **large type** among its examples.
  Section III.A, **explicitly recommendations rather than requirements**,
  asks for tools "easily understood by participants being assessed and
  referred" and for trauma-informed tools that minimise risk and harm.

- **Coordinated Entry Management and Data Guide** · HUD, on HUD Exchange.
  https://files.hudexchange.info/resources/documents/coordinated-entry-management-and-data-guide.pdf
  Created 2018-11-21. Accessed 2026-09-08. Asks whether the assessment process
  is "respectful of participant preferences, culturally appropriate, and
  trauma-informed".

**The negative finding, stated because it is load-bearing.** HUD publishes **no
guidance on how the four categories should be presented to a client.** The
word "category" does not appear anywhere in the eighteen pages of CPD-17-01,
nor anywhere in the Coordinated Entry Management and Data Guide, and the
regulation itself neither names nor orders the paragraphs beyond numbering
them. A negative can never be closed completely, and two formerly relevant HUD
Exchange guidebooks (Coordinated Entry Core Elements, and the Coordinated
Entry Self-Assessment) now return 404, so an archived copy would have to be
checked to make the search exhaustive.

**What that means for HEAT.** Colouring the four categories is HEAT's design
decision and cannot be attributed to HUD. The obligations HUD does impose and
that this release has to satisfy are category-agnostic: one standardised
assessment approach at every access point, effective communication and
accessible formats including large type, and safe and confidential handling
for people fleeing violence. The last of those is why nothing that reveals a
Category 4 disclosure prints, in any view, which `assurance/print-safety.mjs`
already measures on every build.

### Text size

- **SC 1.4.4 Resize Text** and **Technique G178, "Providing controls on the web
  page that allow users to incrementally change the size of all text on the
  page up to 200 percent"** ·
  https://www.w3.org/WAI/WCAG22/Techniques/general/G178. Updated 2025-09-24.
  Accessed 2026-09-08. G178 is a **sufficient** technique, and the page states
  that techniques are not required. Its rationale for a site-provided control
  is user familiarity, not compliance: many people with low vision do not use
  magnifying software and may not know their browser can do this, **naming
  older users and some users with cognitive disabilities**. It advises
  prominent positioning and gives a five-step test: viewport at 1024x768 or
  larger, increase to 200%, verify no clipping or overlap, verify reset.

- **CSS `font-size`** · MDN Web Docs.
  https://developer.mozilla.org/en-US/docs/Web/CSS/font-size. Last modified
  2026-08-11. Accessed 2026-09-08. Defining font sizes in `px` is not
  accessible because the user cannot change them in some browsers; values
  relative to the user's default maximise accessibility. `rem` resolves
  against the root element only, which is what stops `em` compounding.
  **This is the technical basis for the rule that a `px` root font-size
  silently overrides the user's own browser preference.**

- **Resize text** · Accessibility and inclusive design manual, UK Department
  for Education.
  https://accessibility.education.gov.uk/tools-testing/tools/resize-text. No
  date shown. Accessed 2026-09-08. Distinguishes text resize from page zoom,
  noting that not all browsers, devices or operating systems can zoom.
  Prescribes rem for `font-size` with unitless `line-height`, and notes that
  when text does not grow it is usually because pixel units were used. Its own
  test tool sets a 200% root font-size, which is exactly the mechanism a
  rem-based stylesheet has to survive.

- **User testing accessibility** · Government Digital Service, GOV.UK blog.
  https://gds.blog.gov.uk/2012/01/20/user-testing-accessibility/. Published
  2012-01-20; the relevant statements are dated comments from 2013 and 2014.
  Accessed 2026-09-08. GDS deliberately avoided font-resizing widgets on
  GOV.UK, reasoning that shipping one risks users never learning their browser
  already does it, that the browser shortcut also enlarges non-text content,
  and that a prominent widget adds cognitive load. **Citation caveat: this is
  a comment thread on an official blog, not published standards guidance, and
  it predates WCAG 2.1 and 2.2.**

- **Overlay Fact Sheet** · https://overlayfactsheet.com/en/. No date visible;
  signatories run through 2022. Accessed 2026-09-08. Argues that if a widget's
  features were genuinely necessary the user would need them on every site, so
  the widget is at best redundant. **Scoping caveat: it targets third-party
  JavaScript overlay products that inject a floating panel, not a first-party
  control built into a site's own design system. The redundancy argument
  applies to both; the code-repair and deceptive-marketing criticisms do not.**

### The honest answer to "should a site have its own text-size control"

**No standards body says either.** W3C neither requires it (G142, relying on a
zooming browser, is independently sufficient) nor discourages it (G178 is
sufficient too, and gives a user-familiarity rationale). The nearest thing to a
"should not" is practitioner and government practice, not a standard.

**HEAT builds one anyway, and the reason is the audience rather than the
criterion.** HEAT is used on a shared office computer, a library terminal, and
a phone handed across a desk, by somebody in a housing crisis who did not
choose the machine and may never have changed a browser setting. That is
G178's stated beneficiary almost word for word. Inclusion Europe's electronic
standard 10 asks for exactly this control in exactly this audience's own
standard. And CPD-17-01 II.B.5(c) names large type as an accessible format a
CoC has to be able to offer.

**What that obliges us to get right, from the same sources:**

- The control must change **all** text, which is why the pixel audit is part of
  the work and not a detail.
- The root font-size must be a **percentage**, not a pixel value, so the
  scale multiplies the user's own browser preference instead of replacing it
  (MDN).
- It must survive browser zoom rather than fight it, and it must still meet
  Reflow at 320 CSS pixels, which is now measured at every step rather than
  only at 100%.
- G178's five-step test procedure is implemented literally as an assurance
  check: every page, largest step, 320 and 390, fail on clipping or overlap.

---

## 7. Information layering: what earns a status pill, and what does not

Added 2026-09-08 for v0.81.0, after the owner looked at a screenshot of the
record card that v0.80.0's colour contract was supposed to have fixed:

> "the categorical work did not reach the surface the owner was complaining
> about ... Eight rows, one visual treatment."

The rows were a chronic-homelessness determination, a document count, the
number 14, the number 2, where somebody slept, a No and a Yes. Seven kinds of
thing, one pill, one dot. The v0.80.0 answer to "they are all cyan" had been a
categorical hue, and the hue landed inside a collapsed drawer, so on the
surface a reader meets first nothing had changed at all.

The question this section answers is therefore not "which colour" but "which
things are allowed to look important".

### What was found

- **Tag component** · GOV.UK Design System.
  https://design-system.service.gov.uk/components/tag/. Accessed 2026-09-08.
  Full text read. The component's stated purpose is one sentence: "Use the Tag
  component to show users the status of something." The guidance is
  restrictive in three ways HEAT can use directly. Tags are for a thing that
  can have more than one status and where the status is useful to the user.
  "Tags are only used to indicate a status." And on how many: "The more you
  add, the harder it is for users to remember them. So start with the smallest
  number of statuses you think might work." The page also carries the colour
  rule HEAT already holds: do not use colour alone, and keep one tag's colour
  consistent everywhere it appears (SC 1.4.1). One further finding is reported
  in its research section and it is about weight rather than colour: the
  component used to be white text on a dark fill, and multiple teams found
  users read those as buttons and tried to click them, so the fill was
  lightened and the text darkened. A heavier treatment reads as a stronger
  affordance whether or not one is intended.

- **Summary list component** · GOV.UK Design System.
  https://design-system.service.gov.uk/components/summary-list/. Accessed
  2026-09-08. Full text read. The counterpart component, and the reason the
  Tag page can afford to be restrictive: "Use a summary list to summarise
  information, for example, a user's responses at the end of a form", and
  "Use a summary list to show information as a list of key facts." A person's
  own answers are drawn as plain key and value rows. No tag, no colour, no
  border. The Check answers pattern is built on it.

- **Colour, Labels, and Interpretive Heuristics for Response Scales** ·
  Tourangeau, Couper & Conrad (section 1 above). Already read for the icon
  question, and it carries a second finding that belongs here: shading moved
  answers toward one end of a scale, and the effect DISAPPEARED once every
  point carried a verbal label. Emphasis that is not backed by a word is
  emphasis a reader interprets on their own.

### The line the evidence actually draws

Two components from one government design system, drawn from the same research
programme, split the same problem the same way HEAT has to:

> A STATUS gets a tag. A FACT the person gave gets a plain row.

That is a boundary a reviewer can check against any row on the page, and it is
sharper than "use hierarchy", which is advice nobody can fail. It also explains
the failure the owner saw without appealing to taste: HEAT was tagging facts.
Once a count and a yes wear the same pill as a determination, the pill has
stopped meaning anything, and the fix is to take it off six rows rather than to
put more colour on the seventh.

Two limits, stated. GOV.UK's guidance is design-system guidance backed by
service teams' research, not a controlled experiment, and the Tag page names
its research informally. And neither component was designed for a page that
mixes a tool's own determinations with a person's answers about their housing,
which is what a HEAT result is; the mapping onto that case is HEAT's judgment.

### What HEAT adopts

- **A pill is HEAT's own output, and nothing else.** A determination the tool
  reached, or a state of the record the tool is tracking. Six of them, listed
  in docs/DESIGN_SYSTEM.md section 4f.
- **A value the person gave is a plain row.** A count, a yes, a no, where they
  stayed last night. HEAT decided none of it; it was told. Drawn by
  `dataValue()`, one weight quieter than the pill beside it, no border and no
  dot, which is GOV.UK's summary list in HEAT's own type.
- **The smallest number of statuses that works**, per the Tag guidance. Four
  families and no more, each with its own SHAPE as well as its own hue, so
  removing colour leaves them distinguishable.
- **Weight is reserved for urgency, once.** The identified immediate action is
  the only filled pill on the page. The GOV.UK finding that a heavier tag
  reads as a stronger affordance is the reason it is used once and not four
  times, and it is also why the calm value is the quietest pill rather than a
  green all-clear (HEAT made that mistake in v0.55 and the changelog records
  it).
- **What is NOT adopted: a tag on a rank.** GOV.UK's own examples tag
  "Urgent" in red, which is a workflow status on a case. HEAT's
  support-planning bands are a rank over people, so they take no hue, no ramp,
  and no weight, and this document is not read as permission to give them one.

---

## What we adopt, and what we reject, in one table

| Decision | Adopted or rejected | On what basis |
|---|---|---|
| Section and domain marks in the assessment | Adopted | Not implicated by any response-effect study; wayfinding value is uncontested |
| Per-response-option icons on non-binary items | **Rejected** | Couper 2007 and Tourangeau 2007: an image beside a question moves answers. No evidence for these items |
| Neutral check / bar pair on yes and no | Adopted | Stange 2016, Emde & Fuchs 2012, Gummer 2020: no distribution shift when the glyph restates a label that stays present |
| A red X beside a person's own answer | **Rejected** | Not an evidence question. "Nothing you say can screen you out" is principle 6, and a red X says the opposite |
| A picture vocabulary for Easy Read | **Rejected for now** | Wilson 2026: evidence underdeveloped and low quality. Zhao 2026 (n=9): no significant comprehension benefit. Building one untested is the variable-quality failure that review describes |
| Categorical hues for the four HUD categories | Adopted | ColorBrewer and Carbon: nominal data takes a qualitative scheme. UK Analysis Function: published, contrast-tested, greyscale-distinct hex |
| The palette's orange | **Rejected, light purple substituted** | HEAT's amber status family already owns that hue, and a status meaning on a person's category is the never-rank failure |
| Categorical hues for the seven intervention types | **Rejected, one shape each instead** | UK Analysis Function recommends a maximum of four categories. Okabe & Ito: shape is a categorical channel |
| Categorical hues for the four support-planning bands | **Rejected** | They are ordinal. Colouring them draws a rank, which is principle 1 |
| Colour as a sole carrier, anywhere | **Rejected** | SC 1.4.1, and Inclusion Europe standard 10. Proved by a greyscale pass in the assurance gate |
| Chevron plus action-and-object label on every disclosure | Adopted | NN/g 2020 (n=136): a no-icon header is significantly read as navigation. GDS: Show/Hide text plus a chevron |
| Converting disclosures to a button with aria-expanded | **Rejected, native details kept** | The APG role requirement is met natively; print force-open is a promise a scripted disclosure cannot keep on paper |
| A site text-size control | Adopted | No standard requires or forbids it. G178's named beneficiaries, Inclusion Europe electronic standard 10, and CPD-17-01's large-type obligation are HEAT's exact audience |
| A pixel root font-size | **Rejected** | MDN: it overrides the user's own browser preference. The root is a percentage |
| A pill (status tag) on a determination or a record state | Adopted | GOV.UK Tag: "Use the Tag component to show users the status of something" |
| A pill on a value the person gave | **Rejected** | GOV.UK Summary list is the component for "a user's responses" and "a list of key facts": plain rows, no tag |
| A filled pill for the identified immediate action | Adopted, once | GOV.UK research: a heavier tag reads as a stronger affordance. Used on the one row where that is the intent |
| A pill, filled or coloured, on a support-planning band | **Rejected** | It is a rank over people. GOV.UK tags a case status, never a person's worth. Principle 1 |

---

## Sources that were looked for and not found

Named so their absence is not read as an oversight.

- Sutherland & Isherwood 2016 on the evidence for Easy Read: zero hits in
  Europe PMC, not retrieved. Wilson et al. 2026 is used instead.
- A Cochrane review on pictorial aids in health information: none located.
  This is a "not found", not a "found and rejected".
- Okabe & Ito palette hex values: present on the source page only inside a
  bitmap figure. Not extractable, and deliberately not guessed.
- HUD Exchange "Coordinated Entry Core Elements" and "Coordinated Entry
  Self-Assessment": both 404 as of 2026-09-08.
- Any HUD guidance on client-facing presentation of the four categories: does
  not exist, as far as an exhaustive text search of the controlling
  regulation, the controlling notice and HUD's implementation guide can show.

---

## Where the evidence is thin, in one place

A reviewer should be able to find this without reading the whole document.

| Claim HEAT relies on | Strength | The honest qualifier |
|---|---|---|
| A glyph restating a present label does not move answers | Moderate | Three converging studies, none on a factual yes/no item, none in a homelessness instrument |
| A check mark is non-valenced beside "Yes" | **Thin** | Nothing located isolates this. Left open for cognitive interviews |
| Pictorial support improves comprehension for low-literacy readers | **Thin** | Two systematic reviews find the base underdeveloped; the one direct test (n=9) found no significant benefit |
| Nominal data takes a qualitative colour scheme | Strong | Convergent across a peer-reviewed paper, a live tool, a design system and a Nature Communications Perspective |
| A chevron-less header is a weak disclosure signifier | Moderate to strong | Two controlled studies with statistics; the extension to a bare numeric count is an extrapolation and is labelled as one |
| WCAG success criteria as stated | Strong | Normative text, read from current W3C Understanding documents |
| HUD imposes no category-presentation rules | Strong | Exhaustive text search of the regulation, the notice and the guide; a negative can never be fully closed |
| A site text-size control is good practice | Moderate | Nobody requires it and nobody forbids it. HEAT's justification is its audience, and it is stated as a judgment |
| A status tag belongs on a status and not on a fact | Moderate | Two components of one government design system, backed by service teams' research rather than by a controlled experiment. Neither was designed for a page that mixes a tool's determinations with a person's answers; that mapping is HEAT's judgment |
