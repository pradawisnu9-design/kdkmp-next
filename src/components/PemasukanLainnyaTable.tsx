"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { PemasukanLainnyaEntry } from "@/lib/pemasukan-lainnya";

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

function formatDate(date: string) {
  return dateFormatter.format(new Date(`${date}T00:00:00+07:00`));
}

export function PemasukanLainnyaTable({
  entries,
  total,
  search,
  onSearchChange,
  onDelete,
  deletingId,
}: {
  entries: PemasukanLainnyaEntry[];
  total: number;
  search: string;
  onSearchChange: (value: string) => void;
  onDelete: (entry: PemasukanLainnyaEntry) => void;
  deletingId: string | null;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!previewUrl) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewUrl(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewUrl]);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">Riwayat Pemasukan Lainnya</h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              {entries.length} transaksi
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">Pemasukan non-operasional sesuai filter yang sedang aktif.</p>
        </div>
        <label className="w-full sm:max-w-sm">
          <span className="sr-only">Cari nama pemasukan, sumber, atau deskripsi</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Cari nama pemasukan, sumber, atau deskripsi..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          />
        </label>
      </div>

      {entries.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" className="size-6" stroke="currentColor" strokeWidth="1.7">
              <path d="M4 5.5h16v14H4zM8 9h8M8 13h5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">Belum ada Pemasukan Lainnya</h3>
          <p className="mt-1 text-sm text-slate-500">Transaksi yang sesuai filter akan muncul di sini.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1160px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Tanggal</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Kategori</th>
                <th className="px-4 py-3 font-semibold">Nama Pemasukan</th>
                <th className="px-4 py-3 font-semibold">Sumber</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Metode Pembayaran</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Nominal</th>
                <th className="whitespace-nowrap px-4 py-3 text-center font-semibold">Bukti</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <tr key={entry.id} className="text-slate-700 transition hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3.5">{formatDate(entry.tanggal)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{entry.kategori}</span>
                  </td>
                  <td className="max-w-xs px-4 py-3.5">
                    <p className="font-medium text-slate-900">{entry.nama_pemasukan}</p>
                    {entry.deskripsi ? <p className="mt-0.5 truncate text-xs text-slate-500" title={entry.deskripsi}>{entry.deskripsi}</p> : null}
                    <p className="mt-0.5 text-xs text-slate-500">{entry.kdkmp_name}</p>
                  </td>
                  <td className="px-4 py-3.5">{entry.sumber}</td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800">{entry.metode_pembayaran}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-emerald-800">
                    {rupiahFormatter.format(entry.nominal)}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {entry.bukti_url ? (
                      <button
                        type="button"
                        onClick={() => setPreviewUrl(entry.bukti_url)}
                        aria-label={`Lihat bukti ${entry.nama_pemasukan}`}
                        className="inline-flex rounded-lg ring-offset-2 transition hover:ring-2 hover:ring-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        <Image
                          src={entry.bukti_url}
                          alt=""
                          width={40}
                          height={40}
                          unoptimized
                          className="size-10 rounded-lg border border-slate-200 object-cover"
                        />
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onDelete(entry)}
                      disabled={deletingId === entry.id}
                      aria-label={`Hapus Pemasukan ${entry.nama_pemasukan}`}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingId === entry.id ? "Menghapus..." : "Hapus"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <footer className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Menampilkan {entries.length} transaksi</p>
        <p className="text-sm font-semibold text-slate-700">
          Total Nominal Pemasukan Lainnya{" "}
          <span className="ml-1 font-mono font-bold tabular-nums text-emerald-800">{rupiahFormatter.format(total)}</span>
        </p>
      </footer>

      {previewUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Preview bukti Pemasukan Lainnya"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPreviewUrl(null);
          }}
        >
          <div className="relative max-h-full max-w-full rounded-2xl bg-white p-2 shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
            >
              Tutup
            </button>
            <Image
              src={previewUrl}
              alt="Bukti Pemasukan Lainnya ukuran penuh"
              width={1600}
              height={1200}
              unoptimized
              className="max-h-[85vh] max-w-[90vw] rounded-xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
