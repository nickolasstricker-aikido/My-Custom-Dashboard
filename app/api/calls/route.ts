import { NextRequest, NextResponse } from "next/server";
import { clearLog, getLog } from "@/lib/aikido/log";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const since = Number(req.nextUrl.searchParams.get("since") ?? 0) || 0;
  return NextResponse.json({ entries: getLog(since) });
}

export function DELETE() {
  clearLog();
  return NextResponse.json({ ok: true });
}
