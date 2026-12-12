import "server-only";
import { NextResponse } from "next/server";
import { AikidoApiError } from "./client";

export function errorResponse(e: unknown) {
  if (e instanceof AikidoApiError) {
    return NextResponse.json({ error: e.message, status: e.status, details: e.details ?? null }, { status: e.status });
  }
  console.error(e);
  return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
}
