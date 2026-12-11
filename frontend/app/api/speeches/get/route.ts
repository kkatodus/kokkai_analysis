import { NextResponse } from "next/server";
import { CACHE_CONTROL_10M, REVALIDATE_TEN_MINUTES } from "@/app/lib/revalidation-constants";

export const revalidate = 600;

function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `http://${trimmed}`;
}

function getBackendBaseUrl(): string {
  const fromEnv = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;
  if (fromEnv) return normalizeBaseUrl(fromEnv);
  return "http://localhost:8000";
}

/**
 * Proxy for backend `/speeches/get?person_id=...&topic=...&page_number=...`
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const personId = searchParams.get("person_id");
  const topic = searchParams.get("topic");
  const pageNumberRaw = searchParams.get("page_number");

  if (!personId) {
    return NextResponse.json({ error: "Missing query param: person_id" }, { status: 400 });
  }
  if (!topic) {
    return NextResponse.json({ error: "Missing query param: topic" }, { status: 400 });
  }
  if (pageNumberRaw === null) {
    return NextResponse.json({ error: "Missing query param: page_number" }, { status: 400 });
  }

  const pageNumber = Number(pageNumberRaw);
  if (!Number.isInteger(pageNumber) || pageNumber < 0) {
    return NextResponse.json(
      { error: "Invalid query param: page_number (expected a non-negative integer)" },
      { status: 400 }
    );
  }

  const baseUrl = getBackendBaseUrl();
  const url =
    `${baseUrl}/speeches/get` +
    `?person_id=${encodeURIComponent(personId)}` +
    `&topic=${encodeURIComponent(topic)}` +
    `&page_number=${encodeURIComponent(String(pageNumber))}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  const apiKey = process.env.BACKEND_API_KEY || process.env.API_KEY;
  if (apiKey) headers["X-API-KEY"] = apiKey;

  try {
    const res = await fetch(url, { headers, next: { revalidate: REVALIDATE_TEN_MINUTES } });
    const text = await res.text().catch(() => "");

    if (!res.ok) {
      console.error("[api/speeches/get] upstream", res.status, text.slice(0, 500));
      return NextResponse.json(
        { error: "Upstream request failed" },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    try {
      const data = JSON.parse(text) as unknown;
      return NextResponse.json(data, { status: 200, headers: { "Cache-Control": CACHE_CONTROL_10M } });
    } catch {
      console.error("[api/speeches/get] upstream returned non-JSON", text.slice(0, 500));
      return NextResponse.json(
        { error: "Upstream request failed" },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }
  } catch (e) {
    console.error("[api/speeches/get] failed to reach backend", e);
    return NextResponse.json(
      { error: "Upstream request failed" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}


