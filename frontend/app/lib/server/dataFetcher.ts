import "server-only";
/**
 * Server-side data fetching functions
 * These can be used in Server Components and run on the server
 * They use native fetch with proper cache configurations
 */


import { API_ENDPOINTS } from "@/app/lib/config/api";
import { REVALIDATE_TEN_MINUTES } from "@/app/lib/revalidation-constants";
import Papa from "papaparse";
import { gunzipSync } from "node:zlib";
import { withLastGood } from "@/app/lib/lastGood";
import type {
  ParliamentMemberData,
  IdeologyData,
  AllParliamentMemberTableData,
  QualityAggregate,
} from "@/app/types";


/**
 * Get the API base URL (server-side version)
 */
function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `http://${trimmed}`;
}

function getServerApiBaseUrl(): string {
  // Check if we're in local development mode
  if (process.env.BACKEND_URL) {
	return normalizeBaseUrl(process.env.BACKEND_URL);
  }
  return "http://localhost:8000";
}

/**
 * Matches the page-level revalidation setting (default 10 minutes)
 */
const REVALIDATION_TIME = parseInt(
  process.env.REVALIDATION_TIME || String(REVALIDATE_TEN_MINUTES),
  10
);
console.log('[Server DataFetcher] Revalidation time:', REVALIDATION_TIME);

/**
 * Generic server-side fetch wrapper with timeout
 * Uses Next.js caching with ISR (Incremental Static Regeneration)
 * Data is cached and only refetched after the revalidation period
 * Timeout: 8 seconds (fail fast, no long retries)
 */
async function fetchApi<T>(endpoint: string, options: { cache?: boolean } = { cache: true }): Promise<T> {
  const baseUrl = getServerApiBaseUrl();
  const url = `${baseUrl}${endpoint}`;
  console.log('[Server DataFetcher] Fetching from server:', url);

  const TIMEOUT_MS = 8000;

  try {
	const fetchOptions: RequestInit & { next?: { revalidate: number } } = {
	  headers: {
		"Content-Type": "application/json",
		"X-API-KEY": process.env.API_KEY || "",
	  },
	  signal: AbortSignal.timeout(TIMEOUT_MS),
	};

	// IMPORTANT:
	// In Next.js App Router, fetch() defaults to caching ("force-cache") when no cache/next is provided.
	// That means `options.cache: false` MUST explicitly use `cache: "no-store"`; otherwise large responses
	// can hit Next's data cache limits (>2MB) and lead to confusing "works once then hangs" behavior.
	if (options.cache) {
	  fetchOptions.next = { revalidate: REVALIDATION_TIME };
	} else {
	  fetchOptions.cache = "no-store";
	}

	const response = await fetch(url, fetchOptions);

	if (!response.ok) {
	  const error = new Error(`API request failed: ${response.status} ${response.statusText}`);
	  console.error(`[Server DataFetcher] ${endpoint} - ${response.status}`, error);
	  throw error;
	}

	return await response.json();
  } catch (error) {
	console.error(`[Server DataFetcher] Failed to fetch ${endpoint}:`, error);
	throw error;
  }
}

async function fetchApiRaw(endpoint: string, options: { cache?: boolean } = { cache: true }): Promise<ArrayBuffer> {
  const baseUrl = getServerApiBaseUrl();
  const url = `${baseUrl}${endpoint}`;
  console.log('[Server DataFetcher] Fetching from server:', url);

  const TIMEOUT_MS = 8000;

  try {
	// Large payloads (>2MB) may not fit Next's data cache; keep default cache behavior here.
	const response = await fetch(url, { 
	  cache: options.cache ? "default" : "no-store", 
	  headers: { "X-API-KEY": process.env.API_KEY || "" },
	  signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok) {
	  const error = new Error(`API request failed: ${response.status} ${response.statusText}`);
	  console.error(`[Server DataFetcher] ${endpoint} - ${response.status}`, error);
	  throw error;
	}
	return await response.arrayBuffer();
  } catch (error) {
	console.error(`[Server DataFetcher] Failed to fetch ${endpoint}:`, error);
	throw error;
  }
}


/**
 * Fetch voting district geo JSON data (server-side)
 * Non-critical: returns empty array on failure (map shows inline error)
 */
export async function getVotingDistrictGeoJsonData(): Promise<any> {
  try {
    return await fetchApi<any>(API_ENDPOINTS.votingDistrictGeoJson, { cache: true });
  } catch (error) {
    console.error("[Server DataFetcher] Non-critical: voting district geo JSON failed:", error);
    return [];
  }
}

/**
 * Fetch parliament member data (server-side)
 * Throws on failure - no fallback
 */
export async function getParliamentMemberData(): Promise<ParliamentMemberData> {
  return await fetchApi<ParliamentMemberData>(API_ENDPOINTS.parliamentMemberData, { cache: true });
}

/**
 * Fetch donors list (server-side)
 * Non-critical: returns empty array on failure (PR #112 makes this always empty anyway)
 */
export async function getDonors(): Promise<string[]> {
  try {
    return await fetchApi<string[]>(API_ENDPOINTS.donors, { cache: true });
  } catch (error) {
    console.error("[Server DataFetcher] Non-critical: donors list failed:", error);
    return [];
  }
}


/**
 * Fetch ideology data (server-side)
 * ~6 MB, so never in Next's data cache: concurrent callers share one fetch, and on failure this instance's
 * last good copy is served (lib/lastGood.ts). Throws only when no good copy exists yet.
 */
export async function getIdeologyData(): Promise<IdeologyData> {
  return await withLastGood("ideology", () => fetchApi<IdeologyData>(API_ENDPOINTS.ideology, { cache: true }));
}

/**
 * Fetch all parliament member table (server-side)
 * Throws on failure - no fallback
 */
export async function getAllParliamentMemberTable(): Promise<AllParliamentMemberTableData[]> {
  const buf = await fetchApiRaw(API_ENDPOINTS.allParliamentMemberTable, { cache: true });
  let bytes = new Uint8Array(buf);

  // In some runtimes the response may still be gzipped; handle both cases.
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    bytes = gunzipSync(bytes);
  }

  const csvText = new TextDecoder("utf-8").decode(bytes);

  // Papa.parse on ArrayBuffer triggers FileReaderSync in some environments.
  // Parse from string instead (sync).
  return Papa.parse(csvText, { header: true, skipEmptyLines: true }).data as AllParliamentMemberTableData[];
}

/**
 * Exchange-label aggregate for every labelled politician (specs/speech-quality-ui §2.1).
 * Read raw: the file is over 1 MB and grows with the backlog, so it must not go through Next's data cache.
 * Concurrent callers share one fetch, and on failure this instance's last good copy is served (lib/lastGood.ts).
 * Non-critical: returns null on failure with no good copy (quality bar list shows inline error)
 */
export async function getSpeechQualityAggregate(): Promise<QualityAggregate | null> {
  try {
    return await withLastGood("speechQualityAggregate", async () => {
      const buf = await fetchApiRaw(API_ENDPOINTS.speechQualityAggregate, { cache: true });
      return JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(buf))) as QualityAggregate;
    });
  } catch (error) {
    console.error("[Server DataFetcher] Non-critical: speech quality aggregate failed:", error);
    return null;
  }
}
