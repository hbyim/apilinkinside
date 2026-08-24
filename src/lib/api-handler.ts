import { appendLog, getStore, updateStore } from "./store";
import type {
  ActTypeRecord,
  ApiResult,
  Client,
  ClientType,
  Device,
  OsType,
  Service,
  Yn,
} from "./types";

const REQUIRED_CLIENT_TYPE = "DEV_CENTER";

function ok(resMsg: unknown = "success"): ApiResult {
  return { rc: 200, resMsg };
}

function err(rc: number, resMsg: string): ApiResult {
  return { rc, resMsg };
}

function yn(value: unknown, fallback?: Yn): Yn | undefined {
  if (value === "Y" || value === "N") return value;
  return fallback;
}

function missing(body: Record<string, unknown>, fields: string[]) {
  return fields.filter((field) => {
    const value = body[field];
    return value === undefined || value === null || value === "";
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function publicClient(client: Client) {
  return {
    client_id: client.client_id,
    client_type: client.client_type,
    os_type: client.os_type,
    pkg_name: client.pkg_name,
    client_key: client.client_key,
    client_secret: client.client_secret,
    voice_collect_flag: client.voice_collect_flag,
  };
}

function publicService(service: Service) {
  return {
    service_code: service.service_code,
    service_name: service.service_name,
    use_camera: service.use_camera,
    use_bluetooth: service.use_bluetooth,
    use_display: service.use_display,
    default_service_yn: service.default_service_yn,
  };
}

function validateClientPayload(body: Record<string, unknown>, partial = false) {
  const clientType = body.client_type as ClientType | undefined;
  if (!partial && !clientType) return "client_type은 필수입니다.";
  if (clientType && !["GINSIDE", "GPLUG2"].includes(clientType)) {
    return "client_type은 GPLUG2 또는 GINSIDE 이어야 합니다.";
  }
  if (clientType === "GPLUG2") {
    if (!body.os_type || !["ios", "android"].includes(String(body.os_type))) {
      return "GPLUG2는 os_type(ios|android)이 필수입니다.";
    }
    if (!body.pkg_name) return "GPLUG2는 pkg_name이 필수입니다.";
  }
  if (body.voice_collect_flag && !["Y", "N"].includes(String(body.voice_collect_flag))) {
    return "voice_collect_flag는 Y 또는 N 이어야 합니다.";
  }
  return null;
}

export function handleDevelopersApi(input: {
  method: string;
  pathname: string;
  headers?: { get: (name: string) => string | null };
  body?: unknown;
}): ApiResult {
  const clientType = input.headers?.get("x-client-type") ?? input.headers?.get("X-Client-Type");
  if (clientType && clientType !== REQUIRED_CLIENT_TYPE) {
    const result = err(400, "X-Client-Type must be DEV_CENTER");
    appendLog({
      method: input.method,
      path: input.pathname,
      rc: result.rc,
      resMsg: String(result.resMsg),
    });
    return result;
  }

  const result = route(input);
  appendLog({
    method: input.method,
    path: input.pathname,
    rc: result.rc,
    resMsg: typeof result.resMsg === "string" ? result.resMsg : "success",
  });
  return result;
}

function route(input: { method: string; pathname: string; body?: unknown }): ApiResult {
  const method = input.method.toUpperCase();
  const parts = input.pathname
    .replace(/^\/developers\/v1\.0\/?/, "")
    .split("/")
    .filter(Boolean)
    .map(decode);
  const body = asRecord(input.body);
  const [a, b, c, d] = parts;

  if (a === "device" && method === "POST" && !b) return createDevice(body);
  if (a === "device" && b === "cnt" && c && method === "GET") return getUuidCount(c);
  if (a === "device" && b && method === "GET") return getDevice(b);
  if (a === "device" && b && method === "DELETE") return deleteDevice(b);
  if (a === "device" && b && method === "PUT") return updateDevice(b, body);

  if (a === "client" && method === "POST" && !b) return createClient(body);
  if (a === "client" && b && c === "service" && d && method === "POST") return mapService(b, d);
  if (a === "client" && b && c === "service" && d && method === "DELETE") return unmapService(b, d);
  if (a === "client" && b && c === "services" && method === "POST") return bulkMap(b, body);
  if (a === "client" && b && c && method === "GET") return getClient(b, c);
  if (a === "client" && b && c && method === "DELETE") return deleteClient(b, c);
  if (a === "client" && b && c && method === "PUT") return updateClient(b, c, body);
  if (a === "client" && b && method === "GET") return listClients(b);
  if (a === "client" && b && method === "DELETE") return deleteClients(b);

  if (a === "service" && method === "POST" && !b) return createService(body);
  if (a === "service" && b && method === "GET") return getService(b);
  if (a === "service" && b && method === "DELETE") return deleteService(b);
  if (a === "service" && b && method === "PUT") return updateService(b, body);

  if (a === "client-services" && b && method === "GET") return listMappedServices(b);

  if (a === "acttype" && b && method === "POST") return upsertActType("actTypes", b, body, true);
  if (a === "acttype" && b && method === "GET") return getActType("actTypes", b);
  if (a === "acttype" && b && method === "DELETE") return deleteActType("actTypes", b);
  if (a === "acttype" && b && method === "PUT") return upsertActType("actTypes", b, body, false);

  if (a === "defaultservice" && method === "POST" && !b) return createNamedService("defaultServices", body);
  if (a === "defaultservice" && b && method === "GET") return getNamedService("defaultServices", b);
  if (a === "defaultservice" && b && method === "DELETE") return deleteNamedService("defaultServices", b);
  if (a === "defaultservice" && b && method === "PUT") return updateNamedService("defaultServices", b, body);

  if (a === "defaultacttype" && b && method === "POST") return upsertActType("defaultActTypes", b, body, true);
  if (a === "defaultacttype" && b && method === "GET") return getActType("defaultActTypes", b);
  if (a === "defaultacttype" && b && method === "DELETE") return deleteActType("defaultActTypes", b);
  if (a === "defaultacttype" && b && method === "PUT") return upsertActType("defaultActTypes", b, body, false);

  return err(400, "지원하지 않는 API 경로입니다.");
}

function createDevice(body: Record<string, unknown>): ApiResult {
  const fields = [
    "client_id",
    "device_name",
    "factory_name",
    "model_num",
    "display_yn",
    "camera_yn",
    "bluetooth_yn",
  ];
  const missed = missing(body, fields);
  if (missed.length) return err(400, `필수 파라미터 누락: ${missed.join(", ")}`);
  const store = getStore();
  if (store.devices.some((d) => d.client_id === body.client_id)) {
    return err(521, "Duplicate Registration");
  }
  const device: Device = {
    client_id: String(body.client_id),
    device_name: String(body.device_name),
    factory_name: String(body.factory_name),
    model_num: String(body.model_num),
    display_yn: yn(body.display_yn, "N")!,
    camera_yn: yn(body.camera_yn, "N")!,
    bluetooth_yn: yn(body.bluetooth_yn, "N")!,
  };
  updateStore((s) => {
    s.devices.push(device);
    if (!s.uuidCounts.some((u) => u.client_id === device.client_id)) {
      s.uuidCounts.push({ client_id: device.client_id, max_cnt: 100, uuid_cnt: 0 });
    }
  });
  return ok();
}

function getDevice(id: string): ApiResult {
  const device = getStore().devices.find((d) => d.client_id === id);
  if (!device) return err(520, "Item Not Found");
  return ok({ device });
}

function deleteDevice(id: string): ApiResult {
  const store = getStore();
  if (!store.devices.some((d) => d.client_id === id)) return err(520, "Item Not Found");
  updateStore((s) => {
    s.devices = s.devices.filter((d) => d.client_id !== id);
    s.clients = s.clients.filter((c) => c.client_id !== id);
    s.mappings = s.mappings.filter((m) => m.client_id !== id);
    s.uuidCounts = s.uuidCounts.filter((u) => u.client_id !== id);
  });
  return ok();
}

function updateDevice(id: string, body: Record<string, unknown>): ApiResult {
  const fields = ["device_name", "factory_name", "model_num", "display_yn", "camera_yn", "bluetooth_yn"];
  const missed = missing(body, fields);
  if (missed.length) return err(400, `필수 파라미터 누락: ${missed.join(", ")}`);
  const store = getStore();
  if (!store.devices.some((d) => d.client_id === id)) return err(520, "Item Not Found");
  updateStore((s) => {
    const device = s.devices.find((d) => d.client_id === id);
    if (!device) return;
    device.device_name = String(body.device_name);
    device.factory_name = String(body.factory_name);
    device.model_num = String(body.model_num);
    device.display_yn = yn(body.display_yn, device.display_yn)!;
    device.camera_yn = yn(body.camera_yn, device.camera_yn)!;
    device.bluetooth_yn = yn(body.bluetooth_yn, device.bluetooth_yn)!;
  });
  return ok();
}

function createClient(body: Record<string, unknown>): ApiResult {
  const required = ["client_id", "client_type", "client_key", "client_secret"];
  const missed = missing(body, required);
  if (missed.length) return err(400, `필수 파라미터 누락: ${missed.join(", ")}`);
  const invalid = validateClientPayload(body);
  if (invalid) return err(400, invalid);
  const store = getStore();
  if (store.clients.some((c) => c.client_id === body.client_id && c.client_key === body.client_key)) {
    return err(521, "Duplicate Registration");
  }
  const client: Client = {
    client_id: String(body.client_id),
    client_type: body.client_type as ClientType,
    os_type: body.os_type as OsType | undefined,
    pkg_name: body.pkg_name ? String(body.pkg_name) : undefined,
    client_key: String(body.client_key),
    client_secret: String(body.client_secret),
    voice_collect_flag: yn(body.voice_collect_flag, "Y")!,
    key_env: body.key_env === "PROD" ? "PROD" : "DEV",
    created_at: new Date().toISOString(),
  };
  updateStore((s) => {
    s.clients.push(client);
  });
  return ok();
}

function getClient(id: string, key: string): ApiResult {
  const client = getStore().clients.find((c) => c.client_id === id && c.client_key === key);
  if (!client) return err(520, "Item Not Found");
  return ok({ client: publicClient(client) });
}

function listClients(id: string): ApiResult {
  const clients = getStore().clients.filter((c) => c.client_id === id);
  if (!clients.length) return err(520, "Item Not Found");
  return ok({ clients: clients.map(publicClient) });
}

function deleteClient(id: string, key: string): ApiResult {
  const store = getStore();
  if (!store.clients.some((c) => c.client_id === id && c.client_key === key)) {
    return err(520, "Item Not Found");
  }
  updateStore((s) => {
    s.clients = s.clients.filter((c) => !(c.client_id === id && c.client_key === key));
  });
  return ok();
}

function deleteClients(id: string): ApiResult {
  const store = getStore();
  if (!store.clients.some((c) => c.client_id === id)) return err(520, "Item Not Found");
  updateStore((s) => {
    s.clients = s.clients.filter((c) => c.client_id !== id);
    s.mappings = s.mappings.filter((m) => m.client_id !== id);
  });
  return ok();
}

function updateClient(id: string, key: string, body: Record<string, unknown>): ApiResult {
  const required = ["client_type", "client_secret"];
  const missed = missing(body, required);
  if (missed.length) return err(400, `필수 파라미터 누락: ${missed.join(", ")}`);
  const invalid = validateClientPayload(body);
  if (invalid) return err(400, invalid);
  const store = getStore();
  if (!store.clients.some((c) => c.client_id === id && c.client_key === key)) {
    return err(520, "Item Not Found");
  }
  updateStore((s) => {
    const client = s.clients.find((c) => c.client_id === id && c.client_key === key);
    if (!client) return;
    client.client_type = body.client_type as ClientType;
    client.os_type = body.os_type as OsType | undefined;
    client.pkg_name = body.pkg_name ? String(body.pkg_name) : undefined;
    client.client_secret = String(body.client_secret);
    client.voice_collect_flag = yn(body.voice_collect_flag, client.voice_collect_flag)!;
  });
  return ok();
}

function createService(body: Record<string, unknown>): ApiResult {
  return createNamedService("services", body);
}

function getService(code: string): ApiResult {
  return getNamedService("services", code);
}

function deleteService(code: string): ApiResult {
  return deleteNamedService("services", code);
}

function updateService(code: string, body: Record<string, unknown>): ApiResult {
  return updateNamedService("services", code, body);
}

function serviceFromBody(body: Record<string, unknown>): Service | ApiResult {
  const fields = ["service_code", "use_camera", "use_bluetooth", "use_display", "default_service_yn"];
  const missed = missing(body, fields);
  if (missed.length) return err(400, `필수 파라미터 누락: ${missed.join(", ")}`);
  return {
    service_code: String(body.service_code),
    service_name: body.service_name ? String(body.service_name) : undefined,
    use_camera: yn(body.use_camera, "N")!,
    use_bluetooth: yn(body.use_bluetooth, "N")!,
    use_display: yn(body.use_display, "N")!,
    default_service_yn: yn(body.default_service_yn, "N")!,
  };
}

function createNamedService(
  collection: "services" | "defaultServices",
  body: Record<string, unknown>,
): ApiResult {
  const parsed = serviceFromBody(body);
  if ("rc" in parsed) return parsed;
  const store = getStore();
  if (store[collection].some((s) => s.service_code === parsed.service_code)) {
    return err(521, "Duplicate Registration");
  }
  updateStore((s) => {
    s[collection].push(parsed);
  });
  return ok();
}

function getNamedService(collection: "services" | "defaultServices", code: string): ApiResult {
  const service = getStore()[collection].find((s) => s.service_code === code);
  if (!service) return err(520, "Item Not Found");
  return ok({ service: publicService(service) });
}

function deleteNamedService(collection: "services" | "defaultServices", code: string): ApiResult {
  const store = getStore();
  if (!store[collection].some((s) => s.service_code === code)) {
    return err(520, "Item Not Found");
  }
  updateStore((s) => {
    s[collection] = s[collection].filter((item) => item.service_code !== code);
    if (collection === "services") {
      s.mappings = s.mappings.filter((m) => m.service_code !== code);
    }
  });
  return ok();
}

function updateNamedService(
  collection: "services" | "defaultServices",
  code: string,
  body: Record<string, unknown>,
): ApiResult {
  const parsed = serviceFromBody(body);
  if ("rc" in parsed) return parsed;
  const store = getStore();
  if (!store[collection].some((s) => s.service_code === code)) {
    return err(520, "Item Not Found");
  }
  updateStore((s) => {
    const idx = s[collection].findIndex((item) => item.service_code === code);
    if (idx >= 0) s[collection][idx] = parsed;
  });
  return ok();
}

function mapService(id: string, code: string): ApiResult {
  const store = getStore();
  if (!store.clients.some((c) => c.client_id === id)) return err(520, "Item Not Found");
  if (!store.services.some((s) => s.service_code === code)) return err(520, "Item Not Found");
  if (store.mappings.some((m) => m.client_id === id && m.service_code === code)) {
    return err(521, "Duplicate Registration");
  }
  updateStore((s) => {
    s.mappings.push({ client_id: id, service_code: code });
  });
  return ok();
}

function unmapService(id: string, code: string): ApiResult {
  const store = getStore();
  if (!store.mappings.some((m) => m.client_id === id && m.service_code === code)) {
    return err(520, "Item Not Found");
  }
  updateStore((s) => {
    s.mappings = s.mappings.filter((m) => !(m.client_id === id && m.service_code === code));
  });
  return ok();
}

function bulkMap(id: string, body: Record<string, unknown>): ApiResult {
  const action = String(body.action ?? "");
  const services = Array.isArray(body.services) ? body.services.map(String) : [];
  if (!["add", "delete"].includes(action) || !services.length) {
    return err(400, "action(add|delete)과 services 배열이 필요합니다.");
  }
  const store = getStore();
  if (!store.clients.some((c) => c.client_id === id)) return err(520, "Item Not Found");
  if (action === "add") {
    const unknown = services.filter((code) => !store.services.some((s) => s.service_code === code));
    if (unknown.length) return err(520, `Item Not Found: ${unknown.join(", ")}`);
  }
  updateStore((s) => {
    if (action === "add") {
      for (const code of services) {
        if (!s.mappings.some((m) => m.client_id === id && m.service_code === code)) {
          s.mappings.push({ client_id: id, service_code: code });
        }
      }
    } else {
      s.mappings = s.mappings.filter((m) => !(m.client_id === id && services.includes(m.service_code)));
    }
  });
  return ok();
}

function listMappedServices(id: string): ApiResult {
  const store = getStore();
  if (!store.clients.some((c) => c.client_id === id) && !store.devices.some((d) => d.client_id === id)) {
    return err(520, "Item Not Found");
  }
  const services = store.mappings
    .filter((m) => m.client_id === id)
    .map((m) => store.services.find((s) => s.service_code === m.service_code))
    .filter((s): s is Service => Boolean(s))
    .map(publicService);
  return ok({ services });
}

function upsertActType(
  collection: "actTypes" | "defaultActTypes",
  code: string,
  body: Record<string, unknown>,
  create: boolean,
): ApiResult {
  if (!body.act_type) return err(400, "act_type은 필수입니다.");
  const store = getStore();
  const exists = store[collection].some((a) => a.service_code === code);
  if (create && exists) return err(521, "Duplicate Registration");
  if (!create && !exists) return err(520, "Item Not Found");
  updateStore((s) => {
    const current = s[collection].find((a) => a.service_code === code);
    if (current) {
      current.act_type = String(body.act_type);
      current.use_flag = "Y";
    } else {
      s[collection].push({
        service_code: code,
        act_type: String(body.act_type),
        use_flag: "Y",
      });
    }
  });
  return ok();
}

function getActType(collection: "actTypes" | "defaultActTypes", code: string): ApiResult {
  const store = getStore();
  const act = store[collection].find((a) => a.service_code === code);
  const service = store[collection === "actTypes" ? "services" : "defaultServices"].find(
    (s) => s.service_code === code,
  );
  if (!act && !service) return err(520, "Item Not Found");
  const merged: Service & ActTypeRecord = {
    service_code: code,
    use_camera: service?.use_camera ?? "N",
    use_bluetooth: service?.use_bluetooth ?? "N",
    use_display: service?.use_display ?? "N",
    default_service_yn: service?.default_service_yn ?? "N",
    act_type: act?.act_type ?? "",
    use_flag: act?.use_flag ?? "N",
  };
  return ok({
    service: {
      ...publicService(merged),
      act_type: merged.act_type,
      use_flag: merged.use_flag,
    },
  });
}

function deleteActType(collection: "actTypes" | "defaultActTypes", code: string): ApiResult {
  const store = getStore();
  if (!store[collection].some((a) => a.service_code === code)) {
    return err(520, "Item Not Found");
  }
  updateStore((s) => {
    const record = s[collection].find((a) => a.service_code === code);
    if (record) record.use_flag = "N";
  });
  return ok();
}

function getUuidCount(id: string): ApiResult {
  const store = getStore();
  const row = store.uuidCounts.find((u) => u.client_id === id);
  if (!row && !store.devices.some((d) => d.client_id === id)) {
    return err(520, "Item Not Found");
  }
  return ok({
    max_cnt: row?.max_cnt ?? 100,
    uuid_cnt: row?.uuid_cnt ?? 0,
  });
}
