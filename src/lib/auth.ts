/** adp-if HttpClientFilteringAPI: local time + literal Z + 4-digit rValue */
export function createTimestamp(date = new Date()): string {
  const yyyy = date.getFullYear();
  const MM = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const HH = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const SSS = String(date.getMilliseconds()).padStart(3, "0");
  const RRRR = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");
  return `${yyyy}-${MM}-${dd}T${HH}:${mm}:${ss}.${SSS}Z${RRRR}`;
}

/** HMAC 대상은 쿼리를 뺀 path 문자열 그대로(인코딩 유지). URL 파서는 %2F를 풀어 HMAC가 깨진다. */
export function extractUri(urlOrPath: string): string {
  const withoutQuery = urlOrPath.split("?")[0] ?? urlOrPath;
  if (!withoutQuery.startsWith("http")) return withoutQuery;
  try {
    const url = new URL(withoutQuery);
    return `${url.pathname}${url.search}`.replace(/\?$/, "") || url.pathname;
  } catch {
    return withoutQuery;
  }
}

function toBase64(bytes: ArrayBuffer): string {
  const bin = String.fromCharCode(...new Uint8Array(bytes));
  return btoa(bin);
}

export async function createSignature(
  secretKey: string,
  timestamp: string,
  signParam1 = "",
  signParam2 = "",
  signParam3 = "",
): Promise<string> {
  const data = `${timestamp}${signParam1}${signParam2}${signParam3}`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return toBase64(signature);
}

export async function createRequestAuth(secretKey: string, requestUri: string) {
  const timestamp = createTimestamp();
  const uri = extractUri(requestUri);
  return {
    timestamp,
    signature: await createSignature(secretKey, timestamp, uri),
    uri,
  };
}
