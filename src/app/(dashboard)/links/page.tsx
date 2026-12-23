import { archiveLinkAction, createLinkAction } from "@/app/actions/management";
import { CopyButton } from "@/components/CopyButton";
import { getAccessibleKdkmps, getTasks, getLinks } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700";
const typeLabels: Record<string, string> = {
  google_forms: "Google Forms",
  google_sheets: "Google Sheets",
  google_drive: "Google Drive",
  google_docs: "Google Docs",
  website: "Website",
};

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default async function LinksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const context = await requireAppContext();
  const [links, units, tasks, params] = await Promise.all([
    getLinks(context),
    getAccessibleKdkmps(context),
    getTasks(context),
    searchParams,
  ]);
  const query = params.q?.trim().toLocaleLowerCase("id-ID") ?? "";
  const visibleLinks = links.filter((link) =>
    (!params.status || link.status === params.status)
    && (!query || `${link.title} ${link.url} ${link.category}`.toLocaleLowerCase("id-ID").includes(query)),
  );

  return (
    <div>
      <div>
        <p className="text-sm font-semibold text-emerald-800">Referensi kerja</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Link manager</h1>
        <p className="mt-2 text-sm text-slate-500">URL diklasifikasikan otomatis saat disimpan dan tetap dibatasi pada tenant yang berwenang.</p>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-slate-900">Simpan link</h2>
        {units.length === 0 ? <p className="mt-3 text-sm text-amber-800">Akun ini belum memiliki KDKMP yang dapat dikelola.</p> : (
          <form action={createLinkAction} className="mt-4 grid gap-4 md:grid-cols-2">
            {context.profile.role !== "manager" ? (
              <label className="text-sm font-medium text-slate-700">Unit KDKMP
                <select className={inputClass} name="kdkmp_id" defaultValue={units[0]?.id} required>
                  {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.village ?? "Wilayah"}</option>)}
                </select>
              </label>
            ) : null}
            <label className="text-sm font-medium text-slate-700">Judul
              <input className={inputClass} name="title" minLength={3} maxLength={120} required />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">URL
              <input className={inputClass} name="url" type="url" placeholder="https://..." maxLength={2000} required />
            </label>
            <label className="text-sm font-medium text-slate-700">Kategori
              <input className={inputClass} name="category" defaultValue="Lainnya" maxLength={80} />
            </label>
            <label className="text-sm font-medium text-slate-700">Hubungkan ke tugas (opsional)
              <select className={inputClass} name="task_id" defaultValue="">
                <option value="">Tanpa tugas</option>
                {tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">Keterangan
              <textarea className={inputClass} name="description" rows={2} maxLength={5000} />
            </label>
            <button className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 md:col-span-2">Simpan link</button>
          </form>
        )}
      </section>

      <form className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" name="q" placeholder="Cari judul, kategori, atau URL" defaultValue={params.q} />
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" name="status" defaultValue={params.status ?? ""}>
          <option value="">Semua status</option><option value="aktif">Aktif</option><option value="arsip">Arsip</option>
        </select>
        <button className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">Cari</button>
      </form>

      <section className="mt-4 space-y-3">
        {visibleLinks.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Belum ada link untuk ditampilkan.</div> : visibleLinks.map((link) => (
          <article key={link.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900">{link.title}</h2>
              <p className="mt-1 text-xs font-semibold text-emerald-800">{typeLabels[link.type] ?? link.type} · {link.category} · {link.status}</p>
              {safeHttpUrl(link.url) ? (
                <a className="mt-2 block break-all text-sm text-sky-800 underline" href={safeHttpUrl(link.url) ?? undefined} target="_blank" rel="noopener noreferrer">{link.url}</a>
              ) : (
                <p className="mt-2 break-all text-sm text-slate-700">{link.url}</p>
              )}
              {link.description ? <p className="mt-2 text-sm text-slate-600">{link.description}</p> : null}
              {safeHttpUrl(link.url) ? <div className="mt-3"><CopyButton value={safeHttpUrl(link.url) ?? link.url} /></div> : null}
            </div>
            {link.status === "aktif" ? (
              <form action={archiveLinkAction} className="shrink-0">
                <input type="hidden" name="link_id" value={link.id} />
                <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Arsipkan</button>
              </form>
            ) : null}
          </article>
        ))}
      </section>
    </div>
  );
}
