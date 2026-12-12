import { NextResponse } from "next/server";
import { getDashboard } from "@/lib/aikido/operations";
import { errorResponse } from "@/lib/aikido/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getDashboard());
  } catch (e) {
    return errorResponse(e);
  }
}
