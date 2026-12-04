/**
 * First screen of `/` (mobile-guidance §1–2): the hero message with the real member search right under the h1,
 * example chips and the one filled button. Split out of FeatureTour so the search is not inside the pinned,
 * overflow-hidden tour panel (its candidate list would be clipped there).
 *
 * The hero fills the first screen (viewport minus the 4rem header), so the tour's sample replica (歴代議員検索 /
 * 国会 太郎) never shows right under the real search; a quiet link at the bottom says what comes next.
 */

import type { HomeIndex } from "@/app/lib/memberSearch";
import { FiChevronDown } from "react-icons/fi";
import { HomeSearch } from "./HomeSearch";

export function HomeHero({ indexPromise }: { indexPromise: Promise<HomeIndex> }) {
  return (
    <section aria-labelledby="home-hero-title" className="relative">
      <div aria-hidden="true" className="landing-drift pointer-events-none absolute inset-0 overflow-hidden" />
      <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-6xl flex-col px-4 pt-4 pb-6 lg:pt-12 lg:pb-8">
        <h1 id="home-hero-title" className="text-headline-md text-ink-strong md:text-display">
          その議員、国会で何してる？
        </h1>
        <p className="mt-1.5 text-body-md text-ink sm:text-body-lg lg:mt-3">
          国会の会議録をAIで読み解いて、議員ごとの発言・やり取り・立場を見られるサイトです。
        </p>
        <HomeSearch indexPromise={indexPromise} />
        <a
          href="#tour"
          className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-center pt-8 text-guide-body text-ink-muted transition-colors hover:text-ink"
        >
          機能の紹介（サンプル画面）
          <FiChevronDown aria-hidden className="size-4" />
        </a>
      </div>
    </section>
  );
}
