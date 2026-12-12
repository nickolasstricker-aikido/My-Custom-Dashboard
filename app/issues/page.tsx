"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useConfig } from "@/components/ConfigContext";
import { SeverityChip } from "@/components/Severity";
import { ISSUE_TYPE_LABELS, ISSUE_TYPES, SEVERITIES, type IssueGroup } from "@/lib/aikido/types";

type Status = "open" | "snoozed" | "ignored" | "closed";

interface Note {
  id: number;
  note: string;
  created_by_name?: string;
  created_at: number;
}

export default function IssuesPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <Issues />
    </Suspense>
  );
}

function Issues() {
  const router = useRouter();
  const sp = useSearchParams();
  const selectedId = sp.get("id");

  const [type, setType] = useState("");
  const [status, setStatus] = useState<Status>("open");
  const [severity, setSeverity] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const [items, setItems] = useState<IssueGroup[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ status, page: String(page), per_page: "25" });
      if (type) qs.set("type", type);
      const res = await fetch(`/api/issues?${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setItems(json.items);
      setHasNext(json.hasNextPage);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [type, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const select = (id: number | null) => {
    const qs = new URLSearchParams(sp.toString());
    if (id === null) qs.delete("id");
    else qs.set("id", String(id));
    router.replace(`/issues${qs.size ? `?${qs}` : ""}`, { scroll: false });
  };

  const q = search.trim().toLowerCase();
  const visible = items.filter(
    (g) =>
      (!severity || g.severity === severity) &&
      (!q || g.title.toLowerCase().includes(q) || g.locations.some((l) => l.name.toLowerCase().includes(q))),
  );

  return (
    <>
      <div>
        <h1>Issues</h1>
        <div className="muted">
          Issue groups from <code>GET /open-issue-groups</code>. Select one to see details and run write actions.
        </div>
      </div>

      <div className="card">
        <div className="row">
          <select className="input" value={status} onChange={(e) => { setStatus(e.target.value as Status); setPage(0); }} aria-label="Status">
            <option value="open">Open</option>
            <option value="snoozed">Snoozed</option>
            <option value="ignored">Ignored</option>
            <option value="closed">Closed</option>
          </select>
          <select className="input" value={type} onChange={(e) => { setType(e.target.value); setPage(0); }} aria-label="Issue type">
            <option value="">All scanners</option>
            {ISSUE_TYPES.map((t) => (
              <option key={t} value={t}>{ISSUE_TYPE_LABELS[t]}</option>
            ))}
          </select>
          <select className="input" value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Severity">
            <option value="">All severities</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
          <input className="input" placeholder="Search title or asset…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ flex: "1 1 200px" }} />
          <button className="btn" onClick={load} disabled={loading}>{loading ? "Loading…" : "Reload"}</button>
        </div>
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
          Status, scanner and paging are API query parameters (<code>filter_status</code>, <code>filter_issue_type</code>, <code>page</code>). Severity and search filter the current page in the browser.
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="split">
        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Issue</th>
                <th>Scanner</th>
                <th className="num">Fix</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((g) => (
                <tr key={g.id} className={`clickable ${String(g.id) === selectedId ? "selected" : ""}`} onClick={() => select(g.id)}>
                  <td><SeverityChip severity={g.severity} score={g.severity_score} /></td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{g.title}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {g.locations.slice(0, 3).map((l) => l.name).join(", ")}
                      {g.locations.length > 3 && ` +${g.locations.length - 3}`}
                    </div>
                  </td>
                  <td className="muted" style={{ fontSize: 12 }}>{ISSUE_TYPE_LABELS[g.type] ?? g.type}</td>
                  <td className="num muted" style={{ fontSize: 12 }}>{g.time_to_fix_minutes ? `${g.time_to_fix_minutes}m` : "—"}</td>
                </tr>
              ))}
              {!loading && visible.length === 0 && (
                <tr><td colSpan={4} className="muted" style={{ padding: 20 }}>No issue groups match these filters.</td></tr>
              )}
            </tbody>
          </table>
          <div className="row" style={{ padding: 12 }}>
            <span className="muted" style={{ fontSize: 12 }}>Page {page + 1} · {visible.length} shown</span>
            <span className="spacer" />
            <button className="btn sm" disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)}>← Prev</button>
            <button className="btn sm" disabled={!hasNext || loading} onClick={() => setPage((p) => p + 1)}>Next →</button>
          </div>
        </div>

        <div className="detail">
          {selectedId ? (
            <IssueDetail
              key={selectedId}
              id={selectedId}
              listStatus={status}
              onChanged={load}
              onClose={() => select(null)}
            />
          ) : (
            <div className="card muted">Select an issue group to view details from <code>GET /issues/groups/&#123;id&#125;</code>.</div>
          )}
        </div>
      </div>
    </>
  );
}

function IssueDetail({ id, listStatus, onChanged, onClose }: { id: string; listStatus: Status; onChanged: () => void; onClose: () => void }) {
  const { writesEnabled, mode } = useConfig();
  const [group, setGroup] = useState<IssueGroup | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; label: string; body: unknown } | null>(null);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(30);
  const [note, setNote] = useState("");
  // Track status locally so the buttons reflect a write we just made.
  const [status, setStatus] = useState<Status>(listStatus);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch(`/api/issues/${id}`, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? `HTTP ${res.status}`);
      return;
    }
    setGroup(json.group);
    setNotes(Array.isArray(json.notes) ? json.notes : []);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (label: string, payload: Record<string, unknown>, nextStatus?: Status) => {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch(`/api/issues/${id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      setResult({ ok: res.ok, label, body: json });
      if (res.ok) {
        if (nextStatus) setStatus(nextStatus);
        if (payload.action === "note") setNote("");
        setReason("");
        await load();
        onChanged();
      }
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="alert error">{error}</div>;
  if (!group) return <div className="card muted">Loading issue group {id}…</div>;

  const disabled = busy || !writesEnabled;

  return (
    <>
      <div className="card">
        <div className="card-head">
          <SeverityChip severity={group.severity} score={group.severity_score} />
          <button className="link-btn" onClick={onClose}>Close ✕</button>
        </div>
        <h2 style={{ fontSize: 17, marginBottom: 8 }}>{group.title}</h2>
        <p className="muted" style={{ marginTop: 0 }}>{group.description}</p>
        <dl className="kv">
          <dt>Issue group ID</dt><dd className="mono">{group.id}</dd>
          <dt>Scanner</dt><dd>{ISSUE_TYPE_LABELS[group.type] ?? group.type}</dd>
          <dt>Workflow</dt><dd>{group.group_status}</dd>
          <dt>Time to fix</dt><dd>{group.time_to_fix_minutes ? `${group.time_to_fix_minutes} minutes` : "—"}</dd>
          {group.related_cve_ids?.length > 0 && (<><dt>CVEs</dt><dd>{group.related_cve_ids.map((c) => <span key={c} className="tag">{c}</span>)}</dd></>)}
          <dt>Affected</dt>
          <dd>{group.locations.map((l) => <span key={`${l.type}${l.id}`} className="tag">{l.name}</span>)}</dd>
        </dl>
        {group.how_to_fix && (
          <>
            <div className="section-title" style={{ marginTop: 14 }}>How to fix</div>
            <div style={{ whiteSpace: "pre-wrap" }}>{group.how_to_fix}</div>
          </>
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Write actions</h2>
          <span className="card-sub">status: {status}</span>
        </div>
        {!writesEnabled && (
          <div className="alert" style={{ marginBottom: 12 }}>
            Read-only: set <code>AIKIDO_ALLOW_WRITES=true</code> to enable writes against the live workspace.
          </div>
        )}
        {mode === "live" && writesEnabled && (
          <div className="alert" style={{ marginBottom: 12, fontSize: 12 }}>
            These actions change the live Aikido workspace.
          </div>
        )}
        <div style={{ display: "grid", gap: 10 }}>
          <input className="input" placeholder="Reason (optional, sent with ignore / snooze)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} />
          <div className="row">
            {status !== "ignored" ? (
              <button className="btn danger" disabled={disabled || status !== "open"} onClick={() => act("PUT …/ignore", { action: "ignore", reason }, "ignored")}>
                Ignore
              </button>
            ) : (
              <button className="btn" disabled={disabled} onClick={() => act("PUT …/unignore", { action: "unignore", reason }, "open")}>
                Unignore
              </button>
            )}
            {status !== "snoozed" ? (
              <>
                <button className="btn" disabled={disabled || status !== "open"} onClick={() => act("PUT …/snooze", { action: "snooze", days, reason }, "snoozed")}>
                  Snooze
                </button>
                <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))} disabled={disabled || status !== "open"} aria-label="Snooze duration">
                  {[7, 14, 30, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
                </select>
              </>
            ) : (
              <button className="btn" disabled={disabled} onClick={() => act("PUT …/unsnooze", { action: "unsnooze" }, "open")}>
                Unsnooze
              </button>
            )}
          </div>
          <div className="section-title" style={{ marginTop: 6 }}>Notes · {notes.length}</div>
          {notes.map((n) => (
            <div key={n.id} className="alert" style={{ fontSize: 13 }}>
              {n.note}
              <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
                {n.created_by_name ?? "Unknown"} · {new Date(n.created_at * 1000).toLocaleString()}
              </div>
            </div>
          ))}
          <textarea className="input" placeholder="Add a note to this issue group…" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          <div>
            <button className="btn primary" disabled={disabled || !note.trim()} onClick={() => act("POST …/notes", { action: "note", note })}>
              Add note
            </button>
          </div>
        </div>
        {result && (
          <div style={{ marginTop: 14 }}>
            <div className={`alert ${result.ok ? "ok" : "error"}`} style={{ marginBottom: 8 }}>
              {result.label} → {result.ok ? "success" : "failed"}
            </div>
            <pre className="json">{JSON.stringify(result.body, null, 2)}</pre>
          </div>
        )}
      </div>
    </>
  );
}
