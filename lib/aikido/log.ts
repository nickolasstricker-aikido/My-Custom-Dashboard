import "server-only";
import type { ApiCallLogEntry } from "./types";

const MAX = 200;

// Kept on globalThis so it survives dev-server hot reloads.
const store = globalThis as unknown as { __aikidoLog?: { seq: number; entries: ApiCallLogEntry[] } };
store.__aikidoLog ??= { seq: 0, entries: [] };

export function logCall(entry: Omit<ApiCallLogEntry, "id" | "at">) {
  const log = store.__aikidoLog!;
  log.entries.unshift({ ...entry, id: ++log.seq, at: Date.now() });
  if (log.entries.length > MAX) log.entries.length = MAX;
}

export function getLog(sinceId = 0): ApiCallLogEntry[] {
  return store.__aikidoLog!.entries.filter((e) => e.id > sinceId);
}

export function clearLog() {
  store.__aikidoLog!.entries = [];
}
