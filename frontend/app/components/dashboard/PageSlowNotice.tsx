"use client";

import { SlowNotice } from "./panelState";

/** loading.tsx's 8-second notice (panel "page"). Runs on client-side navigation; a direct visit never hydrates it. */
export function PageSlowNotice() {
  return <SlowNotice panel="page" loading />;
}
