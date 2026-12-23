import {
  createTaskAction,
  updateTaskAction,
} from "@/app/actions/management";
import type { Kdkmp, Task } from "@/lib/db.types";

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";

export function TaskForm({
  units,
  task,
  role,
}: {
  units: Kdkmp[];
  task?: Task;
  role: string;
}) {
  const action = task ? updateTaskAction : createTaskAction;
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      {task ? <input type="hidden" name="task_id" value={task.id} /> : null}
      {role !== "manager" && (
        <label className="text-sm font-medium text-slate-700">
          Unit KDKMP
          <select className={inputClass} name="kdkmp_id" defaultValue={task?.kdkmp_id ?? units[0]?.id ?? ""} required>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>{unit.name} · {unit.village ?? "Wilayah"}</option>
            ))}
          </select>
        </label>
      )}
      <label className="text-sm font-medium text-slate-700">
        Judul tugas
        <input className={inputClass} name="title" defaultValue={task?.title ?? ""} minLength={3} maxLength={120} required />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Kategori
        <input className={inputClass} name="category" defaultValue={task?.category ?? "Lainnya"} maxLength={80} />
      </label>
      <label className="text-sm font-medium text-slate-700 md:col-span-2">
        Ringkasan
        <textarea className={inputClass} name="description" rows={3} defaultValue={task?.description ?? ""} maxLength={5000} />
      </label>
      <label className="text-sm font-medium text-slate-700 md:col-span-2">
        Instruksi
        <textarea className={inputClass} name="instructions" rows={2} defaultValue={task?.instructions ?? ""} maxLength={5000} />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Tenggat
        <input className={inputClass} name="deadline" type="date" defaultValue={task?.deadline ?? ""} />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Prioritas
        <select className={inputClass} name="priority" defaultValue={task?.priority ?? "normal"}>
          <option value="low">Rendah</option>
          <option value="normal">Normal</option>
          <option value="high">Tinggi</option>
          <option value="urgent">Mendesak</option>
        </select>
      </label>
      {task ? (
        <label className="text-sm font-medium text-slate-700 md:col-span-2">
          Status
          <select className={inputClass} name="status" defaultValue={task.status}>
            <option value="baru">Baru</option>
            <option value="belum">Belum dikerjakan</option>
            <option value="proses">Sedang dikerjakan</option>
            <option value="menunggu_konfirmasi">Menunggu konfirmasi</option>
            <option value="menunggu_pihak_lain">Menunggu pihak lain</option>
            <option value="selesai">Selesai</option>
            <option value="dibatalkan">Dibatalkan</option>
          </select>
        </label>
      ) : null}
      <button
        className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 md:col-span-2"
        disabled={units.length === 0}
      >
        {task ? "Simpan perubahan" : "Buat tugas"}
      </button>
    </form>
  );
}
