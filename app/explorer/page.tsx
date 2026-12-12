"use client";
import { useMemo, useState } from "react";
import { useConfig } from "@/components/ConfigContext";
import { CATALOG, type CatalogOp } from "@/lib/catalog";

interface Result {
  ok: boolean;
  httpStatus: number;
  durationMs?: number;
  hasNextPage?: boolean;
  body: unknown;
}

export default function ExplorerPage() {
  const { apiBase } = useConfig();
  const [opId, setOpId] = useState(CATALOG[0].id);
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const op = CATALOG.find((o) => o.id === opId)!;

  const groups = useMemo(() => {
    const m = new Map<string, CatalogOp[]>();
    for (const o of CATALOG) m.set(o.group, [...(m.get(o.group) ?? []), o]);
    return [...m.entries()];
  }, []);

  const resolvedPath = useMemo(() => {
    let p = op.path;
    const qs = new URLSearchParams();
    for (const prm of op.params) {
      const v = values[prm.name]?.trim();
      if (prm.in === "path") p = p.replace(`{${prm.name}}`, v || `{${prm.name}}`);
      else if (v) qs.set(prm.name, v);
    }
    return `${p}${qs.size ? `?${qs}` : ""}`;
  }, [op, values]);

  const curl = `curl -H "Authorization: Bearer $AIKIDO_TOKEN" \\\n  "${apiBase}${resolvedPath}"`;

  const send = async () => {
    setLoading(true);
    setResult(null);
    try {
      const qs = new URLSearchParams({ op: op.id });
      for (const prm of op.params) {
        const v = values[prm.name]?.trim();
        if (v) qs.set(prm.name, v);
      }
      const res = await fetch(`/api/explorer?${qs}`, { cache: "no-store" });
      const json = await res.json();
      setResult(
        res.ok
          ? { ok: true, httpStatus: json.status, durationMs: json.durationMs, hasNextPage: json.hasNextPage, body: json.data }
          : { ok: false, httpStatus: res.status, body: json },
      );
    } finally {
      setLoading(false);
    }
  };

  const count = Array.isArray(result?.body) ? (result.body as unknown[]).length : null;

  return (
    <>
      <div>
        <h1>API Explorer</h1>
        <div className="muted">Call read endpoints of the Aikido public API and inspect the raw JSON. Requests are made server-side with the OAuth token.</div>
      </div>

      <div className="split" style={{ gridTemplateColumns: "260px minmax(0, 1fr)" }}>
        <div className="card" style={{ padding: 10 }}>
          {groups.map(([g, ops]) => (
            <div key={g} style={{ marginBottom: 10 }}>
              <div className="section-title" style={{ padding: "4px 8px" }}>{g}</div>
              {ops.map((o) => (
                <button
                  key={o.id}
                  className={`endpoint ${o.id === opId ? "active" : ""}`}
                  onClick={() => { setOpId(o.id); setValues({}); setResult(null); }}
                >
                  <span className={`method ${o.method}`}>{o.method}</span>
                  <span style={{ fontSize: 13 }}>{o.summary}</span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
          <div className="card">
            <div className="row" style={{ marginBottom: 12 }}>
              <span className={`method ${op.method}`}>{op.method}</span>
              <code style={{ fontSize: 14 }}>{op.path}</code>
              <span className="spacer" />
              <span className="badge">scope: {op.scope}</span>
            </div>
            {op.params.length > 0 ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
                {op.params.map((p) => (
                  <label key={p.name} style={{ display: "grid", gap: 4, fontSize: 12 }}>
                    <span className="mono">
                      {p.name}
                      {p.required && <span style={{ color: "var(--danger)" }}> *</span>}
                      <span className="muted"> · {p.in}</span>
                    </span>
                    {p.type === "enum" || p.type === "boolean" ? (
                      <select className="input" value={values[p.name] ?? ""} onChange={(e) => setValues({ ...values, [p.name]: e.target.value })}>
                        <option value="">—</option>
                        {(p.type === "boolean" ? ["true", "false"] : p.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input
                        className="input"
                        inputMode={p.type === "integer" ? "numeric" : undefined}
                        placeholder={p.placeholder ?? p.type}
                        value={values[p.name] ?? ""}
                        onChange={(e) => setValues({ ...values, [p.name]: e.target.value })}
                      />
                    )}
                  </label>
                ))}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>No parameters.</p>
            )}
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn primary" onClick={send} disabled={loading}>{loading ? "Sending…" : "Send request"}</button>
              <button className="btn" onClick={() => navigator.clipboard?.writeText(curl)}>Copy as cURL</button>
            </div>
            <pre className="json" style={{ marginTop: 14 }}>{curl}</pre>
          </div>

          {result && (
            <div className="card">
              <div className="row" style={{ marginBottom: 10 }}>
                <span className={`badge ${result.ok ? "" : ""}`}>
                  <span className="dot" style={{ background: result.ok ? "var(--good)" : "var(--danger)" }} />
                  HTTP {result.httpStatus}
                </span>
                {result.durationMs !== undefined && <span className="badge">{result.durationMs} ms</span>}
                {count !== null && <span className="badge">{count} items</span>}
                {result.hasNextPage !== undefined && <span className="badge">X-Has-Next-Page: {String(result.hasNextPage)}</span>}
              </div>
              <pre className="json">{JSON.stringify(result.body, null, 2)}</pre>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
