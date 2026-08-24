import { createRequestAuth, createTimestamp } from "./auth";
import { generateClientId, generateClientKey, generateClientSecret, generateServiceCode } from "./keys";
import { probeClientKey } from "./probe";
import { getSnapshot, getStore, resetStore, updateStore } from "./store";
import type { ApiResult, Client, KeyEnv } from "./types";

export async function runConsoleAction(
  action: string,
  body: Record<string, unknown> = {},
): Promise<ApiResult> {
  if (action === "reset") {
    resetStore();
    return { rc: 200, resMsg: getSnapshot() };
  }

  if (action === "preview-keys") {
    return {
      rc: 200,
      resMsg: {
        client_id: String(body.client_id || generateClientId()),
        client_key: generateClientKey(),
        client_secret: generateClientSecret(),
        service_code: generateServiceCode(String(body.prefix || "ME")),
        timestamp: createTimestamp(),
      },
    };
  }

  if (action === "sign") {
    const secret = String(body.secret_key ?? "apilink-demo-secret");
    const uri = String(body.uri ?? "/developers/v1.0/client");
    return { rc: 200, resMsg: await createRequestAuth(secret, uri) };
  }

  if (action === "issue-key") {
    const keyEnv: KeyEnv = body.key_env === "PROD" ? "PROD" : "DEV";
    const clientId = String(body.client_id || generateClientId());
    const clientKey = String(body.client_key || generateClientKey());
    const clientSecret = String(body.client_secret || generateClientSecret());
    updateStore((store) => {
      if (!store.devices.some((d) => d.client_id === clientId)) {
        store.devices.push({
          client_id: clientId,
          device_name: String(body.device_name || "gigagenie_inside"),
          factory_name: String(body.factory_name || "KT"),
          model_num: String(body.model_num || "GiGAGenie"),
          display_yn: body.display_yn === "Y" ? "Y" : "N",
          camera_yn: body.camera_yn === "Y" ? "Y" : "N",
          bluetooth_yn: body.bluetooth_yn === "Y" ? "Y" : "N",
        });
        store.uuidCounts.push({
          client_id: clientId,
          max_cnt: Number(body.max_cnt || 100),
          uuid_cnt: 0,
        });
      }
      if (!store.clients.some((c) => c.client_id === clientId && c.client_key === clientKey)) {
        store.clients.push({
          client_id: clientId,
          client_type: body.client_type === "GPLUG2" ? "GPLUG2" : "GINSIDE",
          os_type: body.os_type === "ios" ? "ios" : body.os_type === "android" ? "android" : undefined,
          pkg_name: body.pkg_name ? String(body.pkg_name) : undefined,
          client_key: clientKey,
          client_secret: clientSecret,
          voice_collect_flag: body.voice_collect_flag === "N" ? "N" : "Y",
          key_env: keyEnv,
          created_at: new Date().toISOString(),
        });
      }
    });
    return {
      rc: 200,
      resMsg: {
        client_id: clientId,
        client_key: clientKey,
        client_secret: clientSecret,
        key_env: keyEnv,
        snapshot: getSnapshot(),
      },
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
      if (row) row.last_probe = probe;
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
        if (row) row.last_probe = probe;
      });
    }
    return { rc: 200, resMsg: { probes, snapshot: getSnapshot() } };
  }

  return { rc: 400, resMsg: "Unknown action" };
}
