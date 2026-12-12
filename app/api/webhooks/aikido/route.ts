import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface AikidoWebhook {
  event?: string;
  created_at?: number | string;
  dispatched_at?: number | string;
  payload?: {
    issue_id?: number | string;
    type?: string;
    severity_score?: number;
    severity?: string;
    status?: string;
  };
}

function isValidSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const received = Buffer.from(signature);
  // timingSafeEqual throws when the lengths differ.
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function POST(request: NextRequest) {
  // The signature covers the exact bytes sent, so verify before parsing.
  const rawBody = await request.text();

  const secret = process.env.AIKIDO_WEBHOOK_SECRET;
  if (secret && !isValidSignature(rawBody, request.headers.get("X-Aikido-Webhook-Signature"), secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: AikidoWebhook | null;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
  }

  const { event, created_at, dispatched_at, payload } = body;
  // Stringified so payload values can't inject extra log lines.
  console.log(
    "[aikido webhook]",
    JSON.stringify({
      event,
      issue_id: payload?.issue_id,
      type: payload?.type,
      severity: payload?.severity,
      severity_score: payload?.severity_score,
      status: payload?.status,
      created_at,
      dispatched_at,
    }),
  );

  return NextResponse.json({ received: true });
}
