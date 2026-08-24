import type { IssuedKey } from "./keys";

const STORAGE_KEY = "ginside-keys-v2";

export function loadKeys(): IssuedKey[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as IssuedKey[]) : [];
  } catch {
    return [];
  }
}

export function saveKeys(keys: IssuedKey[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}
