"use client";

import { useState, type FormEvent } from "react";
import {
  STOCK_CATEGORIES,
  STOCK_UNITS,
  getRemainingStock,
  type StockCategory,
  type StockOpnameEntry,
  type StockProduct,
  type StockUnit,
} from "@/lib/stock-opname";

type StockFormState = {
  tanggal: string;
  kode_barang: string;
  nama_barang: string;
  kategori: StockCategory | "";
  satuan: StockUnit | "";
  barang_masuk: string;
  stok_sistem_awal: string;
  stok_display_awal: string;
  total_terjual: string;
};

function createInitialForm(date: string, product?: StockProduct): StockFormState {
  return {
    tanggal: date,
    kode_barang: product?.kode_barang ?? "",
    nama_barang: product?.nama_barang ?? "",
    kategori: product?.kategori ?? "",
    satuan: product?.satuan ?? "",
    barang_masuk: "0",
    stok_sistem_awal: "0",
    stok_display_awal: "0",
    total_terjual: "0",
  };
}

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";

export function StockOpnameForm({
  initialDate,
  product,
  onSubmit,
}: {
  initialDate: string;
  product?: StockProduct;
  onSubmit: (entry: StockOpnameEntry) => void;
}) {
  const [form, setForm] = useState(() => createInitialForm(initialDate, product));
  const preview = getRemainingStock({
    stok_sistem_awal: Number(form.stok_sistem_awal) || 0,
    stok_display_awal: Number(form.stok_display_awal) || 0,
    total_terjual: Number(form.total_terjual) || 0,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({
      id: crypto.randomUUID(),
      tanggal: form.tanggal,
      kode_barang: form.kode_barang.trim().toUpperCase(),
      nama_barang: form.nama_barang.trim(),
      kategori: form.kategori as StockCategory,
      satuan: form.satuan as StockUnit,
      barang_masuk: Number(form.barang_masuk),
      stok_sistem_awal: Number(form.stok_sistem_awal),
      stok_display_awal: Number(form.stok_display_awal),
      total_terjual: Number(form.total_terjual),
      created_at: new Date().toISOString(),
    });
    setForm(createInitialForm(initialDate));
  }

  function handleReset() {
    setForm(createInitialForm(initialDate));
  }

  return (
    <form onSubmit={handleSubmit} onReset={handleReset}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm font-medium text-slate-700">
          Tanggal <span className="text-rose-600">*</span>
          <input
            className={inputClass}
            type="date"
            value={form.tanggal}
            onChange={(event) => setForm({ ...form, tanggal: event.target.value })}
            required
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Kode Barang <span className="text-rose-600">*</span>
          <input
            className={inputClass}
            type="text"
            value={form.kode_barang}
            onChange={(event) => setForm({ ...form, kode_barang: event.target.value })}
            placeholder="KDK-001"
            maxLength={50}
            required
          />
        </label>
        <label className="text-sm font-medium text-slate-700 lg:col-span-2">
          Nama Barang <span className="text-rose-600">*</span>
          <input
            className={inputClass}
            type="text"
            value={form.nama_barang}
            onChange={(event) => setForm({ ...form, nama_barang: event.target.value })}
            placeholder="Beras SPHP 5kg"
            maxLength={150}
            required
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Kategori <span className="text-rose-600">*</span>
          <select
            className={inputClass}
            value={form.kategori}
            onChange={(event) => setForm({ ...form, kategori: event.target.value as StockCategory | "" })}
            required
          >
            <option value="" disabled>Pilih kategori</option>
            {STOCK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Satuan <span className="text-rose-600">*</span>
          <select
            className={inputClass}
            value={form.satuan}
            onChange={(event) => setForm({ ...form, satuan: event.target.value as StockUnit | "" })}
            required
          >
            <option value="" disabled>Pilih satuan</option>
            {STOCK_UNITS.map((unit) => <option key={unit}>{unit}</option>)}
          </select>
        </label>
        {([
          ["barang_masuk", "Barang Masuk"],
          ["stok_sistem_awal", "Stok Sistem Awal"],
          ["stok_display_awal", "Stok Display Awal"],
          ["total_terjual", "Total Terjual"],
        ] as const).map(([name, label]) => (
          <label key={name} className="text-sm font-medium text-slate-700">
            {label}
            <input
              className={inputClass}
              type="number"
              min="0"
              step="1"
              value={form[name]}
              onChange={(event) => setForm({ ...form, [name]: event.target.value })}
              required
            />
          </label>
        ))}
      </div>

      <section className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4" aria-live="polite">
        <h3 className="text-sm font-semibold text-emerald-950">Live Preview Kalkulasi Otomatis</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-white px-4 py-3">
            <p className="text-xs text-slate-500">Estimasi Sisa Stok Sistem</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">{preview.system}</p>
          </div>
          <div className="rounded-lg bg-white px-4 py-3">
            <p className="text-xs text-slate-500">Estimasi Sisa Stok Display</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">{preview.display}</p>
          </div>
        </div>
      </section>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="reset"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Kosongkan Form
        </button>
        <button
          type="submit"
          className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900"
        >
          Simpan ke Tabel
        </button>
      </div>
    </form>
  );
}
