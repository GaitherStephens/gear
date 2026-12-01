/* Types for hidden-terms.mjs, which is plain JavaScript so that the Node build
   tools and the browser bundle import one implementation. */
export interface HideableTermRow {
  forms?: Record<string, readonly string[]>;
  continuations?: Record<string, readonly string[]>;
}
export interface ResolvedHiddenTerms {
  terms: string[];
  forms: string[];
  continuations: string[];
  matcher: RegExp | null;
}
export function resolveHiddenTerms(
  configured: readonly string[] | undefined,
  table: Readonly<Record<string, HideableTermRow>>
): ResolvedHiddenTerms;
export function dropHiddenSentences<T extends string | undefined>(
  text: T,
  resolved: ResolvedHiddenTerms
): { text: T; dropped: number };
export function dropHiddenSentencesHtml(inner: string, resolved: ResolvedHiddenTerms): { text: string; dropped: number };
