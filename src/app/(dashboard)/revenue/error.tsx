"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function RevenueError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Revenue & HPP route failed.", { digest: error.digest });
  }, [error]);

  return (
    <section role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
      <p className="text-sm font-semibold text-amber-900">Keuangan</p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">Data Revenue &amp; HPP belum dapat dimuat</h1>
      <p className="mt-2 text-sm leading-6 text-slate-700">
        Pastikan SQL <code>docs/ACTUAL_REVENUE_HPP_SUPABASE.sql</code> sudah diterapkan pada project Supabase yang
        digunakan aplikasi. Jika SQL sudah diterapkan, periksa log server menggunakan kode referensi di bawah.
      </p>
      {error.digest ? <p className="mt-2 font-mono text-xs text-slate-600">Kode referensi: {error.digest}</p> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
          onClick={() => retry()}
        >
          Coba lagi
        </button>
        <Link
          href="/"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Kembali ke dashboard
        </Link>
      </div>
    </section>
  );
}
