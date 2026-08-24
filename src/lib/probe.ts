import { createRequestAuth } from "./auth";
import type { Client, KeyEnv, KeyProbeResult } from "./types";

export const GINSIDE_SERVERS: Record<
  KeyEnv,
  { label: string; host: string; restPort: number; grpcPort: number }
> = {
  DEV: {
    label: "개발 서버",
    host: "inside-dev.gigagenie.ai",
    restPort: 30109,
    grpcPort: 50109,
  },
  PROD: {
    label: "상용 서버",
    host: "inside.gigagenie.ai",
    restPort: 9080,
    grpcPort: 9080,
  },
};

const AUTH_PATHS = ["/v2/agentRegister", "/v2/agent/register", "/agent/register"];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export async function probeClientKey(
  client: Pick<Client, "client_id" | "client_key" | "client_secret" | "key_env">,
  targetEnv: KeyEnv,
): Promise<KeyProbeResult> {
  const server = GINSIDE_SERVERS[targetEnv];
  const origin = `https://${server.host}:${server.restPort}`;
  const started = Date.now();
  const base = {
    at: new Date().toISOString(),
    key_env: client.key_env,
    target_env: targetEnv,
    host: server.host,
    url: origin,
  };

  let httpStatus: number | undefined;
  let authorized = false;
  let rc: number | undefined;
  let authNote = "";
  let reachable = false;

  try {
    const ping = await fetch(`${origin}/`, {
      method: "GET",
      mode: "cors",
      signal: AbortSignal.timeout(6000),
    });
    httpStatus = ping.status;
    reachable = ping.status < 500;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const corsBlocked = /failed to fetch|cors|networkerror/i.test(message);
    for (const path of AUTH_PATHS) {
      try {
        const auth = await createRequestAuth(client.client_secret, path);
        const response = await fetch(`${origin}${path}`, {
          method: "POST",
          mode: "cors",
          headers: {
            "Content-Type": "application/json;charset=UTF-8",
            "X-Client-Id": client.client_id,
            "X-Client-Key": client.client_key,
            "X-Client-Secret": client.client_secret,
            "X-Auth-Timestamp": auth.timestamp,
            "X-Auth-Signature": auth.signature,
          },
          body: JSON.stringify({
            devInfo: { os: "linux", clientVer: "1.0.0", networkType: "wifi" },
          }),
          signal: AbortSignal.timeout(6000),
        });
        reachable = true;
        httpStatus = response.status;
        const text = await response.text();
        const record = asRecord(text ? JSON.parse(text) : null);
        if (record) {
          rc = Number(record.rc ?? record.result_cd ?? record.resultCd ?? NaN);
          authorized = response.status < 400 && (Number.isNaN(rc) || rc === 200 || rc === 201);
          authNote = String(record.resMsg ?? record.result_msg ?? record.resultMsg ?? "");
        }
        break;
      } catch {
        continue;
      }
    }
    if (!reachable) {
      return {
        ...base,
        dns_ok: !corsBlocked,
        tcp_ok: false,
        grpc_ok: false,
        reachable: false,
        authorized: false,
        message: corsBlocked
          ? `${server.label}(${server.host})는 브라우저 CORS로 직접 호출할 수 없습니다. 키는 발급되었고, 실제 단말/서버 연동은 내부망 또는 SDK에서 확인하세요.`
          : `${server.label} 접속 실패: ${message}`,
        latency_ms: Date.now() - started,
      };
    }
  }

  if (reachable && !authorized) {
    for (const path of AUTH_PATHS) {
      try {
        const auth = await createRequestAuth(client.client_secret, path);
        const response = await fetch(`${origin}${path}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json;charset=UTF-8",
            "X-Client-Id": client.client_id,
            "X-Client-Key": client.client_key,
            "X-Client-Secret": client.client_secret,
            "X-Auth-Timestamp": auth.timestamp,
            "X-Auth-Signature": auth.signature,
          },
          body: JSON.stringify({
            devInfo: { os: "linux", clientVer: "1.0.0", networkType: "wifi" },
          }),
          signal: AbortSignal.timeout(6000),
        });
        httpStatus = response.status;
        const text = await response.text();
        const record = asRecord(text ? JSON.parse(text) : null);
        if (record) {
          rc = Number(record.rc ?? record.result_cd ?? record.resultCd ?? NaN);
          authorized = response.status < 400 && (Number.isNaN(rc) || rc === 200 || rc === 201);
          authNote = String(record.resMsg ?? record.result_msg ?? record.resultMsg ?? "");
        }
        break;
      } catch {
        continue;
      }
    }
  }

  const parts = [
    `${server.label} HTTP ${reachable ? "응답" : "실패"}`,
    authorized ? "키 인증 성공" : authNote ? `키 인증 실패: ${authNote}` : "브라우저에서는 CORS로 인증 API 확인이 제한됩니다.",
  ];

  return {
    ...base,
    dns_ok: true,
    tcp_ok: reachable,
    grpc_ok: false,
    http_status: httpStatus,
    rc,
    reachable,
    authorized,
    message: parts.join(" · "),
    latency_ms: Date.now() - started,
  };
}
