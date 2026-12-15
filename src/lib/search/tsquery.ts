const MAX_TERMS = 8;
const MAX_TERM_LENGTH = 40;

/**
 * Turns free text into a Postgres `to_tsquery` expression where every word is
 * required and prefix-matched: "rolling bass" -> "rolling:* & bass:*".
 *
 * Only letters and digits survive, so user input can never inject tsquery
 * operators. Returns null when nothing searchable remains.
 */
export function buildPrefixTsQuery(input: string): string | null {
  const terms = (input.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((t) => t.slice(0, MAX_TERM_LENGTH))
    .filter((t, i, all) => all.indexOf(t) === i)
    .slice(0, MAX_TERMS);
  if (terms.length === 0) return null;
  return terms.map((t) => `${t}:*`).join(" & ");
}
