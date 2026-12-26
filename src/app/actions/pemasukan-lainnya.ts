"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/audit";
import { requireAppContext } from "@/lib/auth/session";
import type { PemasukanLainnya } from "@/lib/db.types";
import {
  getTransactionImageDetails,
  hasTransactionImageSignature,
  MAX_TRANSACTION_IMAGE_BYTES,
} from "@/lib/transaction-image";
import { resolveAccessibleKdkmp } from "@/lib/tenancy";
import {
  PEMASUKAN_LAINNYA_BUCKET,
  PEMASUKAN_LAINNYA_CATEGORIES,
  PEMASUKAN_LAINNYA_PAYMENT_METHODS,
  type DeletePemasukanLainnyaActionResult,
  type PemasukanLainnyaActionResult,
  type PemasukanLainnyaCategory,
  type PemasukanLainnyaPaymentMethod,
} from "@/lib/pemasukan-lainnya";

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

function isAllowedCategory(value: string): value is PemasukanLainnyaCategory {
  return PEMASUKAN_LAINNYA_CATEGORIES.some((category) => category === value);
}

function isAllowedPaymentMethod(value: string): value is PemasukanLainnyaPaymentMethod {
  return PEMASUKAN_LAINNYA_PAYMENT_METHODS.some((method) => method === value);
}

function toClientEntry(
  entry: PemasukanLainnya,
  kdkmpName: string,
  receiptUrl: string | null,
) {
  return {
    id: entry.id,
    tanggal: entry.tanggal,
    kategori: entry.kategori,
    nama_pemasukan: entry.nama_pemasukan,
    sumber: entry.sumber,
    deskripsi: entry.deskripsi,
    nominal: Number(entry.nominal),
    metode_pembayaran: entry.metode_pembayaran,
    bukti_url: receiptUrl,
    created_at: entry.created_at,
    kdkmp_id: entry.kdkmp_id,
    kdkmp_name: kdkmpName,
  };
}

export async function createPemasukanLainnyaAction(formData: FormData): Promise<PemasukanLainnyaActionResult> {
  const context = await requireAppContext();
  const tanggal = readField(formData, "tanggal", 10);
  const kategori = readField(formData, "kategori", 80);
  const namaPemasukan = readField(formData, "nama_pemasukan", 200);
  const sumber = readField(formData, "sumber", 200);
  const nominalInput = readField(formData, "nominal", 15);
  const metode = readField(formData, "metode_pembayaran", 40);
  const deskripsiValue = formData.get("deskripsi");
  const kdkmpId = readField(formData, "kdkmp_id", 20);

  if (!tanggal || !isValidDate(tanggal)) return { ok: false, error: "Tanggal wajib diisi dengan tanggal yang valid." };
  if (!kategori || !isAllowedCategory(kategori)) return { ok: false, error: "Pilih kategori pemasukan yang valid." };
  if (!namaPemasukan) return { ok: false, error: "Nama pemasukan wajib diisi." };
  if (!sumber) return { ok: false, error: "Sumber pemasukan wajib diisi." };
  if (!nominalInput || !/^\d{1,15}$/u.test(nominalInput)) {
    return { ok: false, error: "Nominal wajib berupa angka Rupiah bulat." };
  }
  const nominal = Number(nominalInput);
  if (!Number.isSafeInteger(nominal) || nominal < 1) {
    return { ok: false, error: "Nominal minimal Rp 1." };
  }
  if (!metode || !isAllowedPaymentMethod(metode)) return { ok: false, error: "Pilih metode pembayaran yang valid." };
  if (typeof deskripsiValue !== "string") return { ok: false, error: "Deskripsi tidak valid." };
  const deskripsi = deskripsiValue.trim();
  if (deskripsi.length > 5000) return { ok: false, error: "Deskripsi terlalu panjang." };
  if (!kdkmpId || !/^\d+$/u.test(kdkmpId) || !Number.isSafeInteger(Number(kdkmpId)) || Number(kdkmpId) <= 0) {
    return { ok: false, error: "Unit KDKMP wajib dipilih." };
  }
  const unit = await resolveAccessibleKdkmp(context, String(Number(kdkmpId)));

  const imageValue = formData.get("bukti_gambar");
  let imageFile: File | null = null;
  let imageDetails: ReturnType<typeof getTransactionImageDetails> = null;
  if (imageValue instanceof File && imageValue.name) {
    imageFile = imageValue;
    imageDetails = getTransactionImageDetails(imageFile.type, imageFile.size);
    if (imageFile.size > MAX_TRANSACTION_IMAGE_BYTES) {
      return { ok: false, error: "Ukuran bukti transaksi tidak boleh lebih dari 2 MB." };
    }
    if (!imageDetails) return { ok: false, error: "Format bukti harus berupa gambar JPEG, PNG, atau WebP." };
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
      .from(PEMASUKAN_LAINNYA_BUCKET)
      .upload(receiptPath, imageFile, {
        cacheControl: "3600",
        contentType: imageFile.type,
        upsert: false,
      });
    if (uploadError) {
      console.error("Failed to upload an other income receipt.", { databaseCode: uploadError.name });
      return { ok: false, error: "Bukti transaksi gagal diunggah. Pastikan bucket bukti-pemasukan sudah disiapkan." };
    }

    const { data: signedUrl, error: signedUrlError } = await context.supabase.storage
      .from(PEMASUKAN_LAINNYA_BUCKET)
      .createSignedUrl(receiptPath, 60 * 60);
    if (signedUrlError || !signedUrl) {
      const { error: cleanupError } = await context.supabase.storage.from(PEMASUKAN_LAINNYA_BUCKET).remove([receiptPath]);
      if (cleanupError) throw new Error("URL bukti gagal dibuat dan file yatim tidak dapat dibersihkan.");
      console.error("Failed to sign an other income receipt.", { databaseCode: signedUrlError?.name ?? "unknown" });
      return { ok: false, error: "Bukti transaksi tidak dapat disiapkan untuk ditampilkan." };
    }
    receiptUrl = signedUrl.signedUrl;
  }

  const { data: saved, error: insertError } = await context.supabase
    .from("pemasukan_lainnya")
    .insert({
      organization_id: unit.organization_id,
      kdkmp_id: unit.id,
      created_by: context.profile.id,
      tanggal,
      kategori,
      nama_pemasukan: namaPemasukan,
      sumber,
      deskripsi: deskripsi || null,
      nominal,
      metode_pembayaran: metode,
      bukti_url: receiptPath,
      created_at: timestamp,
    })
    .select("id,organization_id,kdkmp_id,created_by,tanggal,kategori,nama_pemasukan,sumber,deskripsi,nominal,metode_pembayaran,bukti_url,created_at")
    .single();

  if (insertError || !saved) {
    if (receiptPath) {
      const { error: cleanupError } = await context.supabase.storage.from(PEMASUKAN_LAINNYA_BUCKET).remove([receiptPath]);
      if (cleanupError) throw new Error("Pemasukan gagal disimpan dan file bukti yatim tidak dapat dibersihkan.");
    }
    const databaseCode = insertError?.code ?? "unknown";
    console.error("Failed to save other income.", { databaseCode });
    return {
      ok: false,
      error: insertError?.code === "42P01" || insertError?.code === "PGRST205"
        ? "Skema Pemasukan Lainnya belum diterapkan. Jalankan docs/PEMASUKAN_LAINNYA_SUPABASE.sql."
        : `Pemasukan gagal disimpan (kode database ${databaseCode}).`,
    };
  }

  try {
    await writeAuditLog(context, {
      action: "pemasukan_lainnya.created",
      subjectType: "pemasukan_lainnya",
      subjectId: null,
      before: null,
      after: {
        id: saved.id,
        organization_id: unit.organization_id,
        kdkmp_id: unit.id,
        tanggal,
        kategori,
        nominal,
        metode_pembayaran: metode,
      },
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase
      .from("pemasukan_lainnya")
      .delete()
      .eq("id", saved.id)
      .eq("organization_id", unit.organization_id)
      .eq("kdkmp_id", unit.id);
    if (rollbackError) throw new Error("Pemasukan tersimpan tetapi audit gagal dan data tidak dapat dibatalkan.");
    if (receiptPath) {
      const { error: cleanupError } = await context.supabase.storage.from(PEMASUKAN_LAINNYA_BUCKET).remove([receiptPath]);
      if (cleanupError) throw new Error("Pemasukan berhasil dibatalkan, tetapi file buktinya tidak dapat dibersihkan.");
    }
    throw auditError;
  }

  revalidatePath("/pemasukan-lainnya");
  return { ok: true, entry: toClientEntry(saved, unit.name, receiptUrl) };
}

export async function deletePemasukanLainnyaAction(formData: FormData): Promise<DeletePemasukanLainnyaActionResult> {
  const context = await requireAppContext();
  const id = readField(formData, "id", 36) ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(id)) {
    return { ok: false, error: "ID Pemasukan tidak valid." };
  }

  let query = context.supabase
    .from("pemasukan_lainnya")
    .select("id,organization_id,kdkmp_id,created_by,tanggal,kategori,nama_pemasukan,sumber,deskripsi,nominal,metode_pembayaran,bukti_url,created_at")
    .eq("id", id);
  if (context.profile.organization_id !== null) {
    query = query.eq("organization_id", context.profile.organization_id);
  } else if (context.profile.role !== "super_admin") {
    return { ok: false, error: "Akses Pemasukan Lainnya ditolak." };
  }
  if (context.unitIds !== null) {
    if (context.unitIds.length === 0) return { ok: false, error: "Pemasukan tidak ditemukan." };
    query = query.in("kdkmp_id", context.unitIds);
  }

  const { data: existing, error: loadError } = await query.maybeSingle();
  if (loadError) {
    console.error("Failed to load other income for deletion.", { databaseCode: loadError.code ?? "unknown" });
    return { ok: false, error: "Data Pemasukan Lainnya tidak dapat dimuat untuk dihapus." };
  }
  if (!existing) return { ok: false, error: "Pemasukan tidak ditemukan atau tidak dapat diakses." };
  if (existing.bukti_url && !existing.bukti_url.startsWith(`${existing.organization_id}/${existing.kdkmp_id}/`)) {
    return { ok: false, error: "Lokasi bukti Pemasukan tidak valid; data tidak dihapus." };
  }

  const { data: deleted, error: deleteError } = await context.supabase
    .from("pemasukan_lainnya")
    .delete()
    .eq("id", existing.id)
    .eq("organization_id", existing.organization_id)
    .eq("kdkmp_id", existing.kdkmp_id)
    .select("id")
    .maybeSingle();
  if (deleteError || !deleted) {
    const databaseCode = deleteError?.code ?? "not_found";
    console.error("Failed to delete other income.", { databaseCode });
    return { ok: false, error: databaseCode === "not_found"
      ? "Pemasukan tidak ditemukan atau sudah dihapus."
      : "Pemasukan gagal dihapus." };
  }

  try {
    await writeAuditLog(context, {
      action: "pemasukan_lainnya.deleted",
      subjectType: "pemasukan_lainnya",
      subjectId: null,
      before: {
        id: existing.id,
        organization_id: existing.organization_id,
        kdkmp_id: existing.kdkmp_id,
        tanggal: existing.tanggal,
        kategori: existing.kategori,
        nominal: Number(existing.nominal),
        metode_pembayaran: existing.metode_pembayaran,
      },
      after: null,
    });
  } catch (auditError) {
    const { error: rollbackError } = await context.supabase.from("pemasukan_lainnya").insert(existing);
    if (rollbackError) throw new Error("Pemasukan terhapus tetapi audit gagal dan data tidak dapat dipulihkan.");
    throw auditError;
  }

  let warning: string | undefined;
  if (existing.bukti_url) {
    const { error: storageError } = await context.supabase.storage
      .from(PEMASUKAN_LAINNYA_BUCKET)
      .remove([existing.bukti_url]);
    if (storageError) {
      console.error("Failed to remove an other income receipt.", { databaseCode: storageError.name });
      warning = "Data dihapus, tetapi file bukti gagal dibersihkan dari storage.";
    }
  }

  revalidatePath("/pemasukan-lainnya");
  return { ok: true, warning };
}
