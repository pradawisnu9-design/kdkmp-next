import Link from "next/link";
import { getIncomingMessages, getLinks, getTasks } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";
import { todayInJakarta } from "@/lib/date";

const cardColors = [
  "border-emerald-200 bg-emerald-50 text-emerald-900",
  "border-amber-200 bg-amber-50 text-amber-900",
  "border-sky-200 bg-sky-50 text-sky-900",
  "border-violet-200 bg-violet-50 text-violet-900",
];

export default async function DashboardPage() {
  const context = await requireAppContext();
  const [tasks, links, messages] = await Promise.all([
    getTasks(context),
    getLinks(context),
    getIncomingMessages(context, { limit: 8 }),
  ]);
  const today = todayInJakarta();
  const openTasks = tasks.filter((task) => !["selesai", "dibatalkan"].includes(task.status));
  const stats = [
    { label: "Total tugas", value: tasks.length },
    { label: "Belum dikerjakan", value: tasks.filter((task) => ["baru", "belum"].includes(task.status)).length },
    { label: "Sedang berjalan", value: tasks.filter((task) => task.status === "proses").length },
    { label: "Terlambat", value: openTasks.filter((task) => task.deadline !== null && task.deadline < today).length },
    { label: "Deadline hari ini", value: openTasks.filter((task) => task.deadline === today).length },
    { label: "Tugas selesai", value: tasks.filter((task) => task.status === "selesai").length },
    { label: "Link aktif", value: links.filter((link) => link.status === "aktif").length },
    { label: "Pesan perlu ditinjau", value: messages.filter((message) => ["baru", "menunggu_verifikasi", "unmapped", "sedang_diproses"].includes(message.review_status)).length },
  ];
  const priorityTasks = openTasks
    .filter((task) => task.deadline === today || (task.deadline !== null && task.deadline < today) || task.priority === "urgent")
    .slice(0, 5);
  const taskIds = tasks.map(({ id }) => id);
  const linkIds = links.map(({ id }) => id);
  const messageIds = messages.map(({ id }) => id);
  const activityQueries = await Promise.all([
    loadActivity(context, "task", taskIds),
    loadActivity(context, "link", linkIds),
    loadActivity(context, "incoming_message", messageIds),
  ]);
  const activity = activityQueries.flat().sort((left, right) =>
    right.created_at.localeCompare(left.created_at),
  ).slice(0, 6);

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-emerald-800">Selamat datang, {context.profile.name}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Ringkasan kerja</h1>
          <p className="mt-2 text-sm text-slate-500">Pantau tugas, tenggat, tautan, dan pesan WhatsApp yang menunggu verifikasi.</p>
        </div>
        <Link className="rounded-xl bg-emerald-800 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-900" href="/tasks">
          Kelola tugas
        </Link>
      </div>

      <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, index) => (
          <article key={stat.label} className={`rounded-2xl border p-5 ${cardColors[index % cardColors.length]}`}>
            <p className="text-sm font-medium opacity-80">{stat.label}</p>
            <p className="mt-3 text-3xl font-bold">{stat.value}</p>
          </article>
        ))}
      </section>

      <div className="mt-7 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Prioritas hari ini</h2>
              <p className="mt-1 text-sm text-slate-500">Tenggat hari ini, terlambat, atau prioritas mendesak.</p>
            </div>
            <Link href="/tasks" className="text-sm font-semibold text-emerald-800">Semua tugas</Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {priorityTasks.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">Belum ada tugas yang membutuhkan perhatian khusus.</p>
            ) : priorityTasks.map((task) => (
              <Link key={task.id} href={`/tasks/${task.id}`} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  <span className="block font-semibold text-slate-800">{task.title}</span>
                  <span className="mt-1 block text-xs text-slate-500">{task.category} · Tenggat {task.deadline ?? "belum ditentukan"}</span>
                </span>
                <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${task.deadline && task.deadline < today ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                  {task.deadline && task.deadline < today ? "Terlambat" : task.priority === "urgent" ? "Mendesak" : "Hari ini"}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Inbox WhatsApp</h2>
              <p className="mt-1 text-sm text-slate-500">Pesan tetap menunggu konfirmasi sebelum menjadi tugas.</p>
            </div>
            <Link href="/inbox" className="text-sm font-semibold text-emerald-800">Buka inbox</Link>
          </div>
          <div className="mt-4 space-y-3">
            {messages.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">Belum ada pesan yang perlu ditinjau.</p>
            ) : messages.slice(0, 5).map((message) => (
              <Link key={message.id} href="/inbox" className="block rounded-xl bg-slate-50 p-3 hover:bg-slate-100">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-semibold text-slate-800">{message.sender_name ?? message.sender_wa_id ?? "Pengirim belum dikenal"}</span>
                  <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-semibold text-sky-800">{message.review_status}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{message.message_text}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-slate-900">Aktivitas terbaru</h2>
        {activity.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Belum ada perubahan yang tercatat.</p>
        ) : (
          <ol className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {activity.map((event) => (
              <li key={`${event.subject_type}-${event.id}`} className="rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-semibold text-slate-800">{event.action.replaceAll(".", " ")}</p>
                <p className="mt-1 text-xs text-slate-500">{event.subject_type} · {new Date(event.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

async function loadActivity(
  context: Awaited<ReturnType<typeof requireAppContext>>,
  subjectType: "task" | "link" | "incoming_message",
  ids: number[],
) {
  if (ids.length === 0) return [];
  const { data, error } = await context.supabase
    .from("audit_logs")
    .select("id,subject_type,subject_id,action,created_at")
    .eq("subject_type", subjectType)
    .in("subject_id", ids)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error("Aktivitas terbaru tidak dapat dimuat.");
  return data ?? [];
}
