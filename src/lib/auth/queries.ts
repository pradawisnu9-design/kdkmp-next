import "server-only";

import type { AppContext } from "@/lib/auth/session";
import type { IncomingMessage, Kdkmp, LinkRecord, Task } from "@/lib/db.types";

export async function getAccessibleKdkmps(context: AppContext): Promise<Kdkmp[]> {
  let query = context.supabase
    .from("kdkmps")
    .select("id,organization_id,name,village,district,regency,created_at,updated_at")
    .order("name");

  if (context.profile.organization_id !== null) {
    query = query.eq("organization_id", context.profile.organization_id);
  } else if (context.profile.role !== "super_admin") {
    return [];
  }
  if (context.unitIds !== null) {
    if (context.unitIds.length === 0) return [];
    query = query.in("id", context.unitIds);
  }

  const { data, error } = await query;
  if (error) throw new Error("Unable to load accessible KDKMPs.");
  return data ?? [];
}

export async function getTasks(context: AppContext, options: { limit?: number } = {}): Promise<Task[]> {
  let query = context.supabase
    .from("tasks")
    .select("id,organization_id,kdkmp_id,created_by,title,description,instructions,category,source,assignee_id,deadline,priority,status,notes,created_at,updated_at")
    .order("created_at", { ascending: false });

  if (context.profile.organization_id !== null) {
    query = query.eq("organization_id", context.profile.organization_id);
  } else if (context.profile.role !== "super_admin") {
    return [];
  }
  if (context.unitIds !== null) {
    if (context.unitIds.length === 0) return [];
    query = query.in("kdkmp_id", context.unitIds);
  }
  if (options.limit !== undefined) query = query.limit(options.limit);

  const { data, error } = await query;
  if (error) throw new Error("Unable to load tasks.");
  return data ?? [];
}

export async function getLinks(context: AppContext): Promise<LinkRecord[]> {
  let query = context.supabase
    .from("links")
    .select("id,organization_id,kdkmp_id,created_by,task_id,title,url,type,description,source,category,status,deadline,created_at,updated_at")
    .order("created_at", { ascending: false });

  if (context.profile.organization_id !== null) {
    query = query.eq("organization_id", context.profile.organization_id);
  } else if (context.profile.role !== "super_admin") {
    return [];
  }
  if (context.unitIds !== null) {
    if (context.unitIds.length === 0) return [];
    query = query.in("kdkmp_id", context.unitIds);
  }

  const { data, error } = await query;
  if (error) throw new Error("Unable to load links.");
  return data ?? [];
}

export async function getIncomingMessages(
  context: AppContext,
  options: { includeResolved?: boolean; limit?: number } = {},
): Promise<IncomingMessage[]> {
  let query = context.supabase
    .from("incoming_messages")
    .select("id,organization_id,kdkmp_id,provider_message_id,sender_wa_id,sender_name,message_text,extracted_payload,review_status,task_id,received_at,reviewed_at,created_at,updated_at")
    .order("received_at", { ascending: false });

  if (context.profile.organization_id !== null) {
    query = query.eq("organization_id", context.profile.organization_id);
  } else if (context.profile.role !== "super_admin") {
    return [];
  }
  if (context.unitIds !== null) {
    if (context.unitIds.length === 0) return [];
    query = query.in("kdkmp_id", context.unitIds);
  }
  if (!options.includeResolved) {
    query = query.in("review_status", ["baru", "menunggu_verifikasi", "unmapped", "sedang_diproses"]);
  }
  if (options.limit !== undefined) query = query.limit(options.limit);

  const { data, error } = await query;
  if (error) throw new Error("Unable to load incoming WhatsApp messages.");
  return data ?? [];
}
