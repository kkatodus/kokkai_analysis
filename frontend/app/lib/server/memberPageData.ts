/**
 * Per-member fetchers for /members/{person_id}. Server-only module, deliberately without "use server"
 * (that would make every export a public server action).
 *
 * Failures THROW so ISR keeps serving the last good page; only an id that is not a current member is a 404
 * (decided by the caller). Never fetch `/ideology` here: it is ~6 MB, over Next's 2 MB data cache.
 */
import { cache } from "react";
import { API_ENDPOINTS } from "@/app/lib/config/api";
import { getParliamentMemberData } from "@/app/lib/server/dataFetcher";
import { findMember, type MemberProfile } from "@/app/lib/memberPages";
import type { PersonStances, QualityExchange } from "@/app/types";

const TIMEOUT_MS = 8000;
/** Same as the page's `revalidate`. */
const REVALIDATE_SECONDS = 3600;

function baseUrl(): string {
  const raw = (process.env.BACKEND_URL || "http://localhost:8000").trim().replace(/\/+$/, "");
  return raw.startsWith("http://") || raw.startsWith("https://") ? raw : `http://${raw}`;
}

async function get(endpoint: string, init: RequestInit & { next?: { revalidate: number } }): Promise<Response> {
  const res = await fetch(`${baseUrl()}${endpoint}`, {
    ...init,
    headers: { "X-API-KEY": process.env.API_KEY || "" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`[memberPageData] ${endpoint.split("?")[0]} failed: ${res.status} ${res.statusText}`);
  return res;
}

/** The current member, or null when the id is not a sitting member. Throws when the member list cannot be read. */
export const getMember = cache(async (personId: string): Promise<MemberProfile | null> => {
  const data = await getParliamentMemberData();
  return findMember(data, personId);
});

/** Per-topic stance summaries (≤ ~84 KB), through the data cache. */
export const getPersonStances = cache(async (personId: string): Promise<PersonStances> => {
  const res = await get(`/ideology/person?person_id=${encodeURIComponent(personId)}`, {
    next: { revalidate: REVALIDATE_SECONDS },
  });
  const data = (await res.json()) as PersonStances;
  return { ...data, topics: Array.isArray(data?.topics) ? data.topics : [] };
});

/**
 * Labelled exchanges, newest first. Read raw like `fetchApiRaw` in dataFetcher.ts: a busy member's file is ~3 MB,
 * over the data cache. Callers must use only date / meeting / issue_id / start_speech_id.
 */
export const getPersonExchanges = cache(async (personId: string): Promise<QualityExchange[]> => {
  const res = await get(`${API_ENDPOINTS.speechQualityPerson}?person_id=${encodeURIComponent(personId)}`, {
    cache: "default",
  });
  const buf = await res.arrayBuffer();
  const data = JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(buf))) as { exchanges?: QualityExchange[] };
  return Array.isArray(data?.exchanges) ? data.exchanges : [];
});
