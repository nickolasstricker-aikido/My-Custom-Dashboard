import "server-only";

const REGION_BASE: Record<string, string> = {
  eu: "https://app.aikido.dev",
  us: "https://app.us.aikido.dev",
  au: "https://app.au.aikido.dev",
  me: "https://app.me.aikido.dev",
};

export function getConfig() {
  const clientId = process.env.AIKIDO_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.AIKIDO_CLIENT_SECRET?.trim() ?? "";
  const region = (process.env.AIKIDO_REGION ?? "eu").toLowerCase();
  const host = REGION_BASE[region] ?? REGION_BASE.eu;
  const live = Boolean(clientId && clientSecret);
  return {
    clientId,
    clientSecret,
    region: REGION_BASE[region] ? region : "eu",
    host,
    apiBase: `${host}/api/public/v1`,
    tokenUrl: `${host}/api/oauth/token`,
    mode: (live ? "live" : "demo") as "live" | "demo",
    // Demo mode writes only touch in-memory sample data, so they are always allowed.
    writesEnabled: !live || process.env.AIKIDO_ALLOW_WRITES === "true",
  };
}

/** Safe-to-expose subset for the UI. */
export function publicConfig() {
  const c = getConfig();
  return { mode: c.mode, region: c.region, apiBase: c.apiBase, writesEnabled: c.writesEnabled };
}
