import { NextRequest, NextResponse } from "next/server";
import { aikido } from "@/lib/aikido/client";
import { errorResponse } from "@/lib/aikido/http";

export const dynamic = "force-dynamic";

type Body =
  | { action: "ignore"; reason?: string }
  | { action: "unignore"; reason?: string }
  | { action: "snooze"; days: number; reason?: string }
  | { action: "unsnooze" }
  | { action: "note"; note: string };

const MAX_TEXT = 2000;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid issue group id" }, { status: 400 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const reason = "reason" in body && typeof body.reason === "string" ? body.reason.slice(0, MAX_TEXT) : undefined;
  const base = `/issues/groups/${id}`;

  try {
    switch (body.action) {
      case "ignore":
        return NextResponse.json((await aikido({ method: "PUT", path: `${base}/ignore`, body: reason ? { reason } : {} })).data);
      case "unignore":
        return NextResponse.json((await aikido({ method: "PUT", path: `${base}/unignore`, body: reason ? { reason } : {} })).data);
      case "snooze": {
        const days = Number(body.days);
        if (!Number.isInteger(days) || days < 1 || days > 365) {
          return NextResponse.json({ error: "days must be an integer between 1 and 365" }, { status: 400 });
        }
        const snooze_until = Math.floor(Date.now() / 1000) + days * 86400;
        return NextResponse.json((await aikido({ method: "PUT", path: `${base}/snooze`, body: { snooze_until, ...(reason ? { reason } : {}) } })).data);
      }
      case "unsnooze":
        return NextResponse.json((await aikido({ method: "PUT", path: `${base}/unsnooze`, body: {} })).data);
      case "note": {
        const note = typeof body.note === "string" ? body.note.trim().slice(0, MAX_TEXT) : "";
        if (!note) return NextResponse.json({ error: "note is required" }, { status: 400 });
        return NextResponse.json((await aikido({ method: "POST", path: `${base}/notes`, body: { note } })).data);
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return errorResponse(e);
  }
}
