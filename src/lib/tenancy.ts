import "server-only";

import type { AppContext } from "@/lib/auth/session";
import { canAccessTenant } from "@/lib/auth/session";
import { getAccessibleKdkmps } from "@/lib/auth/queries";
import type { Kdkmp } from "@/lib/db.types";

export function readFormString(formData: FormData, key: string, maximum = 5000): string {
  const value = formData.get(key);
  if (typeof value !== "string") return "";
  const normalized = value.trim();
  if (normalized.length > maximum) throw new Error(`${key} terlalu panjang.`);
  return normalized;
}

export function readPositiveInteger(value: string, label: string): number {
  if (!/^\d+$/u.test(value)) throw new Error(`${label} tidak valid.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} tidak valid.`);
  }
  return parsed;
}

export function readOptionalDate(value: string): string | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) throw new Error("Tanggal tidak valid.");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Tanggal tidak valid.");
  }
  return value;
}

export async function resolveAccessibleKdkmp(
  context: AppContext,
  requestedId: string,
): Promise<Kdkmp> {
  const accessible = await getAccessibleKdkmps(context);
  const selectedId = context.profile.role === "manager"
    ? context.profile.kdkmp_id
    : readPositiveInteger(requestedId, "KDKMP");
  const unit = accessible.find(({ id }) => id === selectedId);

  if (!unit || !canAccessTenant(context, unit.organization_id, unit.id)) {
    throw new Error("KDKMP berada di luar kewenangan akun ini.");
  }
  return unit;
}

export function assertCanAccessKdkmp(
  context: AppContext,
  organizationId: number,
  kdkmpId: number,
): void {
  if (!canAccessTenant(context, organizationId, kdkmpId)) {
    throw new Error("Akses ke data KDKMP ini ditolak.");
  }
}
