import { callFilteringApi, clientKeyAuthorized, isAcceptedResult, summarizeFilterCall } from "./filter-client";
import { hostsFor } from "./filter-config";
import type { Client, KeyEnv, KeyProbeResult } from "./types";

export function filterHostsLabel(env: KeyEnv) {
  return hostsFor(env).join(", ");
}

export async function probeClientKey(
  client: Pick<Client, "client_id" | "client_key" | "client_secret" | "key_env">,
  targetEnv: KeyEnv,
): Promise<KeyProbeResult> {
  const started = Date.now();
  const path = `/developers/v1.0/client/${encodeURIComponent(client.client_id)}`;
  const result = await callFilteringApi(targetEnv, "GET", path);
  const authorized = isAcceptedResult(result) && clientKeyAuthorized(result.body, client.client_key);
  const reachable = Boolean(result.http_status) || result.ok;

  return {
    at: new Date().toISOString(),
    key_env: client.key_env,
    target_env: targetEnv,
    host: result.host,
    url: result.url,
    dns_ok: reachable || !/failed to fetch|cors|networkerror|timeout/i.test(result.message),
    tcp_ok: reachable,
    http_status: result.http_status,
    rc: result.rc,
    reachable,
    authorized,
    message: authorized
      ? `Filtering 서버에서 client_key 인증에 성공했습니다. (${summarizeFilterCall(result)})`
      : `Filtering 인증 실패: ${summarizeFilterCall(result)}`,
    latency_ms: Date.now() - started,
  };
}
