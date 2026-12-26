import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

// 1. Meta Verification Handshake (GET)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

// 2. Receive Real-Time Events (POST)
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  // Verify Meta payload signature using your App Secret
  if (signature && process.env.META_APP_SECRET) {
    const expected =
      "sha256=" +
      crypto
        .createHmac("sha256", process.env.META_APP_SECRET)
        .update(rawBody)
        .digest("hex");

    if (signature !== expected) {
      return new NextResponse("Invalid signature", { status: 401 });
    }
  }

  const body = JSON.parse(rawBody);
  console.log("Instagram Webhook Event:", JSON.stringify(body, null, 2));

  // Always return 200 immediately so Meta doesn't retry
  return NextResponse.json({ received: true }, { status: 200 });
}