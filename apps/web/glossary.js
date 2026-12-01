/* GEAR tooltips. ONE system, and this file is all of it.
   ---------------------------------------------------------------------------
   Owner ruling, 2026-08-28: "modern like [the owner's news site] ... only one type ...
   They should be useful and enhance the experience." Before that ruling this
   site had two and a half mechanisms: the glossary popover below, three bare
   title= attributes, and the browser's own default rendering of them. A bare
   title= is the worst of the three and the reason the ruling exists: it takes
   about a second and a half to appear, it cannot be styled, it is silently
   truncated by some browsers, and on a touch screen it never appears at all,
   which is most of the people this product is for. All three were converted or
   removed (see "CONVERTED FROM title=" below), so there is now exactly one
   panel, one visual style, one dismissal model, and one keyboard contract.

   WHAT WAS TAKEN FROM THE OWNER'S NEWS SITE. Its tooltips are a [data-tooltip]
   attribute rendered as a ::after chip: hover or :focus-visible to show, a
   viewport-safety pass in JS that flips the anchor left or right when the
   trigger sits in the outer third of the screen, an explicit below placement
   for triggers under a clipping edge, a MutationObserver so newly inserted
   triggers get the same treatment, and a rule that suppresses a parent's
   tooltip while a nested one is hovered. What is adopted here: the same
   viewport-safe placement (done as a clamp with a caret that keeps pointing at
   the trigger, which is strictly better than a three-way anchor because it is
   continuous), the same hover-plus-focus opening on pointing devices, the same
   re-run on resize and on DOM change, the same one-at-a-time rule.

   What is deliberately NOT adopted: the CSS ::after implementation. It can
   only render attr() text, which is why that site needed a second mechanism
   (.weather-day-tip) the moment a tooltip had to contain a link, and GEAR's
   definitions carry a source link to the primary HUD or eCFR document. It is
   also hover-only, and hover does not exist on a phone. One real element,
   opened by tap as well as hover, is the version of that pattern that works
   for every reader here.

   THE CONTRACT, on every trigger:
     - click or tap toggles it, except on a trigger that has its OWN action
       (see isOwnAction) where the action wins and hover or focus shows the
       panel instead;
     - tapping or clicking anywhere else closes it;
     - Escape closes it and returns focus to the trigger;
     - keyboard focus opens it, pointer focus does not (a click would then
       immediately close what the focus had just opened);
     - hover opens it after a short delay on fine-pointer devices only;
     - exactly one panel is open at any time, never nested;
     - the panel never crosses a viewport edge and never covers its trigger;
     - it closes if its trigger scrolls out of sight, and follows it otherwise.

   CONVERTED FROM title=, 2026-08-28 (three sites, the whole set):
     1. index.html #heatCount, the footer counter's "bare totals only" note.
        Not interactive, so it became a tappable trigger with a dotted rule
        under it, the same affordance a glossary term has.
     2. app.ts, the quick-exit button. It keeps its own action (leaving the
        site is a safety control and a tap must never be spent on a tooltip),
        so the panel shows on hover and on keyboard focus. Its aria-label
        still carries the whole sentence for a screen reader, which is the
        route that was already working.
     3. app.ts, the four sample-persona switcher buttons. Same rule: the tap
        switches persona, and the persona's own banner says the same thing on
        the page a moment later.

   TERMS AND SOURCES. Terms with an authoritative public document carry a
   source link (owner flag, 2026-08-01): HUD, VA, Federal Register, eCFR,
   ed.gov, usa.gov primary pages only, each verified to resolve before
   shipping. A term with no verifiable primary source carries no link rather
   than a guessed one. Definitions are held to the tier-2 reading level
   (grade 12, no sentence over 28 words) by readability.test.ts, which reads
   this file.

   ANNOTATION. Dotted-underline terms are wrapped automatically in prose:
   exactly one per definition per container, never inside an existing term, a
   tooltip, a control or an h1. The assessment app calls annotate() itself and
   DOES NOT call it on a question screen: question wording must never be
   visually altered in the scored record, because a word that carries a dotted
   rule on one screen and not another is a different stimulus, and the whole
   point of an instrument is that everyone is asked the same thing. That
   exclusion is in app.ts setScreen() and is deliberate.
--------------------------------------------------------------------------- */
(function () {
  "use strict";

  var TERMS = {
    "access point": "The place where people connect with housing help. On pages written to the person we call it a housing help office.",
    "coordinated entry": { d: "Every community uses one process to assess people who are homeless. It connects them to housing help in a set order.", s: "https://www.hud.gov/sites/documents/17-01cpdn.pdf", n: "HUD Notice CPD-17-01 (PDF)" },
    "continuum of care": { d: "Continuum of Care. The local group that plans homeless services and housing money for an area.", s: "https://www.hudexchange.info/programs/coc/", n: "HUD Exchange: CoC Program" },
    "coc": { d: "Continuum of Care. The local group that plans homeless services and housing money for an area.", s: "https://www.hudexchange.info/programs/coc/", n: "HUD Exchange: CoC Program" },
    // Added 2026-08-28: the prioritization card is titled "Facts commonly used
    // by CE prioritization policies" and the two letters were the only thing
    // on that card a reader outside the field could not decode.
    "ce": { d: "Coordinated entry. One shared process a community uses to assess people and connect them to housing help.", s: "https://www.hud.gov/sites/documents/17-01cpdn.pdf", n: "HUD Notice CPD-17-01 (PDF)" },
    "hud": { d: "The U.S. Department of Housing and Urban Development, which funds and sets rules for most homeless assistance programs.", s: "https://www.hud.gov/", n: "hud.gov" },
    "permanent supportive housing": { d: "Long-term housing with ongoing support services attached, for people who need both. No time limit.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-program-components/permanent-housing/permanent-supportive-housing/", n: "HUD Exchange" },
    "psh": { d: "Permanent Supportive Housing: long-term housing with ongoing support services attached. No time limit.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-program-components/permanent-housing/permanent-supportive-housing/", n: "HUD Exchange" },
    "rapid re-housing": { d: "Rapid Re-Housing. Short-term help with rent, plus support, to move quickly into ordinary housing. It is time-limited.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-program-components/permanent-housing/rapid-re-housing/", n: "HUD Exchange" },
    "rrh": { d: "Rapid Re-Housing. Short-term help with rent, plus support, to move quickly into ordinary housing. It is time-limited.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-program-components/permanent-housing/rapid-re-housing/", n: "HUD Exchange" },
    "transitional housing": { d: "Transitional Housing. Housing from a program for a limited time, up to about 2 years, with services. It is a bridge to a permanent home.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-program-components/transitional-housing/", n: "HUD Exchange" },
    "th": { d: "Transitional Housing. Housing from a program for a limited time, up to about 2 years, with services. It is a bridge to a permanent home.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-program-components/transitional-housing/", n: "HUD Exchange" },
    "dv": "Domestic violence. DV programs give private help and safe housing choices to people who have lived it.",
    "80 fr 75791": { d: "Federal Register volume 80, page 75791. This is the 2015 final rule of HUD on chronic homelessness. It sets the break rules and the rules for a stay in a facility.", s: "https://www.federalregister.gov/documents/2015/12/04/2015-30473/homeless-emergency-assistance-and-rapid-transition-to-housing-defining-chronically-homeless", n: "Federal Register" },
    "emergency shelter": { d: "A safe place to sleep tonight, open to people in crisis. No long application.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/esg-program-components/emergency-shelter/", n: "HUD Exchange" },
    "safe haven": { d: "A small housing program with very few rules to get in. It is for people with serious mental illness who avoid shelters.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-program-components/safe-havens/", n: "HUD Exchange" },
    "chronic homelessness": { d: "A specific HUD category. It covers a person with a disability who has been homeless a long time. That means 12 months or more in a row. It also means 4 times or more in 3 years adding up to 12 months. It affects which programs give priority.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-esg-homeless-eligibility/definition-of-chronic-homelessness/", n: "HUD Exchange" },
    "chronically homeless": { d: "A specific HUD category. It covers a person with a disability who has been homeless a long time. That means 12 months or more in a row. It also means 4 times or more in 3 years adding up to 12 months. It affects which programs give priority.", s: "https://www.hudexchange.info/homelessness-assistance/coc-esg-virtual-binders/coc-esg-homeless-eligibility/definition-of-chronic-homelessness/", n: "HUD Exchange" },
    // Added 2026-08-28: printed on the worker card as a chip ("Category 1:
    // literally homeless") with nothing on the page saying what it covers.
    "literally homeless": { d: "HUD's Category 1. It covers people staying outside, in a shelter, or in a place not meant for sleeping.", s: "https://www.ecfr.gov/current/title-24/subtitle-B/chapter-V/subchapter-C/part-578/subpart-A/section-578.3", n: "eCFR: 24 CFR 578.3" },
    "hmis": { d: "Homeless Management Information System. The database a community uses to record homeless services. HUD requires it.", s: "https://www.hudexchange.info/programs/hmis/", n: "HUD Exchange: HMIS" },
    "mckinney-vento": { d: "The federal law behind most homeless programs. Its school part covers children who lack stable housing. They keep the right to stay enrolled and to get a ride, even when staying with family or friends.", s: "https://nche.ed.gov/legislation/mckinney-vento/", n: "NCHE (ed.gov)" },
    "diversion": "A problem-solving talk. It helps someone find a safe place right now, often with family or friends. The point is to avoid going into the shelter system.",
    // Added 2026-08-28: appears beside diversion on the worker card and on the
    // landing page, and the two are routinely read as the same thing.
    "prevention": "Help that keeps someone in the housing they already have, before they lose it.",
    "deterministic": "Same answers in, same result out, every time. No randomness, no hidden judgment, no AI.",
    "ssvf": { d: "Supportive Services for Veteran Families. A program paid for by the VA that helps veterans and their families get or keep housing.", s: "https://department.va.gov/homeless/supportive-services-for-veteran-families/", n: "VA" },
    "hud-vash": { d: "HUD-Veterans Affairs Supportive Housing. A voucher that pairs rent help from HUD with VA case management, for veterans.", s: "https://department.va.gov/homeless/hud-vash/", n: "VA" },
    "hchv": { d: "Health Care for Homeless Veterans. VA outreach and health care that links veterans who are homeless to services and housing.", s: "https://department.va.gov/homeless/hchv/", n: "VA" },
    "gpd": { d: "Grant and Per Diem: housing for a limited time, paid for by the VA, with services for veterans.", s: "https://department.va.gov/homeless/grant-per-diem/", n: "VA" },
    "vawa": { d: "Violence Against Women Act. Federal protections in housing for people who have lived through domestic violence, whatever their gender. A person's own statement is enough, and proof may not be demanded.", s: "https://www.hud.gov/program_offices/fair_housing_equal_opp/VAWA", n: "hud.gov" },
    // Added 2026-08-28: the confidence line under a Category 4 determination
    // reads "self-certification is sufficient by rule (VAWA)", which is the
    // single most consequential sentence on that card for a survivor.
    "self-certification": { d: "A person's own written statement, accepted as proof. HUD allows it where records do not exist, and requires it for safety-related cases.", s: "https://www.ecfr.gov/current/title-24/subtitle-B/chapter-V/subchapter-C/part-578/subpart-A/section-578.3", n: "eCFR: 24 CFR 578.3" },
    "victim service provider": "An agency that helps people who have lived through domestic violence, sexual assault, or trafficking. What you tell it is kept more private than most, and it is not in the shared data system.",
    "vsp": "Victim service provider. An agency that helps people who have lived through domestic violence, sexual assault, or trafficking. What it is told is kept more private than most, and it is not in the shared data system.",
    "snap": { d: "Supplemental Nutrition Assistance Program: monthly food benefits, often called food stamps.", s: "https://www.usa.gov/food-stamps", n: "usa.gov" },
    "cfr": { d: "Code of Federal Regulations. This is where the binding rules of HUD are printed. 24 CFR 578.3 sets out the homeless and chronically homeless categories.", s: "https://www.ecfr.gov/current/title-24/subtitle-B/chapter-V/subchapter-C/part-578/subpart-A/section-578.3", n: "eCFR: 24 CFR 578.3" },
    "soar": "SSI/SSDI Outreach, Access, and Recovery. It helps people apply for disability benefits while they have no home.",
    "case conference": "A meeting where workers from more than one agency look at the same cases. They agree on the next steps together.",
    "prioritization": { d: "Deciding who is offered a housing opening first, when more households are eligible than there are openings. GEAR never does this. It sets out facts, and the CoC's own written standards decide the order.", s: "https://www.hud.gov/sites/documents/17-01cpdn.pdf", n: "HUD Notice CPD-17-01 (PDF)" },
    "written standards": { d: "The rules a CoC writes down and publishes. They cover who is eligible, who is helped first, and how much help a program gives. They govern prioritization; a tool does not.", s: "https://www.ecfr.gov/current/title-24/subtitle-B/chapter-V/subchapter-C/part-578/subpart-B/section-578.7", n: "eCFR: 24 CFR 578.7" },
    // Added 2026-08-28: three worker-surface phrases with no plain-language
    // anchor anywhere on the site. Each one changes what a worker offers.
    "low-barrier": "A program that asks as little as possible before letting someone in. No rule about drinking or drug use, no treatment rule, no income rule.",
    "street outreach": "Workers who go to where people are staying, outside, to offer help and keep in touch over time.",
    "naloxone": "A medicine that reverses an opioid overdose. Narcan is one brand name. In most places it is free, and no prescription is needed.",
    "medical respite": "A place to rest and recover after a hospital stay, for someone who has nowhere safe to go.",
    "shadow pilot": "A new tool runs beside the current one. Cases are decided as usual and written down first, then results are compared.",
    "yhdp": { d: "Youth Homelessness Demonstration Program. Local systems paid for by HUD and built for people under 25, with their own access points.", s: "https://www.hud.gov/hud-partners/community-yhdp", n: "hud.gov: YHDP" },
    "211": "A free, confidential line that connects you to local help, including shelter, food, and housing services. Dial or text 211 in most of the country, any hour.",
    "by-name list": "A community's shared list of the people who are homeless there. It is kept up to date, and it tracks progress person by person.",
    // Assistance animals (practitioner flag 200, 2026-08-10, Elisa): people
    // routinely use "service animal" and "emotional support animal" as if they
    // were the same thing, then guess wrong about who can write the letter and
    // give up on a request they were entitled to make. Definitional only. No
    // entry here promises that a letter produces a housing outcome, because
    // the accommodation is one a provider must CONSIDER, not one it must grant.
    "service animal": { d: "A dog trained to do a task for a person with a disability. It might guide someone who cannot see, or warn before a seizure. The trained task is what makes it a service animal. No vest, paper or listing is needed. None of those make an animal a service animal on their own.", s: "https://www.ecfr.gov/current/title-28/chapter-I/part-36/subpart-A/section-36.104", n: "eCFR: 28 CFR 36.104" },
    "emotional support animal": { d: "An animal whose presence helps with a disability. It does not have to be trained, and it does not have to be a dog. That is the whole difference from a service animal. What counts is training for a task, not how much the animal matters to the person. The letter can be written by any licensed health worker who treats the person. That includes a doctor, nurse, therapist, counselor or social worker. It does not have to come from a specialist, and no paid online listing is needed. A housing provider has to weigh the request, which is not the same as having to say yes.", s: "https://www.hud.gov/program_offices/fair_housing_equal_opp/assistance_animals", n: "hud.gov: Assistance Animals" },
    "esa": { d: "Emotional support animal. An animal whose presence helps with a disability. No training is needed, unlike a service animal. The letter can come from any licensed health worker who treats the person.", s: "https://www.hud.gov/program_offices/fair_housing_equal_opp/assistance_animals", n: "hud.gov: Assistance Animals" },
    "assistance animal": { d: "The umbrella term for both service animals and emotional support animals in housing. An assistance animal is not a pet. Pet rules, pet deposits and pet fees do not apply to it the same way.", s: "https://www.hud.gov/program_offices/fair_housing_equal_opp/assistance_animals", n: "hud.gov: Assistance Animals" }
  };

  /* -------------------------------------------------------------------------
     SPANISH DEFINITIONS (IR-15).

     A PARALLEL table, keyed by the same English term, for the same reason the
     instrument's Spanish is a parallel file: the English definitions are what
     the tier-2 reading-level gate scores and what every page's glossary is
     built from, and a translator working inside TERMS is one keystroke from
     changing a key that the term matcher uses to find words in prose.

     Only the DEFINITION is translated. The term itself is the word printed on
     the page, so it is matched and displayed in whatever language that page is
     written in, and the source link stays where it points: HUD publishes in
     English and a Spanish gloss must not imply otherwise.

     WHAT IS TRANSLATED, AND WHY THAT SET. Part 2 of IR-15 translates every
     term that actually FIRES on a surface a person being assessed reads (the
     intro, the safety and diversion screens, the participant card and the
     answer labels those pages print), plus the acronym twin of each of those
     terms, so a reader who taps "PSH" and a reader who taps the spelled-out
     form get the same Spanish. The worker-only entries stay English in this
     phase, which is the same line the rest of the app draws and states on the
     governance page. Falls back per term, never blank.

     A definition is the sentence a reader tapped BECAUSE they could not read
     the one above it, so these are held to plain Spanish, and they are a DRAFT
     pending certified review exactly like the rest of the Spanish.
  ------------------------------------------------------------------------- */
  var TERMS_ES = {
    "access point": "El lugar donde las personas conectan con la ayuda para vivienda. En las páginas escritas para la persona lo llamamos oficina de ayuda con la vivienda.",
    "coordinated entry": "Cada comunidad usa un solo proceso para evaluar a las personas sin hogar. Ese proceso las conecta con la ayuda para vivienda en un orden constante.",
    "hud": "El Departamento de Vivienda y Desarrollo Urbano de Estados Unidos. Financia y pone las reglas de casi todos los programas de ayuda para personas sin hogar.",
    "permanent supportive housing": "Vivienda de largo plazo con servicios de apoyo incluidos, para quien necesita las dos cosas. No tiene límite de tiempo.",
    "psh": "Vivienda de apoyo permanente (permanent supportive housing): vivienda de largo plazo con servicios de apoyo incluidos. No tiene límite de tiempo.",
    "transitional housing": "Vivienda temporal de un programa (hasta unos 2 años) con servicios, como puente hacia una vivienda permanente.",
    "th": "Vivienda de transición (transitional housing): vivienda temporal de un programa, hasta unos 2 años, con servicios.",
    "emergency shelter": "Un lugar seguro para dormir esta noche, abierto a personas en crisis. No hay una solicitud larga.",
    "safe haven": "Un programa de vivienda pequeño y de pocos requisitos, para personas con una condición de salud mental seria que evitan los albergues.",
    "chronic homelessness": "Una categoría específica de HUD. Cubre a una persona con discapacidad que lleva mucho tiempo sin hogar: 12 meses seguidos o más, o 4 veces o más en 3 años que suman 12 meses o más. Afecta qué programas dan prioridad.",
    "chronically homeless": "Una categoría específica de HUD. Cubre a una persona con discapacidad que lleva mucho tiempo sin hogar: 12 meses seguidos o más, o 4 veces o más en 3 años que suman 12 meses o más. Afecta qué programas dan prioridad.",
    "mckinney-vento": "La ley federal detrás de casi todos los programas para personas sin hogar. Su parte de educación da a los menores sin vivienda estable el derecho a inscribirse en la escuela y a transporte, aunque estén con familiares o amigos.",
    "cfr": "Código de Reglamentos Federales: donde se publican las reglas obligatorias de HUD. El 24 CFR 578.3 define las categorías de sin hogar y de sin hogar crónico.",
    "211": "Una línea gratuita y confidencial que le conecta con ayuda local, como albergue, comida y servicios de vivienda. Marque o mande un mensaje al 211 en casi todo el país, a cualquier hora.",
    "service animal": "Un perro entrenado para hacer una tarea específica para una persona con discapacidad, como guiar a quien no ve, o avisar antes de una convulsión. La tarea entrenada es lo que lo hace un animal de servicio. No hace falta chaleco, certificado ni registro, y ninguna de esas cosas convierte a un animal en animal de servicio.",
    "emotional support animal": "Un animal cuya presencia ayuda con una discapacidad. No tiene que estar entrenado, y no tiene que ser un perro. Esa es toda la diferencia con un animal de servicio: el entrenamiento para una tarea, no cuánto le importa el animal a la persona. La carta la puede escribir cualquier profesional de salud con licencia que atienda a la persona. Eso incluye médicos, enfermeras practicantes, terapeutas, consejeros o trabajadores sociales. No tiene que venir de un especialista, y no hace falta ningún registro pagado en internet. Quien ofrece la vivienda tiene que considerar la solicitud, que no es lo mismo que tener que decir que sí.",
    "esa": "Animal de apoyo emocional (emotional support animal): un animal cuya presencia ayuda con una discapacidad. No hace falta entrenamiento, a diferencia de un animal de servicio, y la carta puede venir de cualquier profesional de salud con licencia que atienda a la persona.",
    "assistance animal": "El término general que cubre a los animales de servicio y a los de apoyo emocional en la vivienda. Un animal de asistencia no es una mascota, así que las reglas, los depósitos y las cuotas de mascotas no se le aplican igual."
  };

  /** True when this document is being read in Spanish. The assessment sets the
      document's lang; every other page is English in this phase. */
  function isSpanish() {
    return (document.documentElement.lang || "en").toLowerCase().indexOf("es") === 0;
  }

  /** The definition to show for a term, in the page's language, falling back
      to English one term at a time. */
  function definitionOf(key, entry) {
    var english = typeof entry === "string" ? entry : entry.d;
    if (!isSpanish()) return english;
    var es = TERMS_ES[key];
    return typeof es === "string" && es !== "" ? es : english;
  }

  /* -------------------------------------------------------------------------
     THE PANEL. One at a time, never nested, never off the edge.
  ------------------------------------------------------------------------- */
  var GUTTER = 12;        // closest the panel may come to a viewport edge
  var GAP = 9;            // trigger to panel
  var OPEN_DELAY = 120;   // hover dwell before opening, pointing devices only
  var CLOSE_DELAY = 180;  // grace period to travel from trigger into the panel
  var MAX_W = 340;

  var open = null;        // { trigger, tip, caret, byHover }
  var hoverTimer = null;
  var leaveTimer = null;
  var lastInputWasKey = false;
  /* Set only while closeTip() is moving focus back to the trigger after
     Escape. Without it the sequence is a loop: Escape closes the panel, the
     close returns focus to the trigger, the focus handler sees that the last
     input was a key and opens the panel again, and Escape appears to do
     nothing. Found 2026-08-28 by the responsive pass, which is the argument
     for having one. */
  var returningFocus = false;

  function canHover() {
    return !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  }

  function triggerFrom(node) {
    if (!node || !node.closest) return null;
    return node.closest(".gloss, [data-tip]");
  }

  /* A trigger that already does something when pressed. Its action wins: a tap
     on the quick-exit button must leave the site, not open a panel about the
     quick-exit button. These show on hover and on keyboard focus instead. */
  function isOwnAction(el) {
    if (el.classList.contains("gloss")) return false;
    return /^(a|button|input|select|textarea|summary|label)$/.test(el.tagName.toLowerCase());
  }

  function defOf(el) {
    return el.getAttribute("data-def") || el.getAttribute("data-tip") || "";
  }

  function clearTimers() {
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
    if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
  }

  function closeTip(returnFocus) {
    clearTimers();
    if (!open) return;
    var t = open.trigger;
    open.tip.remove();
    t.setAttribute("aria-expanded", "false");
    t.removeAttribute("aria-describedby");
    open = null;
    if (returnFocus && t.focus) {
      returningFocus = true;
      t.focus();
      returningFocus = false;
    }
  }

  /* Placement. Below the trigger when there is room, above when there is not,
     and pinned inside the gutters either way. The caret is positioned last, so
     it still points at the trigger after a clamp has moved the panel sideways;
     if the clamp moved the panel so far that the caret would leave the panel,
     or so far vertically that the panel no longer touches the trigger, the
     caret is hidden rather than left pointing at nothing. */
  function place() {
    if (!open) return;
    var tip = open.tip, caret = open.caret, t = open.trigger;
    var r = t.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) { closeTip(); return; }
    tip.style.maxWidth = Math.min(MAX_W, window.innerWidth - GUTTER * 2) + "px";
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var roomBelow = window.innerHeight - r.bottom - GAP - GUTTER;
    var roomAbove = r.top - GAP - GUTTER;
    var below = h <= roomBelow || roomBelow >= roomAbove;
    var wantTop = below ? r.bottom + GAP : r.top - GAP - h;
    var top = Math.max(GUTTER, Math.min(wantTop, window.innerHeight - h - GUTTER));
    var left = Math.max(GUTTER, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - GUTTER));
    tip.style.top = Math.round(top) + "px";
    tip.style.left = Math.round(left) + "px";
    tip.setAttribute("data-place", below ? "below" : "above");
    var cx = r.left + r.width / 2 - left;
    caret.style.left = Math.round(Math.max(16, Math.min(cx, w - 16))) + "px";
    caret.style.display = (Math.abs(top - wantTop) > 1 || cx < 10 || cx > w - 10) ? "none" : "";
  }

  function openTip(t, byHover) {
    closeTip();
    var def = defOf(t);
    if (!def) return;
    var tip = document.createElement("div");
    tip.className = "heattip";
    tip.id = "heattip";
    tip.setAttribute("role", "tooltip");
    var body = document.createElement("div");
    body.className = "heattip__d";
    body.textContent = def;
    tip.appendChild(body);
    var src = t.getAttribute("data-src");
    if (src) {
      var a = document.createElement("a");
      a.className = "heattip__src";
      a.href = src;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Source: " + (t.getAttribute("data-srcname") || src);
      /* It leaves the site and it opens a new tab. Both are worth a word to
         someone who cannot see the tab strip. In the accessible name rather
         than as a title, and appended so the visible text is still its
         prefix (WCAG 2.5.3 Label in Name). */
      var nt = document.createElement("span");
      nt.className = "vh";
      nt.textContent = " (opens in a new tab)";
      a.appendChild(nt);
      tip.appendChild(a);
    }
    var caret = document.createElement("span");
    caret.className = "heattip__caret";
    caret.setAttribute("aria-hidden", "true");
    tip.appendChild(caret);
    document.body.appendChild(tip);
    t.setAttribute("aria-expanded", "true");
    t.setAttribute("aria-describedby", "heattip");
    open = { trigger: t, tip: tip, caret: caret, byHover: !!byHover };
    place();
    // One frame late so the fade actually runs instead of being skipped.
    if (window.requestAnimationFrame) {
      requestAnimationFrame(function () { if (open && open.tip === tip) tip.classList.add("is-open"); });
    } else {
      tip.classList.add("is-open");
    }
  }

  /* -------------------------------------------------------------------------
     EVENTS. Delegated, so a panel works on copy that did not exist at load.
  ------------------------------------------------------------------------- */
  document.addEventListener("keydown", function (e) {
    lastInputWasKey = true;
    /* THE SOURCE LINK HAS TO BE REACHABLE (WCAG 2.1.1 Keyboard). The panel is
       appended to the end of <body> so it can be positioned anywhere, which
       put it last in the tab order, and any focus landing outside it closed
       it first. The link was therefore visible, announced as part of the
       description, and impossible to follow without a mouse. Tab from the
       trigger now steps into the panel, Shift+Tab steps back out, and tabbing
       forward off the link closes the panel and carries on from the trigger. */
    if (e.key === "Tab" && open) {
      var link = open.tip.querySelector("a");
      if (link) {
        var here = document.activeElement;
        if (!e.shiftKey && here === open.trigger) { e.preventDefault(); link.focus(); return; }
        if (e.shiftKey && here === link) { e.preventDefault(); closeTip(true); return; }
        if (!e.shiftKey && here === link) { closeTip(true); return; }
      }
    }
    if (e.key === "Escape" && open) {
      // Give focus back only if it was in the panel or on the trigger. A
      // hover-opened panel dismissed with Escape must not yank the caret out
      // of whatever the reader was actually typing in.
      var here = document.activeElement;
      closeTip(here === open.trigger || open.tip.contains(here));
    }
  }, true);
  document.addEventListener("pointerdown", function () { lastInputWasKey = false; }, true);

  document.addEventListener("click", function (e) {
    var t = triggerFrom(e.target);
    if (t && !isOwnAction(t)) {
      e.preventDefault();
      if (open && open.trigger === t) closeTip(); else openTip(t, false);
      return;
    }
    if (!(e.target.closest && e.target.closest(".heattip"))) closeTip();
  });

  document.addEventListener("focusin", function (e) {
    var t = triggerFrom(e.target);
    if (t) {
      // Only a KEYBOARD arrival opens on focus. A mouse press focuses first
      // and clicks second, and the click would close what the focus opened.
      if (lastInputWasKey && !returningFocus && (!open || open.trigger !== t)) openTip(t, false);
      return;
    }
    if (open && !(e.target.closest && e.target.closest(".heattip"))) closeTip();
  });

  document.addEventListener("pointerover", function (e) {
    if (e.pointerType === "touch" || !canHover()) return;
    if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }
    var t = triggerFrom(e.target);
    if (!t) return;
    if (open && open.trigger === t) return;
    if (hoverTimer) clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function () { openTip(t, true); }, OPEN_DELAY);
  });

  document.addEventListener("pointerout", function (e) {
    if (e.pointerType === "touch" || !canHover()) return;
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
    // A panel the reader OPENED stays open until they dismiss it. Only the
    // hover preview closes itself, and only after a grace period long enough
    // to reach the source link inside it.
    if (!open || !open.byHover) return;
    var to = e.relatedTarget;
    if (to && to.closest && (to.closest(".heattip") || triggerFrom(to) === open.trigger)) return;
    if (leaveTimer) clearTimeout(leaveTimer);
    leaveTimer = setTimeout(function () { closeTip(); }, CLOSE_DELAY);
  });

  window.addEventListener("scroll", place, { passive: true });
  window.addEventListener("resize", place);

  /* -------------------------------------------------------------------------
     TRIGGERS THAT ARE NOT GLOSSARY TERMS. Any element carrying data-tip joins
     the same system. A non-interactive one has to be reachable by keyboard,
     which an ordinary span is not, so it gets tabindex here rather than in
     every page that uses one.
  ------------------------------------------------------------------------- */
  function upgradeTipTargets(container) {
    var list = (container || document).querySelectorAll("[data-tip]");
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.getAttribute("data-tip-ready")) continue;
      /* An element with no text yet is not a trigger yet. The footer counter
         starts empty and is filled by prefs.js when the count returns, and an
         empty focusable span in the tab order is a stop on nothing. It is left
         un-upgraded and prefs.js calls back here once it has text, so a failed
         fetch leaves no trigger at all rather than an invisible one. */
      if (!isOwnAction(el) && !(el.textContent || "").trim()) continue;
      el.setAttribute("data-tip-ready", "1");
      el.setAttribute("aria-expanded", "false");
      if (!isOwnAction(el) && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
    }
  }

  var TERM_KEYS = Object.keys(TERMS).sort(function (a, b) { return b.length - a.length; });

  function annotate(container) {
    if (!container) return;
    var seen = {};
    var walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        /* Never inside an existing term, tooltip, control, or main headings.
           <summary> and <label> joined the list on 2026-09-02: both ARE
           controls, so a glossary button placed inside one is a control
           nested in a control (axe nested-interactive, WCAG 4.1.2), and
           clicking the term also toggled the drawer or the radio it sat in.
           This was the only nested-interactive finding on the site and it
           appeared on every drawer heading that happened to contain a term. */
        if (p.closest(".gloss, .heattip, [data-tip], button, a, h1, summary, label, input, textarea, .brandname")) return NodeFilter.FILTER_REJECT;
        // Never split a text node that is a direct child of a flex or grid
        // container: the wrap turns one text node into [text, button, text]
        // siblings and flex/grid swallows the whitespace between them
        // ("HUDhomeless definition"). Wrap such text in a plain span instead.
        var disp = getComputedStyle(p).display;
        if (disp.indexOf("flex") !== -1 || disp.indexOf("grid") !== -1) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var queue = [];
    while (walker.nextNode()) queue.push(walker.currentNode);
    while (queue.length > 0) {
      var node = queue.shift();
      var text = node.nodeValue;
      var lower = text.toLowerCase();
      for (var i = 0; i < TERM_KEYS.length; i++) {
        var key = TERM_KEYS[i];
        var entry = TERMS[key];
        var def = definitionOf(key, entry);
        /* First occurrence per container, per EXPLANATION. The identity of an
           explanation is its ENGLISH definition, never the sentence about to
           be shown, because the sentence is language-dependent and the shape
           of the page must not be.

           2026-09-17: it used to be the shown sentence, and that made the same
           page come out differently in the two languages. "transitional
           housing" and "th" carry byte-identical English definitions, so
           English wrapped the spelled-out term and skipped the acronym; their
           Spanish definitions are two different sentences, so Spanish wrapped
           both and a Spanish reader got a tappable two-character "TH" in a
           heading that the English reader did not have. Where the collision
           merely moved, an EARLIER occurrence got claimed in one language and
           a later one in the other. Terms that genuinely mean the same thing
           ("chronic homelessness" and "chronically homeless") still collapse
           to one, because their English definitions are identical, which is
           what this rule was always for. */
        var ident = typeof entry === "string" ? entry : entry.d;
        if (seen[ident]) continue;
        /* An abbreviation has to be WRITTEN as one to be one.
           "esa" is the glossary key for emotional support animal and it is
           also one of the commonest words in Spanish ("that"), so on the
           Spanish sample pages a reader tapped the word "that" in a sentence
           about a 21-year-old in a youth shelter and was shown a definition of
           an assistance animal. "snap" and "soar" are the same trap waiting in
           English prose. Requiring a capital costs nothing real: HUD, CoC,
           PSH, TH and SNAP are written that way wherever they are meant, and
           the test is "carries a capital" rather than "equals the uppercase
           form" so CoC, which the network writes with a small c, still
           matches. Keys with no letters at all (211) are exempt. */
        var abbrev = key.length <= 4 && key.indexOf(" ") === -1 && /[a-z]/.test(key);
        /* Word boundaries. Underscore and hyphen count as word characters so
           identifiers like dv_provider_pref and compounds like DV-specific
           never get a term wrapped inside them. Scanning FORWARD rather than
           testing only the first hit: a node reading "esa ... ESA" has a real
           match after a rejected one, and taking the first index and giving up
           would lose it. */
        var idx = -1;
        for (var at = lower.indexOf(key); at !== -1; at = lower.indexOf(key, at + 1)) {
          var before = at === 0 ? " " : lower[at - 1];
          var after = at + key.length >= lower.length ? " " : lower[at + key.length];
          if (/[a-z0-9_-]/.test(before) || /[a-z0-9_-]/.test(after)) continue;
          if (abbrev) {
            var shown = text.slice(at, at + key.length);
            if (shown === shown.toLowerCase()) continue;   // written as a word, not as an abbreviation
          }
          idx = at;
          break;
        }
        if (idx === -1) continue;
        seen[ident] = true;
        var span = document.createElement("button");
        span.type = "button";
        span.className = "gloss";
        span.setAttribute("aria-expanded", "false");
        span.setAttribute("data-def", def);
        if (typeof entry !== "string") {
          span.setAttribute("data-src", entry.s);
          span.setAttribute("data-srcname", entry.n);
        }
        span.textContent = text.slice(idx, idx + key.length);
        var afterNode = node.splitText(idx);
        afterNode.nodeValue = afterNode.nodeValue.slice(key.length);
        node.parentNode.insertBefore(span, afterNode);
        // Keep scanning BOTH sides of the wrapped term: "SSVF, HUD-VASH, HCHV"
        // must yield three terms, not one. Keys are matched longest-first, so an
        // earlier-in-text term can sit in the prefix. Both pieces are strictly
        // shorter and each key wraps at most once, so this terminates.
        queue.unshift(afterNode);
        queue.unshift(node);
        break;
      }
    }
    upgradeTipTargets(container);
  }

  window.__heatTip = { annotate: annotate, upgrade: upgradeTipTargets, close: closeTip };

  function boot() {
    upgradeTipTargets(document);
    // The assessment app annotates its own screens (and skips question screens
    // on purpose); every other page is annotated once, here.
    if (!document.getElementById("app")) annotate(document.querySelector("main"));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
