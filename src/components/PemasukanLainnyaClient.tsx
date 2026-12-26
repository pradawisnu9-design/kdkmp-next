"use client";

import { useMemo, useState } from "react";
import {
  createPemasukanLainnyaAction,
  deletePemasukanLainnyaAction,
} from "@/app/actions/pemasukan-lainnya";
import { PemasukanLainnyaForm } from "@/components/PemasukanLainnyaForm";
import { PemasukanLainnyaTable } from "@/components/PemasukanLainnyaTable";
import type { Kdkmp } from "@/lib/db.types";
import {
  PEMASUKAN_LAINNYA_CATEGORIES,
  PEMASUKAN_LAINNYA_PAYMENT_METHODS,
  type PemasukanLainnyaCategory,
  type PemasukanLainnyaEntry,
  type PemasukanLainnyaPaymentMethod,
} from "@/lib/pemasukan-lainnya";
import {
  getTransactionImageDetails,
  hasTransactionImageSignature,
  MAX_TRANSACTION_IMAGE_BYTES,
} from "@/lib/transaction-image";

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function PemasukanLainnyaClient({
  initialDate,
  units,
  initialEntries,
  fallbackMode,
}: {
  initialDate: string;
  units: Kdkmp[];
  initialEntries: PemasukanLainnyaEntry[];
  fallbackMode: boolean;
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedCategory, setSelectedCategory] = useState<PemasukanLainnyaCategory | "">("");
  const [selectedMethod, setSelectedMethod] = useState<PemasukanLainnyaPaymentMethod | "">("");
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
      (!selectedCategory || entry.kategori === selectedCategory) &&
      (!selectedMethod || entry.metode_pembayaran === selectedMethod) &&
      (!query ||
        entry.nama_pemasukan.toLocaleLowerCase("id-ID").includes(query) ||
        entry.sumber.toLocaleLowerCase("id-ID").includes(query) ||
        (entry.deskripsi ?? "").toLocaleLowerCase("id-ID").includes(query) ||
        entry.kdkmp_name.toLocaleLowerCase("id-ID").includes(query))
    ));
  }, [entries, search, selectedCategory, selectedDate, selectedMethod]);

  const total = filteredEntries.reduce((sum, entry) => sum + entry.nominal, 0);

  function clearFilters() {
    setSelectedDate("");
    setSelectedCategory("");
    setSelectedMethod("");
    setSearch("");
  }

  async function handleCreate(formData: FormData) {
    setErrorMessage("");
    setNotice("");
    setIsSubmitting(true);

    try {
      if (fallbackMode) {
        const tanggal = String(formData.get("tanggal") ?? "");
        const kategori = String(formData.get("kategori") ?? "");
        const namaPemasukan = String(formData.get("nama_pemasukan") ?? "").trim();
        const sumber = String(formData.get("sumber") ?? "").trim();
        const nominal = Number(formData.get("nominal"));
        const metode = String(formData.get("metode_pembayaran") ?? "");
        const deskripsi = String(formData.get("deskripsi") ?? "").trim();
        const unitId = Number(formData.get("kdkmp_id"));
        const unit = units.find((candidate) => candidate.id === unitId);
        if (
          !tanggal ||
          !PEMASUKAN_LAINNYA_CATEGORIES.includes(kategori as PemasukanLainnyaCategory) ||
          !namaPemasukan ||
          !sumber ||
          !Number.isSafeInteger(nominal) ||
          nominal < 1 ||
          !PEMASUKAN_LAINNYA_PAYMENT_METHODS.includes(metode as PemasukanLainnyaPaymentMethod) ||
          !unit
        ) {
          setErrorMessage("Lengkapi tanggal, kategori, nama, sumber, nominal, metode pembayaran, dan unit dengan benar.");
          return;
        }

        const imageValue = formData.get("bukti_gambar");
        let receiptUrl: string | null = null;
        if (imageValue instanceof File && imageValue.name) {
          if (!getTransactionImageDetails(imageValue.type, imageValue.size)) {
            setErrorMessage(imageValue.size > MAX_TRANSACTION_IMAGE_BYTES
              ? "Ukuran bukti transaksi tidak boleh lebih dari 2 MB."
              : "Format bukti harus JPEG, PNG, atau WebP.");
            return;
          }
          if (!hasTransactionImageSignature(imageValue.type, new Uint8Array(await imageValue.arrayBuffer()))) {
            setErrorMessage("Isi file tidak sesuai dengan format gambar yang dipilih.");
            return;
          }
          receiptUrl = URL.createObjectURL(imageValue);
        }

        const entry: PemasukanLainnyaEntry = {
          id: `local-${crypto.randomUUID()}`,
          tanggal,
          kategori: kategori as PemasukanLainnyaCategory,
          nama_pemasukan: namaPemasukan,
          sumber,
          deskripsi: deskripsi || null,
          nominal,
          metode_pembayaran: metode as PemasukanLainnyaPaymentMethod,
          bukti_url: receiptUrl,
          created_at: new Date().toISOString(),
          kdkmp_id: unit.id,
          kdkmp_name: unit.name,
        };
        setEntries((current) => [entry, ...current]);
        setSelectedDate(tanggal);
        setSelectedCategory("");
        setSelectedMethod("");
        setSearch("");
        setFormKey((current) => current + 1);
        setNotice("Pemasukan ditambahkan sementara di browser; skema Supabase belum tersedia.");
        return;
      }

      const result = await createPemasukanLainnyaAction(formData);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setEntries((current) => [result.entry, ...current]);
      setSelectedDate(result.entry.tanggal);
      setSelectedCategory("");
      setSelectedMethod("");
      setSearch("");
      setFormKey((current) => current + 1);
      setNotice("Pemasukan berhasil disimpan.");
    } catch (error) {
      console.error("Failed to submit other income.", error);
      setErrorMessage(error instanceof Error ? error.message : "Pemasukan gagal disimpan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(entry: PemasukanLainnyaEntry) {
    if (!window.confirm(`Hapus Pemasukan "${entry.nama_pemasukan}"? Tindakan ini tidak dapat dibatalkan.`)) return;

    setErrorMessage("");
    setNotice("");
    setDeletingId(entry.id);
    try {
      if (fallbackMode || entry.id.startsWith("demo-") || entry.id.startsWith("local-")) {
        setEntries((current) => current.filter((item) => item.id !== entry.id));
        if (entry.bukti_url?.startsWith("blob:")) URL.revokeObjectURL(entry.bukti_url);
        setNotice("Pemasukan lokal dihapus.");
        return;
      }

      const formData = new FormData();
      formData.set("id", entry.id);
      const result = await deletePemasukanLainnyaAction(formData);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setNotice(result.warning ?? "Pemasukan berhasil dihapus.");
    } catch (error) {
      console.error("Failed to delete other income.", error);
      setErrorMessage(error instanceof Error ? error.message : "Pemasukan gagal dihapus.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">EBITDA Matrix</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Pemasukan Lainnya</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Catat pemasukan non-operasional (seperti hibah, bunga bank, sewa, dll.), unggah bukti transaksi, dan pantau riwayatnya.
          </p>
        </div>

        <div className="grid w-full gap-3 sm:grid-cols-2 xl:max-w-5xl xl:grid-cols-[minmax(145px,1fr)_minmax(170px,1fr)_minmax(150px,1fr)_auto_auto] xl:items-end">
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
            Filter Kategori
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value as PemasukanLainnyaCategory | "")}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
            >
              <option value="">Semua Kategori</option>
              {PEMASUKAN_LAINNYA_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Filter Metode Pembayaran
            <select
              value={selectedMethod}
              onChange={(event) => setSelectedMethod(event.target.value as PemasukanLainnyaPaymentMethod | "")}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
            >
              <option value="">Semua Metode</option>
              {PEMASUKAN_LAINNYA_PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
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
            aria-controls="pemasukan-lainnya-form"
            onClick={() => setFormOpen((open) => !open)}
            className="rounded-xl bg-emerald-800 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900"
          >
            {formOpen ? "Tutup Form Input" : "Tambah Pemasukan"}
          </button>
        </div>
      </div>

      {fallbackMode ? (
        <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Mode contoh aktif: migration Supabase belum tersedia. Perubahan hanya tersimpan sementara di browser.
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
        <p className="text-sm font-semibold text-emerald-900">Total Pemasukan Lainnya</p>
        <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-slate-900">
          {rupiahFormatter.format(total)}
        </p>
        <p className="mt-1 text-xs text-slate-500">{filteredEntries.length} transaksi sesuai filter</p>
      </section>

      {formOpen ? (
        <section id="pemasukan-lainnya-form" className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">Input Pemasukan Lainnya</h2>
            <p className="mt-1 text-sm text-slate-500">Catat penerimaan non-operasional beserta rincian dan bukti transaksinya.</p>
          </div>
          {units.length === 0 ? (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Akun ini belum memiliki KDKMP yang dapat dikelola.
            </p>
          ) : (
            <PemasukanLainnyaForm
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
        <PemasukanLainnyaTable
          entries={filteredEntries}
          total={total}
          search={search}
          onSearchChange={setSearch}
          onDelete={handleDelete}
          deletingId={deletingId}
        />
        {deletingId ? <p className="sr-only" role="status">Menghapus transaksi…</p> : null}
      </div>
    </div>
  );
}
