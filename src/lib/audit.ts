import "server-only";

import type { AppContext } from "@/lib/auth/session";
import type { Json } from "@/lib/db.types";

export async function writeAuditLog(
  context: AppContext,
  entry: {
    action: string;
    subjectType: string;
    subjectId: number | null;
    before: Json | null;
    after: Json | null;
  },
): Promise<void> {
  const { error } = await context.supabase.from("audit_logs").insert({
    actor_id: context.profile.id,
    action: entry.action,
    subject_type: entry.subjectType,
    subject_id: entry.subjectId,
    before: entry.before,
    after: entry.after,
  });

  if (error) throw new Error("The change could not be recorded in the audit log.");
}
