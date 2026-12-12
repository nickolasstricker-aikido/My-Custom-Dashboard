"use client";
import { useCallback, useEffect, useState } from "react";
import { SEV_COLOR, SeverityChip } from "@/components/Severity";
import type { Severity } from "@/lib/aikido/types";
import type { WebhookEvent } from "@/lib/aikido/webhooks";

const ENDPOINT = "/api/webhooks/aikido";
const POLL_MS = 3000;

const SAMPLES = [
  { type: "open_source", severity: "critical", severity_score: 95 },
  { type: "leaked_secret", severity: "high", severity_score: 82 },
  { type: "sast", severity: "medium", severity_score: 55 },
  { type: "iac", severity: "low", severity_score: 20 },
];

function samplePayload() {
  const now = Math.floor(Date.now() / 1000);
  return {
    event: "issue.open.created",
    created_at: now,
    dispatched_at: now,
    payload: {
      issue_id: Math.floor(100000 + Math.random() * 900000),
      ...SAMPLES[Math.floor(Math.random() * SAMPLES.length)],
      status: "open",
    },
  };
}

// Anyone can POST any JSON to the receiver, so nothing about the body's shape is assumed.
function issueFields(body: unknown) {
  const payload = (body as { payload?: Record<string, unknown> } | null)?.payload;
  const { issue_id: id, severity, severity_score: score } = payload ?? {};
  return {
    issueId: typeof id === "number" || typeof id === "string" ? String(id) : "–",
    severity: typeof severity === "string" && Object.hasOwn(SEV_COLOR, severity) ? (severity as Severity) : null,
    score: typeof score === "number" ? score : undefined,
  };
}

/** Live feed of webhooks received by this app, polled from the server. */
export function WebhookFeed() {
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pollError, setPollError] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(ENDPOINT, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setEvents((await res.json()).events);
      setPollError(false);
    } catch {
      setPollError(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const simulate = async () => {
    setSending(true);
    setSendError(null);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(samplePayload()),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await refresh();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card" aria-label="Live Aikido Webhooks">
      <div className="row" style={{ marginBottom: 14 }}>
        <h2>Live Aikido Webhooks</h2>
        <span className="badge">
          <span className="dot" style={{ background: pollError ? "var(--danger)" : "var(--good)" }} />
          {pollError ? "Reconnecting…" : "Listening"}
        </span>
        <span className="card-sub">POST {ENDPOINT} · last 20 events</span>
        <span className="spacer" />
        <button className="btn" onClick={simulate} disabled={sending}>
          {sending ? "Sending…" : "Simulate Webhook Event"}
        </button>
      </div>

      {sendError && <div className="alert error" style={{ marginBottom: 14 }}>Could not send event: {sendError}</div>}

      {events.length === 0 ? (
        <div className="muted">No webhooks received yet. Trigger one from Aikido, or simulate an event.</div>
      ) : (
        <div style={{ maxHeight: 420, overflow: "auto" }}>
          <table>
            <thead>
              <tr><th>Event</th><th>Issue ID</th><th>Severity</th><th>Signature</th><th>Received</th><th>Payload</th></tr>
            </thead>
            {events.map((e) => {
              const { issueId, severity, score } = issueFields(e.body);
              const open = openId === e.id;
              return (
                <tbody key={e.id}>
                  <tr>
                    <td><code>{e.event}</code></td>
                    <td>{issueId}</td>
                    <td>{severity ? <span className="badge"><SeverityChip severity={severity} score={score} /></span> : "–"}</td>
                    <td className="muted">{e.signature}</td>
                    <td className="muted">{new Date(e.receivedAt).toLocaleTimeString()}</td>
                    <td>
                      <button className="link-btn" aria-expanded={open} onClick={() => setOpenId(open ? null : e.id)}>
                        {open ? "Hide JSON" : "View JSON"}
                      </button>
                    </td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={6}><pre className="json">{JSON.stringify(e.body, null, 2)}</pre></td>
                    </tr>
                  )}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </section>
  );
}
