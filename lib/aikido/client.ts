import "server-only";
import { getConfig } from "./config";
import { logCall } from "./log";
import { handleMock } from "./mock";
import type { AikidoRequest, AikidoResponse } from "./types";

export class AikidoApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

// ---------------------------------------------------------------------------
// OAuth 2.0 client-credentials token, cached in memory until shortly before expiry.
// ---------------------------------------------------------------------------
const tokenStore = globalThis as unknown as {
  __aikidoToken?: { value: string; expiresAt: number; key: string };
  __aikidoTokenPending?: Promise<string>;
};

async function fetchToken(): Promise<string> {
  const cfg = getConfig();
  const key = `${cfg.clientId}@${cfg.host}`;
  const cached = tokenStore.__aikidoToken;
  if (cached && cached.key === key && cached.expiresAt > Date.now() + 60_000) return cached.value;
  if (tokenStore.__aikidoTokenPending) return tokenStore.__aikidoTokenPending;

  tokenStore.__aikidoTokenPending = (async () => {
    const started = performance.now();
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const res = await fetch(cfg.tokenUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: "grant_type=client_credentials",
      cache: "no-store",
    });
    const durationMs = Math.round(performance.now() - started);
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };
    logCall({
      method: "POST",
      path: "/api/oauth/token",
      status: res.status,
      durationMs,
      kind: "auth",
      mode: "live",
      error: res.ok ? undefined : json.error_description ?? json.error,
    });
    if (!res.ok || !json.access_token) {
      throw new AikidoApiError(res.status, `Aikido authentication failed: ${json.error_description ?? json.error ?? res.statusText}`);
    }
    tokenStore.__aikidoToken = {
      value: json.access_token,
      expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
      key,
    };
    return json.access_token;
  })();

  try {
    return await tokenStore.__aikidoTokenPending;
  } finally {
    tokenStore.__aikidoTokenPending = undefined;
  }
}

function buildQuery(query: AikidoRequest["query"]): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === "") continue;
    params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/**
 * Single entry point for every Aikido API call. Uses the live API when credentials
 * are configured, otherwise the in-memory demo dataset. Every call is logged so the
 * UI can show exactly which endpoints were hit.
 */
export async function aikido<T = unknown>(req: AikidoRequest): Promise<AikidoResponse<T>> {
  const cfg = getConfig();
  const pathWithQuery = `${req.path}${buildQuery(req.query)}`;
  const kind = req.method === "GET" ? "read" : "write";

  if (kind === "write" && !cfg.writesEnabled) {
    throw new AikidoApiError(403, "Write actions are disabled. Set AIKIDO_ALLOW_WRITES=true to enable them against a live workspace.");
  }

  if (cfg.mode === "demo") {
    const started = performance.now();
    // Small artificial latency so the demo feels like a real network call.
    await new Promise((r) => setTimeout(r, 80 + Math.random() * 180));
    const result = handleMock(req);
    logCall({
      method: req.method,
      path: `/api/public/v1${pathWithQuery}`,
      status: result.status,
      durationMs: Math.round(performance.now() - started),
      kind,
      mode: "demo",
      error: result.status >= 400 ? String((result.data as { reason_phrase?: string })?.reason_phrase ?? "error") : undefined,
    });
    if (result.status >= 400) {
      throw new AikidoApiError(result.status, String((result.data as { reason_phrase?: string })?.reason_phrase ?? "Request failed"), result.data);
    }
    return result as AikidoResponse<T>;
  }

  const token = await fetchToken();
  const started = performance.now();
  const res = await fetch(`${cfg.apiBase}${pathWithQuery}`, {
    method: req.method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(req.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
    cache: "no-store",
  });
  const durationMs = Math.round(performance.now() - started);
  const text = await res.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON body: keep text */
  }
  const reason = (data as { reason_phrase?: string; error_description?: string } | null)?.reason_phrase;
  logCall({
    method: req.method,
    path: `/api/public/v1${pathWithQuery}`,
    status: res.status,
    durationMs,
    kind,
    mode: "live",
    error: res.ok ? undefined : reason ?? res.statusText,
  });

  if (res.status === 401) tokenStore.__aikidoToken = undefined; // force re-auth next time
  if (!res.ok) throw new AikidoApiError(res.status, reason ?? `Aikido API returned ${res.status}`, data);

  return {
    status: res.status,
    data: data as T,
    hasNextPage: res.headers.get("x-has-next-page") === "true",
  };
}
