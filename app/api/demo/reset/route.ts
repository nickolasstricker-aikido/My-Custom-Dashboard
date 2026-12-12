import { NextResponse } from "next/server";
import { getConfig } from "@/lib/aikido/config";
import { resetMock } from "@/lib/aikido/mock";

export const dynamic = "force-dynamic";

export function POST() {
  if (getConfig().mode !== "demo") return NextResponse.json({ error: "Only available in demo mode" }, { status: 400 });
  resetMock();
  return NextResponse.json({ ok: true });
}
