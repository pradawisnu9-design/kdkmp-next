"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { writeAuditLog } from "@/lib/audit";
import { requireAppContext } from "@/lib/auth/session";
import { readFormString, readOptionalDate, resolveAccessibleKdkmp } from "@/lib/tenancy";
import { DOCUMENT_STORAGE_BUCKET, getAllowedDocumentFile, isSafeDocumentLink, MAX_DOCUMENT_BYTES } from "@/lib/document-upload";

const DOCUMENT_TYPES = ["incoming", "outgoing"] as const;

export async function createArchiveDocumentAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const documentType = readFormString(formData, "document_type", 20);
  if (!(DOCUMENT_TYPES as readonly string[]).includes(documentType)) {
    throw new Error("Jenis surat tidak valid.");
  }

  const unit = await resolveAccessibleKdkmp(context, readFormString(formData, "kdkmp_id", 20));
  const category = readFormString(formData, "category", 80);
  const documentNumber = readFormString(formData, "document_number", 150);
  const title = readFormString(formData, "title", 255);
  const description = readFormString(formData, "description", 5000);
  const documentDate = readOptionalDate(readFormString(formData, "document_date", 10));
  const attachmentType = readFormString(formData, "attachment_type", 10);

  if (!category) throw new Error("Kategori surat wajib diisi.");
  if (title.length < 3) throw new Error("Nama surat minimal 3 karakter.");
  if (!documentDate) throw new Error("Tanggal surat wajib diisi.");

  let filePath: string;
  let uploadedObjectPath: string | null = null;
  let uploadContentType: string | null = null;

  if (attachmentType === "link") {
    const link = readFormString(formData, "document_link", 2000);
    if (!isSafeDocumentLink(link)) throw new Error("Tautan dokumen harus menggunakan URL HTTP atau HTTPS.");
    filePath = link;
  } else if (attachmentType === "file") {
    const fileValue = formData.get("document_file");
    if (!(fileValue instanceof File) || fileValue.size === 0) {
      throw new Error("Pilih dokumen yang akan diunggah.");
    }
    if (fileValue.size > MAX_DOCUMENT_BYTES) {
      throw new Error("Ukuran dokumen tidak boleh lebih dari 10 MB.");
    }

    const fileDetails = getAllowedDocumentFile(fileValue.name, fileValue.type, fileValue.size);
    if (!fileDetails) {
      throw new Error("Format dokumen harus Excel, Word, PowerPoint, atau gambar yang didukung.");
    }

    uploadedObjectPath = `${unit.organization_id}/${unit.id}/${randomUUID()}.${fileDetails.extension}`;
    filePath = uploadedObjectPath;
    uploadContentType = fileDetails.mimeType;
    const { error: uploadError } = await context.supabase.storage
      .from(DOCUMENT_STORAGE_BUCKET)
      .upload(uploadedObjectPath, fileValue, {
        cacheControl: "3600",
        contentType: uploadContentType,
        upsert: false,
      });
    if (uploadError) throw new Error("Dokumen tidak dapat diunggah. Pastikan bucket arsip sudah disiapkan.");
  } else {
    throw new Error("Pilih unggah file atau tautan dokumen.");
  }

  const timestamp = new Date().toISOString();
  const { data: document, error: insertError } = await context.supabase
    .from("documents")
    .insert({
      organization_id: unit.organization_id,
      kdkmp_id: unit.id,
      created_by: context.profile.id,
      document_type: documentType,
      document_number: documentNumber || null,
      title,
      description: description || null,
      category,
      file_path: filePath,
      document_date: documentDate,
      status: "aktif",
      created_at: timestamp,
      updated_at: timestamp,
    })
    .select("id,organization_id,kdkmp_id,created_by,document_type,document_number,title,description,category,file_path,document_date,status,created_at,updated_at")
    .single();

  if (insertError) {
    if (uploadedObjectPath) {
      const { error: cleanupError } = await context.supabase.storage
        .from(DOCUMENT_STORAGE_BUCKET)
        .remove([uploadedObjectPath]);
      if (cleanupError) throw new Error("Metadata arsip gagal disimpan dan file yatim tidak dapat dibersihkan.");
    }
    throw new Error("Metadata dokumen gagal disimpan. Pastikan SQL E-Arsip sudah diterapkan.");
  }

  try {
    await writeAuditLog(context, {
      action: "document.created",
      subjectType: "document",
      subjectId: document.id,
      before: null,
      after: {
        title: document.title,
        document_type: document.document_type,
        organization_id: document.organization_id,
        kdkmp_id: document.kdkmp_id,
      },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase
      .from("documents")
      .delete()
      .eq("id", document.id)
      .eq("organization_id", unit.organization_id)
      .eq("kdkmp_id", unit.id);
    if (rollbackError) throw new Error("Dokumen tersimpan tetapi audit gagal dan metadata tidak dapat dibatalkan.");

    if (uploadedObjectPath) {
      const { error: cleanupError } = await context.supabase.storage
        .from(DOCUMENT_STORAGE_BUCKET)
        .remove([uploadedObjectPath]);
      if (cleanupError) throw new Error("Metadata berhasil dibatalkan, tetapi file arsip tidak dapat dibersihkan.");
    }
    throw auditError;
  }

  const destination = documentType === "incoming" ? "/archive/incoming" : "/archive/outgoing";
  revalidatePath(destination);
  redirect(destination);
}
