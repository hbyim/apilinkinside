import { createRequestAuth } from "./auth";
import { hostsFor, loadFilterSettings } from "./filter-config";
import type { FilterCallResult, KeyEnv } from "./types";

export type { FilterCallResult };

export function parseRc(body: unknown): number | undefined {
  if (!body || typeof body !== "object") return undefined;
  const record = body as Record<string, unknown>;
  const value = record.rc ?? record.resultCode ?? record.result_cd ?? record.resultCd;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

export function isAcceptedResult(result: Pick<FilterCallResult, "ok" | "http_status" | "rc" | "body">) {
  if (result.rc === 200 || result.rc === 201 || result.rc === 521) return true;
  if (result.body === null || result.body === undefined || result.body === "") return false;
  return Boolean(result.ok && (result.http_status ?? 0) >= 200 && (result.http_status ?? 0) < 300);
}

function asMessage(body: unknown, fallback: string) {
  if (!body) return fallback;
  if (typeof body === "string") return body.slice(0, 400);
  if (typeof body === "object") {
    const record = body as Record<string, unknown>;
    const msg = record.resMsg ?? record.resultMsg ?? record.result_msg ?? record.message;
    if (typeof msg === "string") return msg;
    try {
      return JSON.stringify(body).slice(0, 400);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function summarizeFilterCall(result: FilterCallResult) {
  const rc = result.rc !== undefined ? `rc=${result.rc}` : result.http_status ? `HTTP ${result.http_status}` : "연결 실패";
  return `${result.host || "unknown"} ${rc}: ${result.message}`;
}

async function signedFetch(
  origin: string,
  method: string,
  path: string,
  body?: unknown,
  secret?: string,
): Promise<FilterCallResult> {
  const started = Date.now();
  const settings = loadFilterSettings();
  const auth = await createRequestAuth(secret || settings.secret, path);
  const url = `${origin}${path}`;
  try {
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json;charset=UTF-8",
        "X-Client-Type": "DEV_CENTER",
        "X-Auth-Timestamp": auth.timestamp,
        "X-Auth-Signature": auth.signature,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    const text = await response.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    const rc = parseRc(parsed);
    const result: FilterCallResult = {
      ok: response.ok,
      accepted: false,
      authorized: false,
      host: origin.replace(/^https?:\/\//, ""),
      url,
      http_status: response.status,
      rc,
      body: parsed,
      message: asMessage(parsed, `${response.status} ${response.statusText}`),
      latency_ms: Date.now() - started,
    };
    result.accepted = isAcceptedResult(result);
    return result;
  } catch (error) {
    return {
      ok: false,
      accepted: false,
      authorized: false,
      host: origin.replace(/^https?:\/\//, ""),
      url,
      body: null,
      message: error instanceof Error ? error.message : String(error),
      latency_ms: Date.now() - started,
    };
  }
}

async function proxyFetch(
  env: KeyEnv,
  method: string,
  path: string,
  body?: unknown,
): Promise<FilterCallResult | null> {
  const settings = loadFilterSettings();
  const candidates = [
    `${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/filter`,
    "/api/filter",
  ];
  for (const endpoint of candidates) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          env,
          method,
          path,
          body,
          secret: settings.secret,
          hosts: hostsFor(env, settings),
        }),
        signal: AbortSignal.timeout(25000),
      });
      const contentType = response.headers.get("content-type") || "";
      if (response.status === 404 || !contentType.includes("application/json")) continue;
      const json = (await response.json()) as FilterCallResult;
      if (json && typeof json === "object" && "url" in json && "accepted" in json) return json;
    } catch {
      continue;
    }
  }
  return null;
}

export async function callFilteringApi(
  env: KeyEnv,
  method: string,
  path: string,
  body?: unknown,
): Promise<FilterCallResult> {
  const proxied = await proxyFetch(env, method, path, body);
  if (proxied) return proxied;

  const settings = loadFilterSettings();
  let last: FilterCallResult | null = null;
  for (const origin of hostsFor(env, settings)) {
    last = await signedFetch(origin, method, path, body, settings.secret);
    if (last.ok || last.http_status) return last;
  }
  return (
    last || {
      ok: false,
      accepted: false,
      authorized: false,
      host: "",
      url: path,
      body: null,
      message: "Filtering 서버에 연결하지 못했습니다. KT 내부망/VPN에서 npm run dev 로 프록시를 사용하세요.",
      latency_ms: 0,
    }
  );
}

export function findClientRecords(body: unknown): Array<Record<string, unknown>> {
  const found: Array<Record<string, unknown>> = [];
  const walk = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (!value || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if ("client_key" in record || "clientKey" in record) found.push(record);
    Object.values(record).forEach(walk);
  };
  walk(body);
  return found;
}

export function clientKeyAuthorized(body: unknown, clientKey: string) {
  return findClientRecords(body).some(
    (row) => String(row.client_key ?? row.clientKey ?? "") === clientKey,
  );
}
