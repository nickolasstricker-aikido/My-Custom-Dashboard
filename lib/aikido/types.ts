// Types mirror the Aikido public REST API (https://apidocs.aikido.dev).

export type Severity = "critical" | "high" | "medium" | "low";

export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

export const ISSUE_TYPES = [
  "open_source",
  "leaked_secret",
  "cloud",
  "sast",
  "iac",
  "docker_container",
  "cloud_instance",
  "surface_monitoring",
  "malware",
  "eol",
  "mobile",
  "scm_security",
  "ai_pentest",
  "license",
] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

export const ISSUE_TYPE_LABELS: Record<string, string> = {
  open_source: "Open source (SCA)",
  leaked_secret: "Leaked secrets",
  cloud: "Cloud (CSPM)",
  sast: "SAST",
  iac: "Infrastructure as code",
  docker_container: "Containers",
  cloud_instance: "Cloud instances",
  surface_monitoring: "Surface monitoring (DAST)",
  malware: "Malware",
  eol: "End of life",
  mobile: "Mobile",
  scm_security: "SCM security",
  ai_pentest: "AI pentest",
  license: "License",
};

export type GroupStatusFilter = "open" | "closed" | "snoozed" | "ignored";

export interface IssueLocation {
  id: number;
  name: string;
  type: "cloud" | "code_repo" | "container_repo";
}

export interface IssueGroup {
  id: number;
  title: string;
  description: string;
  type: IssueType;
  group_status: "new" | "todo" | "task_open" | "task_closed" | "pull_request_open";
  severity_score: number;
  severity: Severity;
  time_to_fix_minutes: number | null;
  locations: IssueLocation[];
  how_to_fix: string;
  related_cve_ids: string[];
  first_detected_at?: number;
}

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
  all: number;
}

export interface IssueCounts {
  issue_groups: SeverityCounts;
  issues: SeverityCounts;
}

export interface Workspace {
  id: number;
  name: string;
  linked_provider: string;
  linked_provider_org_name: string;
  git_base_url: string;
}

export interface CodeRepo {
  id: number;
  name: string;
  provider: string;
  url: string;
  branch: string;
  last_scanned_at: number;
  connectivity: string;
  sensitivity: string;
}

/** One upstream call to the Aikido API, as shown in the live API console. */
export interface ApiCallLogEntry {
  id: number;
  at: number;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  kind: "read" | "write" | "auth";
  mode: "live" | "demo";
  error?: string;
}

export interface AikidoResponse<T = unknown> {
  status: number;
  data: T;
  hasNextPage: boolean;
}

export interface AikidoRequest {
  method: "GET" | "PUT" | "POST";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}
