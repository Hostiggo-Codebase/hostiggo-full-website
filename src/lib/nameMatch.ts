const HONORIFICS = new Set(["MR", "MRS", "MS", "MISS", "DR", "SHRI", "SRI", "SMT", "KUM", "M/S"]);

const nameTokens = (name: string) =>
  name
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !HONORIFICS.has(t));

/**
 * Whether the name the user typed matches the name the provider has on
 * record (PAN / bank). Case, punctuation, word order and honorifics are
 * ignored. Every word the user typed must appear in the record, but the
 * record may carry extra words (a middle name on PAN, say) -- as long as
 * at least two words line up (or the record's only word, for mononyms), so
 * a bare first name can't pass. A single-letter word on either side counts
 * as an initial ("D BHASIN" ~ "DAKSH BHASIN").
 */
export function namesMatch(entered: string, onRecord: string): boolean {
  const mine = nameTokens(entered);
  const theirs = nameTokens(onRecord);
  if (!mine.length || !theirs.length) return false;

  const remaining = [...theirs];
  let exact = 0;
  const take = (token: string) => {
    let i = remaining.indexOf(token);
    if (i !== -1) exact++;
    if (i === -1) {
      i = remaining.findIndex(
        (t) => (token.length === 1 && t.startsWith(token)) || (t.length === 1 && token.startsWith(t)),
      );
    }
    if (i === -1) return false;
    remaining.splice(i, 1);
    return true;
  };
  if (!mine.every(take)) return false;
  // Initials alone ("A B" vs "ARUN BASU") must not pass: one whole word has to match exactly.
  if (exact === 0) return false;
  return mine.length >= Math.min(2, theirs.length);
}

// Same person either way round -- one record may carry a middle name the
// other drops (PAN "DAKSH KUMAR BHASIN", bank "DAKSH BHASIN"), and the form
// has a single name field for both. A name padded with a second person's
// words could match each record alone, but not the PAN-vs-bank cross-check.
export const samePerson = (a: string, b: string) => namesMatch(a, b) || namesMatch(b, a);

