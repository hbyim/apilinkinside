import type { IncomingMessage, ServerResponse } from "node:http";
import { createHmac, randomInt } from "node:crypto";
import https from "node:https";
import http from "node:http";
import type { Plugin } from "vite";

const DEFAULT_SECRET = "CS7ZyQ5CazraPp0nMd7oT6uLU9a8pRyZ";
const DEFAULT_HOSTS: Record<string, string[]> = {
  DEV: [
    "https://inside-dev.gigagenie.ai:8443",
    "https://dev.gigagenie.ai:30111",
    "https://dev.gigagenie.ai:13089",
  ],
  PROD: ["https://inside.gigagenie.ai:8443", "https://172.31.8.102:8443"],
};

const insecureHttps = new https.Agent({ rejectUnauthorized: false });

function pad(value: number, length = 2) {
  return String(value).padStart(length, "0");
}

function makeTimestamp(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}Z${pad(randomInt(0, 10000), 4)}`;
}

function makeSignature(secret: string, timestamp: string, path: string) {
  return createHmac("sha256", secret).update(`${timestamp}${path}`).digest("base64");
}

function readBody(req: IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseRc(body: unknown): number | undefined {
  if (!body || typeof body !== "object") return undefined;
  const record = body as Record<string, unknown>;
  const value = record.rc ?? record.resultCode ?? record.result_cd ?? record.resultCd;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function isAccepted(rc: number | undefined, httpStatus: number, body: unknown) {
  if (rc === 200 || rc === 201 || rc === 521) return true;
  if (body === null || body === undefined || body === "") return false;
  return httpStatus >= 200 && httpStatus < 300;
}

function asMessage(body: unknown, fallback: string) {
  if (!body) return fallback;
  if (typeof body === "string") return body.slice(0, 400);
  if (typeof body === "object") {
    const record = body as Record<string, unknown>;
    const msg = record.resMsg ?? record.resultMsg ?? record.result_msg ?? record.message;
    if (typeof msg === "string") return msg;
    try {
      return JSON.stringify(body).slice(0, 400);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function requestOnce(
  url: string,
  method: string,
  headers: Record<string, string>,
  body?: string,
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === "https:" ? https : http;
    const req = lib.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers,
        agent: parsed.protocol === "https:" ? insecureHttps : undefined,
        timeout: 12000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on("end", () =>
          resolve({ status: res.statusCode || 0, text: Buffer.concat(chunks).toString("utf8") }),
        );
      },
    );
    req.on("timeout", () => {
      req.destroy();
      reject(new Error(`timeout: ${url}`));
    });
    req.on("error", reject);
    if (body && method !== "GET") req.write(body);
    req.end();
  });
}

async function callHost(origin: string, method: string, path: string, secret: string, body?: unknown) {
  const started = Date.now();
  const timestamp = makeTimestamp();
  const signature = makeSignature(secret, timestamp, path);
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const url = `${origin}${path}`;
  try {
    const response = await requestOnce(
      url,
      method,
      {
        "Content-Type": "application/json;charset=UTF-8",
        "X-Client-Type": "DEV_CENTER",
        "X-Auth-Timestamp": timestamp,
        "X-Auth-Signature": signature,
        ...(payload ? { "Content-Length": String(Buffer.byteLength(payload)) } : {}),
      },
      payload,
    );
    let parsed: unknown = response.text;
    try {
      parsed = response.text ? JSON.parse(response.text) : null;
    } catch {
      parsed = response.text;
    }
    const rc = parseRc(parsed);
    return {
      ok: response.status >= 200 && response.status < 300,
      accepted: isAccepted(rc, response.status, parsed),
      authorized: false,
      host: origin.replace(/^https?:\/\//, ""),
      url,
      http_status: response.status,
      rc,
      body: parsed,
      message: asMessage(parsed, `${response.status}`),
      latency_ms: Date.now() - started,
    };
  } catch (error) {
    return {
      ok: false,
      accepted: false,
      authorized: false,
      host: origin.replace(/^https?:\/\//, ""),
      url,
      body: null,
      message: error instanceof Error ? error.message : String(error),
      latency_ms: Date.now() - started,
    };
  }
}

function isFilterPath(url = "") {
  const path = url.split("?")[0];
  return path === "/api/filter" || path === "/apilinkinside/api/filter";
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ message: "POST only" }));
    return;
  }
  try {
    const payload = JSON.parse((await readBody(req)) || "{}") as {
      env?: string;
      method?: string;
      path?: string;
      body?: unknown;
      secret?: string;
      hosts?: string[];
    };
    const env = payload.env === "PROD" ? "PROD" : "DEV";
    const method = String(payload.method || "GET").toUpperCase();
    const path = String(payload.path || "");
    if (!path.startsWith("/developers/")) {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ message: "path must start with /developers/" }));
      return;
    }
    const secret = String(payload.secret || DEFAULT_SECRET);
    const hosts = (payload.hosts?.length ? payload.hosts : DEFAULT_HOSTS[env])
      .map((item) => String(item).trim().replace(/\/$/, ""))
      .filter((item) => /^https?:\/\//.test(item));
    let last = null;
    for (const origin of hosts) {
      last = await callHost(origin, method, path, secret, payload.body);
      if (last.ok || last.http_status) break;
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify(
        last || {
          ok: false,
          accepted: false,
          authorized: false,
          host: "",
          url: path,
          body: null,
          message: "Filtering 서버에 연결하지 못했습니다.",
          latency_ms: 0,
        },
      ),
    );
  } catch (error) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ message: error instanceof Error ? error.message : String(error) }));
  }
}

export function filterProxyPlugin(): Plugin {
  const attach = (server: { middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => {
      if (!isFilterPath(req.url || "")) {
        next();
        return;
      }
      void handle(req, res);
    });
  };
  return {
    name: "filter-proxy",
    configureServer(server) {
      attach(server);
    },
    configurePreviewServer(server) {
      attach(server);
    },
  };
}
