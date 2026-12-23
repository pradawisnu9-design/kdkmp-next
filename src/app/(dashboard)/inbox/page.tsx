import {
  createTaskFromMessageAction,
  mapSenderAction,
  rejectIncomingMessageAction,
  saveLinkFromMessageAction,
} from "@/app/actions/management";
import { getAccessibleKdkmps, getIncomingMessages } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";
import { parseMessage } from "@/lib/message-parser";

const fieldClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700";

function displayStatus(status: string): string {
  const labels: Record<string, string> = {
    unmapped: "Belum dipetakan",
    menunggu_verifikasi: "Menunggu konfirmasi",
    sedang_diproses: "Sedang diproses",
    disetujui: "Disetujui",
    ditolak: "Ditolak",
    baru: "Baru",
  };
  return labels[status] ?? status;
}

export default async function InboxPage() {
  const context = await requireAppContext();
  const [messages, units] = await Promise.all([
    getIncomingMessages(context, { includeResolved: true, limit: 100 }),
    getAccessibleKdkmps(context),
  ]);
  const messageIds = messages.map(({ id }) => id);
  let history: Array<{ id: number; subject_id: number | null; action: string; created_at: string; after: unknown }> = [];
  if (messageIds.length > 0) {
    const { data, error } = await context.supabase
      .from("audit_logs")
      .select("id,subject_id,action,created_at,after")
      .eq("subject_type", "incoming_message")
      .in("subject_id", messageIds)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Riwayat perubahan pesan tidak dapat dimuat.");
    history = data ?? [];
  }

  let managers: Array<{ id: number; name: string; kdkmp_id: number | null }> = [];
  if (
    (context.profile.role === "super_admin" || context.profile.role === "area_admin")
    && units.length > 0
  ) {
    let managerQuery = context.supabase
      .from("users")
      .select("id,name,kdkmp_id")
      .eq("role", "manager")
      .eq("is_active", true)
      .in("kdkmp_id", units.map(({ id }) => id))
      .limit(500);
    if (context.profile.organization_id !== null) {
      managerQuery = managerQuery.eq("organization_id", context.profile.organization_id);
    }
    const { data, error } = await managerQuery;
    if (error) throw new Error("Daftar manajer KDKMP tidak dapat dimuat.");
    managers = data ?? [];
  }

  return (
    <div>
      <div>
        <p className="text-sm font-semibold text-emerald-800">WhatsApp Collector</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Inbox & karantina</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          Pesan yang belum dipetakan hanya dapat dilihat Super Admin. Nomor pengirim harus diverifikasi melalui kanal eksternal sebelum bisa dipetakan. Pesan tidak pernah menjadi tugas resmi tanpa konfirmasi.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            Belum ada pesan yang dapat ditampilkan dalam cakupan akun ini.
          </div>
        ) : messages.map((message) => {
          const parsed = parseMessage(message.message_text);
          const isUnmapped = message.organization_id === null || message.kdkmp_id === null;
          const canMap = isUnmapped && message.review_status === "unmapped"
            && (context.profile.role === "super_admin" || context.profile.role === "area_admin");
          const canReject = !isUnmapped || context.profile.role === "super_admin";
          const messageHistory = history.filter((event) => event.subject_id === message.id);

          return (
            <article key={message.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-start">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{message.sender_name ?? "Nama pengirim belum diketahui"}</h2>
                  <p className="mt-1 font-mono text-sm text-slate-600">{message.sender_wa_id ?? "Nomor tidak tersedia"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isUnmapped ? "bg-amber-100 text-amber-900" : "bg-sky-100 text-sky-900"}`}>
                    {displayStatus(message.review_status)}
                  </span>
                  <time className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600" dateTime={message.received_at}>
                    {new Date(message.received_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}
                  </time>
                </div>
              </div>

              <div className="grid gap-5 p-5 xl:grid-cols-[1.1fr_0.9fr]">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Isi pesan</h3>
                  <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-800">{message.message_text}</p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-100 p-3">
                      <p className="text-xs font-semibold uppercase text-slate-500">Kandidat tugas</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">{parsed.title_candidate}</p>
                      <p className="mt-1 text-xs text-slate-500">Confidence {Math.round(parsed.confidence_score * 100)}% · selalu perlu tinjauan manusia</p>
                    </div>
                    <div className="rounded-xl border border-slate-100 p-3">
                      <p className="text-xs font-semibold uppercase text-slate-500">Kandidat tenggat</p>
                      <p className="mt-1 text-sm text-slate-800">
                        {parsed.deadline_candidates.length > 0
                          ? parsed.deadline_candidates.map(({ value, normalized_date }) => `${value}${normalized_date ? ` (${normalized_date})` : ""}`).join(", ")
                          : "Tidak ditemukan"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Link ditemukan</h3>
                    {parsed.classified_urls.length === 0 ? (
                      <p className="mt-2 text-sm text-slate-500">Tidak ada URL.</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {parsed.classified_urls.map(({ url, type }) => (
                          <li key={url} className="rounded-xl bg-slate-50 px-3 py-2">
                            <span className="text-xs font-semibold text-emerald-800">{type.replaceAll("_", " ")}</span>
                            <a className="mt-1 block break-all text-sm text-sky-800 underline" href={url} target="_blank" rel="noopener noreferrer">{url}</a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  {canMap ? (
                    <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <h3 className="font-bold text-amber-950">Petakan pengirim</h3>
                      <p className="mt-1 text-xs leading-5 text-amber-900">
                        Aplikasi tidak mengirim OTP. Hubungi/verifikasi nomor melalui proses eksternal yang tepercaya sebelum mencentang konfirmasi.
                      </p>
                      {units.length === 0 ? <p className="mt-3 text-sm text-amber-900">Tidak ada unit yang dapat dipetakan.</p> : (
                        <form action={mapSenderAction} className="mt-3 space-y-3">
                          <input type="hidden" name="message_id" value={message.id} />
                          <label className="block text-xs font-semibold text-amber-950">Unit KDKMP
                            <select className={fieldClass} name="kdkmp_id" defaultValue={units[0]?.id} required>
                              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.village ?? "Wilayah"}</option>)}
                            </select>
                          </label>
                          <label className="block text-xs font-semibold text-amber-950">Manajer (opsional)
                            <select className={fieldClass} name="user_id" defaultValue="">
                              <option value="">Pemetaan ke KDKMP saja</option>
                              {managers.map((manager) => {
                                const unit = units.find(({ id }) => id === manager.kdkmp_id);
                                return unit ? <option key={manager.id} value={manager.id}>{manager.name} · {unit.name}</option> : null;
                              })}
                            </select>
                          </label>
                          <label className="flex items-start gap-2 text-xs leading-5 text-amber-950">
                            <input className="mt-1" type="checkbox" name="verified_externally" value="yes" required />
                            Saya sudah memverifikasi kepemilikan nomor melalui kanal eksternal.
                          </label>
                          <button className="w-full rounded-lg bg-amber-900 px-3 py-2.5 text-sm font-semibold text-white hover:bg-amber-950">Verifikasi & petakan</button>
                        </form>
                      )}
                    </section>
                  ) : null}

                  {message.review_status === "menunggu_verifikasi" && !isUnmapped && message.task_id === null ? (
                    <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <h3 className="font-bold text-emerald-950">Konfirmasi menjadi tugas</h3>
                      <p className="mt-1 text-xs leading-5 text-emerald-900">Periksa kandidat sebelum membuat tugas resmi. Sistem mencegah pesan yang sama diproses dua kali.</p>
                      <form action={createTaskFromMessageAction} className="mt-3 space-y-3">
                        <input type="hidden" name="message_id" value={message.id} />
                        <label className="block text-xs font-semibold text-emerald-950">Judul
                          <input className={fieldClass} name="title" defaultValue={parsed.title_candidate} minLength={3} maxLength={120} required />
                        </label>
                        <label className="block text-xs font-semibold text-emerald-950">Kategori
                          <input className={fieldClass} name="category" defaultValue="Lainnya" maxLength={80} />
                        </label>
                        <label className="block text-xs font-semibold text-emerald-950">Instruksi / ringkasan
                          <textarea className={fieldClass} name="description" rows={3} defaultValue={parsed.summary} maxLength={5000} />
                        </label>
                        <label className="block text-xs font-semibold text-emerald-950">Deadline (pastikan tanggal benar)
                          <input className={fieldClass} name="deadline" type="date" defaultValue={parsed.deadline_candidates.find((candidate) => candidate.is_deadline)?.normalized_date ?? ""} />
                        </label>
                        <input type="hidden" name="priority" value="normal" />
                        <button className="w-full rounded-lg bg-emerald-800 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900">Konfirmasi jadi tugas</button>
                      </form>
                    </section>
                  ) : null}

                  {parsed.classified_urls.length > 0
                    && !isUnmapped
                    && message.review_status === "menunggu_verifikasi"
                    && message.task_id === null && (
                    <form action={saveLinkFromMessageAction} className="rounded-xl border border-sky-200 bg-sky-50 p-4">
                      <input type="hidden" name="message_id" value={message.id} />
                      <p className="text-sm font-semibold text-sky-950">Simpan link pertama yang ditemukan ke Link Manager.</p>
                      <button className="mt-3 w-full rounded-lg bg-sky-800 px-3 py-2.5 text-sm font-semibold text-white hover:bg-sky-900">Simpan link</button>
                    </form>
                  )}

                  {canReject && !["disetujui", "ditolak"].includes(message.review_status) ? (
                    <form action={rejectIncomingMessageAction} className="rounded-xl border border-red-100 p-4">
                      <input type="hidden" name="message_id" value={message.id} />
                      <button className="text-sm font-semibold text-red-700 hover:text-red-900">Tolak pesan</button>
                    </form>
                  ) : null}

                  <section className="rounded-xl border border-slate-200 p-4">
                    <h3 className="text-sm font-bold text-slate-800">Riwayat perubahan</h3>
                    {messageHistory.length === 0 ? <p className="mt-2 text-xs text-slate-500">Belum ada perubahan yang tercatat.</p> : (
                      <ol className="mt-3 space-y-3">
                        {messageHistory.map((event) => (
                          <li key={event.id} className="border-l-2 border-emerald-200 pl-3">
                            <p className="text-xs font-semibold text-slate-800">{event.action}</p>
                            <time className="mt-1 block text-[11px] text-slate-500" dateTime={event.created_at}>
                              {new Date(event.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}
                            </time>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
