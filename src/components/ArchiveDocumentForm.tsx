"use client";

import { useState } from "react";
import { createArchiveDocumentAction } from "@/app/actions/archive";
import type { Kdkmp } from "@/lib/db.types";

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";
const fileTypes = ".xls,.xlsx,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.gif,.webp,.bmp";

export function ArchiveDocumentForm({
  units,
  role,
  defaultType,
}: {
  units: Kdkmp[];
  role: string;
  defaultType: "incoming" | "outgoing";
}) {
  const [attachmentType, setAttachmentType] = useState<"file" | "link">("file");

  return (
    <form action={createArchiveDocumentAction} encType="multipart/form-data" className="grid gap-4 md:grid-cols-2">
      {role !== "manager" ? (
        <label className="text-sm font-medium text-slate-700">
          Unit KDKMP
          <select className={inputClass} name="kdkmp_id" defaultValue={units[0]?.id ?? ""} required>
            {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.village ?? "Wilayah"}</option>)}
          </select>
        </label>
      ) : null}
      <label className="text-sm font-medium text-slate-700">
        Jenis surat
        <select className={inputClass} name="document_type" defaultValue={defaultType} required>
          <option value="incoming">Surat Masuk</option>
          <option value="outgoing">Surat Keluar</option>
        </select>
      </label>
      <label className="text-sm font-medium text-slate-700">
        Kategori surat
        <input className={inputClass} name="category" placeholder="Contoh: Undangan, Keputusan" maxLength={80} required />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Tanggal surat
        <input className={inputClass} name="document_date" type="date" required />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Nomor surat (opsional)
        <input className={inputClass} name="document_number" maxLength={150} />
      </label>
      <label className="text-sm font-medium text-slate-700 md:col-span-2">
        Nama surat
        <input className={inputClass} name="title" minLength={3} maxLength={255} required />
      </label>
      <label className="text-sm font-medium text-slate-700 md:col-span-2">
        Keterangan surat
        <textarea className={inputClass} name="description" rows={3} maxLength={5000} />
      </label>
      <fieldset className="md:col-span-2">
        <legend className="text-sm font-medium text-slate-700">Dokumen</legend>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            aria-pressed={attachmentType === "file"}
            onClick={() => setAttachmentType("file")}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${attachmentType === "file" ? "bg-emerald-800 text-white" : "border border-slate-200 text-slate-700"}`}
          >
            Unggah file
          </button>
          <button
            type="button"
            aria-pressed={attachmentType === "link"}
            onClick={() => setAttachmentType("link")}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${attachmentType === "link" ? "bg-emerald-800 text-white" : "border border-slate-200 text-slate-700"}`}
          >
            Tautan
          </button>
        </div>
        <input type="hidden" name="attachment_type" value={attachmentType} />
        {attachmentType === "file" ? (
          <div className="mt-3">
            <input className={inputClass} name="document_file" type="file" accept={fileTypes} required />
            <p className="mt-1 text-xs text-slate-500">Excel, Word, PowerPoint, atau gambar. Maksimal 10 MB.</p>
          </div>
        ) : (
          <label className="mt-3 block text-sm font-medium text-slate-700">
            URL dokumen
            <input className={inputClass} name="document_link" type="url" placeholder="https://..." maxLength={2000} required />
            <span className="mt-1 block text-xs font-normal text-slate-500">Tautan harus diawali http:// atau https://.</span>
          </label>
        )}
      </fieldset>
      <button
        className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 md:col-span-2"
        disabled={units.length === 0}
      >
        Simpan ke arsip
      </button>
    </form>
  );
}
