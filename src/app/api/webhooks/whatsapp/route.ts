import type { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { parseMessage } from "@/lib/message-parser";
import { isValidWebhookChallenge, verifyWhatsAppSignature } from "@/lib/whatsapp-security";
import { extractWhatsAppTextMessages } from "@/lib/whatsapp-payload";
import { checkRateLimit, requestAddress } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 1_000_000;

async function findVerifiedMapping(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  senderWaId: string,
): Promise<{ organizationId: number; kdkmpId: number } | null> {
  const { data: mapping, error: mappingError } = await supabase
    .from("whatsapp_sender_mappings")
    .select("user_id,organization_id,kdkmp_id,verified_at")
    .eq("sender_wa_id", senderWaId)
    .maybeSingle();

  if (mappingError) throw new Error("Unable to validate the WhatsApp sender mapping.");
  if (!mapping?.verified_at) return null;

  const { data: unit, error: unitError } = await supabase
    .from("kdkmps")
    .select("id")
    .eq("id", mapping.kdkmp_id)
    .eq("organization_id", mapping.organization_id)
    .maybeSingle();
  if (unitError) throw new Error("Unable to validate the mapped KDKMP.");
  if (!unit) return null;

  if (mapping.user_id !== null) {
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id")
      .eq("id", mapping.user_id)
      .eq("organization_id", mapping.organization_id)
      .eq("kdkmp_id", mapping.kdkmp_id)
      .eq("is_active", true)
      .maybeSingle();
    if (userError) throw new Error("Unable to validate the mapped WhatsApp user.");
    if (!user) return null;
  }

  return { organizationId: mapping.organization_id, kdkmpId: mapping.kdkmp_id };
}

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(`whatsapp-get:${requestAddress(request)}`, 30, 60_000);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many webhook verification requests." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (
    mode !== "subscribe"
    || !token
    || !challenge
    || !expectedToken
    || !isValidWebhookChallenge(mode, token, expectedToken)
  ) {
    return new Response("Forbidden", { status: 403 });
  }

  return new Response(challenge, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  if (!appSecret) {
    return Response.json({ error: "Webhook signature verification is not configured." }, { status: 503 });
  }
  if (!/^sha256=[a-f0-9]{64}$/iu.test(signature)) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return Response.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return Response.json({ error: "Webhook payload is too large." }, { status: 413 });
  }
  if (!verifyWhatsAppSignature(rawBody, signature, appSecret)) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }
  const rateLimit = checkRateLimit(`whatsapp-post:${requestAddress(request)}`, 120, 60_000);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many webhook requests." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody) as unknown;
  } catch {
    return Response.json({ status: "ignored", reason: "invalid_json" }, { status: 200 });
  }

  const messages = extractWhatsAppTextMessages(payload);
  if (messages.length === 0) {
    return Response.json({ status: "ok", ignored: true }, { status: 200 });
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: "Message storage is not configured." }, { status: 503 });
  }

  const supabase = createSupabaseAdminClient();
  for (const message of messages) {
    let mapping: { organizationId: number; kdkmpId: number } | null;
    try {
      mapping = await findVerifiedMapping(supabase, message.from);
    } catch {
      console.error("WhatsApp sender validation failed.");
      return Response.json({ error: "Unable to validate sender mapping." }, { status: 503 });
    }

    const parsed = parseMessage(message.body);
    const receivedAt = new Date().toISOString();
    const { error } = await supabase.from("incoming_messages").upsert(
      {
        organization_id: mapping?.organizationId ?? null,
        kdkmp_id: mapping?.kdkmpId ?? null,
        provider_message_id: message.id,
        sender_wa_id: message.from,
        sender_name: message.senderName,
        message_text: message.body,
        extracted_payload: parsed,
        review_status: mapping ? "menunggu_verifikasi" : "unmapped",
        task_id: null,
        received_at: receivedAt,
        reviewed_at: null,
        created_at: receivedAt,
        updated_at: receivedAt,
      },
      { onConflict: "provider_message_id", ignoreDuplicates: true },
    );

    if (error) {
      console.error("WhatsApp message could not be stored.", { code: error.code });
      return Response.json({ error: "Unable to store incoming message." }, { status: 503 });
    }
  }

  return Response.json({ status: "ok", accepted: messages.length }, { status: 200 });
}
