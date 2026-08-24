import { useEffect, useState } from "react";
import { handleDevelopersApi } from "./api-handler";
import { runConsoleAction } from "./console";
import { getSnapshot, subscribe } from "./store";
import type { ApiResult, Snapshot } from "./types";

export const API_PREFIX = "/developers/v1.0";

const consoleHeaders = {
  get(name: string) {
    return name.toLowerCase() === "x-client-type" ? "DEV_CENTER" : null;
  },
};

export function api(method: string, path: string, body?: unknown): ApiResult {
  return handleDevelopersApi({
    method,
    pathname: `${API_PREFIX}${path}`,
    headers: consoleHeaders,
    body,
  });
}

export function consoleAction(action: string, body: Record<string, unknown> = {}) {
  return runConsoleAction(action, body);
}

export function loadSnapshot(): Snapshot {
  return getSnapshot();
}

export function useSnapshot() {
  const [data, setData] = useState<Snapshot>(() => getSnapshot());
  useEffect(() => {
    return subscribe(() => setData(getSnapshot()));
  }, []);
  return data;
}
