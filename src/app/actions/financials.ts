"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { writeAuditLog } from "@/lib/audit";
import { requireAppContext } from "@/lib/auth/session";
import { readFormString, readOptionalDate, resolveAccessibleKdkmp } from "@/lib/tenancy";

const DAILY_FINANCIAL_COLUMNS =
  "id,organization_id,kdkmp_id,created_by,updated_by,entry_date,actual_revenue,actual_hpp,created_at,updated_at";

function readRupiahAmount(value: string, label: string): number {
  if (!/^\d{1,15}$/u.test(value)) {
    throw new Error(`${label} wajib berupa angka bulat antara 0 dan 999.999.999.999.999.`);
  }
  const amount = Number(value);
  if (!Number.isSafeInteger(amount)) throw new Error(`${label} tidak valid.`);
  return amount;
}

export async function saveDailyFinancialAction(formData: FormData): Promise<void> {
  const context = await requireAppContext();
  const unit = await resolveAccessibleKdkmp(context, readFormString(formData, "kdkmp_id", 20));
  const entryDate = readOptionalDate(readFormString(formData, "entry_date", 10));
  if (!entryDate) throw new Error("Tanggal pencatatan wajib diisi.");

  const actualRevenue = readRupiahAmount(readFormString(formData, "actual_revenue", 15), "Actual Revenue");
  const actualHpp = readRupiahAmount(readFormString(formData, "actual_hpp", 15), "Actual HPP");
  const timestamp = new Date().toISOString();
  const { data: existing, error: loadError } = await context.supabase
    .from("kdkmp_daily_financials")
    .select(DAILY_FINANCIAL_COLUMNS)
    .eq("organization_id", unit.organization_id)
    .eq("kdkmp_id", unit.id)
    .eq("entry_date", entryDate)
    .maybeSingle();

  if (loadError) throw new Error("Data Revenue & HPP tidak dapat dimuat untuk diperbarui.");

  const { data: saved, error: saveError } = existing
    ? await context.supabase
        .from("kdkmp_daily_financials")
        .update({
          actual_revenue: actualRevenue,
          actual_hpp: actualHpp,
          updated_by: context.profile.id,
          updated_at: timestamp,
        })
        .eq("id", existing.id)
        .eq("organization_id", unit.organization_id)
        .eq("kdkmp_id", unit.id)
        .select(DAILY_FINANCIAL_COLUMNS)
        .maybeSingle()
    : await context.supabase
        .from("kdkmp_daily_financials")
        .insert({
          organization_id: unit.organization_id,
          kdkmp_id: unit.id,
          created_by: context.profile.id,
          updated_by: context.profile.id,
          entry_date: entryDate,
          actual_revenue: actualRevenue,
          actual_hpp: actualHpp,
          created_at: timestamp,
          updated_at: timestamp,
        })
        .select(DAILY_FINANCIAL_COLUMNS)
        .single();

  if (saveError || !saved) throw new Error("Data Actual Revenue & Actual HPP gagal disimpan.");

  try {
    await writeAuditLog(context, {
      action: existing ? "daily_financial.updated" : "daily_financial.created",
      subjectType: "kdkmp_daily_financial",
      subjectId: saved.id,
      before: existing
        ? { entry_date: existing.entry_date, actual_revenue: existing.actual_revenue, actual_hpp: existing.actual_hpp }
        : null,
      after: { entry_date: entryDate, actual_revenue: actualRevenue, actual_hpp: actualHpp },
    });
  } catch (auditError) {
    const rollback = existing
      ? await context.supabase
          .from("kdkmp_daily_financials")
          .update({
            actual_revenue: existing.actual_revenue,
            actual_hpp: existing.actual_hpp,
            updated_by: existing.updated_by,
            updated_at: existing.updated_at,
          })
          .eq("id", saved.id)
          .eq("organization_id", unit.organization_id)
          .eq("kdkmp_id", unit.id)
      : await context.supabase
          .from("kdkmp_daily_financials")
          .delete()
          .eq("id", saved.id)
          .eq("organization_id", unit.organization_id)
          .eq("kdkmp_id", unit.id);

    if (rollback.error) throw new Error("Data tersimpan tetapi audit gagal dan perubahan tidak dapat dibatalkan.");
    throw auditError;
  }

  revalidatePath("/revenue");
  redirect("/revenue?saved=1");
}
