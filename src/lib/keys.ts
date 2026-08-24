/** adp-api CommonUtil.getBase64Encoding_v2(seed) = Base64(seed + ":" + epochMillis) */
export function encodeBase64V2(seed: string, at = Date.now()): string {
  const bytes = new TextEncoder().encode(`${seed}:${at}`);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

export function generateClientId(seed = "INSIDE"): string {
  return encodeBase64V2(seed);
}

export function generateClientKey(env: "DEV" | "PROD" = "DEV"): string {
  return encodeBase64V2(env === "PROD" ? "client_key_cb" : "client_key");
}

export function generateClientSecret(env: "DEV" | "PROD" = "DEV"): string {
  return encodeBase64V2(env === "PROD" ? "client_secret_cb" : "client_secret", Date.now() + 1);
}

export function generateServiceCode(prefix = "ME"): string {
  const n = 10_000_000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 90_000_000);
  return `${prefix}${n}`;
}
