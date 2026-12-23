"use client";

import { useState } from "react";

export function CopyButton({ value }: { value: string }) {
  const [status, setStatus] = useState("");

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Tersalin");
    } catch {
      setStatus("Gagal menyalin");
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        onClick={copyUrl}
      >
        Salin URL
      </button>
      <span aria-live="polite" className="text-xs text-slate-500">{status}</span>
    </span>
  );
}
