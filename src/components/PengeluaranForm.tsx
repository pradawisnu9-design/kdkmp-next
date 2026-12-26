"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import type { Kdkmp } from "@/lib/db.types";
import {
  getTransactionImageDetails,
  hasTransactionImageSignature,
  MAX_TRANSACTION_IMAGE_BYTES,
} from "@/lib/transaction-image";
import {
  PENGELUARAN_SOURCES,
  type PengeluaranSource,
} from "@/lib/pengeluaran";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";
const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function PengeluaranForm({
  initialDate,
  units,
  isSubmitting,
  onSubmit,
}: {
  initialDate: string;
  units: Kdkmp[];
  isSubmitting: boolean;
  onSubmit: (formData: FormData) => void;
}) {
  const [nominal, setNominal] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  async function handleImageChange(file: File | undefined, input: HTMLInputElement) {
    setImageError("");
    setImagePreview(null);
    if (!file) return;

    if (file.size > MAX_TRANSACTION_IMAGE_BYTES) {
      input.value = "";
      setImageError("Ukuran gambar tidak boleh lebih dari 2 MB.");
      return;
    }
    const details = getTransactionImageDetails(file.type, file.size);
    if (!details) {
      input.value = "";
      setImageError("Format gambar harus JPEG, PNG, atau WebP.");
      return;
    }
    if (!hasTransactionImageSignature(file.type, new Uint8Array(await file.arrayBuffer()))) {
      input.value = "";
      setImageError("Isi file tidak sesuai dengan format gambar yang dipilih.");
      return;
    }
    setImagePreview(URL.createObjectURL(file));
  }

  function handleReset() {
    setNominal("");
    setImageError("");
    setImagePreview(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }

  return (
    <form onSubmit={handleSubmit} onReset={handleReset} encType="multipart/form-data" className="grid gap-4 md:grid-cols-2">
      <label className="text-sm font-medium text-slate-700">
        Tanggal <span className="text-rose-600">*</span>
        <input className={inputClass} name="tanggal" type="date" defaultValue={initialDate} required />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Unit KDKMP <span className="text-rose-600">*</span>
        <select className={inputClass} name="kdkmp_id" defaultValue={units[0]?.id ?? ""} required>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>{unit.name} · {unit.village ?? "Wilayah"}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-slate-700">
        Nominal <span className="text-rose-600">*</span>
        <span className="mt-1.5 flex overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/10">
          <span className="grid place-items-center border-r border-slate-100 px-3 text-sm font-semibold text-slate-500">Rp</span>
          <input
            className="min-w-0 flex-1 px-3 py-2.5 text-right font-mono text-sm tabular-nums text-slate-800 outline-none"
            name="nominal"
            type="number"
            min="1"
            step="1"
            value={nominal}
            onChange={(event) => setNominal(event.target.value)}
            placeholder="0"
            required
          />
        </span>
        <span className="mt-1.5 block min-h-4 text-xs font-normal text-slate-500" aria-live="polite">
          {nominal ? `Preview: ${rupiahFormatter.format(Number(nominal) || 0)}` : "Masukkan nominal dalam Rupiah."}
        </span>
      </label>
      <label className="text-sm font-medium text-slate-700">
        Sumber <span className="text-rose-600">*</span>
        <select className={inputClass} name="sumber" defaultValue="" required>
          <option value="" disabled>Pilih sumber Pengeluaran</option>
          {PENGELUARAN_SOURCES.map((source: PengeluaranSource) => <option key={source}>{source}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium text-slate-700 md:col-span-2">
        Keterangan <span className="text-rose-600">*</span>
        <textarea
          className={inputClass}
          name="keterangan"
          rows={3}
          maxLength={5000}
          placeholder="Contoh: Pembelian bensin operasional / plastik kemasan..."
          required
        />
      </label>
      <div className="md:col-span-2">
        <label className="block text-sm font-medium text-slate-700" htmlFor="bukti-gambar">
          Bukti Gambar <span className="font-normal text-slate-500">(opsional)</span>
        </label>
        <input
          id="bukti-gambar"
          className={inputClass}
          name="bukti_gambar"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          ref={imageInput}
          onChange={(event) => void handleImageChange(event.currentTarget.files?.[0], event.currentTarget)}
        />
        <p className="mt-1 text-xs text-slate-500">JPEG, PNG, atau WebP. Ukuran maksimal 2 MB.</p>
        {imageError ? <p role="alert" className="mt-1 text-sm font-medium text-rose-700">{imageError}</p> : null}
        {imagePreview ? (
          <div className="mt-3 flex items-start gap-3">
            <Image
              src={imagePreview}
              alt="Preview bukti Pengeluaran"
              width={96}
              height={96}
              unoptimized
              className="size-24 rounded-xl border border-slate-200 object-cover"
            />
            <button
              type="button"
              onClick={() => {
                if (imageInput.current) imageInput.current.value = "";
                setImagePreview(null);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hapus Gambar
            </button>
          </div>
        ) : null}
      </div>
      <div className="flex flex-col-reverse gap-2 md:col-span-2 sm:flex-row sm:justify-end">
        <button
          type="reset"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Kosongkan Form
        </button>
        <button
          type="submit"
          disabled={isSubmitting || units.length === 0}
          className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "Menyimpan..." : "Simpan Pengeluaran"}
        </button>
      </div>
    </form>
  );
}
