/**
 * Loading boundary for /app (mobile-guidance §4): the dashboard grid as panel-shaped skeletons, no dialog and
 * no centred spinner. Shown for the instant before the page shell streams; the shell then keeps a skeleton
 * in each card until that card's data arrives.
 */

import { DashboardSkeleton } from "@/app/components/dashboard/Skeletons";
import { PageSlowNotice } from "@/app/components/dashboard/PageSlowNotice";

export default function DashboardLoading() {
  return <DashboardSkeleton slowNotice={<PageSlowNotice />} />;
}
