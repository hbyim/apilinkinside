/** adp-api CommonUtil.getBase64Encoding_v2(seed) = Base64(seed + ":" + epochMillis) */
export function encodeBase64V2(seed: string, at = Date.now()): string {
  const bytes = new TextEncoder().encode(`${seed}:${at}`);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

export type KeyEnv = "DEV" | "PROD";
export type ClientType = "GINSIDE" | "GPLUG2";

export interface IssuedKey {
  id: string;
  env: KeyEnv;
  client_type: ClientType;
  client_id: string;
  client_key: string;
  client_secret: string;
  device_name: string;
  factory_name: string;
  model_num: string;
  display_yn: "Y" | "N";
  camera_yn: "Y" | "N";
  bluetooth_yn: "Y" | "N";
  os_type?: "ios" | "android";
  pkg_name?: string;
  created_at: string;
  filter_host?: string;
  filter_registered?: boolean;
  filter_authorized?: boolean;
  filter_message?: string;
}

export function issueDevKey(serviceSeed: string) {
  const t = Date.now();
  return {
    client_id: encodeBase64V2(serviceSeed || "INSIDE", t),
    client_key: encodeBase64V2("client_key", t + 1),
    client_secret: encodeBase64V2("client_secret", t + 2),
  };
}

export function issueProdKey(clientId: string) {
  const t = Date.now();
  return {
    client_id: clientId,
    client_key: encodeBase64V2("client_key_cb", t),
    client_secret: encodeBase64V2("client_secret_cb", t + 1),
  };
}
