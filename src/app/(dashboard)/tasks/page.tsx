import Link from "next/link";
import { deleteTaskAction } from "@/app/actions/management";
import { TaskForm } from "@/components/TaskForm";
import { getAccessibleKdkmps, getTasks } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";
import { todayInJakarta } from "@/lib/date";

const statuses = [
  ["baru", "Baru"],
  ["belum", "Belum dikerjakan"],
  ["proses", "Sedang dikerjakan"],
  ["menunggu_konfirmasi", "Menunggu konfirmasi"],
  ["menunggu_pihak_lain", "Menunggu pihak lain"],
  ["selesai", "Selesai"],
  ["dibatalkan", "Dibatalkan"],
];
const inputClass = "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-emerald-700";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; priority?: string; category?: string; deadline?: string }>;
}) {
  const context = await requireAppContext();
  const [allTasks, units, params] = await Promise.all([
    getTasks(context),
    getAccessibleKdkmps(context),
    searchParams,
  ]);
  const query = params.q?.trim().toLocaleLowerCase("id-ID") ?? "";
  const today = todayInJakarta();
  const tasks = allTasks.filter((task) => {
    if (query && !`${task.title} ${task.description ?? ""} ${task.category}`.toLocaleLowerCase("id-ID").includes(query)) return false;
    if (params.status && task.status !== params.status) return false;
    if (params.priority && task.priority !== params.priority) return false;
    if (params.category && task.category !== params.category) return false;
    if (params.deadline === "today" && task.deadline !== today) return false;
    if (params.deadline === "overdue" && (!task.deadline || task.deadline >= today || ["selesai", "dibatalkan"].includes(task.status))) return false;
    return true;
  });
  const categories = Array.from(new Set(allTasks.map(({ category }) => category))).sort();

  return (
    <div>
      <div>
        <p className="text-sm font-semibold text-emerald-800">Operasional</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Manajemen tugas</h1>
        <p className="mt-2 text-sm text-slate-500">Tugas disaring menurut organisasi dan unit yang terikat pada akun Anda.</p>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-slate-900">Filter</h2>
        <form className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <input className={inputClass} name="q" placeholder="Cari tugas..." defaultValue={params.q} />
          <select className={inputClass} name="status" defaultValue={params.status ?? ""}>
            <option value="">Semua status</option>
            {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select className={inputClass} name="priority" defaultValue={params.priority ?? ""}>
            <option value="">Semua prioritas</option>
            <option value="low">Rendah</option>
            <option value="normal">Normal</option>
            <option value="high">Tinggi</option>
            <option value="urgent">Mendesak</option>
          </select>
          <select className={inputClass} name="category" defaultValue={params.category ?? ""}>
            <option value="">Semua kategori</option>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
          <select className={inputClass} name="deadline" defaultValue={params.deadline ?? ""}>
            <option value="">Semua tenggat</option>
            <option value="today">Deadline hari ini</option>
            <option value="overdue">Terlambat</option>
          </select>
          <button className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white sm:col-span-2 xl:col-span-5">Terapkan filter</button>
        </form>
      </section>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-slate-900">Buat tugas</h2>
        {units.length === 0 ? (
          <p className="mt-3 text-sm text-amber-800">Akun ini belum memiliki KDKMP yang dapat dikelola.</p>
        ) : (
          <div className="mt-4"><TaskForm units={units} role={context.profile.role} /></div>
        )}
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Daftar tugas <span className="text-sm font-medium text-slate-500">({tasks.length})</span></h2>
        </div>
        <div className="space-y-3">
          {tasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Tidak ada tugas yang cocok dengan filter.</div>
          ) : tasks.map((task) => (
            <article key={task.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                <div>
                  <Link href={`/tasks/${task.id}`} className="text-lg font-bold text-slate-900 hover:text-emerald-800">{task.title}</Link>
                  <p className="mt-1 text-sm text-slate-500">{task.category} · Prioritas {task.priority} · Tenggat {task.deadline ?? "belum ditentukan"}</p>
                  {task.description ? <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-700">{task.description}</p> : null}
                </div>
                <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${task.status === "selesai" ? "bg-emerald-100 text-emerald-800" : task.status === "dibatalkan" ? "bg-slate-100 text-slate-700" : "bg-amber-100 text-amber-800"}`}>
                  {statuses.find(([value]) => value === task.status)?.[1] ?? task.status}
                </span>
              </div>
              <details className="mt-4 border-t border-slate-100 pt-4">
                <summary className="cursor-pointer text-sm font-semibold text-emerald-800">Edit tugas</summary>
                <div className="mt-4">
                  <TaskForm task={task} units={units} role="manager" />
                </div>
              </details>
              <form action={deleteTaskAction} className="mt-3 border-t border-slate-100 pt-3">
                <input type="hidden" name="task_id" value={task.id} />
                <button className="text-sm font-semibold text-red-700 hover:text-red-900">Hapus tugas</button>
              </form>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
