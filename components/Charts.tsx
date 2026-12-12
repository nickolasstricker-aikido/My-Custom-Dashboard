"use client";
import { useState } from "react";
import { SEVERITIES, type Severity, type SeverityCounts } from "@/lib/aikido/types";
import { SEV_COLOR } from "./Severity";

type Tip = { x: number; y: number; text: string } | null;

function useTooltip() {
  const [tip, setTip] = useState<Tip>(null);
  const bind = (text: string) => ({
    onMouseMove: (e: React.MouseEvent) => setTip({ x: e.clientX, y: e.clientY, text }),
    onMouseLeave: () => setTip(null),
  });
  const node = tip ? (
    <div className="tooltip" style={{ left: tip.x, top: tip.y }} role="tooltip">
      {tip.text}
    </div>
  ) : null;
  return { bind, node };
}

export function StatTile({ label, value, foot, color }: { label: string; value: number | string; foot?: string; color?: string }) {
  return (
    <div className="card">
      <div className="stat-label">
        {color && <span className="dot" style={{ background: color, borderRadius: 3 }} />}
        {label}
      </div>
      <div className="stat-value">{typeof value === "number" ? value.toLocaleString() : value}</div>
      {foot && <div className="stat-foot">{foot}</div>}
    </div>
  );
}

/** Single stacked bar of severity share, with legend and per-segment tooltip. */
export function SeverityBar({ counts, unit }: { counts: SeverityCounts; unit: string }) {
  const { bind, node } = useTooltip();
  const total = counts.all || SEVERITIES.reduce((s, k) => s + counts[k], 0);
  const present = SEVERITIES.filter((s) => counts[s] > 0);
  if (!total) return <p className="muted">No open {unit}.</p>;
  return (
    <div>
      <div className="sevbar" role="img" aria-label={present.map((s) => `${counts[s]} ${s}`).join(", ")}>
        {present.map((s: Severity) => (
          <div
            key={s}
            style={{ width: `${(counts[s] / total) * 100}%`, background: SEV_COLOR[s] }}
            {...bind(`${s}: ${counts[s].toLocaleString()} ${unit} (${Math.round((counts[s] / total) * 100)}%)`)}
          />
        ))}
      </div>
      <div className="legend">
        {SEVERITIES.map((s) => (
          <span key={s}>
            <span className="dot" style={{ background: SEV_COLOR[s], borderRadius: 3 }} />
            <span style={{ textTransform: "capitalize" }}>{s}</span> <b>{counts[s].toLocaleString()}</b>
          </span>
        ))}
      </div>
      {node}
    </div>
  );
}

/** Ranked horizontal bars for one measure; values labelled at the bar end, table view toggle. */
export function HBarChart({
  rows,
  valueLabel,
  labelHeader,
  tooltip,
}: {
  rows: { key: string; label: string; value: number }[];
  valueLabel: string;
  labelHeader: string;
  tooltip?: (r: { label: string; value: number }) => string;
}) {
  const { bind, node } = useTooltip();
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="muted">No data.</p>;
  return (
    <div>
      <div style={{ textAlign: "right", marginTop: -8, marginBottom: 6 }}>
        <button className="link-btn" onClick={() => setAsTable((t) => !t)}>
          {asTable ? "Show chart" : "Show table"}
        </button>
      </div>
      {asTable ? (
        <table>
          <thead>
            <tr><th>{labelHeader}</th><th className="num">{valueLabel}</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}><td>{r.label}</td><td className="num">{r.value.toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="hbar">
          {rows.map((r) => (
            <div key={r.key} className="hbar-row" {...bind(tooltip ? tooltip(r) : `${r.label}: ${r.value} ${valueLabel}`)}>
              <span className="hbar-label" title={r.label}>{r.label}</span>
              <span className="hbar-track">
                <span className="hbar-fill" style={{ width: `calc(${(r.value / max) * 100}% - 36px)` }} />
                <span className="hbar-val">{r.value}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      {node}
    </div>
  );
}
