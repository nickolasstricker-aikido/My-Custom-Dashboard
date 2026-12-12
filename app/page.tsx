"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { HBarChart, SeverityBar, StatTile } from "@/components/Charts";
import { SEV_COLOR, SeverityChip } from "@/components/Severity";
import { WebhookFeed } from "@/components/WebhookFeed";
import { ISSUE_TYPE_LABELS } from "@/lib/aikido/types";
import type { DashboardData } from "@/lib/aikido/operations";

const LOCATION_LABEL: Record<string, string> = { code_repo: "repo", container_repo: "container", cloud: "cloud" };
const WORKFLOW_LABEL: Record<string, string> = {
  new: "New",
  todo: "To do",
  task_open: "Task open",
  task_closed: "Task closed",
  pull_request_open: "Autofix PR open",
};

const ENDPOINTS_USED = [
  ["GET", "/workspace", "Workspace name and linked SCM"],
  ["GET", "/issues/counts", "Severity totals for issue groups and individual issues"],
  ["GET", "/open-issue-groups", "Every open issue group (paged, 100 per page), aggregated by type, location and workflow"],
  ["GET", "/repositories/code", "Number of connected repositories"],
];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setData(json);
      setLoadedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <div className="row">
        <div>
          <h1>{data ? data.workspace.name : "Security dashboard"}</h1>
          <div className="muted">
            {data
              ? `${data.workspace.linked_provider} · ${data.workspace.linked_provider_org_name} · ${data.repoCount} repositories`
              : "Custom dashboard built on the Aikido REST API"}
            {loadedAt && ` · refreshed ${loadedAt.toLocaleTimeString()}`}
          </div>
        </div>
        <span className="spacer" />
        <button className="btn primary" onClick={load} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error && <div className="alert error">Could not load dashboard: {error}</div>}

      <WebhookFeed />

      {data && (
        <>
          <div className="grid-4">
            <StatTile label="Critical issue groups" value={data.counts.issue_groups.critical} color={SEV_COLOR.critical} foot="Fix first" />
            <StatTile label="High issue groups" value={data.counts.issue_groups.high} color={SEV_COLOR.high} />
            <StatTile label="Open issues (individual)" value={data.counts.issues.all} foot={`across ${data.counts.issue_groups.all} issue groups`} />
            <StatTile label="Estimated fix effort" value={`${data.estimatedFixHours} h`} foot="Sum of time_to_fix_minutes" />
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-head">
                <h2>Open issue groups by severity</h2>
                <span className="card-sub">GET /issues/counts</span>
              </div>
              <SeverityBar counts={data.counts.issue_groups} unit="issue groups" />
            </div>
            <div className="card">
              <div className="card-head">
                <h2>Individual open issues by severity</h2>
                <span className="card-sub">GET /issues/counts</span>
              </div>
              <SeverityBar counts={data.counts.issues} unit="issues" />
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-head">
                <h2>Open issue groups by scanner</h2>
                <span className="card-sub">from {data.groupsAnalyzed} groups</span>
              </div>
              <HBarChart
                labelHeader="Issue type"
                valueLabel="issue groups"
                rows={data.byType.map((t) => ({ key: t.type, label: ISSUE_TYPE_LABELS[t.type] ?? t.type, value: t.count }))}
              />
            </div>
            <div className="card">
              <div className="card-head">
                <h2>Most affected assets</h2>
                <span className="card-sub">repos, containers and clouds</span>
              </div>
              <HBarChart
                labelHeader="Asset"
                valueLabel="issue groups"
                rows={data.topLocations.map((l) => ({
                  key: `${l.type}:${l.name}`,
                  label: `${l.name} (${LOCATION_LABEL[l.type] ?? l.type})`,
                  value: l.count,
                }))}
                tooltip={(r) => {
                  const loc = data.topLocations.find((l) => `${l.name} (${LOCATION_LABEL[l.type] ?? l.type})` === r.label);
                  return `${r.label}: ${r.value} issue groups, ${loc?.critical ?? 0} critical`;
                }}
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-head">
                <h2>Highest-risk open issues</h2>
                <Link href="/issues" className="link-btn">View all →</Link>
              </div>
              <table>
                <thead>
                  <tr><th>Severity</th><th>Issue</th><th>Affected</th></tr>
                </thead>
                <tbody>
                  {data.topIssues.map((g) => (
                    <tr key={g.id}>
                      <td><SeverityChip severity={g.severity} score={g.severity_score} /></td>
                      <td>
                        <Link href={`/issues?id=${g.id}`}>{g.title}</Link>
                        <div className="muted" style={{ fontSize: 12 }}>{ISSUE_TYPE_LABELS[g.type] ?? g.type}</div>
                      </td>
                      <td className="muted" style={{ fontSize: 12 }}>{g.locations.map((l) => l.name).join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <div className="card-head">
                <h2>Remediation workflow</h2>
                <span className="card-sub">group_status</span>
              </div>
              <HBarChart
                labelHeader="Status"
                valueLabel="issue groups"
                rows={data.byWorkflow.map((w) => ({ key: w.status, label: WORKFLOW_LABEL[w.status] ?? w.status, value: w.count }))}
              />
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>How this dashboard is built</h2>
              <span className="card-sub">{data.truncated ? "Issue list capped at 500 groups for speed" : "All open issue groups included"}</span>
            </div>
            <table>
              <tbody>
                {ENDPOINTS_USED.map(([m, p, why]) => (
                  <tr key={p}>
                    <td style={{ width: 60 }}><span className={`method ${m}`}>{m}</span></td>
                    <td style={{ width: 220 }}><code>{p}</code></td>
                    <td className="muted">{why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
