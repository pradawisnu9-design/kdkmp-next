import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import type { PublicUser } from "@/lib/db.types";
import { hasTenantAccess } from "@/lib/tenant-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AppContext = {
  profile: PublicUser;
  authUserId: string;
  unitIds: number[] | null;
  supabase: ReturnType<typeof createSupabaseAdminClient>;
};

const APP_ROLES = new Set(["super_admin", "area_admin", "manager"]);

export const getAppContext = cache(async (): Promise<AppContext | null> => {
  const authClient = await createSupabaseServerClient();
  const { data: authData, error: authError } = await authClient.auth.getUser();

  if (authError) throw new Error("Unable to verify the Supabase Auth session.");
  if (!authData.user?.email || !authData.user.email_confirmed_at) {
    return null;
  }

  const supabase = createSupabaseAdminClient();
  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id,name,email,role,organization_id,kdkmp_id,email_verified_at,is_active,whatsapp_wa_id,created_at,updated_at")
    .eq("email", authData.user.email)
    .maybeSingle();

  if (profileError) {
    throw new Error("Unable to load the application user profile.");
  }
  if (!profile || !profile.is_active || !APP_ROLES.has(profile.role)) {
    return null;
  }

  let unitIds: number[] | null = null;
  if (profile.role === "super_admin" && profile.organization_id === null) {
    unitIds = null;
  } else if (profile.role === "manager") {
    if (profile.organization_id === null || profile.kdkmp_id === null) return null;
    const { data: unit, error: unitError } = await supabase
      .from("kdkmps")
      .select("id")
      .eq("id", profile.kdkmp_id)
      .eq("organization_id", profile.organization_id)
      .maybeSingle();

    if (unitError) throw new Error("Unable to validate the assigned KDKMP.");
    if (!unit) return null;
    unitIds = [unit.id];
  } else {
    if (profile.organization_id === null) return null;

    if (profile.role === "area_admin") {
      const { data: memberships, error: membershipError } = await supabase
        .from("kdkmp_memberships")
        .select("kdkmp_id")
        .eq("user_id", profile.id)
        .eq("organization_id", profile.organization_id);

      if (membershipError) throw new Error("Unable to load organization memberships.");
      unitIds = Array.from(new Set((memberships ?? []).map(({ kdkmp_id }) => kdkmp_id)));
    } else {
      const { data: units, error: unitsError } = await supabase
        .from("kdkmps")
        .select("id")
        .eq("organization_id", profile.organization_id);

      if (unitsError) throw new Error("Unable to load organization KDKMPs.");
      unitIds = (units ?? []).map(({ id }) => id);
    }

    if (profile.role === "area_admin" && unitIds.length > 0) {
      const { data: validUnits, error: validUnitsError } = await supabase
        .from("kdkmps")
        .select("id")
        .eq("organization_id", profile.organization_id)
        .in("id", unitIds);

      if (validUnitsError) throw new Error("Unable to validate organization memberships.");
      unitIds = (validUnits ?? []).map(({ id }) => id);
    }
  }

  return { profile, authUserId: authData.user.id, unitIds, supabase };
});

export async function requireAppContext(): Promise<AppContext> {
  const context = await getAppContext();
  if (!context) redirect("/login?error=access");
  return context;
}

export function canAccessTenant(
  context: AppContext,
  organizationId: number | null,
  kdkmpId: number | null,
): boolean {
  return hasTenantAccess(context.profile, context.unitIds, organizationId, kdkmpId);
}
