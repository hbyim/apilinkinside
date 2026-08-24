export function createTimestamp(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const MM = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const HH = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  const SSS = String(date.getUTCMilliseconds()).padStart(3, "0");
  const RRRR = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");
  return `${yyyy}-${MM}-${dd}T${HH}:${mm}:${ss}.${SSS}Z${RRRR}`;
}

export function extractUri(urlOrPath: string): string {
  try {
    const url = urlOrPath.startsWith("http")
      ? new URL(urlOrPath)
      : new URL(urlOrPath, "https://dev.gigagenie.ai:13089");
    return url.pathname;
  } catch {
    return urlOrPath.split("?")[0] ?? urlOrPath;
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
