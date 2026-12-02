/**
 * The one place that builds a link to a member (mobile-guidance spec, Ken Q5).
 * Today it opens the dashboard's DetailPane; it can later point at `/members/[id]` without touching callers.
 * Do not use `?member=`. No path aliases here so `node --test` can load this file.
 */
export function memberHref(personId: string | number): string {
  return `/app?person_id=${encodeURIComponent(String(personId))}`;
}

/**
 * The dashboard with its member search pre-filled (`/app?q=…`, Ken Q3, 2026-12-02): where the home search's
 * 「すべての議員をダッシュボードで見る」 links go, so the query carries over. Blank → plain `/app`.
 */
export function dashboardSearchHref(query: string): string {
  const q = query.trim();
  return q ? `/app?q=${encodeURIComponent(q)}` : "/app";
}
