"use server";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function loginAction(formData: FormData): Promise<void> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL
    || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    redirect("/login?error=configuration");
  }

  const emailValue = formData.get("email");
  const passwordValue = formData.get("password");
  const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  const password = typeof passwordValue === "string" ? passwordValue : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || password.length < 1 || password.length > 256) {
    redirect("/login?error=credentials");
  }

  const authClient = await createSupabaseServerClient(true);
  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error || !data.user?.email || !data.user.email_confirmed_at) {
    redirect("/login?error=credentials");
  }

  const admin = createSupabaseAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("users")
    .select("id,is_active,role")
    .eq("email", data.user.email)
    .maybeSingle();

  if (profileError) throw new Error("Unable to validate the application account.");
  if (!profile || !profile.is_active || !["super_admin", "area_admin", "manager"].includes(profile.role)) {
    const { error: signOutError } = await authClient.auth.signOut();
    if (signOutError) throw new Error("The unprovisioned account could not be signed out.");
    redirect("/login?error=access");
  }

  redirect("/");
}

export async function logoutAction(): Promise<void> {
  const authClient = await createSupabaseServerClient(true);
  const { error } = await authClient.auth.signOut();
  if (error) throw new Error("Unable to sign out of Supabase Auth.");
  redirect("/login");
}
