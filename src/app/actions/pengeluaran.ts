"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/audit";
import { requireAppContext } from "@/lib/auth/session";
import {
  getTransactionImageDetails,
  hasTransactionImageSignature,
  MAX_TRANSACTION_IMAGE_BYTES,
} from "@/lib/transaction-image";
import {
  PENGELUARAN_BUCKET,
  PENGELUARAN_SOURCES,
  type DeletePengeluaranActionResult,
  type PengeluaranActionResult,
} from "@/lib/pengeluaran";
import type { Pengeluaran } from "@/lib/db.types";
import { resolveAccessibleKdkmp } from "@/lib/tenancy";

function readField(formData: FormData, key: string, maximum: number): string | null {
  const value = formData.get(key);
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length <= maximum ? normalized : null;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function isPengeluaranSource(value: string): value is (typeof PENGELUARAN_SOURCES)[number] {
  return PENGELUARAN_SOURCES.some((source) => source === value);
}

function toClientEntry(
  entry: Pengeluaran,
  kdkmpName: string,
  receiptUrl: string | null,
) {
  return {
    id: entry.id,
    tanggal: entry.tanggal,
    nominal: Number(entry.nominal),
    sumber: entry.sumber,
    keterangan: entry.keterangan,
    bukti_url: receiptUrl,
    created_at: entry.created_at,
    kdkmp_id: entry.kdkmp_id,
    kdkmp_name: kdkmpName,
  };
}

export async function createPengeluaranAction(formData: FormData): Promise<PengeluaranActionResult> {
  const context = await requireAppContext();
  const tanggal = readField(formData, "tanggal", 10);
  const nominalInput = readField(formData, "nominal", 15);
  const sumber = readField(formData, "sumber", 80);
  const keteranganValue = formData.get("keterangan");
  const kdkmpId = readField(formData, "kdkmp_id", 20);

  if (!tanggal || !isValidDate(tanggal)) return { ok: false, error: "Tanggal wajib diisi dengan tanggal yang valid." };
  if (!nominalInput || !/^\d{1,15}$/u.test(nominalInput)) {
    return { ok: false, error: "Nominal wajib berupa angka Rupiah bulat." };
  }
  const nominal = Number(nominalInput);
  if (!Number.isSafeInteger(nominal) || nominal < 1) {
    return { ok: false, error: "Nominal minimal Rp 1." };
  }
  if (!sumber || !isPengeluaranSource(sumber)) return { ok: false, error: "Pilih sumber Pengeluaran yang valid." };
  if (typeof keteranganValue !== "string" || !keteranganValue.trim()) {
    return { ok: false, error: "Keterangan wajib diisi." };
  }
  const keterangan = keteranganValue.trim();
  if (keterangan.length > 5000) return { ok: false, error: "Keterangan terlalu panjang." };

  if (!kdkmpId || !/^\d+$/u.test(kdkmpId) || !Number.isSafeInteger(Number(kdkmpId)) || Number(kdkmpId) <= 0) {
    return { ok: false, error: "Unit KDKMP wajib dipilih." };
  }
  const unitId = Number(kdkmpId);
  const unit = await resolveAccessibleKdkmp(context, String(unitId));

  const imageValue = formData.get("bukti_gambar");
  let imageFile: File | null = null;
  let imageDetails: ReturnType<typeof getTransactionImageDetails> = null;
  if (imageValue instanceof File && imageValue.name) {
    imageFile = imageValue;
    imageDetails = getTransactionImageDetails(imageFile.type, imageFile.size);
    if (imageFile.size > MAX_TRANSACTION_IMAGE_BYTES) {
      return { ok: false, error: "Ukuran gambar bukti tidak boleh lebih dari 2 MB." };
    }
    if (!imageDetails) {
      return { ok: false, error: "Format bukti harus berupa gambar JPEG, PNG, atau WebP." };
    }
    if (!hasTransactionImageSignature(imageFile.type, new Uint8Array(await imageFile.arrayBuffer()))) {
      return { ok: false, error: "Isi file tidak sesuai dengan format gambar yang dipilih." };
    }
  } else if (imageValue !== null && !(imageValue instanceof File)) {
    return { ok: false, error: "File bukti tidak valid." };
  }

  const timestamp = new Date().toISOString();
  let receiptPath: string | null = null;
  let receiptUrl: string | null = null;
  if (imageFile && imageDetails) {
    receiptPath = `${unit.organization_id}/${unit.id}/${randomUUID()}.${imageDetails.extension}`;
    const { error: uploadError } = await context.supabase.storage
      .from(PENGELUARAN_BUCKET)
      .upload(receiptPath, imageFile, {
        cacheControl: "3600",
        contentType: imageFile.type,
        upsert: false,
      });
    if (uploadError) {
      console.error("Failed to upload an expense receipt.", { databaseCode: uploadError.name });
      return { ok: false, error: "Bukti gambar gagal diunggah. Pastikan bucket bukti-pengeluaran sudah disiapkan." };
    }

    const { data: signedUrl, error: signedUrlError } = await context.supabase.storage
      .from(PENGELUARAN_BUCKET)
      .createSignedUrl(receiptPath, 60 * 60);
    if (signedUrlError || !signedUrl) {
      const { error: cleanupError } = await context.supabase.storage.from(PENGELUARAN_BUCKET).remove([receiptPath]);
      if (cleanupError) throw new Error("URL bukti gagal dibuat dan file yatim tidak dapat dibersihkan.");
      console.error("Failed to sign an expense receipt.", { databaseCode: signedUrlError?.name ?? "unknown" });
      return { ok: false, error: "Bukti gambar tidak dapat disiapkan untuk ditampilkan." };
    }
    receiptUrl = signedUrl.signedUrl;
  }

  const { data: saved, error: insertError } = await context.supabase
    .from("pengeluaran")
    .insert({
      organization_id: unit.organization_id,
      kdkmp_id: unit.id,
      created_by: context.profile.id,
      tanggal,
      nominal,
      sumber,
      keterangan,
      bukti_url: receiptPath,
      created_at: timestamp,
    })
    .select("id,organization_id,kdkmp_id,created_by,tanggal,nominal,sumber,keterangan,bukti_url,created_at")
    .single();

  if (insertError || !saved) {
    if (receiptPath) {
      const { error: cleanupError } = await context.supabase.storage.from(PENGELUARAN_BUCKET).remove([receiptPath]);
      if (cleanupError) throw new Error("Pengeluaran gagal disimpan dan file bukti yatim tidak dapat dibersihkan.");
    }
    const databaseCode = insertError?.code ?? "unknown";
    console.error("Failed to save an expense.", { databaseCode });
    return {
      ok: false,
      error: insertError?.code === "42P01" || insertError?.code === "PGRST205"
        ? "Skema Pengeluaran belum diterapkan. Jalankan docs/PENGELUARAN_SUPABASE.sql."
        : `Pengeluaran gagal disimpan (kode database ${databaseCode}).`,
    };
  }

  try {
    await writeAuditLog(context, {
      action: "pengeluaran.created",
      subjectType: "pengeluaran",
      subjectId: null,
      before: null,
      after: {
        id: saved.id,
        organization_id: unit.organization_id,
        kdkmp_id: unit.id,
        tanggal,
        nominal,
        sumber,
      },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase
      .from("pengeluaran")
      .delete()
      .eq("id", saved.id)
      .eq("organization_id", unit.organization_id)
      .eq("kdkmp_id", unit.id);
    if (rollbackError) throw new Error("Pengeluaran tersimpan tetapi audit gagal dan data tidak dapat dibatalkan.");

    if (receiptPath) {
      const { error: cleanupError } = await context.supabase.storage.from(PENGELUARAN_BUCKET).remove([receiptPath]);
      if (cleanupError) throw new Error("Pengeluaran berhasil dibatalkan, tetapi file buktinya tidak dapat dibersihkan.");
    }
    throw auditError;
  }

  revalidatePath("/pengeluaran");
  return { ok: true, entry: toClientEntry(saved, unit.name, receiptUrl) };
}

export async function deletePengeluaranAction(formData: FormData): Promise<DeletePengeluaranActionResult> {
  const context = await requireAppContext();
  const id = readField(formData, "id", 36) ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(id)) {
    return { ok: false, error: "ID Pengeluaran tidak valid." };
  }

  let query = context.supabase
    .from("pengeluaran")
    .select("id,organization_id,kdkmp_id,created_by,tanggal,nominal,sumber,keterangan,bukti_url,created_at")
    .eq("id", id);
  if (context.profile.organization_id !== null) {
    query = query.eq("organization_id", context.profile.organization_id);
  } else if (context.profile.role !== "super_admin") {
    return { ok: false, error: "Akses Pengeluaran ditolak." };
  }
  if (context.unitIds !== null) {
    if (context.unitIds.length === 0) return { ok: false, error: "Pengeluaran tidak ditemukan." };
    query = query.in("kdkmp_id", context.unitIds);
  }

  const { data: existing, error: loadError } = await query.maybeSingle();
  if (loadError) {
    console.error("Failed to load an expense for deletion.", { databaseCode: loadError.code ?? "unknown" });
    return { ok: false, error: "Data Pengeluaran tidak dapat dimuat untuk dihapus." };
  }
  if (!existing) return { ok: false, error: "Pengeluaran tidak ditemukan atau tidak dapat diakses." };
  if (existing.bukti_url && !existing.bukti_url.startsWith(`${existing.organization_id}/${existing.kdkmp_id}/`)) {
    return { ok: false, error: "Lokasi bukti Pengeluaran tidak valid; data tidak dihapus." };
  }

  const { data: deleted, error: deleteError } = await context.supabase
    .from("pengeluaran")
    .delete()
    .eq("id", existing.id)
    .eq("organization_id", existing.organization_id)
    .eq("kdkmp_id", existing.kdkmp_id)
    .select("id")
    .maybeSingle();
  if (deleteError || !deleted) {
    const databaseCode = deleteError?.code ?? "not_found";
    console.error("Failed to delete an expense.", { databaseCode });
    return { ok: false, error: databaseCode === "not_found"
      ? "Pengeluaran tidak ditemukan atau sudah dihapus."
      : "Pengeluaran gagal dihapus." };
  }

  try {
    await writeAuditLog(context, {
      action: "pengeluaran.deleted",
      subjectType: "pengeluaran",
      subjectId: null,
      before: {
        id: existing.id,
        organization_id: existing.organization_id,
        kdkmp_id: existing.kdkmp_id,
        tanggal: existing.tanggal,
        nominal: Number(existing.nominal),
        sumber: existing.sumber,
      },
      after: null,
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase.from("pengeluaran").insert(existing);
    if (rollbackError) throw new Error("Pengeluaran terhapus tetapi audit gagal dan data tidak dapat dipulihkan.");
    throw auditError;
  }

  let warning: string | undefined;
  if (existing.bukti_url) {
    const { error: storageError } = await context.supabase.storage
      .from(PENGELUARAN_BUCKET)
      .remove([existing.bukti_url]);
    if (storageError) {
      console.error("Failed to remove a receipt after expense deletion.", { databaseCode: storageError.name });
      warning = "Data dihapus, tetapi file bukti gagal dibersihkan dari storage.";
    }
  }

  revalidatePath("/pengeluaran");
  return { ok: true, warning };
}
