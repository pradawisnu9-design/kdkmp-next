import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { requireAppContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const context = await requireAppContext();
  return <AppShell user={{ name: context.profile.name, role: context.profile.role }}>{children}</AppShell>;
}
