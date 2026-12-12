"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ApiConsole } from "./ApiConsole";
import { ConfigContext, type PublicConfig } from "./ConfigContext";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/issues", label: "Issues" },
  { href: "/explorer", label: "API Explorer" },
];

export function Shell({ config, children }: { config: PublicConfig; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <ConfigContext.Provider value={config}>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark" aria-hidden>⌁</div>
            <div>
              API Showcase
              <small>Aikido public REST API</small>
            </div>
          </div>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`nav-link ${pathname === n.href ? "active" : ""}`}>
              {n.label}
            </Link>
          ))}
          <div className="sidebar-foot">
            <span>Base URL</span>
            <code style={{ wordBreak: "break-all" }}>{config.apiBase}</code>
            <a href="https://apidocs.aikido.dev" target="_blank" rel="noreferrer">API docs ↗</a>
          </div>
        </aside>
        <div className="main">
          <header className="topbar">
            <div className="row">
              <span className="badge" title={config.mode === "demo" ? "No credentials configured — using sample data" : "Connected with OAuth client credentials"}>
                <span className="dot" style={{ background: config.mode === "live" ? "var(--good)" : "var(--sev-medium)" }} />
                {config.mode === "live" ? "Live workspace" : "Demo data"}
              </span>
              <span className="badge">Region: {config.region.toUpperCase()}</span>
              <span className="badge" title="Ignore, snooze and note actions">
                Writes: {config.writesEnabled ? "enabled" : "read-only"}
              </span>
            </div>
            {config.mode === "demo" && <DemoReset />}
          </header>
          <main className="content">{children}</main>
        </div>
      </div>
      <ApiConsole />
    </ConfigContext.Provider>
  );
}

function DemoReset() {
  return (
    <button
      className="btn sm"
      onClick={async () => {
        await fetch("/api/demo/reset", { method: "POST" });
        window.location.reload();
      }}
    >
      Reset demo data
    </button>
  );
}
