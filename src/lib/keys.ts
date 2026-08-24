const KEY_CHARS =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$";

function randomFrom(chars: string, length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** Filtering 규격 예시와 동일한 T + 7자리 client_id */
export function generateClientId(): string {
  const n = 1_000_000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9_000_000);
  return `T${n}`;
}

export function generateClientKey(): string {
  return randomFrom(KEY_CHARS, 12);
}

export function generateClientSecret(): string {
  return randomFrom(KEY_CHARS, 32);
}

export function generateServiceCode(prefix = "ME"): string {
  const n = 10_000_000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 90_000_000);
  return `${prefix}${n}`;
}

/** adp-api CommonUtil.getBase64Encoding_v2 — INSIDE client_id 생성 규칙 */
export function encodeClientIdV2(seed: string): string {
  return btoa(`${seed}:${Date.now()}`);
}
