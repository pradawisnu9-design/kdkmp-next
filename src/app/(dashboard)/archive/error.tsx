"use client";

import { useEffect } from "react";

export default function ArchiveError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("E-Arsip route failed.", { digest: error.digest });
  }, [error]);

  return (
    <section role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
      <p className="text-sm font-semibold text-amber-900">E-Arsip Digital</p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">Daftar arsip belum dapat dimuat</h1>
      <p className="mt-2 text-sm leading-6 text-slate-700">
        Pastikan SQL <code>docs/E_ARSIP_SUPABASE.sql</code> sudah diterapkan pada project Supabase yang digunakan aplikasi.
        SQL tersebut menambahkan kolom arsip dan menyiapkan bucket privat tanpa menghapus data.
      </p>
      <p className="mt-2 text-sm text-slate-700">
        Jika SQL sudah diterapkan, periksa log server menggunakan kode referensi di bawah.
      </p>
      {error.digest ? <p className="mt-2 font-mono text-xs text-slate-600">Kode referensi: {error.digest}</p> : null}
      <button
        className="mt-4 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
        onClick={() => retry()}
      >
        Coba lagi
      </button>
    </section>
  );
}
