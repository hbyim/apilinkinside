import type { AppStore, BizProposal, InsideDevice } from "./types";

const STORAGE_KEY = "ginside-console-v3";

const empty: AppStore = { proposal: null, devices: [] };

export function loadStore(): AppStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...empty };
    return { ...empty, ...(JSON.parse(raw) as AppStore) };
  } catch {
    return { ...empty };
  }
}

export function saveStore(store: AppStore) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function saveProposal(proposal: BizProposal) {
  const store = loadStore();
  store.proposal = proposal;
  saveStore(store);
}

export function upsertDevice(device: InsideDevice) {
  const store = loadStore();
  const idx = store.devices.findIndex((d) => d.serviceSeq === device.serviceSeq);
  if (idx >= 0) store.devices[idx] = device;
  else store.devices.unshift(device);
  saveStore(store);
}

export function removeDevice(serviceSeq: string) {
  const store = loadStore();
  store.devices = store.devices.filter((d) => d.serviceSeq !== serviceSeq);
  saveStore(store);
}
