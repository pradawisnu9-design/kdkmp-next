"use client";

import { useMemo, useState } from "react";
import { StockOpnameForm } from "@/components/StockOpnameForm";
import { StockOpnameTable } from "@/components/StockOpnameTable";
import {
  STOCK_CATEGORIES,
  createSampleStockEntries,
  type StockCategory,
  type StockOpnameEditableField,
  type StockOpnameEntry,
  type StockProduct,
} from "@/lib/stock-opname";

const tabs = ["Input Stock Opname", "Riwayat Opname", "Master Barang"] as const;
type StockTab = (typeof tabs)[number];

const tabClass = (active: boolean) =>
  `whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${
    active
      ? "border-emerald-700 text-emerald-800"
      : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
  }`;

export function StockOpnameClient({ initialDate }: { initialDate: string }) {
  const [entries, setEntries] = useState(() => createSampleStockEntries(initialDate));
  const [tab, setTab] = useState<StockTab>("Input Stock Opname");
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [category, setCategory] = useState<StockCategory | "">("");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const [formKey, setFormKey] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<StockProduct | undefined>();
  const [masterSearch, setMasterSearch] = useState("");

  const filteredEntries = useMemo(() => entries.filter((entry) => {
    const matchesDate = selectedDate === "all" || entry.tanggal === selectedDate;
    const matchesCategory = !category || entry.kategori === category;
    const normalizedSearch = search.trim().toLocaleLowerCase("id-ID");
    const matchesSearch =
      !normalizedSearch ||
      entry.kode_barang.toLocaleLowerCase("id-ID").includes(normalizedSearch) ||
      entry.nama_barang.toLocaleLowerCase("id-ID").includes(normalizedSearch);
    return matchesDate && matchesCategory && matchesSearch;
  }), [category, entries, search, selectedDate]);

  const products = useMemo(() => {
    const productMap = new Map<string, StockProduct>();
    for (const entry of entries) {
      const key = entry.kode_barang.toLocaleUpperCase("id-ID");
      if (!productMap.has(key)) {
        productMap.set(key, {
          kode_barang: entry.kode_barang,
          nama_barang: entry.nama_barang,
          kategori: entry.kategori,
          satuan: entry.satuan,
        });
      }
    }
    return [...productMap.values()].filter((product) => {
      const query = masterSearch.trim().toLocaleLowerCase("id-ID");
      return !query ||
        product.kode_barang.toLocaleLowerCase("id-ID").includes(query) ||
        product.nama_barang.toLocaleLowerCase("id-ID").includes(query);
    });
  }, [entries, masterSearch]);

  function resetFilters() {
    setSelectedDate("all");
    setCategory("");
    setSearch("");
  }

  function handleSave(entry: StockOpnameEntry) {
    setEntries((current) => [entry, ...current]);
    setSelectedDate(entry.tanggal);
    setCategory("");
    setSearch("");
    setTab("Input Stock Opname");
  }

  function handleEntryChange(id: string, field: StockOpnameEditableField, value: number) {
    setEntries((current) => current.map((entry) =>
      entry.id === id ? { ...entry, [field]: value } : entry,
    ));
  }

  function handleUseProduct(product: StockProduct) {
    setSelectedProduct(product);
    setFormKey((current) => current + 1);
    setFormOpen(true);
    setTab("Input Stock Opname");
  }

  return (
    <div>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">Operasional / Stok</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{tab}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Filter tanggal opname, catat barang masuk beserta stok, lalu pantau selisih stok sistem dan display pada tabel.
          </p>
        </div>

        {tab !== "Master Barang" ? (
          <div className="grid w-full gap-3 sm:grid-cols-2 xl:max-w-3xl xl:grid-cols-[minmax(150px,1fr)_minmax(160px,1fr)_auto_auto] xl:items-end">
            <label className="text-xs font-semibold text-slate-600">
              Filter Tanggal
              <input
                type="date"
                value={selectedDate === "all" ? "" : selectedDate}
                onChange={(event) => setSelectedDate(event.target.value || "all")}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Filter Kategori
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value as StockCategory | "")}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
              >
                <option value="">Semua Kategori</option>
                {STOCK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Semua Tanggal
            </button>
            {tab === "Input Stock Opname" ? (
              <button
                type="button"
                aria-expanded={formOpen}
                aria-controls="stock-opname-form"
                onClick={() => setFormOpen((open) => !open)}
                className="rounded-xl bg-emerald-800 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900"
              >
                {formOpen ? "Tutup Form Input" : "Buka Form Input"}
              </button>
            ) : null}
          </div>
        ) : (
          <label className="w-full xl:max-w-sm">
            <span className="text-xs font-semibold text-slate-600">Cari Master Barang</span>
            <input
              type="search"
              value={masterSearch}
              onChange={(event) => setMasterSearch(event.target.value)}
              placeholder="Cari kode atau nama barang..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
            />
          </label>
        )}
      </div>

      <nav aria-label="Navigasi Stock Opname" className="mt-6 overflow-x-auto border-b border-slate-200">
        <div className="flex min-w-max">
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              aria-current={tab === item ? "page" : undefined}
              onClick={() => setTab(item)}
              className={tabClass(tab === item)}
            >
              {item}
            </button>
          ))}
        </div>
      </nav>

      {tab === "Input Stock Opname" ? (
        <>
          {formOpen ? (
            <section id="stock-opname-form" className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-5">
                <h2 className="text-lg font-bold text-slate-900">Input Barang Masuk &amp; Stok</h2>
                <p className="mt-1 text-sm text-slate-500">Isi data stok untuk opname pada tanggal yang dipilih.</p>
              </div>
              <StockOpnameForm
                key={formKey}
                initialDate={initialDate}
                product={selectedProduct}
                onSubmit={handleSave}
              />
            </section>
          ) : null}
          <div className="mt-6">
            <StockOpnameTable
              entries={filteredEntries}
              search={search}
              onSearchChange={setSearch}
              activeDate={selectedDate === "all" ? null : selectedDate}
              onShowAllDates={resetFilters}
              onEntryChange={handleEntryChange}
            />
          </div>
        </>
      ) : tab === "Riwayat Opname" ? (
        <div className="mt-5">
          <StockOpnameTable
            entries={filteredEntries}
            search={search}
            onSearchChange={setSearch}
            activeDate={selectedDate === "all" ? null : selectedDate}
            onShowAllDates={resetFilters}
            onEntryChange={handleEntryChange}
            title="Riwayat Stock Opname"
          />
        </div>
      ) : (
        <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-lg font-bold text-slate-900">Master Barang</h2>
            <p className="mt-1 text-sm text-slate-500">Pilih barang untuk mengisi data barang secara otomatis.</p>
          </div>
          {products.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">Master barang tidak ditemukan.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Kode Barang</th>
                    <th className="px-5 py-3 font-semibold">Nama Barang</th>
                    <th className="px-5 py-3 font-semibold">Kategori</th>
                    <th className="px-5 py-3 font-semibold">Satuan</th>
                    <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => (
                    <tr key={product.kode_barang} className="text-slate-700">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold tabular-nums">{product.kode_barang}</td>
                      <td className="px-5 py-3.5 font-medium text-slate-900">{product.nama_barang}</td>
                      <td className="px-5 py-3.5">{product.kategori}</td>
                      <td className="px-5 py-3.5">{product.satuan}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleUseProduct(product)}
                          className="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          Gunakan
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
