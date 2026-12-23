import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { parseMessage } from "@/lib/message-parser";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (process.env.WHATSAPP_SIMULATION_ENABLED !== "true" || process.env.NODE_ENV === "production") {
    return Response.json({ error: "WhatsApp simulation is disabled." }, { status: 403 });
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: "Message storage is not configured." }, { status: 503 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 20_000) {
    return Response.json({ error: "Simulation payload is too large." }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "A valid JSON body is required." }, { status: 400 });
  }
  if (
    typeof payload !== "object"
    || payload === null
    || !("message" in payload)
    || typeof payload.message !== "string"
    || payload.message.trim().length < 1
    || payload.message.length > 10_000
  ) {
    return Response.json({ error: "message must be a non-empty string of at most 10,000 characters." }, { status: 400 });
  }

  const messageText = payload.message.trim();
  const supabase = createSupabaseAdminClient();
  const receivedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("incoming_messages")
    .insert({
      organization_id: null,
      kdkmp_id: null,
      provider_message_id: `simulation-${randomUUID()}`,
      sender_wa_id: "6280000000000",
      sender_name: "Simulasi Lokal",
      message_text: messageText,
      extracted_payload: parseMessage(messageText),
      review_status: "unmapped",
      task_id: null,
      received_at: receivedAt,
      reviewed_at: null,
      created_at: receivedAt,
      updated_at: receivedAt,
    })
    .select("id,review_status")
    .single();

  if (error) {
    console.error("WhatsApp simulation message could not be stored.", { code: error.code });
    return Response.json({ error: "Unable to store simulated message." }, { status: 503 });
  }
  return Response.json({ status: "ok", message: data }, { status: 201 });
}
