import { createFilterAuth, FILTER_HMAC_SECRET } from "./hmac";
import type { IssuedKey, KeyEnv } from "./keys";
import type { InsideDevice } from "./types";

export const FILTER_HOSTS: Record<KeyEnv, string[]> = {
  DEV: ["https://inside-dev.gigagenie.ai:8443", "https://dev.gigagenie.ai:30111"],
  PROD: ["https://inside.gigagenie.ai:8443", "https://172.31.8.102:8443"],
};

export interface FilterResult {
  ok: boolean;
  accepted: boolean;
  host: string;
  url: string;
  http_status?: number;
  rc?: number;
  body: unknown;
  message: string;
}

function parseRc(body: unknown): number | undefined {
  if (!body || typeof body !== "object") return undefined;
  const n = Number((body as Record<string, unknown>).rc ?? (body as Record<string, unknown>).resultCode);
  return Number.isFinite(n) ? n : undefined;
}

function accepted(rc: number | undefined, http?: number, body?: unknown) {
  if (rc === 200 || rc === 201 || rc === 521) return true;
  if (body === null || body === undefined || body === "") return false;
  return Boolean(http && http >= 200 && http < 300);
}

function asMessage(body: unknown, fallback: string) {
  if (typeof body === "string") return body.slice(0, 280);
  if (body && typeof body === "object") {
    const rec = body as Record<string, unknown>;
    if (typeof rec.resMsg === "string") return rec.resMsg;
    try {
      return JSON.stringify(body).slice(0, 280);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

async function viaProxy(env: KeyEnv, method: string, path: string, body?: unknown): Promise<FilterResult | null> {
  const endpoints = [`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/filter`, "/api/filter"];
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ env, method, path, body, secret: FILTER_HMAC_SECRET, hosts: FILTER_HOSTS[env] }),
        signal: AbortSignal.timeout(25000),
      });
      const type = response.headers.get("content-type") || "";
      if (response.status === 404 || !type.includes("application/json")) continue;
      const json = (await response.json()) as FilterResult;
      if (json && typeof json === "object" && "url" in json) {
        const rc = parseRc(json.body);
        return { ...json, accepted: accepted(rc, json.http_status, json.body), rc };
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function directCall(env: KeyEnv, method: string, path: string, body?: unknown): Promise<FilterResult> {
  let last: FilterResult | null = null;
  for (const origin of FILTER_HOSTS[env]) {
    const auth = await createFilterAuth(path);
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
      last = {
        ok: response.ok,
        accepted: accepted(rc, response.status, parsed),
        host: origin.replace(/^https?:\/\//, ""),
        url,
        http_status: response.status,
        rc,
        body: parsed,
        message: asMessage(parsed, `${response.status}`),
      };
      if (last.ok || last.http_status) return last;
    } catch (error) {
      last = {
        ok: false,
        accepted: false,
        host: origin.replace(/^https?:\/\//, ""),
        url,
        body: null,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }
  return last || { ok: false, accepted: false, host: "", url: path, body: null, message: "Filtering 서버에 연결하지 못했습니다." };
}

export async function callFiltering(env: KeyEnv, method: string, path: string, body?: unknown) {
  return (await viaProxy(env, method, path, body)) || directCall(env, method, path, body);
}

function hasClientKey(body: unknown, clientKey: string): boolean {
  const walk = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(walk);
    if (!value || typeof value !== "object") return false;
    const rec = value as Record<string, unknown>;
    if (String(rec.client_key ?? rec.clientKey ?? "") === clientKey) return true;
    return Object.values(rec).some(walk);
  };
  return walk(body);
}

export async function registerAndAuth(device: InsideDevice, key: IssuedKey) {
  const deviceRes = await callFiltering(key.env, "POST", "/developers/v1.0/device", {
    client_id: key.client_id,
    device_name: device.device_name,
    factory_name: device.factory_name,
    model_num: device.model_num,
    display_yn: device.display_yn,
    camera_yn: device.camera_yn,
    bluetooth_yn: device.bluetooth_yn,
  });
  const clientBody: Record<string, string> = {
    client_id: key.client_id,
    client_key: key.client_key,
    client_secret: key.client_secret,
    client_type: device.client_type,
  };
  if (device.os_type) clientBody.os_type = device.os_type;
  if (device.pkg_name) clientBody.pkg_name = device.pkg_name;
  const client = await callFiltering(key.env, "POST", "/developers/v1.0/client", clientBody);
  const services = device.services.length
    ? await callFiltering(key.env, "POST", `/developers/v1.0/client/${encodeURIComponent(key.client_id)}/services`, {
        action: "add",
        services: device.services,
      })
    : undefined;
  const auth = await callFiltering(key.env, "GET", `/developers/v1.0/client/${encodeURIComponent(key.client_id)}`);
  const authorized = auth.accepted && hasClientKey(auth.body, key.client_key);
  const registered = deviceRes.accepted && client.accepted;
  const host = auth.host || client.host || deviceRes.host;
  return {
    host,
    registered,
    authorized,
    message: [
      `단말 ${deviceRes.accepted ? "등록" : "실패"} (${deviceRes.message})`,
      `키 ${client.accepted ? "등록" : "실패"} (${client.message})`,
      services ? `서비스 ${services.accepted ? "매핑" : "실패"} (${services.message})` : "서비스 없음",
      `조회인증 ${authorized ? "성공" : "실패"} (${auth.message})`,
    ].join(" · "),
  };
}
