import { notFound } from "next/navigation";
import Link from "next/link";
import { TaskForm } from "@/components/TaskForm";
import { getAccessibleKdkmps } from "@/lib/auth/queries";
import { canAccessTenant, requireAppContext } from "@/lib/auth/session";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const context = await requireAppContext();
  const { id } = await params;
  const taskId = Number(id);
  if (!Number.isSafeInteger(taskId) || taskId <= 0) notFound();

  const { data: task, error } = await context.supabase
    .from("tasks")
    .select("id,organization_id,kdkmp_id,created_by,title,description,instructions,category,source,assignee_id,deadline,priority,status,notes,created_at,updated_at")
    .eq("id", taskId)
    .maybeSingle();
  if (error) throw new Error("Tugas tidak dapat dimuat.");
  if (!task || !canAccessTenant(context, task.organization_id, task.kdkmp_id)) notFound();
  const units = await getAccessibleKdkmps(context);

  return (
    <div>
      <Link href="/tasks" className="text-sm font-semibold text-emerald-800">Kembali ke tugas</Link>
      <h1 className="mt-3 text-3xl font-bold text-slate-900">{task.title}</h1>
      <p className="mt-2 text-sm text-slate-500">Detail dan perubahan hanya tersedia dalam cakupan tenant akun.</p>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <TaskForm task={task} units={units} role="manager" />
      </section>
    </div>
  );
}
