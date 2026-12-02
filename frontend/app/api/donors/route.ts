import { NextResponse } from "next/server";
import { CACHE_CONTROL_10M, REVALIDATE_TEN_MINUTES } from "@/app/lib/revalidation-constants";

/** Avoid build-time prerender (backend may be unavailable during `next build`); use fetch `revalidate` + Cache-Control. */
export const dynamic = "force-dynamic";

function normalizeBaseUrl(baseUrl: string): string {
  // Ensure absolute URL for server-side fetch (Node/undici requires a scheme).
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `http://${trimmed}`;
}

function getBackendBaseUrl(): string {
  // Prefer server-only var; fall back to public API url for convenience.
  const fromEnv = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;
  if (fromEnv) return normalizeBaseUrl(fromEnv);
  return "http://localhost:8000";
}

export async function GET() {
  const baseUrl = getBackendBaseUrl();
  const url = `${baseUrl}/donors/`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  // Server-only: never expose this value to the client.
  const apiKey = process.env.BACKEND_API_KEY || process.env.API_KEY;
  if (apiKey) headers["X-API-KEY"] = apiKey;

  const res = await fetch(url, { headers, next: { revalidate: REVALIDATE_TEN_MINUTES } });
  if (!res.ok) {
    console.error("[api/donors] upstream", res.status);
    return NextResponse.json(
      { error: "Upstream request failed" },
      { status: 502, headers: { "Cache-Control": "no-store", "Cache-Tag": "donors" } }
    );
  }

  const data: unknown = await res.json();
  const donors = (data as any)?.donors;
  if (!Array.isArray(donors)) {
    console.error("[api/donors] unexpected backend response shape");
    return NextResponse.json(
      { error: "Upstream request failed" },
      { status: 502, headers: { "Cache-Control": "no-store", "Cache-Tag": "donors" } }
    );
  }

  return NextResponse.json(
    { donors },
    { status: 200, headers: { "Cache-Control": CACHE_CONTROL_10M, "Cache-Tag": "donors" } }
  );
}


