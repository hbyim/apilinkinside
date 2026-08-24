/** adp-if HttpClientFilteringAPI timestamp: local time + literal Z + 4-digit rValue */
export function createTimestamp(date = new Date()): string {
  const pad = (n: number, len = 2) => String(n).padStart(len, "0");
  const r = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}Z${r}`;
}

function toBase64(bytes: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

export async function hmacSha256Base64(secret: string, data: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

export async function hmacSha256Hex(secret: string, data: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const FILTER_HMAC_SECRET = "CS7ZyQ5CazraPp0nMd7oT6uLU9a8pRyZ";

export async function createFilterAuth(path: string, secret = FILTER_HMAC_SECRET) {
  const timestamp = createTimestamp();
  return {
    timestamp,
    signature: await hmacSha256Base64(secret, `${timestamp}${path}`),
    path,
  };
}

/** ginside /v2/authorize: HMAC-SHA256(hex) of clientId:clientKey:timestamp with client_secret */
export async function createAgentAuth(clientId: string, clientKey: string, clientSecret: string) {
  const timestamp = createTimestamp().replace(/Z\d{4}$/, "Z");
  return {
    timestamp,
    signature: await hmacSha256Hex(clientSecret, `${clientId}:${clientKey}:${timestamp}`),
  };
}
