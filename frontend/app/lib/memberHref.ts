/**
 * The one place that builds a link to a member (mobile-guidance spec, Ken Q5).
 * Today it opens the dashboard's DetailPane; it can later point at `/members/[id]` without touching callers.
 * Do not use `?member=`. No path aliases here so `node --test` can load this file.
 */
export function memberHref(personId: string | number): string {
  return `/app?person_id=${encodeURIComponent(String(personId))}`;
}
