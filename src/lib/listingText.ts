// Shared rules for the text a host writes for a new listing. Search engines (and
// guests) have little to go on from a one-line description.
export const MIN_DESCRIPTION_LENGTH = 150;
export const MAX_DESCRIPTION_LENGTH = 2000;

/** Characters still needed to reach the minimum (0 when long enough). */
export function descriptionShortfall(description: string | null | undefined): number {
  return Math.max(0, MIN_DESCRIPTION_LENGTH - (description ?? "").trim().length);
}
