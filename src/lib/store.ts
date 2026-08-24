import { emptyStore } from "./seed";
import type { ApiLog, Snapshot, StoreData } from "./types";

const STORAGE_KEY = "apilinkinside-store-v1";
const listeners = new Set<() => void>();

let cache: StoreData | null = null;

function persist(data: StoreData) {
  cache = data;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* ignore quota */
  }
  listeners.forEach((fn) => fn());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getStore(): StoreData {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      cache = JSON.parse(raw) as StoreData;
      return cache;
    }
  } catch {
    /* fall through */
  }
  const initial = emptyStore();
  persist(initial);
  return initial;
}

export function updateStore(mutator: (store: StoreData) => void): StoreData {
  const store = structuredClone(getStore());
  mutator(store);
  persist(store);
  return store;
}

export function resetStore(): StoreData {
  const initial = emptyStore();
  persist(initial);
  return initial;
}

export function appendLog(entry: Omit<ApiLog, "id" | "at">) {
  updateStore((store) => {
    store.logs.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: new Date().toISOString(),
      ...entry,
    });
    store.logs = store.logs.slice(0, 200);
  });
}

export function getSnapshot(): Snapshot {
  const store = getStore();
  return {
    deviceCount: store.devices.length,
    clientCount: store.clients.length,
    devKeyCount: store.clients.filter((c) => c.key_env === "DEV").length,
    prodKeyCount: store.clients.filter((c) => c.key_env === "PROD").length,
    serviceCount: store.services.length,
    mappingCount: store.mappings.length,
    logs: store.logs.slice(0, 12),
    devices: store.devices,
    clients: store.clients,
    services: store.services,
    mappings: store.mappings,
    actTypes: store.actTypes,
    defaultServices: store.defaultServices,
    defaultActTypes: store.defaultActTypes,
    uuidCounts: store.uuidCounts,
  };
}
