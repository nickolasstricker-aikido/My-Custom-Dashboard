// Read-only endpoints exposed in the API Explorer. Shared by client and server.
// Only these operations can be called through /api/explorer.

export interface CatalogParam {
  name: string;
  in: "path" | "query";
  type: "integer" | "string" | "boolean" | "enum";
  options?: string[];
  placeholder?: string;
  required?: boolean;
}

export interface CatalogOp {
  id: string;
  group: string;
  method: "GET";
  path: string;
  summary: string;
  scope: string;
  params: CatalogParam[];
}

const page: CatalogParam[] = [
  { name: "page", in: "query", type: "integer", placeholder: "0" },
  { name: "per_page", in: "query", type: "integer", placeholder: "20" },
];

export const CATALOG: CatalogOp[] = [
  { id: "workspace", group: "Workspace", method: "GET", path: "/workspace", summary: "Workspace info", scope: "basics:read", params: [] },
  { id: "users", group: "Workspace", method: "GET", path: "/users", summary: "List users", scope: "users:read", params: [{ name: "filter_team_id", in: "query", type: "integer" }] },
  { id: "teams", group: "Workspace", method: "GET", path: "/teams", summary: "List teams", scope: "teams:read", params: page },
  {
    id: "open-issue-groups", group: "Issues", method: "GET", path: "/open-issue-groups", summary: "List open issue groups", scope: "issues:read",
    params: [
      ...page,
      { name: "filter_status", in: "query", type: "enum", options: ["open", "closed", "snoozed", "ignored"] },
      { name: "filter_issue_type", in: "query", type: "enum", options: ["open_source", "leaked_secret", "cloud", "sast", "iac", "docker_container", "cloud_instance", "surface_monitoring", "malware", "eol", "mobile", "scm_security", "ai_pentest", "license"] },
      { name: "filter_code_repo_id", in: "query", type: "integer" },
      { name: "filter_team_id", in: "query", type: "integer" },
    ],
  },
  { id: "issue-group", group: "Issues", method: "GET", path: "/issues/groups/{issue_group_id}", summary: "Issue group details", scope: "issues:read", params: [{ name: "issue_group_id", in: "path", type: "integer", required: true }] },
  { id: "issue-group-notes", group: "Issues", method: "GET", path: "/issues/groups/{issue_group_id}/notes", summary: "List notes on an issue group", scope: "issues:read", params: [{ name: "issue_group_id", in: "path", type: "integer", required: true }] },
  { id: "issue-counts", group: "Issues", method: "GET", path: "/issues/counts", summary: "Issue counts by severity", scope: "issues:read", params: [{ name: "filter_code_repo_id", in: "query", type: "integer" }, { name: "filter_team_id", in: "query", type: "integer" }] },
  {
    id: "issues-export", group: "Issues", method: "GET", path: "/issues/export", summary: "Export individual issues (JSON)", scope: "issues:read",
    params: [
      { name: "page", in: "query", type: "integer", placeholder: "0" },
      { name: "per_page", in: "query", type: "integer", placeholder: "100" },
      { name: "filter_status", in: "query", type: "enum", options: ["all", "open", "ignored", "snoozed", "closed"] },
      { name: "filter_severities", in: "query", type: "string", placeholder: "critical,high" },
      { name: "filter_code_repo_name", in: "query", type: "string" },
    ],
  },
  { id: "code-repos", group: "Assets", method: "GET", path: "/repositories/code", summary: "List code repositories", scope: "repositories:read", params: [...page, { name: "filter_name", in: "query", type: "string" }, { name: "include_inactive", in: "query", type: "boolean" }] },
  { id: "containers", group: "Assets", method: "GET", path: "/containers", summary: "List container repositories", scope: "repositories:read", params: [...page, { name: "filter_name", in: "query", type: "string" }] },
  { id: "clouds", group: "Assets", method: "GET", path: "/clouds", summary: "List connected clouds", scope: "clouds:read", params: page },
];
