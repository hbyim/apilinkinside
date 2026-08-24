import type { KeyEnv } from "./types";

export const FILTER_HMAC_SECRET = "CS7ZyQ5CazraPp0nMd7oT6uLU9a8pRyZ";

export const FILTER_HOSTS: Record<KeyEnv, string[]> = {
  DEV: [
    "https://inside-dev.gigagenie.ai:8443",
    "https://dev.gigagenie.ai:30111",
    "https://dev.gigagenie.ai:13089",
  ],
  PROD: [
    "https://inside.gigagenie.ai:8443",
    "https://172.31.8.102:8443",
  ],
};

const SETTINGS_KEY = "apilinkinside-filter-settings";

export interface FilterSettings {
  secret: string;
  devHosts: string;
  prodHosts: string;
}

export function defaultFilterSettings(): FilterSettings {
  return {
    secret: FILTER_HMAC_SECRET,
    devHosts: FILTER_HOSTS.DEV.join("\n"),
    prodHosts: FILTER_HOSTS.PROD.join("\n"),
  };
}

export function loadFilterSettings(): FilterSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultFilterSettings();
    return { ...defaultFilterSettings(), ...(JSON.parse(raw) as FilterSettings) };
  } catch {
    return defaultFilterSettings();
  }
}

export function saveFilterSettings(settings: FilterSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function hostsFor(env: KeyEnv, settings = loadFilterSettings()): string[] {
  const text = env === "PROD" ? settings.prodHosts : settings.devHosts;
  return text
    .split(/[\n,]+/)
    .map((item) => item.trim().replace(/\/$/, ""))
    .filter(Boolean);
}
