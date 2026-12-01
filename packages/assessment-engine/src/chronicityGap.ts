import type { ChronicityResult } from "@heat/output-schema";

/* ---------------------------------------------------------------------------
   THE ONE ANSWER AWAY.

   Display only. Nothing here is read by any engine, no determination moves,
   and the payload is byte-identical whether this function is called or not.
   It exists because "unable to determine" is a sentence that tells a worker
   and a person nothing about what to DO, while the record already holds the
   answer: the chronicity engine names the inputs its terminal rule wanted, and
   separately reports which inputs were missing. The items in BOTH lists are
   the ones that, if they arrived, could move the determination.

   Derived, never re-derived. The rule's own itemIds are the engine's statement
   of what it was reading when it gave up, and affectedByMissingItems is the
   engine's statement of what it did not get. Recomputing either one here would
   be a second copy of the chronicity rules living on a screen, which is the
   shape of drift this codebase spends most of its tests preventing.

   Two unable-to-determine paths deliberately return nothing.
     - Contradictory answers. The terminal rule names two items that were both
       ANSWERED, so the intersection is empty, which is right: the way out is
       reconciliation, and the cross-check surfaces already say so.
     - A current institutional stay whose length or prior situation is missing.
       Those are module items and the engine does not file them as missing
       inputs, so they are not named here either. Saying less is better than
       inventing a list the engine never reported.
--------------------------------------------------------------------------- */
export function resolvingItemsForChronicity(chronicity: ChronicityResult): string[] {
  /* Read as "the engine did not conclude", not as "the engine said unable".
     Written this way rather than as `!== "unable_to_determine"` because of
     proxy sessions, where the status is "not_determined_proxy" and the
     question a preparation session most needs to answer is exactly this one:
     which missing answer is standing in the way. The two spellings are
     identical for every non-proxy session, so nothing already shipped moves.

     On a proxy session where nothing was missing, the intersection below is
     empty and no prompt appears, which is right: there is nothing to go and
     ask for. */
  if (chronicity.status === "determined" || chronicity.status === "provisional") return [];
  const last = chronicity.reasoning[chronicity.reasoning.length - 1];
  if (last === undefined) return [];
  const missing = new Set(chronicity.affectedByMissingItems);
  return last.itemIds.filter((id) => missing.has(id));
}
