import { NextRequest, NextResponse } from "next/server";
import { aikido } from "@/lib/aikido/client";
import { errorResponse } from "@/lib/aikido/http";
import { ISSUE_TYPES, type IssueGroup } from "@/lib/aikido/types";

export const dynamic = "force-dynamic";

const STATUSES = ["open", "closed", "snoozed", "ignored"];

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") ?? "";
  const status = sp.get("status") ?? "open";
  const page = Math.max(0, Number(sp.get("page") ?? 0) || 0);
  const perPage = Math.min(100, Math.max(10, Number(sp.get("per_page") ?? 25) || 25));

  if (type && !(ISSUE_TYPES as readonly string[]).includes(type)) {
    return NextResponse.json({ error: "Unknown issue type" }, { status: 400 });
  }
  if (!STATUSES.includes(status)) {
    return NextResponse.json({ error: "Unknown status" }, { status: 400 });
  }

  try {
    const res = await aikido<IssueGroup[]>({
      method: "GET",
      path: "/open-issue-groups",
      query: { page, per_page: perPage, filter_issue_type: type || undefined, filter_status: status },
    });
    return NextResponse.json({ items: res.data, page, perPage, hasNextPage: res.hasNextPage });
  } catch (e) {
    return errorResponse(e);
  }
}
