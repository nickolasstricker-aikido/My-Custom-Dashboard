import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getWebhooks, recordWebhook } from "@/lib/aikido/webhooks";

export const dynamic = "force-dynamic";

function isValidSignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const received = Buffer.from(signature);
  // timingSafeEqual throws when the lengths differ.
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function GET() {
  return NextResponse.json({ events: getWebhooks() });
}

export async function POST(request: NextRequest) {
  // The signature covers the exact bytes sent, so verify before parsing.
  const rawBody = await request.text();

  // Verification is on only when a secret is configured. Once it is, a missing
  // signature is rejected too; otherwise omitting the header would bypass the check.
  const secret = process.env.AIKIDO_WEBHOOK_SECRET?.trim();
  const signature = request.headers.get("X-Aikido-Webhook-Signature");
  if (secret && !(signature && isValidSignature(rawBody, signature, secret))) {
    console.warn("[aikido webhook] rejected:", signature ? "invalid signature" : "missing signature");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let data;
  try {
    data = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    console.error("[aikido webhook] invalid JSON:", JSON.stringify(rawBody));
    return NextResponse.json({ error: "Invalid JSON", rawBody }, { status: 400 });
  }

  // Aikido sends the event name as `event_type`; `event` is kept as a fallback.
  const eventName = data?.event_type ?? data?.event;
  const event = typeof eventName === "string" && eventName ? eventName : "unknown";
  const payload = data?.payload;
  recordWebhook({
    event,
    signature: !signature ? "unsigned" : secret ? "verified" : "unchecked",
    headers: request.headers,
    body: data,
  });

  // Stringified so payload values can't inject extra log lines.
  console.log(
    "[aikido webhook]",
    JSON.stringify({
      event,
      issue_id: payload?.issue_id,
      issue_group_id: payload?.issue_group_id,
      type: payload?.type,
      severity: payload?.severity,
      severity_score: payload?.severity_score,
      status: payload?.status,
      created_at: data?.created_at,
      dispatched_at: data?.dispatched_at,
    }),
  );

  return NextResponse.json({ received: true, event });
}
