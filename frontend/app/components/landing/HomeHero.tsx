/**
 * First screen of `/` (mobile-guidance §1–2): the hero message with the real member search right under the h1,
 * example chips and the one filled button. Split out of FeatureTour so the search is not inside the pinned,
 * overflow-hidden tour panel (its candidate list would be clipped there).
 */

import type { HomeIndex } from "@/app/lib/memberSearch";
import { HomeSearch } from "./HomeSearch";

export function HomeHero({ indexPromise }: { indexPromise: Promise<HomeIndex> }) {
  return (
    <section aria-labelledby="home-hero-title" className="relative">
      <div aria-hidden="true" className="landing-drift pointer-events-none absolute inset-0 overflow-hidden" />
      <div className="relative mx-auto w-full max-w-6xl px-4 pt-4 pb-10 lg:pt-12 lg:pb-16">
        <h1 id="home-hero-title" className="text-headline-md text-ink-strong md:text-display">
          その議員、国会で何してる？
        </h1>
        <p className="mt-1.5 text-body-md text-ink sm:text-body-lg lg:mt-3">
          国会の会議録をAIで読み解いて、議員ごとの発言・やり取り・立場を見られるサイトです。
        </p>
        <HomeSearch indexPromise={indexPromise} />
      </div>
    </section>
  );
}
