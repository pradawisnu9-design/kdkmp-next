"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canAccessTenant, requireAppContext } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/audit";
import { classifyUrl, parseMessage } from "@/lib/message-parser";
import {
  assertCanAccessKdkmp,
  readFormString,
  readOptionalDate,
  readPositiveInteger,
  resolveAccessibleKdkmp,
} from "@/lib/tenancy";
import type { IncomingMessage, Task } from "@/lib/db.types";

const TASK_STATUSES = [
  "baru",
  "belum",
  "proses",
  "menunggu_konfirmasi",
  "menunggu_pihak_lain",
  "selesai",
  "dibatalkan",
] as const;
const TASK_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

function assertTaskFields(formData: FormData) {
  const title = readFormString(formData, "title", 120);
  const category = readFormString(formData, "category", 80) || "Lainnya";
  const description = readFormString(formData, "description", 5000);
  const instructions = readFormString(formData, "instructions", 5000);
  const deadline = readOptionalDate(readFormString(formData, "deadline", 10));
  const priorityValue = readFormString(formData, "priority", 20) || "normal";
  const statusValue = readFormString(formData, "status", 40) || "baru";

  if (title.length < 3) throw new Error("Judul tugas minimal 3 karakter.");
  if (!(TASK_PRIORITIES as readonly string[]).includes(priorityValue)) throw new Error("Prioritas tugas tidak valid.");
  if (!(TASK_STATUSES as readonly string[]).includes(statusValue)) throw new Error("Status tugas tidak valid.");

  return {
    title,
    category,
    description: description || null,
    instructions: instructions || null,
    deadline,
    priority: priorityValue,
    status: statusValue,
  };
}

async function restoreTask(context: Awaited<ReturnType<typeof requireAppContext>>, task: Task): Promise<void> {
  const { error } = await context.supabase
    .from("tasks")
    .update({
      title: task.title,
      description: task.description,
      instructions: task.instructions,
      category: task.category,
      deadline: task.deadline,
      priority: task.priority,
      status: task.status,
      updated_at: task.updated_at,
    })
    .eq("id", task.id)
    .eq("organization_id", task.organization_id)
    .eq("kdkmp_id", task.kdkmp_id);
  if (error) throw new Error("Audit logging failed and the task change could not be rolled back.");
}

export async function createTaskAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const unit = await resolveAccessibleKdkmp(context, readFormString(formData, "kdkmp_id", 20));
  const fields = assertTaskFields(formData);
  const timestamp = new Date().toISOString();
  const { data: task, error } = await context.supabase
    .from("tasks")
    .insert({
      organization_id: unit.organization_id,
      kdkmp_id: unit.id,
      created_by: context.profile.id,
      title: fields.title,
      description: fields.description,
      instructions: fields.instructions,
      category: fields.category,
      source: "dashboard",
      assignee_id: null,
      deadline: fields.deadline,
      priority: fields.priority,
      status: "baru",
      notes: null,
      created_at: timestamp,
      updated_at: timestamp,
    })
    .select("id,organization_id,kdkmp_id,created_by,title,description,instructions,category,source,assignee_id,deadline,priority,status,notes,created_at,updated_at")
    .single();

  if (error) throw new Error("Tugas tidak dapat dibuat.");
  try {
    await writeAuditLog(context, {
      action: "task.created",
      subjectType: "task",
      subjectId: task.id,
      before: null,
      after: { title: task.title, organization_id: task.organization_id, kdkmp_id: task.kdkmp_id },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase.from("tasks").delete().eq("id", task.id);
    if (rollbackError) throw new Error("Tugas dibuat tetapi audit gagal dan tugas tidak dapat dibatalkan.");
    throw auditError;
  }

  revalidatePath("/");
  revalidatePath("/tasks");
  redirect("/tasks");
}

export async function updateTaskAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const taskId = readPositiveInteger(readFormString(formData, "task_id", 20), "ID tugas");
  const { data: existing, error: loadError } = await context.supabase
    .from("tasks")
    .select("id,organization_id,kdkmp_id,created_by,title,description,instructions,category,source,assignee_id,deadline,priority,status,notes,created_at,updated_at")
    .eq("id", taskId)
    .maybeSingle();

  if (loadError) throw new Error("Tugas tidak dapat dimuat.");
  if (!existing || !canAccessTenant(context, existing.organization_id, existing.kdkmp_id)) {
    throw new Error("Tugas tidak ditemukan atau berada di luar kewenangan akun ini.");
  }

  const fields = assertTaskFields(formData);
  const { data: updated, error: updateError } = await context.supabase
    .from("tasks")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", taskId)
    .eq("organization_id", existing.organization_id)
    .eq("kdkmp_id", existing.kdkmp_id)
    .select("id")
    .maybeSingle();

  if (updateError || !updated) throw new Error("Perubahan tugas gagal disimpan.");
  try {
    await writeAuditLog(context, {
      action: "task.updated",
      subjectType: "task",
      subjectId: taskId,
      before: { title: existing.title, status: existing.status, deadline: existing.deadline },
      after: { title: fields.title, status: fields.status, deadline: fields.deadline },
    });
  } catch (auditError) {
    await restoreTask(context, existing);
    throw auditError;
  }

  revalidatePath("/");
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}`);
}

export async function deleteTaskAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const taskId = readPositiveInteger(readFormString(formData, "task_id", 20), "ID tugas");
  const { data: task, error: loadError } = await context.supabase
    .from("tasks")
    .select("id,organization_id,kdkmp_id,title,status")
    .eq("id", taskId)
    .maybeSingle();

  if (loadError) throw new Error("Tugas tidak dapat dimuat.");
  if (!task || !canAccessTenant(context, task.organization_id, task.kdkmp_id)) {
    throw new Error("Tugas tidak ditemukan atau berada di luar kewenangan akun ini.");
  }

  await writeAuditLog(context, {
    action: "task.delete_requested",
    subjectType: "task",
    subjectId: taskId,
    before: { title: task.title, status: task.status },
    after: null,
  });
  const { error: deleteError } = await context.supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("organization_id", task.organization_id)
    .eq("kdkmp_id", task.kdkmp_id);

  if (deleteError) {
    await writeAuditLog(context, {
      action: "task.delete_failed",
      subjectType: "task",
      subjectId: taskId,
      before: null,
      after: { error_code: deleteError.code ?? "unknown" },
    });
    throw new Error("Tugas tidak dapat dihapus; kegagalan sudah dicatat.");
  }

  revalidatePath("/");
  revalidatePath("/tasks");
  redirect("/tasks");
}

export async function createLinkAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const unit = await resolveAccessibleKdkmp(context, readFormString(formData, "kdkmp_id", 20));
  const title = readFormString(formData, "title", 120);
  const url = readFormString(formData, "url", 2000);
  const category = readFormString(formData, "category", 80) || "Lainnya";
  const description = readFormString(formData, "description", 5000);
  const taskIdValue = readFormString(formData, "task_id", 20);
  const taskId = taskIdValue ? readPositiveInteger(taskIdValue, "ID tugas") : null;

  if (title.length < 3) throw new Error("Judul link minimal 3 karakter.");
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("URL link tidak valid.");
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("Hanya URL HTTP atau HTTPS yang diperbolehkan.");
  }
  if (taskId !== null) {
    const { data: task, error: taskError } = await context.supabase
      .from("tasks")
      .select("id")
      .eq("id", taskId)
      .eq("organization_id", unit.organization_id)
      .eq("kdkmp_id", unit.id)
      .maybeSingle();
    if (taskError) throw new Error("Tugas tertaut tidak dapat divalidasi.");
    if (!task) throw new Error("Tugas tertaut berada di luar KDKMP yang dipilih.");
  }

  const { data: link, error } = await context.supabase
    .from("links")
    .insert({
      organization_id: unit.organization_id,
      kdkmp_id: unit.id,
      created_by: context.profile.id,
      task_id: taskId,
      title,
      url: parsedUrl.toString(),
      type: classifyUrl(parsedUrl.toString()),
      description: description || null,
      source: "dashboard",
      category,
      status: "aktif",
      deadline: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select("id,organization_id,kdkmp_id,title,url,type")
    .single();

  if (error) throw new Error("Link tidak dapat disimpan.");
  try {
    await writeAuditLog(context, {
      action: "link.created",
      subjectType: "link",
      subjectId: link.id,
      before: null,
      after: { title: link.title, type: link.type, organization_id: link.organization_id, kdkmp_id: link.kdkmp_id },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase.from("links").delete().eq("id", link.id);
    if (rollbackError) throw new Error("Link dibuat tetapi audit gagal dan link tidak dapat dibatalkan.");
    throw auditError;
  }

  revalidatePath("/links");
  redirect("/links");
}

export async function archiveLinkAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const linkId = readPositiveInteger(readFormString(formData, "link_id", 20), "ID link");
  const { data: link, error: loadError } = await context.supabase
    .from("links")
    .select("id,organization_id,kdkmp_id,title,status,updated_at")
    .eq("id", linkId)
    .maybeSingle();

  if (loadError) throw new Error("Link tidak dapat dimuat.");
  if (!link || !canAccessTenant(context, link.organization_id, link.kdkmp_id)) {
    throw new Error("Link tidak ditemukan atau berada di luar kewenangan akun ini.");
  }
  const { error } = await context.supabase
    .from("links")
    .update({ status: "arsip", updated_at: new Date().toISOString() })
    .eq("id", linkId)
    .eq("organization_id", link.organization_id)
    .eq("kdkmp_id", link.kdkmp_id);
  if (error) throw new Error("Link tidak dapat diarsipkan.");
  try {
    await writeAuditLog(context, {
      action: "link.archived",
      subjectType: "link",
      subjectId: linkId,
      before: { status: link.status },
      after: { status: "arsip" },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase
      .from("links")
      .update({ status: link.status, updated_at: link.updated_at })
      .eq("id", linkId)
      .eq("organization_id", link.organization_id)
      .eq("kdkmp_id", link.kdkmp_id);
    if (rollbackError) throw new Error("Audit gagal dan status arsip tidak dapat dibatalkan.");
    throw auditError;
  }
  revalidatePath("/links");
  redirect("/links");
}

export async function mapSenderAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  if (context.profile.role !== "super_admin" && context.profile.role !== "area_admin") {
    throw new Error("Hanya Super Admin atau Admin Wilayah yang dapat memetakan pengirim.");
  }

  const messageId = readPositiveInteger(readFormString(formData, "message_id", 20), "ID pesan");
  const unit = await resolveAccessibleKdkmp(context, readFormString(formData, "kdkmp_id", 20));
  const userIdValue = readFormString(formData, "user_id", 20);
  let userId = userIdValue ? readPositiveInteger(userIdValue, "ID pengguna") : null;
  if (formData.get("verified_externally") !== "yes") {
    throw new Error("Nomor harus diverifikasi melalui kanal eksternal sebelum dipetakan.");
  }

  const { data: message, error: messageError } = await context.supabase
    .from("incoming_messages")
    .select("id,organization_id,kdkmp_id,sender_wa_id,review_status,task_id,updated_at")
    .eq("id", messageId)
    .maybeSingle();
  if (messageError) throw new Error("Pesan karantina tidak dapat dimuat.");
  if (!message || !message.sender_wa_id || !/^\d{7,15}$/u.test(message.sender_wa_id)) {
    throw new Error("Nomor pengirim tidak valid untuk pemetaan WhatsApp.");
  }
  if (
    message.organization_id !== null
    || message.kdkmp_id !== null
    || message.task_id !== null
    || message.review_status !== "unmapped"
  ) {
    throw new Error("Pesan ini sudah memiliki pemetaan atau sudah diproses.");
  }

  const { data: existingMapping, error: mappingLookupError } = await context.supabase
    .from("whatsapp_sender_mappings")
    .select("id,user_id,organization_id,kdkmp_id,verified_by,verified_at,updated_at")
    .eq("sender_wa_id", message.sender_wa_id)
    .maybeSingle();
  if (mappingLookupError) throw new Error("Pemetaan nomor WhatsApp tidak dapat diperiksa.");
  if (!userIdValue && existingMapping) userId = existingMapping.user_id;
  if (
    existingMapping
    && (
      existingMapping.organization_id !== unit.organization_id
      || existingMapping.kdkmp_id !== unit.id
      || existingMapping.user_id !== userId
    )
  ) {
    throw new Error("Nomor ini memiliki pemetaan lama yang berbeda; minta Super Admin meninjaunya.");
  }
  if (userId !== null) {
    const { data: manager, error: managerError } = await context.supabase
      .from("users")
      .select("id")
      .eq("id", userId)
      .eq("role", "manager")
      .eq("organization_id", unit.organization_id)
      .eq("kdkmp_id", unit.id)
      .eq("is_active", true)
      .maybeSingle();
    if (managerError) throw new Error("Pengguna tujuan tidak dapat divalidasi.");
    if (!manager) throw new Error("Pengguna tujuan tidak aktif atau bukan anggota KDKMP yang dipilih.");
  }

  const verifiedAt = new Date().toISOString();
  let mappingId = existingMapping?.id ?? null;
  let mappingChanged = false;
  if (existingMapping?.verified_at) {
    mappingId = existingMapping.id;
  } else if (existingMapping) {
    const { data: updatedMapping, error } = await context.supabase
      .from("whatsapp_sender_mappings")
      .update({ verified_by: context.profile.id, verified_at: verifiedAt, updated_at: verifiedAt })
      .eq("id", existingMapping.id)
      .is("verified_at", null)
      .select("id")
      .maybeSingle();
    if (error || !updatedMapping) throw new Error("Pemetaan lama tidak dapat diverifikasi.");
    mappingId = updatedMapping.id;
    mappingChanged = true;
  } else {
    const { data: newMapping, error } = await context.supabase
      .from("whatsapp_sender_mappings")
      .insert({
        sender_wa_id: message.sender_wa_id,
        user_id: userId,
        organization_id: unit.organization_id,
        kdkmp_id: unit.id,
        verified_by: context.profile.id,
        verified_at: verifiedAt,
        created_at: verifiedAt,
        updated_at: verifiedAt,
      })
      .select("id")
      .single();
    if (error?.code === "23505") throw new Error("Nomor WhatsApp sudah memiliki pemetaan.");
    if (error || !newMapping) throw new Error("Pemetaan nomor WhatsApp gagal dibuat.");
    mappingId = newMapping.id;
    mappingChanged = true;
  }

  const { data: updatedMessage, error: messageUpdateError } = await context.supabase
    .from("incoming_messages")
    .update({
      organization_id: unit.organization_id,
      kdkmp_id: unit.id,
      review_status: "menunggu_verifikasi",
      updated_at: verifiedAt,
    })
    .eq("id", messageId)
    .is("organization_id", null)
    .is("kdkmp_id", null)
    .is("task_id", null)
    .select("id")
    .maybeSingle();

  if (messageUpdateError || !updatedMessage) {
    await rollbackSenderMapping(context, existingMapping, mappingId, mappingChanged, message);
    throw new Error("Pemetaan pesan gagal; perubahan yang sempat dibuat telah dibatalkan.");
  }

  try {
    await writeAuditLog(context, {
      action: "whatsapp.sender_mapped",
      subjectType: "incoming_message",
      subjectId: message.id,
      before: { organization_id: null, kdkmp_id: null, review_status: message.review_status },
      after: {
        mapping_id: mappingId,
        sender_wa_id: message.sender_wa_id,
        user_id: userId,
        organization_id: unit.organization_id,
        kdkmp_id: unit.id,
        verified_by: context.profile.id,
        verified_at: existingMapping?.verified_at ?? verifiedAt,
      },
    });
  } catch (auditError) {
    await rollbackSenderMapping(context, existingMapping, mappingId, mappingChanged, message);
    throw auditError;
  }

  revalidatePath("/inbox");
  redirect("/inbox");
}

async function rollbackSenderMapping(
  context: Awaited<ReturnType<typeof requireAppContext>>,
  existingMapping: {
    id: number;
    user_id: number | null;
    organization_id: number;
    kdkmp_id: number;
    verified_by: number | null;
    verified_at: string | null;
    updated_at: string | null;
  } | null,
  mappingId: number | null,
  mappingChanged: boolean,
  message: Pick<IncomingMessage, "id" | "review_status" | "updated_at">,
): Promise<void> {
  const { error: messageRollbackError } = await context.supabase
    .from("incoming_messages")
    .update({
      organization_id: null,
      kdkmp_id: null,
      review_status: message.review_status,
      updated_at: message.updated_at,
    })
    .eq("id", message.id)
    .is("task_id", null);
  let mappingRollbackError: { message: string } | null = null;
  if (mappingChanged && existingMapping && mappingId !== null) {
    const { error } = await context.supabase
      .from("whatsapp_sender_mappings")
      .update({
        verified_by: existingMapping.verified_by,
        verified_at: existingMapping.verified_at,
        updated_at: existingMapping.updated_at,
      })
      .eq("id", mappingId);
    mappingRollbackError = error;
  } else if (mappingChanged && mappingId !== null) {
    const { error } = await context.supabase.from("whatsapp_sender_mappings").delete().eq("id", mappingId);
    mappingRollbackError = error;
  }
  if (messageRollbackError || mappingRollbackError) {
    throw new Error("Pemetaan gagal dan sebagian perubahan tidak dapat dipulihkan.");
  }
}

async function loadAccessibleMessage(
  context: Awaited<ReturnType<typeof requireAppContext>>,
  messageId: number,
): Promise<IncomingMessage> {
  const { data: message, error } = await context.supabase
    .from("incoming_messages")
    .select("id,organization_id,kdkmp_id,provider_message_id,sender_wa_id,sender_name,message_text,extracted_payload,review_status,task_id,received_at,reviewed_at,created_at,updated_at")
    .eq("id", messageId)
    .maybeSingle();
  if (error) throw new Error("Pesan WhatsApp tidak dapat dimuat.");
  if (!message) throw new Error("Pesan WhatsApp tidak ditemukan.");
  if (message.organization_id === null || message.kdkmp_id === null) {
    if (context.profile.role !== "super_admin") throw new Error("Pesan belum dipetakan ke organisasi.");
  } else {
    assertCanAccessKdkmp(context, message.organization_id, message.kdkmp_id);
  }
  return message;
}

export async function createTaskFromMessageAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const messageId = readPositiveInteger(readFormString(formData, "message_id", 20), "ID pesan");
  const message = await loadAccessibleMessage(context, messageId);
  if (message.organization_id === null || message.kdkmp_id === null || message.task_id !== null) {
    throw new Error("Pesan harus dipetakan dan belum pernah diproses sebelum menjadi tugas.");
  }
  if (message.review_status !== "menunggu_verifikasi") throw new Error("Status pesan tidak mengizinkan pembuatan tugas.");

  const { data: mapping, error: mappingError } = await context.supabase
    .from("whatsapp_sender_mappings")
    .select("id,organization_id,kdkmp_id,verified_at")
    .eq("sender_wa_id", message.sender_wa_id ?? "")
    .maybeSingle();
  if (mappingError) throw new Error("Verifikasi nomor pengirim tidak dapat diperiksa.");
  if (
    !mapping
    || !mapping.verified_at
    || mapping.organization_id !== message.organization_id
    || mapping.kdkmp_id !== message.kdkmp_id
  ) {
    throw new Error("Nomor pengirim belum diverifikasi untuk KDKMP pesan ini.");
  }

  const fields = assertTaskFields(formData);
  const { data: claimed, error: claimError } = await context.supabase
    .from("incoming_messages")
    .update({ review_status: "sedang_diproses", updated_at: new Date().toISOString() })
    .eq("id", message.id)
    .eq("organization_id", message.organization_id)
    .eq("kdkmp_id", message.kdkmp_id)
    .eq("review_status", "menunggu_verifikasi")
    .is("task_id", null)
    .select("id")
    .maybeSingle();
  if (claimError || !claimed) throw new Error("Pesan sudah diproses atau sedang ditangani pengguna lain.");

  const { data: task, error: taskError } = await context.supabase
    .from("tasks")
    .insert({
      organization_id: message.organization_id,
      kdkmp_id: message.kdkmp_id,
      created_by: context.profile.id,
      title: fields.title,
      description: fields.description ?? message.message_text,
      instructions: fields.instructions,
      category: fields.category,
      source: "whatsapp",
      assignee_id: null,
      deadline: fields.deadline,
      priority: fields.priority,
      status: "baru",
      notes: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (taskError || !task) {
    await restoreMessageReviewState(context, message);
    throw new Error("Tugas tidak dapat dibuat dari pesan karantina.");
  }

  const { data: completed, error: completeError } = await context.supabase
    .from("incoming_messages")
    .update({
      task_id: task.id,
      review_status: "disetujui",
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", message.id)
    .eq("review_status", "sedang_diproses")
    .is("task_id", null)
    .select("id")
    .maybeSingle();

  if (completeError || !completed) {
    await rollbackCreatedTask(context, task.id, message);
    throw new Error("Konfirmasi pesan gagal; tugas yang dibuat telah dibatalkan.");
  }

  try {
    await writeAuditLog(context, {
      action: "whatsapp.message_task_created",
      subjectType: "incoming_message",
      subjectId: message.id,
      before: { review_status: message.review_status, task_id: null },
      after: { review_status: "disetujui", task_id: task.id },
    });
  } catch (auditError) {
    await rollbackCreatedTask(context, task.id, message);
    throw auditError;
  }

  revalidatePath("/");
  revalidatePath("/tasks");
  revalidatePath("/inbox");
  redirect("/inbox");
}

async function restoreMessageReviewState(
  context: Awaited<ReturnType<typeof requireAppContext>>,
  message: IncomingMessage,
): Promise<void> {
  const { error } = await context.supabase
    .from("incoming_messages")
    .update({ review_status: message.review_status, updated_at: message.updated_at })
    .eq("id", message.id)
    .eq("review_status", "sedang_diproses")
    .is("task_id", null);
  if (error) throw new Error("Pembuatan tugas gagal dan status karantina tidak dapat dipulihkan.");
}

async function rollbackCreatedTask(
  context: Awaited<ReturnType<typeof requireAppContext>>,
  taskId: number,
  message: IncomingMessage,
): Promise<void> {
  const { error: messageError } = await context.supabase
    .from("incoming_messages")
    .update({
      task_id: null,
      review_status: message.review_status,
      reviewed_at: message.reviewed_at,
      updated_at: message.updated_at,
    })
    .eq("id", message.id)
    .in("review_status", ["sedang_diproses", "disetujui"])
    .or(`task_id.eq.${taskId},task_id.is.null`);
  const { error: taskError } = await context.supabase.from("tasks").delete().eq("id", taskId);
  if (messageError || taskError) {
    throw new Error("Gagal membatalkan tugas secara penuh; pesan atau tugas memerlukan pemeriksaan administrator.");
  }
}

export async function saveLinkFromMessageAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const message = await loadAccessibleMessage(
    context,
    readPositiveInteger(readFormString(formData, "message_id", 20), "ID pesan"),
  );
  if (message.organization_id === null || message.kdkmp_id === null) {
    throw new Error("Pesan harus dipetakan ke KDKMP sebelum menyimpan link.");
  }
  if (message.task_id !== null || message.review_status !== "menunggu_verifikasi") {
    throw new Error("Hanya pesan yang menunggu konfirmasi yang dapat disimpan sebagai link.");
  }
  const { data: mapping, error: mappingError } = await context.supabase
    .from("whatsapp_sender_mappings")
    .select("organization_id,kdkmp_id,verified_at")
    .eq("sender_wa_id", message.sender_wa_id ?? "")
    .maybeSingle();
  if (mappingError) throw new Error("Verifikasi nomor pengirim tidak dapat diperiksa.");
  if (
    !mapping
    || !mapping.verified_at
    || mapping.organization_id !== message.organization_id
    || mapping.kdkmp_id !== message.kdkmp_id
  ) {
    throw new Error("Nomor pengirim belum diverifikasi untuk KDKMP pesan ini.");
  }
  const parsed = parseMessage(message.message_text);
  const candidate = parsed.classified_urls[0];
  if (!candidate) throw new Error("Tidak ada URL yang dapat disimpan dari pesan ini.");

  const { data: link, error } = await context.supabase
    .from("links")
    .insert({
      organization_id: message.organization_id,
      kdkmp_id: message.kdkmp_id,
      created_by: context.profile.id,
      task_id: null,
      title: parsed.title_candidate,
      url: candidate.url,
      type: classifyUrl(candidate.url),
      description: message.message_text.slice(0, 5000),
      source: "whatsapp",
      category: "Lainnya",
      status: "aktif",
      deadline: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !link) throw new Error("Link dari pesan karantina tidak dapat disimpan.");

  try {
    await writeAuditLog(context, {
      action: "whatsapp.message_link_saved",
      subjectType: "incoming_message",
      subjectId: message.id,
      before: null,
      after: { link_id: link.id, url: candidate.url },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase.from("links").delete().eq("id", link.id);
    if (rollbackError) throw new Error("Link tersimpan tetapi audit gagal dan link tidak dapat dibatalkan.");
    throw auditError;
  }

  revalidatePath("/links");
  revalidatePath("/inbox");
  redirect("/inbox");
}

export async function rejectIncomingMessageAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const message = await loadAccessibleMessage(
    context,
    readPositiveInteger(readFormString(formData, "message_id", 20), "ID pesan"),
  );
  if (message.task_id !== null || message.review_status === "disetujui" || message.review_status === "ditolak") {
    throw new Error("Pesan ini sudah diproses.");
  }
  const { data: rejected, error } = await context.supabase
    .from("incoming_messages")
    .update({
      review_status: "ditolak",
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", message.id)
    .eq("review_status", message.review_status)
    .is("task_id", null)
    .select("id")
    .maybeSingle();
  if (error || !rejected) throw new Error("Pesan tidak dapat ditolak; statusnya mungkin sudah berubah.");
  try {
    await writeAuditLog(context, {
      action: "whatsapp.message_rejected",
      subjectType: "incoming_message",
      subjectId: message.id,
      before: { review_status: message.review_status },
      after: { review_status: "ditolak" },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase
      .from("incoming_messages")
      .update({
        review_status: message.review_status,
        reviewed_at: message.reviewed_at,
        updated_at: message.updated_at,
      })
      .eq("id", message.id)
      .eq("review_status", "ditolak")
      .is("task_id", null);
    if (rollbackError) throw new Error("Audit gagal dan status pesan tidak dapat dipulihkan.");
    throw auditError;
  }
  revalidatePath("/inbox");
  redirect("/inbox");
}
