"use client";
import { useEffect, useRef, useState } from "react";
import type { ApiCallLogEntry } from "@/lib/aikido/types";

/** Live feed of every upstream call to the Aikido API, polled from the server. */
export function ApiConsole() {
  const [entries, setEntries] = useState<ApiCallLogEntry[]>([]);
  const [open, setOpen] = useState(true);
  const [freshIds, setFreshIds] = useState<Set<number>>(new Set());
  const lastId = useRef(0);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/calls?since=${lastId.current}`, { cache: "no-store" });
        const { entries: incoming } = (await res.json()) as { entries: ApiCallLogEntry[] };
        if (!stop && incoming.length) {
          lastId.current = Math.max(lastId.current, ...incoming.map((e) => e.id));
          setFreshIds(new Set(incoming.map((e) => e.id)));
          setEntries((prev) => [...incoming, ...prev].slice(0, 200));
        }
      } catch {
        /* dev server restarting */
      }
    };
    tick();
    const t = setInterval(tick, 1200);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  const reads = entries.filter((e) => e.kind === "read").length;
  const writes = entries.filter((e) => e.kind === "write").length;
  const avg = entries.length ? Math.round(entries.reduce((s, e) => s + e.durationMs, 0) / entries.length) : 0;

  return (
    <section className="console" aria-label="Aikido API call log">
      <div className="console-head" onClick={() => setOpen((o) => !o)}>
        <strong>API console</strong>
        <span className="muted">{entries.length} calls</span>
        <span className="badge"><span className="dot" style={{ background: "var(--get)" }} />{reads} reads</span>
        <span className="badge"><span className="dot" style={{ background: "var(--write)" }} />{writes} writes</span>
        <span className="muted">avg {avg} ms</span>
        <span className="spacer" />
        <button
          className="btn sm"
          onClick={async (ev) => {
            ev.stopPropagation();
            await fetch("/api/calls", { method: "DELETE" });
            setEntries([]);
          }}
        >
          Clear
        </button>
        <span className="muted" aria-hidden>{open ? "▾" : "▴"}</span>
      </div>
      {open && (
        <div className="console-body">
          {entries.length === 0 && <div style={{ padding: "14px 20px" }} className="muted">No calls yet. Interact with the app to see Aikido API traffic here.</div>}
          {entries.map((e) => (
            <div key={e.id} className={`console-row ${freshIds.has(e.id) ? "fresh" : ""}`} title={e.error ?? ""}>
              <span className="muted">{new Date(e.at).toLocaleTimeString()}</span>
              <span className={`method ${e.kind === "auth" ? "AUTH" : e.method}`}>{e.kind === "auth" ? "AUTH" : e.method}</span>
              <span className="kind">{e.kind}</span>
              <span className="path">{e.path}</span>
              <span className={e.status < 400 ? "status-ok" : "status-err"}>{e.status}</span>
              <span className="muted" style={{ textAlign: "right" }}>{e.durationMs} ms</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
