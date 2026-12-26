import "server-only";

import type { AppContext } from "@/lib/auth/session";
import type { Kdkmp, PemasukanLainnya } from "@/lib/db.types";
import {
  createSamplePemasukanLainnyaEntries,
  PEMASUKAN_LAINNYA_BUCKET,
  type PemasukanLainnyaEntry,
} from "@/lib/pemasukan-lainnya";

const PEMASUKAN_COLUMNS =
  "id,organization_id,kdkmp_id,created_by,tanggal,kategori,nama_pemasukan,sumber,deskripsi,nominal,metode_pembayaran,bukti_url,created_at";

export async function getPemasukanLainnyaEntries(
  context: AppContext,
  units: Kdkmp[],
  today: string,
): Promise<{ entries: PemasukanLainnyaEntry[]; fallbackMode: boolean }> {
  if (context.unitIds !== null && context.unitIds.length === 0) {
    return { entries: [], fallbackMode: false };
  }
  if (context.profile.organization_id === null && context.profile.role !== "super_admin") {
    return { entries: [], fallbackMode: false };
  }

  const pageSize = 500;
  const records: PemasukanLainnya[] = [];
  for (let offset = 0; ; offset += pageSize) {
    let query = context.supabase
      .from("pemasukan_lainnya")
      .select(PEMASUKAN_COLUMNS)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (context.profile.organization_id !== null) {
      query = query.eq("organization_id", context.profile.organization_id);
    }
    if (context.unitIds !== null) query = query.in("kdkmp_id", context.unitIds);

    const { data, error } = await query;
    if (error) {
      if (offset === 0 && (error.code === "42P01" || error.code === "PGRST205")) {
        const unit = units[0];
        return {
          entries: unit ? createSamplePemasukanLainnyaEntries(today, { id: unit.id, name: unit.name }) : [],
          fallbackMode: true,
        };
      }

      const databaseCode = error.code ?? "unknown";
      console.error("Failed to load other income entries.", { databaseCode });
      if (error.code === "42703") {
        throw new Error("Skema Pemasukan Lainnya belum sesuai. Jalankan docs/PEMASUKAN_LAINNYA_SUPABASE.sql pada project Supabase yang benar.");
      }
      throw new Error(`Data Pemasukan Lainnya tidak dapat dimuat (kode database ${databaseCode}).`);
    }

    const page = data ?? [];
    records.push(...page);
    if (page.length < pageSize) break;
  }

  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]));
  const entries = await Promise.all(records.map(async (record) => {
    const unitName = unitNames.get(record.kdkmp_id);
    if (!unitName) throw new Error("Data Pemasukan Lainnya merujuk pada KDKMP yang tidak dapat diakses.");

    let receiptUrl: string | null = null;
    if (record.bukti_url) {
      const expectedPrefix = `${record.organization_id}/${record.kdkmp_id}/`;
      if (!record.bukti_url.startsWith(expectedPrefix)) {
        throw new Error("Lokasi bukti Pemasukan Lainnya tidak valid.");
      }
      const { data: signedUrl, error: signedUrlError } = await context.supabase.storage
        .from(PEMASUKAN_LAINNYA_BUCKET)
        .createSignedUrl(record.bukti_url, 60 * 60);
      if (signedUrlError || !signedUrl) {
        console.error("Failed to create an other income receipt URL.", { databaseCode: signedUrlError?.name ?? "unknown" });
        throw new Error("Bukti Pemasukan Lainnya tidak dapat dibuka. Pastikan bucket bukti-pemasukan sudah disiapkan.");
      }
      receiptUrl = signedUrl.signedUrl;
    }

    return {
      id: record.id,
      tanggal: record.tanggal,
      kategori: record.kategori,
      nama_pemasukan: record.nama_pemasukan,
      sumber: record.sumber,
      deskripsi: record.deskripsi,
      nominal: Number(record.nominal),
      metode_pembayaran: record.metode_pembayaran,
      bukti_url: receiptUrl,
      created_at: record.created_at,
      kdkmp_id: record.kdkmp_id,
      kdkmp_name: unitName,
    };
  }));

  return { entries, fallbackMode: false };
}
