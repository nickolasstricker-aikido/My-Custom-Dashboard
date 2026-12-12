import { NextRequest, NextResponse } from "next/server";
import { aikido } from "@/lib/aikido/client";
import { errorResponse } from "@/lib/aikido/http";
import type { IssueGroup } from "@/lib/aikido/types";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid issue group id" }, { status: 400 });
  try {
    const [group, notes] = await Promise.all([
      aikido<IssueGroup>({ method: "GET", path: `/issues/groups/${id}` }),
      aikido<unknown[]>({ method: "GET", path: `/issues/groups/${id}/notes` }).catch(() => ({ data: [] as unknown[] })),
    ]);
    return NextResponse.json({ group: group.data, notes: notes.data });
  } catch (e) {
    return errorResponse(e);
  }
}
