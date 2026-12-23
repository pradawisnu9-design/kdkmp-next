import type { PublicUser } from "@/lib/db.types";

type TenantProfile = Pick<PublicUser, "role" | "organization_id">;

export function hasTenantAccess(
  profile: TenantProfile,
  unitIds: number[] | null,
  organizationId: number | null,
  kdkmpId: number | null,
): boolean {
  if (organizationId === null || kdkmpId === null) return false;
  if (profile.role === "super_admin") {
    return (profile.organization_id === null || profile.organization_id === organizationId)
      && (unitIds === null || unitIds.includes(kdkmpId));
  }
  return profile.organization_id === organizationId
    && unitIds !== null
    && unitIds.includes(kdkmpId);
}
