import { saveDailyFinancialAction } from "@/app/actions/financials";
import { getAccessibleKdkmps, getDailyFinancialEntries } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";
import { todayInJakarta } from "@/lib/date";

export const dynamic = "force-dynamic";

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";
const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeZone: "Asia/Jakarta",
});

function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount);
}

function formatDate(date: string): string {
  return dateFormatter.format(new Date(`${date}T00:00:00+07:00`));
}

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const context = await requireAppContext();
  const [units, entries, params] = await Promise.all([
    getAccessibleKdkmps(context),
    getDailyFinancialEntries(context),
    searchParams,
  ]);
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]));
  const managerUnit = context.profile.role === "manager" ? units[0] : null;

  return (
    <div>
      <div>
        <p className="text-sm font-semibold text-emerald-800">Keuangan</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Input Actual Revenue &amp; Actual HPP</h1>
        <p className="mt-2 text-sm text-slate-500">
          Catat pendapatan dan harga pokok penjualan harian untuk unit KDKMP yang dapat Anda akses.
        </p>
      </div>

      {params.saved === "1" ? (
        <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          Data Actual Revenue dan Actual HPP berhasil disimpan.
        </p>
      ) : null}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">Input data harian</h2>
        <p className="mt-1 text-sm text-slate-500">Jika tanggal dan unit sudah pernah dicatat, data lama akan diperbarui.</p>
        {units.length === 0 ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            Akun ini belum memiliki KDKMP yang dapat dikelola.
          </p>
        ) : (
          <form action={saveDailyFinancialAction} className="mt-5 grid gap-4 md:grid-cols-2">
            {context.profile.role === "manager" ? (
              <>
                <input type="hidden" name="kdkmp_id" value={managerUnit?.id ?? ""} />
                <div className="text-sm font-medium text-slate-700">
                  Unit KDKMP
                  <p className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">{managerUnit?.name}</p>
                </div>
              </>
            ) : (
              <label className="text-sm font-medium text-slate-700">
                Unit KDKMP
                <select className={inputClass} name="kdkmp_id" defaultValue={units[0]?.id ?? ""} required>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>{unit.name} · {unit.village ?? "Wilayah"}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-sm font-medium text-slate-700">
              Tanggal pencatatan
              <input className={inputClass} name="entry_date" type="date" defaultValue={todayInJakarta()} required />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Actual Revenue (Rp)
              <input
                className={inputClass}
                name="actual_revenue"
                type="number"
                min="0"
                max="999999999999999"
                step="1"
                inputMode="numeric"
                placeholder="Contoh: 1024100"
                required
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Actual HPP (Rp)
              <input
                className={inputClass}
                name="actual_hpp"
                type="number"
                min="0"
                max="999999999999999"
                step="1"
                inputMode="numeric"
                placeholder="Contoh: 735999"
                required
              />
            </label>
            <p className="text-xs leading-5 text-slate-500 md:col-span-2">
              Masukkan nominal Rupiah sebagai angka bulat tanpa titik atau koma.
            </p>
            <button className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 md:col-span-2">
              Simpan data
            </button>
          </form>
        )}
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Riwayat input</h2>
            <p className="mt-1 text-sm text-slate-500">Menampilkan hingga 100 catatan terbaru.</p>
          </div>
          <span className="text-sm text-slate-500">{entries.length} data</span>
        </div>
        {entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada data Revenue &amp; HPP yang dicatat.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Unit KDKMP</th>
                  <th className="px-4 py-3 text-right font-semibold">Actual Revenue</th>
                  <th className="px-4 py-3 text-right font-semibold">Actual HPP</th>
                  <th className="px-4 py-3 text-right font-semibold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={entry.id} className="text-slate-700">
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(entry.entry_date)}</td>
                    <td className="px-4 py-3 font-medium">{unitNames.get(entry.kdkmp_id) ?? "Unit KDKMP"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{formatRupiah(entry.actual_revenue)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{formatRupiah(entry.actual_hpp)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium">
                      {formatRupiah(entry.actual_revenue - entry.actual_hpp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
