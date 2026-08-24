import type { IncomingMessage, ServerResponse } from "node:http";
import { createHmac, randomInt } from "node:crypto";
import https from "node:https";
import http from "node:http";
import type { Plugin } from "vite";

const SECRET = "CS7ZyQ5CazraPp0nMd7oT6uLU9a8pRyZ";
const HOSTS: Record<string, string[]> = {
  DEV: ["https://inside-dev.gigagenie.ai:8443", "https://dev.gigagenie.ai:30111"],
  PROD: ["https://inside.gigagenie.ai:8443", "https://172.31.8.102:8443"],
};

const insecureHttps = new https.Agent({ rejectUnauthorized: false });

function pad(n: number, len = 2) {
  return String(n).padStart(len, "0");
}

function timestamp(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}Z${pad(randomInt(0, 10000), 4)}`;
}

function readBody(req: IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function requestOnce(url: string, method: string, headers: Record<string, string>, body?: string) {
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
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
        res.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
        res.on("end", () => resolve({ status: res.statusCode || 0, text: Buffer.concat(chunks).toString("utf8") }));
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
    const secret = String(payload.secret || SECRET);
    const hosts = (payload.hosts?.length ? payload.hosts : HOSTS[env])
      .map((item) => String(item).trim().replace(/\/$/, ""))
      .filter((item) => /^https?:\/\//.test(item));
    const ts = timestamp();
    const signature = createHmac("sha256", secret).update(`${ts}${path}`).digest("base64");
    const jsonBody = payload.body === undefined ? undefined : JSON.stringify(payload.body);
    let last: Record<string, unknown> | null = null;
    for (const origin of hosts) {
      const started = Date.now();
      const url = `${origin}${path}`;
      try {
        const response = await requestOnce(
          url,
          method,
          {
            "Content-Type": "application/json;charset=UTF-8",
            "X-Client-Type": "DEV_CENTER",
            "X-Auth-Timestamp": ts,
            "X-Auth-Signature": signature,
            ...(jsonBody ? { "Content-Length": String(Buffer.byteLength(jsonBody)) } : {}),
          },
          jsonBody,
        );
        let parsed: unknown = response.text;
        try {
          parsed = response.text ? JSON.parse(response.text) : null;
        } catch {
          parsed = response.text;
        }
        last = {
          ok: response.status >= 200 && response.status < 300,
          host: origin.replace(/^https?:\/\//, ""),
          url,
          http_status: response.status,
          body: parsed,
          message: typeof parsed === "string" ? parsed.slice(0, 300) : JSON.stringify(parsed).slice(0, 300),
          latency_ms: Date.now() - started,
        };
        if (last.ok || last.http_status) break;
      } catch (error) {
        last = {
          ok: false,
          host: origin.replace(/^https?:\/\//, ""),
          url,
          body: null,
          message: error instanceof Error ? error.message : String(error),
          latency_ms: Date.now() - started,
        };
      }
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(last || { ok: false, message: "Filtering 서버에 연결하지 못했습니다." }));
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
    configureServer: attach,
    configurePreviewServer: attach,
  };
}
