import { NextRequest, NextResponse } from "next/server";
import { aikido } from "@/lib/aikido/client";
import { errorResponse } from "@/lib/aikido/http";
import { CATALOG } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const op = CATALOG.find((o) => o.id === sp.get("op"));
  if (!op) return NextResponse.json({ error: "Unknown operation" }, { status: 400 });

  let path = op.path;
  const query: Record<string, string> = {};
  for (const p of op.params) {
    const raw = sp.get(p.name)?.trim();
    if (!raw) {
      if (p.required) return NextResponse.json({ error: `${p.name} is required` }, { status: 400 });
      continue;
    }
    if (p.type === "integer" && !/^\d+$/.test(raw)) return NextResponse.json({ error: `${p.name} must be an integer` }, { status: 400 });
    if (p.type === "boolean" && raw !== "true" && raw !== "false") return NextResponse.json({ error: `${p.name} must be true or false` }, { status: 400 });
    if (p.type === "enum" && !p.options?.includes(raw)) return NextResponse.json({ error: `${p.name} has an invalid value` }, { status: 400 });
    if (p.in === "path") path = path.replace(`{${p.name}}`, encodeURIComponent(raw));
    else query[p.name] = raw.slice(0, 200);
  }

  const started = Date.now();
  try {
    const res = await aikido({ method: "GET", path, query });
    return NextResponse.json({ status: res.status, hasNextPage: res.hasNextPage, durationMs: Date.now() - started, data: res.data });
  } catch (e) {
    return errorResponse(e);
  }
}
