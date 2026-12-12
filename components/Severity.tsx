import type { Severity } from "@/lib/aikido/types";

export const SEV_COLOR: Record<Severity, string> = {
  critical: "var(--sev-critical)",
  high: "var(--sev-high)",
  medium: "var(--sev-medium)",
  low: "var(--sev-low)",
};

/** Severity is always shown as color + text label, never color alone. */
export function SeverityChip({ severity, score }: { severity: Severity; score?: number }) {
  return (
    <span className="sev">
      <span className="dot" style={{ background: SEV_COLOR[severity] }} />
      {severity}
      {score !== undefined && <span className="muted" style={{ fontWeight: 400 }}>{score}</span>}
    </span>
  );
}
