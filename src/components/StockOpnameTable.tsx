"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  getRemainingStock,
  type StockOpnameEditableField,
  type StockOpnameEntry,
} from "@/lib/stock-opname";

const numberFormatter = new Intl.NumberFormat("id-ID");
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

function formatDate(date: string) {
  return dateFormatter.format(new Date(`${date}T00:00:00+07:00`));
}

export function StockOpnameTable({
  entries,
  search,
  onSearchChange,
  activeDate,
  onShowAllDates,
  onEntryChange,
  title = "Daftar Stock Opname",
}: {
  entries: StockOpnameEntry[];
  search: string;
  onSearchChange: (value: string) => void;
  activeDate: string | null;
  onShowAllDates: () => void;
  onEntryChange: (id: string, field: StockOpnameEditableField, value: number) => void;
  title?: string;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savedCellKey, setSavedCellKey] = useState<string | null>(null);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (savedTimer.current) clearTimeout(savedTimer.current);
  }, []);

  const displayedEntries = useMemo(() => entries.map((entry) => {
    const withDrafts = { ...entry };
    for (const field of editableFields) {
      const draft = drafts[`${entry.id}:${field}`];
      if (draft !== undefined) {
        withDrafts[field] = Math.max(0, Number(draft) || 0);
      }
    }
    return withDrafts;
  }), [drafts, entries]);

  const totals = displayedEntries.reduce(
    (result, entry) => {
      const remaining = getRemainingStock(entry);
      result.sold += entry.total_terjual;
      result.system += remaining.system;
      result.display += remaining.display;
      return result;
    },
    { sold: 0, system: 0, display: 0 },
  );

  function saveDraft(entry: StockOpnameEntry, field: StockOpnameEditableField) {
    const key = `${entry.id}:${field}`;
    const draft = drafts[key];
    if (draft === undefined) return;

    const value = Math.max(0, Number(draft) || 0);
    onEntryChange(entry.id, field, value);
    setDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setSavedCellKey(key);
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSavedCellKey(null), 1600);
  }

  function renderEditableCell(entry: StockOpnameEntry, field: StockOpnameEditableField, label: string) {
    const key = `${entry.id}:${field}`;
    const saved = savedCellKey === key;
    const fieldColor = field === "total_terjual" ? "text-amber-700" : "text-slate-700";
    return (
      <td className={`whitespace-nowrap px-4 py-3 text-right transition-colors ${saved ? "bg-emerald-50" : ""}`}>
        <input
          aria-label={`${label} ${entry.nama_barang}`}
          type="number"
          min="0"
          step="1"
          value={drafts[key] ?? String(entry[field])}
          onChange={(event) => setDrafts((current) => ({ ...current, [key]: event.target.value }))}
          onBlur={() => saveDraft(entry, field)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          className={`w-20 rounded-lg border border-transparent bg-transparent px-2 py-1 text-right font-mono text-sm tabular-nums outline-none transition hover:border-slate-200 hover:bg-white focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 sm:w-24 ${fieldColor}`}
        />
      </td>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <p className="sr-only" role="status" aria-live="polite">{savedCellKey ? "Perubahan stok tersimpan." : ""}</p>
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              {entries.length} barang
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">Pantau stok tercatat dan selisih antara sistem dengan display.</p>
        </div>
        <label className="w-full sm:max-w-sm">
          <span className="sr-only">Cari kode atau nama barang</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Cari kode atau nama barang..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          />
        </label>
      </div>

      {displayedEntries.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" className="size-6" stroke="currentColor" strokeWidth="1.7">
              <path d="M4 5.5h16v14H4zM8 9h8M8 13h5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">Data opname tidak ditemukan</h3>
          <p className="mt-1 text-sm text-slate-500">Coba ubah filter tanggal, kategori, atau kata kunci pencarian.</p>
          <button
            type="button"
            onClick={onShowAllDates}
            className="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            Tampilkan Semua Tanggal
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Kode Barang</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Kategori</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Nama Barang</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Satuan</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Stok Sistem Awal</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Stok Display Awal</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Total Terjual</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Sisa Stok Sistem</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Sisa Stok Display</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedEntries.map((entry) => {
                  const remaining = getRemainingStock(entry);
                  const isBalanced = remaining.system === remaining.display;
                  return (
                    <tr key={entry.id} className="text-slate-700 transition hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-slate-800">{entry.kode_barang}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{entry.kategori}</span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900">{entry.nama_barang}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">{entry.satuan}</td>
                      {renderEditableCell(entry, "stok_sistem_awal", "Stok Sistem Awal")}
                      {renderEditableCell(entry, "stok_display_awal", "Stok Display Awal")}
                      {renderEditableCell(entry, "total_terjual", "Total Terjual")}
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-bold tabular-nums text-slate-900">{numberFormatter.format(remaining.system)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${isBalanced ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
                          <span className={`size-1.5 rounded-full ${isBalanced ? "bg-emerald-600" : "bg-rose-600"}`} aria-hidden="true" />
                          {numberFormatter.format(remaining.display)}
                          <span className="font-sans font-semibold">{isBalanced ? "Sesuai" : "Selisih"}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <footer className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
            <p className="text-xs text-slate-500">
              {activeDate
                ? `Menampilkan data tanggal ${formatDate(activeDate)}`
                : `Menampilkan semua tanggal (${entries.length} barang)`}
            </p>
            <dl className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
              <div className="flex gap-1.5">
                <dt className="text-slate-500">Total Terjual</dt>
                <dd className="font-mono font-bold tabular-nums text-amber-700">{numberFormatter.format(totals.sold)}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-slate-500">Total Sisa Sistem</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-800">{numberFormatter.format(totals.system)}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-slate-500">Total Sisa Display</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-800">{numberFormatter.format(totals.display)}</dd>
              </div>
            </dl>
          </footer>
        </>
      )}
    </section>
  );
}

const editableFields: StockOpnameEditableField[] = [
  "stok_sistem_awal",
  "stok_display_awal",
  "total_terjual",
];
