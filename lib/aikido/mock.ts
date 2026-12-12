import "server-only";
import type { AikidoRequest, AikidoResponse, IssueGroup, IssueType, Severity } from "./types";

/*
 * Demo-mode emulation of the Aikido public API. Shapes follow apidocs.aikido.dev.
 * The data is fictional sample data (seeded, so it is the same every run) and the
 * UI labels it "Demo data". Writes mutate in-memory state so ignore/snooze/notes
 * visibly change the dashboard during a presentation.
 */

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const REPOS = [
  { id: 101, name: "payments-api", provider: "github" },
  { id: 102, name: "web-frontend", provider: "github" },
  { id: 103, name: "mobile-app", provider: "github" },
  { id: 104, name: "auth-service", provider: "github" },
  { id: 105, name: "data-pipeline", provider: "github" },
  { id: 106, name: "infra-terraform", provider: "github" },
  { id: 107, name: "admin-portal", provider: "github" },
  { id: 108, name: "notifications-worker", provider: "github" },
];
const CONTAINERS = [
  { id: 201, name: "payments-api", tag: "1.42.0", distro: "debian", distro_version: "12" },
  { id: 202, name: "web-frontend", tag: "2024.11.3", distro: "alpine", distro_version: "3.20" },
  { id: 203, name: "nginx-gateway", tag: "1.25", distro: "debian", distro_version: "11" },
];
const CLOUDS = [
  { id: 301, name: "AWS Production", provider: "aws", environment: "production" },
  { id: 302, name: "GCP Staging", provider: "gcp", environment: "staging" },
];

interface Template {
  type: IssueType;
  title: string;
  description: string;
  how_to_fix: string;
  cves?: string[];
  loc: "code_repo" | "container_repo" | "cloud";
  minutes: number;
}

const TEMPLATES: Template[] = [
  { type: "open_source", title: "Prototype pollution in lodash", description: "lodash before 4.17.21 is vulnerable to prototype pollution via the zipObjectDeep function.", how_to_fix: "Upgrade lodash to 4.17.21 or later.", cves: ["CVE-2020-8203"], loc: "code_repo", minutes: 15 },
  { type: "open_source", title: "Remote code execution in log4j-core", description: "Apache Log4j2 JNDI features do not protect against attacker-controlled LDAP endpoints.", how_to_fix: "Upgrade log4j-core to 2.17.1 or later.", cves: ["CVE-2021-44228"], loc: "code_repo", minutes: 30 },
  { type: "open_source", title: "ReDoS in semver", description: "Versions of semver before 7.5.2 are vulnerable to regular expression denial of service.", how_to_fix: "Upgrade semver to 7.5.2 or later.", cves: ["CVE-2022-25883"], loc: "code_repo", minutes: 10 },
  { type: "open_source", title: "SSRF in axios", description: "axios is vulnerable to server-side request forgery when using absolute URLs with a baseURL.", how_to_fix: "Upgrade axios to 1.8.2 or later.", cves: ["CVE-2025-27152"], loc: "code_repo", minutes: 10 },
  { type: "open_source", title: "Path traversal in express static", description: "A path traversal vulnerability lets attackers read files outside the served directory.", how_to_fix: "Upgrade serve-static to the patched release.", cves: ["CVE-2024-43800"], loc: "code_repo", minutes: 10 },
  { type: "sast", title: "SQL injection via string concatenation", description: "User input is concatenated directly into a SQL query.", how_to_fix: "Use parameterized queries or the ORM's query builder.", loc: "code_repo", minutes: 45 },
  { type: "sast", title: "Cross-site scripting via dangerouslySetInnerHTML", description: "Untrusted data is rendered as raw HTML.", how_to_fix: "Sanitize the HTML with a vetted library or render as text.", loc: "code_repo", minutes: 30 },
  { type: "sast", title: "Insecure JWT verification (alg: none accepted)", description: "Tokens are decoded without verifying the signature algorithm.", how_to_fix: "Pin the accepted algorithms when verifying JWTs.", loc: "code_repo", minutes: 20 },
  { type: "leaked_secret", title: "AWS access key committed to repository", description: "A live AWS access key was found in the git history.", how_to_fix: "Revoke the key, rotate credentials, and move secrets to a vault.", loc: "code_repo", minutes: 20 },
  { type: "leaked_secret", title: "Stripe secret key in config file", description: "A Stripe live secret key is present in source.", how_to_fix: "Roll the key in the Stripe dashboard and load it from the environment.", loc: "code_repo", minutes: 15 },
  { type: "iac", title: "S3 bucket without server-side encryption", description: "Terraform defines an S3 bucket without default encryption.", how_to_fix: "Add a server_side_encryption_configuration block.", loc: "code_repo", minutes: 10 },
  { type: "iac", title: "Security group allows 0.0.0.0/0 on port 22", description: "SSH is reachable from the entire internet.", how_to_fix: "Restrict ingress to known CIDR ranges or use SSM.", loc: "code_repo", minutes: 10 },
  { type: "docker_container", title: "OpenSSL vulnerable version in base image", description: "The container image ships an OpenSSL build with known vulnerabilities.", how_to_fix: "Rebuild on the latest patched base image.", cves: ["CVE-2024-5535"], loc: "container_repo", minutes: 20 },
  { type: "docker_container", title: "glibc buffer overflow in base image", description: "The image contains a glibc version vulnerable to a heap overflow.", how_to_fix: "Update the base image to pull in patched glibc.", cves: ["CVE-2023-4911"], loc: "container_repo", minutes: 20 },
  { type: "cloud", title: "IAM user without MFA", description: "Console users exist without multi-factor authentication.", how_to_fix: "Enforce MFA for all IAM users with console access.", loc: "cloud", minutes: 15 },
  { type: "cloud", title: "RDS instance publicly accessible", description: "A database instance has PubliclyAccessible set to true.", how_to_fix: "Disable public accessibility and route through a private subnet.", loc: "cloud", minutes: 20 },
  { type: "cloud", title: "CloudTrail logging disabled in a region", description: "API activity is not being recorded in one or more regions.", how_to_fix: "Enable a multi-region trail.", loc: "cloud", minutes: 10 },
  { type: "eol", title: "Node.js 16 is end of life", description: "The runtime no longer receives security updates.", how_to_fix: "Upgrade to an active LTS release of Node.js.", loc: "code_repo", minutes: 120 },
  { type: "license", title: "AGPL-3.0 dependency in proprietary service", description: "A dependency uses a strong copyleft license.", how_to_fix: "Replace the dependency or review with legal.", loc: "code_repo", minutes: 60 },
  { type: "malware", title: "Malicious package detected: event-stream-helper", description: "A dependency matches a known malicious package that exfiltrates environment variables.", how_to_fix: "Remove the package immediately and rotate any exposed secrets.", loc: "code_repo", minutes: 30 },
  { type: "surface_monitoring", title: "Missing Content-Security-Policy header", description: "The public site does not send a CSP header.", how_to_fix: "Configure a restrictive Content-Security-Policy.", loc: "cloud", minutes: 30 },
];

type Status = "open" | "ignored" | "snoozed" | "closed";

interface MockGroup extends IssueGroup {
  _status: Status;
  _snoozeUntil?: number;
  _issueCount: number;
  _notes: { id: number; note: string; cve_id: string | null; created_by_id: number; created_by_name: string; created_at: number }[];
}

function severityFromScore(score: number): Severity {
  if (score >= 90) return "critical";
  if (score >= 70) return "high";
  if (score >= 40) return "medium";
  return "low";
}

function buildDataset() {
  const r = rng(42);
  const now = Math.floor(Date.now() / 1000);
  const groups: MockGroup[] = [];
  let id = 5000;
  for (const t of TEMPLATES) {
    const copies = 1 + Math.floor(r() * 3);
    for (let c = 0; c < copies; c++) {
      const base =
        t.type === "leaked_secret" || t.type === "malware" ? 85 : t.type === "license" || t.type === "eol" ? 30 : 25;
      const score = Math.min(100, Math.round(base + r() * 60));
      const locPool = t.loc === "code_repo" ? REPOS : t.loc === "container_repo" ? CONTAINERS : CLOUDS;
      const nLocs = 1 + Math.floor(r() * Math.min(3, locPool.length));
      const start = Math.floor(r() * locPool.length);
      const locations = Array.from({ length: nLocs }, (_, i) => {
        const l = locPool[(start + i) % locPool.length];
        return { id: l.id, name: l.name, type: t.loc };
      });
      const statuses: IssueGroup["group_status"][] = ["new", "new", "todo", "task_open", "pull_request_open"];
      groups.push({
        id: ++id,
        title: t.title,
        description: t.description,
        type: t.type,
        group_status: statuses[Math.floor(r() * statuses.length)],
        severity_score: score,
        severity: severityFromScore(score),
        time_to_fix_minutes: t.minutes,
        locations,
        how_to_fix: t.how_to_fix,
        related_cve_ids: t.cves ?? [],
        first_detected_at: now - Math.floor(r() * 90 * 86400),
        _status: r() < 0.08 ? "ignored" : "open",
        _issueCount: nLocs + Math.floor(r() * 4),
        _notes: [],
      });
    }
  }
  return { groups, noteSeq: 1 };
}

const store = globalThis as unknown as { __aikidoMock?: ReturnType<typeof buildDataset> };
function db() {
  store.__aikidoMock ??= buildDataset();
  // Expire snoozes whose time has passed.
  const now = Math.floor(Date.now() / 1000);
  for (const g of store.__aikidoMock.groups) {
    if (g._status === "snoozed" && g._snoozeUntil && g._snoozeUntil <= now) g._status = "open";
  }
  return store.__aikidoMock;
}

function publicGroup(g: MockGroup): IssueGroup {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _status, _snoozeUntil, _issueCount, _notes, ...rest } = g;
  return rest;
}

const ok = <T>(data: T, hasNextPage = false): AikidoResponse<T> => ({ status: 200, data, hasNextPage });
const err = (status: number, reason: string): AikidoResponse => ({ status, data: { reason_phrase: reason }, hasNextPage: false });

function paginate<T>(items: T[], q: AikidoRequest["query"], defaultPer = 20) {
  const page = Number(q?.page ?? 0);
  const per = Math.min(Math.max(Number(q?.per_page ?? defaultPer), 1), 5000);
  const slice = items.slice(page * per, page * per + per);
  return { slice, hasNext: (page + 1) * per < items.length };
}

function counts(groups: MockGroup[], weight: (g: MockGroup) => number) {
  const c = { critical: 0, high: 0, medium: 0, low: 0, all: 0 };
  for (const g of groups) {
    c[g.severity] += weight(g);
    c.all += weight(g);
  }
  return c;
}

export function handleMock(req: AikidoRequest): AikidoResponse {
  const d = db();
  const q = req.query ?? {};
  const path = req.path.replace(/\/+$/, "");
  const groupMatch = path.match(/^\/issues\/groups\/(\d+)(?:\/(ignore|unignore|snooze|unsnooze|notes))?$/);

  if (req.method === "GET") {
    if (path === "/workspace") {
      return ok({ id: 1, name: "Acme Corp (Demo)", linked_provider: "github", linked_provider_org_name: "acme-corp", git_base_url: "https://github.com" });
    }
    if (path === "/issues/counts") {
      const open = d.groups.filter((g) => g._status === "open");
      return ok({ issue_groups: counts(open, () => 1), issues: counts(open, (g) => g._issueCount) });
    }
    if (path === "/open-issue-groups") {
      const status = String(q.filter_status ?? "open");
      let list = d.groups.filter((g) => g._status === status);
      if (q.filter_issue_type) list = list.filter((g) => g.type === q.filter_issue_type);
      if (q.filter_code_repo_id) list = list.filter((g) => g.locations.some((l) => l.type === "code_repo" && l.id === Number(q.filter_code_repo_id)));
      list = [...list].sort((a, b) => b.severity_score - a.severity_score);
      const { slice, hasNext } = paginate(list, q);
      return ok(slice.map(publicGroup), hasNext);
    }
    if (groupMatch && !groupMatch[2]) {
      const g = d.groups.find((x) => x.id === Number(groupMatch[1]));
      return g ? ok(publicGroup(g)) : err(404, "Issue group not found");
    }
    if (groupMatch && groupMatch[2] === "notes") {
      const g = d.groups.find((x) => x.id === Number(groupMatch[1]));
      return g ? ok(g._notes) : err(404, "Issue group not found");
    }
    if (path === "/issues/export") {
      const issues = d.groups.flatMap((g) =>
        Array.from({ length: g._issueCount }, (_, i) => {
          const loc = g.locations[i % g.locations.length];
          return {
            id: g.id * 100 + i,
            group_id: g.id,
            type: g.type,
            severity_score: g.severity_score,
            severity: g.severity,
            status: g._status,
            affected_package: g.type === "open_source" ? g.title.split(" in ").pop() : null,
            cve_id: g.related_cve_ids[0] ?? null,
            first_detected_at: g.first_detected_at,
            code_repo_id: loc.type === "code_repo" ? loc.id : null,
            code_repo_name: loc.type === "code_repo" ? loc.name : null,
            container_repo_name: loc.type === "container_repo" ? loc.name : null,
            cloud_name: loc.type === "cloud" ? loc.name : null,
          };
        }),
      );
      const filtered = q.filter_status && q.filter_status !== "all" ? issues.filter((i) => i.status === q.filter_status) : issues;
      const { slice, hasNext } = paginate(filtered, q, 100);
      return ok(slice, hasNext);
    }
    if (path === "/repositories/code") {
      const now = Math.floor(Date.now() / 1000);
      const { slice, hasNext } = paginate(
        REPOS.map((rp, i) => ({
          ...rp,
          url: `https://github.com/acme-corp/${rp.name}`,
          branch: "main",
          last_scanned_at: now - i * 3600,
          connectivity: "connected",
          sensitivity: i < 2 ? "sensitive" : "normal",
        })),
        q,
      );
      return ok(slice, hasNext);
    }
    if (path === "/containers") {
      return ok(CONTAINERS.map((c) => ({ ...c, provider: "aws", is_active: true, last_scanned_at: Math.floor(Date.now() / 1000) - 7200 })));
    }
    if (path === "/clouds") {
      return ok(CLOUDS.map((c) => ({ ...c, external_id: `acct-${c.id}`, last_scanned_at: Math.floor(Date.now() / 1000) - 5400 })));
    }
    if (path === "/teams") {
      return ok([
        { id: 1, name: "Platform", external_source: "github", active: true, responsibilities: [{ id: 106, type: "code_repository" }] },
        { id: 2, name: "Payments", external_source: "github", active: true, responsibilities: [{ id: 101, type: "code_repository" }] },
        { id: 3, name: "Frontend", external_source: "github", active: true, responsibilities: [{ id: 102, type: "code_repository" }] },
      ]);
    }
    if (path === "/users") {
      return ok([
        { id: 1, full_name: "Alex Admin", email: "alex@example.com", active: 1, role: "admin", auth_type: "github" },
        { id: 2, full_name: "Sam Developer", email: "sam@example.com", active: 1, role: "default", auth_type: "github" },
        { id: 3, full_name: "Jo Security", email: "jo@example.com", active: 1, role: "team_only", auth_type: "github" },
      ]);
    }
    return err(404, `Demo mode does not emulate GET ${path}`);
  }

  if (groupMatch && groupMatch[2]) {
    const g = d.groups.find((x) => x.id === Number(groupMatch[1]));
    if (!g) return err(404, "Issue group not found");
    const body = (req.body ?? {}) as { reason?: string; snooze_until?: number; note?: string };
    switch (groupMatch[2]) {
      case "ignore":
        g._status = "ignored";
        return ok({ success: 1, ignored_single_issues_amount: g._issueCount });
      case "unignore":
        if (g._status !== "ignored") return err(422, "Issue group is not ignored");
        g._status = "open";
        return ok({ status: "ok" });
      case "snooze":
        if (!body.snooze_until) return err(400, "snooze_until is required");
        g._status = "snoozed";
        g._snoozeUntil = body.snooze_until;
        return ok({ success: 1, snoozed_single_issues_amount: g._issueCount });
      case "unsnooze":
        if (g._status !== "snoozed") return err(422, "Issue group is not snoozed");
        g._status = "open";
        g._snoozeUntil = undefined;
        return ok({ status: "ok" });
      case "notes": {
        if (!body.note?.trim()) return err(400, "note is required");
        const note_id = d.noteSeq++;
        g._notes.push({ id: note_id, note: body.note.trim(), cve_id: null, created_by_id: -1, created_by_name: "Public API", created_at: Math.floor(Date.now() / 1000) });
        return ok({ note_id });
      }
    }
  }
  return err(404, `Demo mode does not emulate ${req.method} ${path}`);
}

/** Reset demo data (used by the "Reset demo" button). */
export function resetMock() {
  store.__aikidoMock = buildDataset();
}
