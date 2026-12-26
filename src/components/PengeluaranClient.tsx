"use client";

import { useMemo, useState } from "react";
import { createPengeluaranAction, deletePengeluaranAction } from "@/app/actions/pengeluaran";
import { PengeluaranForm } from "@/components/PengeluaranForm";
import { PengeluaranTable } from "@/components/PengeluaranTable";
import type { Kdkmp } from "@/lib/db.types";
import {
  getTransactionImageDetails,
  hasTransactionImageSignature,
  MAX_TRANSACTION_IMAGE_BYTES,
} from "@/lib/transaction-image";
import {
  PENGELUARAN_SOURCES,
  type PengeluaranEntry,
  type PengeluaranSource,
} from "@/lib/pengeluaran";

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function PengeluaranClient({
  initialDate,
  units,
  initialEntries,
  fallbackMode,
}: {
  initialDate: string;
  units: Kdkmp[];
  initialEntries: PengeluaranEntry[];
  fallbackMode: boolean;
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedSource, setSelectedSource] = useState<PengeluaranSource | "">("");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const [formKey, setFormKey] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    return entries.filter((entry) => (
      (!selectedDate || entry.tanggal === selectedDate) &&
      (!selectedSource || entry.sumber === selectedSource) &&
      (!query ||
        entry.keterangan.toLocaleLowerCase("id-ID").includes(query) ||
        entry.sumber.toLocaleLowerCase("id-ID").includes(query) ||
        entry.kdkmp_name.toLocaleLowerCase("id-ID").includes(query))
    ));
  }, [entries, search, selectedDate, selectedSource]);

  const total = filteredEntries.reduce((sum, entry) => sum + entry.nominal, 0);

  function clearFilters() {
    setSelectedDate("");
    setSelectedSource("");
    setSearch("");
  }

  async function handleCreate(formData: FormData) {
    setErrorMessage("");
    setNotice("");
    setIsSubmitting(true);

    try {
      if (fallbackMode) {
        const tanggal = String(formData.get("tanggal") ?? "");
        const nominalInput = String(formData.get("nominal") ?? "");
        const sumber = String(formData.get("sumber") ?? "");
        const keterangan = String(formData.get("keterangan") ?? "").trim();
        const unitId = Number(formData.get("kdkmp_id"));
        const unit = units.find((candidate) => candidate.id === unitId);
        const nominal = Number(nominalInput);
        if (!tanggal || !Number.isSafeInteger(nominal) || nominal < 1 || !unit || !PENGELUARAN_SOURCES.includes(sumber as PengeluaranSource) || !keterangan) {
          setErrorMessage("Lengkapi tanggal, unit, nominal, sumber, dan keterangan dengan benar.");
          return;
        }

        const imageValue = formData.get("bukti_gambar");
        let receiptUrl: string | null = null;
        if (imageValue instanceof File && imageValue.name) {
          const details = getTransactionImageDetails(imageValue.type, imageValue.size);
          if (!details) {
            setErrorMessage(imageValue.size > MAX_TRANSACTION_IMAGE_BYTES
              ? "Ukuran gambar bukti tidak boleh lebih dari 2 MB."
              : "Format bukti harus JPEG, PNG, atau WebP.");
            return;
          }
          if (!hasTransactionImageSignature(imageValue.type, new Uint8Array(await imageValue.arrayBuffer()))) {
            setErrorMessage("Isi file tidak sesuai dengan format gambar yang dipilih.");
            return;
          }
          receiptUrl = URL.createObjectURL(imageValue);
        }

        const entry: PengeluaranEntry = {
          id: crypto.randomUUID(),
          tanggal,
          nominal,
          sumber: sumber as PengeluaranSource,
          keterangan,
          bukti_url: receiptUrl,
          created_at: new Date().toISOString(),
          kdkmp_id: unit.id,
          kdkmp_name: unit.name,
        };
        setEntries((current) => [entry, ...current]);
        setSelectedDate(tanggal);
        setSelectedSource("");
        setSearch("");
        setFormKey((current) => current + 1);
        setNotice("Transaksi ditambahkan sementara di browser; skema Supabase belum tersedia.");
        return;
      }

      const result = await createPengeluaranAction(formData);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setEntries((current) => [result.entry, ...current]);
      setSelectedDate(result.entry.tanggal);
      setSelectedSource("");
      setSearch("");
      setFormKey((current) => current + 1);
      setNotice("Pengeluaran berhasil disimpan.");
    } catch (error) {
      console.error("Failed to submit an expense.", error);
      setErrorMessage(error instanceof Error ? error.message : "Pengeluaran gagal disimpan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(entry: PengeluaranEntry) {
    if (!window.confirm(`Hapus Pengeluaran "${entry.keterangan}"? Tindakan ini tidak dapat dibatalkan.`)) return;

    setErrorMessage("");
    setNotice("");
    setDeletingId(entry.id);
    try {
      if (fallbackMode || entry.id.startsWith("demo-") || entry.id.startsWith("local-")) {
        setEntries((current) => current.filter((item) => item.id !== entry.id));
        if (entry.bukti_url?.startsWith("blob:")) URL.revokeObjectURL(entry.bukti_url);
        setNotice("Transaksi lokal dihapus.");
        return;
      }

      const formData = new FormData();
      formData.set("id", entry.id);
      const result = await deletePengeluaranAction(formData);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setNotice(result.warning ?? "Pengeluaran berhasil dihapus.");
    } catch (error) {
      console.error("Failed to delete an expense.", error);
      setErrorMessage(error instanceof Error ? error.message : "Pengeluaran gagal dihapus.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">EBITDA Matrix</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Pengeluaran</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Catat pengeluaran operasional, unggah bukti nota/struk, dan pantau riwayat pengeluaran berdasarkan tanggal.
          </p>
        </div>

        <div className="grid w-full gap-3 sm:grid-cols-2 xl:max-w-3xl xl:grid-cols-[minmax(150px,1fr)_minmax(160px,1fr)_auto_auto] xl:items-end">
          <label className="text-xs font-semibold text-slate-600">
            Filter Tanggal
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Filter Sumber
            <select
              value={selectedSource}
              onChange={(event) => setSelectedSource(event.target.value as PengeluaranSource | "")}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
            >
              <option value="">Semua Sumber</option>
              {PENGELUARAN_SOURCES.map((source) => <option key={source}>{source}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Semua Tanggal
          </button>
          <button
            type="button"
            aria-expanded={formOpen}
            aria-controls="pengeluaran-form"
            onClick={() => setFormOpen((open) => !open)}
            className="rounded-xl bg-emerald-800 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900"
          >
            {formOpen ? "Tutup Form Input" : "Tambah Pengeluaran"}
          </button>
        </div>
      </div>

      {fallbackMode ? (
        <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Mode contoh aktif: migration Supabase belum tersedia. Perubahan saat ini hanya tersimpan sementara di browser.
        </p>
      ) : null}
      {errorMessage ? (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {errorMessage}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {notice}
        </p>
      ) : null}

      <section className="mt-5 rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-white p-5 sm:p-6">
        <p className="text-sm font-semibold text-emerald-900">Total Pengeluaran</p>
        <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-slate-900">
          {rupiahFormatter.format(total)}
        </p>
        <p className="mt-1 text-xs text-slate-500">{filteredEntries.length} transaksi sesuai filter</p>
      </section>

      {formOpen ? (
        <section id="pengeluaran-form" className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">Input Pengeluaran</h2>
            <p className="mt-1 text-sm text-slate-500">Lengkapi transaksi dan lampirkan bukti jika tersedia.</p>
          </div>
          {units.length === 0 ? (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Akun ini belum memiliki KDKMP yang dapat dikelola.
            </p>
          ) : (
            <PengeluaranForm
              key={formKey}
              initialDate={initialDate}
              units={units}
              isSubmitting={isSubmitting}
              onSubmit={handleCreate}
            />
          )}
        </section>
      ) : null}

      <div className="mt-6">
        <PengeluaranTable
          entries={filteredEntries}
          total={total}
          search={search}
          onSearchChange={setSearch}
          onDelete={handleDelete}
        />
        {deletingId ? <p className="sr-only" role="status">Menghapus transaksi…</p> : null}
      </div>
    </div>
  );
}
