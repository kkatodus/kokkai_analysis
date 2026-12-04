"use client";

/**
 * Hero actions on `/` (mobile-guidance §1–2): the real member search (a combobox), three example chips and the
 * one filled button 「国会議員を調べる」. The index arrives as a promise from the server page, so the input
 * works at once and the list says 「読み込み中」 until it lands.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { IoClose, IoSearch } from "react-icons/io5";
import { ButtonLink } from "@/app/components/shared/Button";
import { cx } from "@/app/components/shared/cx";
import { dashboardSearchHref, memberHref } from "@/app/lib/memberHref";
import { decodeIndex, memberMeta, pickExampleMembers, searchMembers, type HomeIndex, type HomeMember } from "@/app/lib/memberSearch";
import { LinkPending } from "./LinkPending";
import { track } from "./track";

/** `examples`: the three chips, drawn once per load on the client (no hydration mismatch). */
type IndexState = { status: "loading" } | { status: "ok"; members: HomeMember[]; examples: HomeMember[] } | { status: "error" };

function useHomeIndex(indexPromise: Promise<HomeIndex>): IndexState {
  const [state, setState] = useState<IndexState>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    indexPromise.then(
      (r) => {
        if (!alive) return;
        if (!r.ok) return setState({ status: "error" });
        const members = decodeIndex(r.tsv);
        setState({ status: "ok", members, examples: pickExampleMembers(members) });
      },
      () => alive && setState({ status: "error" }),
    );
    return () => {
      alive = false;
    };
  }, [indexPromise]);
  return state;
}

const ALL_LINK = "すべての議員をダッシュボードで見る";
const linkClass = "text-link underline-offset-4 hover:underline";

function MemberSearch({ index }: { index: IndexState }) {
  const router = useRouter();
  const inputId = useId();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () => (index.status === "ok" ? searchMembers(index.members, query) : { items: [], total: 0 }),
    [index, query],
  );
  const hasQuery = query.trim() !== "";
  // a failed index shows its own alert under the input (before any typing), so the popup never opens for it
  const showPopup = open && hasQuery && index.status !== "error";
  const showList = showPopup && index.status === "ok" && result.items.length > 0;

  // click outside closes the list
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  /** `position`: 0-based index of the row in the list (0 = first), as the analytics spec defines it. */
  const select = (m: HomeMember, position: number) => {
    track("home_search_select", { person_id: m.id, position, query_length: query.trim().length });
    setOpen(false);
    router.push(memberHref(m.id));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!showList) {
        setOpen(true);
        return;
      }
      e.preventDefault();
      const n = result.items.length;
      setActive((i) => (e.key === "ArrowDown" ? (i + 1) % n : i <= 0 ? n - 1 : i - 1));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.nativeEvent.isComposing || !hasQuery) return; // IME confirmation is not a submit
      setOpen(true);
      if (index.status === "error") {
        track("home_search_submit", { query_length: query.trim().length, error: true });
        return;
      }
      if (index.status !== "ok") return;
      if (showList && active >= 0 && result.items[active]) {
        select(result.items[active], active);
        return;
      }
      track("home_search_submit", { query_length: query.trim().length, result_count: result.total });
      setSubmitted(true);
      // exactly one hit: go; several: keep the list open
      if (result.total === 1) select(result.items[0], 0);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full md:max-w-xl">
      <label htmlFor={inputId} className="mb-2 block text-guide-label text-ink-strong">
        議員名・選挙区で探す
      </label>
      <div className="relative">
        <IoSearch aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted" />
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="例：玉木、香川"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
            setSubmitted(false);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="h-11 w-full rounded-full border border-line-strong bg-surface-control pr-12 pl-11 text-body-lg text-ink-strong transition-colors duration-150 placeholder:text-ink-muted hover:border-ink-muted"
        />
        {query && (
          <button
            type="button"
            aria-label="検索語を消す"
            onClick={() => {
              setQuery("");
              setOpen(false);
              setActive(-1);
              setSubmitted(false);
              inputRef.current?.focus();
            }}
            className="absolute top-0 right-0 inline-flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-strong"
          >
            <IoClose aria-hidden className="size-5" />
          </button>
        )}
      </div>

      {index.status === "error" && (
        <div role="alert" className="mt-3 rounded-2xl border border-line-strong bg-surface-raised px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-guide-body text-ink">検索データを読み込めませんでした</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-4 text-label-md text-ink transition-colors hover:bg-surface-hover hover:text-ink-strong"
            >
              再読み込み
            </button>
          </div>
          <Link href="/app" className={cx(linkClass, "mt-1 inline-flex min-h-11 items-center text-guide-body")}>
            {ALL_LINK}
          </Link>
        </div>
      )}

      {showPopup && (
        <div className="absolute inset-x-0 top-full z-(--z-sticky) mt-2 overflow-hidden rounded-2xl border border-line-strong bg-surface-raised shadow-2xl">
          {index.status === "loading" ? (
            <p role="status" className="px-4 py-3 text-guide-body text-ink-muted">
              読み込み中
            </p>
          ) : result.items.length === 0 ? (
            <div role="status" className="px-4 py-3 text-guide-body">
              <p className="text-ink">見つかりませんでした</p>
              <Link href={dashboardSearchHref(query)} className={cx(linkClass, "mt-1 inline-flex min-h-11 items-center")}>
                {ALL_LINK}
              </Link>
            </div>
          ) : null}
          <ul id={listId} role="listbox" aria-label="候補" hidden={!showList} className="max-h-[60svh] overflow-y-auto py-1">
            {showList &&
              result.items.map((m, i) => (
                <li
                  key={m.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => select(m, i)}
                  className={cx(
                    "flex min-h-11 cursor-pointer flex-col justify-center px-4 py-2",
                    i === active ? "edge-primary bg-surface-hover" : "hover:bg-surface-hover",
                  )}
                >
                  <span className="text-guide-label text-ink-strong">{m.name}</span>
                  <span className="text-body-sm text-ink-muted">{memberMeta(m)}</span>
                </li>
              ))}
          </ul>
          {showList && submitted && result.total > result.items.length && (
            <p className="border-t border-line-subtle px-4 py-2 text-body-sm text-ink-muted">
              ほかにも候補があります。
              <Link href={dashboardSearchHref(query)} className={cx(linkClass, "inline-flex min-h-11 items-center")}>
                {ALL_LINK}
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ExampleChips({ index }: { index: IndexState }) {
  // no sitting member (or no data): the whole row, 「例えば：」 included, is hidden; the CTA stays
  if (index.status !== "ok" || index.examples.length === 0) return null;
  const picks = index.examples;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <span className="text-guide-body text-ink-muted">例えば：</span>
      {picks.map((m, i) => (
        <Link
          key={m.id}
          href={memberHref(m.id)}
          aria-label={`${m.name}をダッシュボードで見る`}
          onClick={() => track("example_chip_click", { person_id: m.id, position: i })}
          className="inline-flex h-11 items-center rounded-full border border-line bg-surface-raised px-4 text-guide-label text-ink transition-colors duration-150 hover:bg-surface-hover hover:text-ink-strong"
        >
          {m.name}
        </Link>
      ))}
    </div>
  );
}

export function HomeSearch({ indexPromise }: { indexPromise: Promise<HomeIndex> }) {
  const index = useHomeIndex(indexPromise);
  return (
    <div id="home-member-search" className="mt-5 lg:mt-8">
      <MemberSearch index={index} />
      <ExampleChips index={index} />
      <div className="mt-5">
        <ButtonLink
          href="/app"
          variant="primary"
          size="lg"
          onClick={() => track("home_cta_click", { location: "hero" })}
          className="max-sm:w-full"
        >
          <LinkPending>国会議員を調べる</LinkPending>
        </ButtonLink>
      </div>
    </div>
  );
}
