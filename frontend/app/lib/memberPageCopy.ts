/**
 * Hand-written intros for member pages (Content team). A non-empty entry replaces the template intro
 * from `memberIntro()` in memberPages.ts. Key = person_id as a string. Plain text, no excerpts from the minutes.
 */
export const MEMBER_COPY: Readonly<Record<string, string>> = {
  // COPY SLOT person_id=TBD (Content)
  // COPY SLOT person_id=TBD (Content)
  // COPY SLOT person_id=TBD (Content)
};

/** The Content intro for this member, or `fallback` when the slot is missing or empty. */
export function memberIntroCopy(
  personId: string,
  fallback: string,
  copy: Readonly<Record<string, string>> = MEMBER_COPY,
): string {
  const text = copy[personId]?.trim();
  return text ? text : fallback;
}
