import "server-only";
import { aikido } from "./client";
import type { CodeRepo, IssueCounts, IssueGroup, Workspace } from "./types";

/** Fetch every page of open issue groups (capped so a big workspace can't hang the demo). */
export async function listAllIssueGroups(filters: Record<string, string | undefined> = {}, maxPages = 5) {
  const all: IssueGroup[] = [];
  for (let page = 0; page < maxPages; page++) {
    const res = await aikido<IssueGroup[]>({
      method: "GET",
      path: "/open-issue-groups",
      query: { ...filters, page, per_page: 100 },
    });
    all.push(...res.data);
    if (!res.hasNextPage) return { groups: all, truncated: false };
  }
  return { groups: all, truncated: true };
}

export async function getDashboard() {
  const [workspace, counts, groupsResult, repos] = await Promise.all([
    aikido<Workspace>({ method: "GET", path: "/workspace" }),
    aikido<IssueCounts>({ method: "GET", path: "/issues/counts" }),
    listAllIssueGroups(),
    aikido<CodeRepo[]>({ method: "GET", path: "/repositories/code", query: { per_page: 200 } }),
  ]);
  const { groups, truncated } = groupsResult;

  const byType = new Map<string, number>();
  const byLocation = new Map<string, { name: string; type: string; count: number; critical: number }>();
  const byWorkflow = new Map<string, number>();
  let fixMinutes = 0;

  for (const g of groups) {
    byType.set(g.type, (byType.get(g.type) ?? 0) + 1);
    byWorkflow.set(g.group_status, (byWorkflow.get(g.group_status) ?? 0) + 1);
    fixMinutes += g.time_to_fix_minutes ?? 0;
    for (const l of g.locations ?? []) {
      const key = `${l.type}:${l.id}`;
      const cur = byLocation.get(key) ?? { name: l.name, type: l.type, count: 0, critical: 0 };
      cur.count++;
      if (g.severity === "critical") cur.critical++;
      byLocation.set(key, cur);
    }
  }

  const sortDesc = <T extends { count: number }>(a: T, b: T) => b.count - a.count;

  return {
    workspace: workspace.data,
    counts: counts.data,
    groupsAnalyzed: groups.length,
    truncated,
    repoCount: repos.data.length,
    estimatedFixHours: Math.round(fixMinutes / 60),
    byType: [...byType.entries()].map(([type, count]) => ({ type, count })).sort(sortDesc),
    topLocations: [...byLocation.values()].sort(sortDesc).slice(0, 8),
    byWorkflow: [...byWorkflow.entries()].map(([status, count]) => ({ status, count })).sort(sortDesc),
    topIssues: [...groups].sort((a, b) => b.severity_score - a.severity_score).slice(0, 5),
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
