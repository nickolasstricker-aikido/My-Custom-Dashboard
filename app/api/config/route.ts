import { NextResponse } from "next/server";
import { publicConfig } from "@/lib/aikido/config";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(publicConfig());
}
