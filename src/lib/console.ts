import { createRequestAuth, createTimestamp } from "./auth";
import { issueAndAuthenticateKey } from "./issue";
import { generateClientId, generateClientKey, generateClientSecret, generateServiceCode } from "./keys";
import { FILTER_HMAC_SECRET } from "./filter-config";
import { probeClientKey } from "./probe";
import { getSnapshot, getStore, resetStore, updateStore } from "./store";
import type { ApiResult, Client, ClientType, KeyEnv, Yn } from "./types";

export async function runConsoleAction(
  action: string,
  body: Record<string, unknown> = {},
): Promise<ApiResult> {
  if (action === "reset") {
    resetStore();
    return { rc: 200, resMsg: getSnapshot() };
  }

  if (action === "preview-keys") {
    const keyEnv: KeyEnv = body.key_env === "PROD" ? "PROD" : "DEV";
    return {
      rc: 200,
      resMsg: {
        client_id: String(body.client_id || generateClientId()),
        client_key: generateClientKey(keyEnv),
        client_secret: generateClientSecret(keyEnv),
        service_code: generateServiceCode(String(body.prefix || "ME")),
        timestamp: createTimestamp(),
      },
    };
  }

  if (action === "sign") {
    const secret = String(body.secret_key || FILTER_HMAC_SECRET);
    const uri = String(body.uri ?? "/developers/v1.0/client");
    return { rc: 200, resMsg: await createRequestAuth(secret, uri) };
  }

  if (action === "issue-key") {
    const keyEnv: KeyEnv = body.key_env === "PROD" ? "PROD" : "DEV";
    const clientId = String(body.client_id || generateClientId());
    const clientKey = String(body.client_key || generateClientKey(keyEnv));
    const clientSecret = String(body.client_secret || generateClientSecret(keyEnv));
    const clientType: ClientType = body.client_type === "GPLUG2" ? "GPLUG2" : "GINSIDE";
    const issued = await issueAndAuthenticateKey({
      key_env: keyEnv,
      client_id: clientId,
      client_key: clientKey,
      client_secret: clientSecret,
      device_name: String(body.device_name || "gigagenie_inside"),
      factory_name: String(body.factory_name || "KT"),
      model_num: String(body.model_num || "GiGAGenie"),
      display_yn: body.display_yn === "Y" ? "Y" : "N",
      camera_yn: body.camera_yn === "N" ? "N" : "Y",
      bluetooth_yn: body.bluetooth_yn === "N" ? "N" : "Y",
      client_type: clientType,
      os_type: body.os_type === "ios" ? "ios" : body.os_type === "android" ? "android" : undefined,
      pkg_name: body.pkg_name ? String(body.pkg_name) : undefined,
    });

    updateStore((store) => {
      if (!store.devices.some((d) => d.client_id === clientId)) {
        store.devices.push({
          client_id: clientId,
          device_name: String(body.device_name || "gigagenie_inside"),
          factory_name: String(body.factory_name || "KT"),
          model_num: String(body.model_num || "GiGAGenie"),
          display_yn: (body.display_yn === "Y" ? "Y" : "N") as Yn,
          camera_yn: (body.camera_yn === "N" ? "N" : "Y") as Yn,
          bluetooth_yn: (body.bluetooth_yn === "N" ? "N" : "Y") as Yn,
        });
        store.uuidCounts.push({
          client_id: clientId,
          max_cnt: Number(body.max_cnt || 100),
          uuid_cnt: 0,
        });
      }
      const existing = store.clients.find((c) => c.client_id === clientId && c.client_key === clientKey);
      const row: Client = {
        client_id: clientId,
        client_type: clientType,
        os_type: body.os_type === "ios" ? "ios" : body.os_type === "android" ? "android" : undefined,
        pkg_name: body.pkg_name ? String(body.pkg_name) : undefined,
        client_key: clientKey,
        client_secret: clientSecret,
        voice_collect_flag: body.voice_collect_flag === "N" ? "N" : "Y",
        key_env: keyEnv,
        created_at: existing?.created_at || new Date().toISOString(),
        server_host: issued.server_host,
        server_registered: issued.server_registered,
        server_authorized: issued.server_authorized,
        server_message: issued.server_message,
        last_probe: issued.auth
          ? {
              at: new Date().toISOString(),
              key_env: keyEnv,
              target_env: keyEnv,
              host: issued.auth.host,
              url: issued.auth.url,
              dns_ok: Boolean(issued.auth.http_status || issued.auth.ok),
              tcp_ok: Boolean(issued.auth.http_status || issued.auth.ok),
              http_status: issued.auth.http_status,
              rc: issued.auth.rc,
              reachable: Boolean(issued.auth.http_status || issued.auth.ok),
              authorized: issued.server_authorized,
              message: issued.server_message,
              latency_ms: issued.auth.latency_ms,
            }
          : undefined,
      };
      if (existing) Object.assign(existing, row);
      else store.clients.push(row);
    });

    return {
      rc: issued.server_registered ? 200 : 502,
      resMsg: { ...issued, snapshot: getSnapshot() },
    };
  }

  if (action === "probe-key") {
    const store = getStore();
    const stored = store.clients.find(
      (c) => c.client_id === body.client_id && (body.client_key ? c.client_key === body.client_key : true),
    );
    const client: Pick<Client, "client_id" | "client_key" | "client_secret" | "key_env"> = {
      client_id: String(body.client_id || stored?.client_id || ""),
      client_key: String(body.client_key || stored?.client_key || ""),
      client_secret: String(body.client_secret || stored?.client_secret || ""),
      key_env: body.key_env === "PROD" || stored?.key_env === "PROD" ? "PROD" : "DEV",
    };
    if (!client.client_id || !client.client_key || !client.client_secret) {
      return { rc: 400, resMsg: "client_id, client_key, client_secret이 필요합니다." };
    }
    const targetEnv: KeyEnv =
      body.target_env === "DEV" || body.target_env === "PROD" ? body.target_env : client.key_env;
    const probe = await probeClientKey(client, targetEnv);
    updateStore((s) => {
      const row = s.clients.find(
        (c) => c.client_id === client.client_id && c.client_key === client.client_key,
      );
      if (row) {
        row.last_probe = probe;
        row.server_authorized = probe.authorized;
        row.server_host = probe.host;
        row.server_message = probe.message;
      }
    });
    return { rc: 200, resMsg: { probe, snapshot: getSnapshot() } };
  }

  if (action === "probe-env") {
    const keyEnv: KeyEnv = body.key_env === "PROD" ? "PROD" : "DEV";
    const clients = getStore().clients.filter((c) => c.key_env === keyEnv);
    if (!clients.length) {
      return {
        rc: 400,
        resMsg: keyEnv === "PROD" ? "상용 키가 없습니다." : "개발용 키가 없습니다.",
      };
    }
    const probes = [];
    for (const client of clients) {
      const probe = await probeClientKey(client, keyEnv);
      probes.push(probe);
      updateStore((s) => {
        const row = s.clients.find(
          (c) => c.client_id === client.client_id && c.client_key === client.client_key,
        );
        if (row) {
          row.last_probe = probe;
          row.server_authorized = probe.authorized;
          row.server_host = probe.host;
          row.server_message = probe.message;
        }
      });
    }
    return { rc: 200, resMsg: { probes, snapshot: getSnapshot() } };
  }

  return { rc: 400, resMsg: "Unknown action" };
}
