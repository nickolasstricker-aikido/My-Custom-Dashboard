import "server-only";
import { randomUUID } from "node:crypto";

export interface WebhookEvent {
  id: string;
  receivedAt: number;
  event: string;
  /** "unsigned": no signature header was sent. "unchecked": signed, but no secret is configured. */
  signature: "verified" | "unsigned" | "unchecked";
  headers: Record<string, string>;
  body: unknown;
}

const MAX = 20;
const REDACTED_HEADERS = new Set(["authorization", "cookie"]);

// Kept on globalThis so it survives dev-server hot reloads.
const store = globalThis as unknown as { __aikidoWebhooks?: WebhookEvent[] };
store.__aikidoWebhooks ??= [];

export function recordWebhook({ headers, ...entry }: Omit<WebhookEvent, "id" | "receivedAt" | "headers"> & { headers: Headers }) {
  const events = store.__aikidoWebhooks!;
  const safeHeaders = Object.fromEntries(
    [...headers].map(([name, value]) => [name, REDACTED_HEADERS.has(name) ? "[redacted]" : value]),
  );
  events.unshift({ ...entry, headers: safeHeaders, id: randomUUID(), receivedAt: Date.now() });
  if (events.length > MAX) events.length = MAX;
}

export function getWebhooks(): WebhookEvent[] {
  return store.__aikidoWebhooks!;
}
