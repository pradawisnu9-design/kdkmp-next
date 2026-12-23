import Link from "next/link";
import type { ArchiveDocument } from "@/lib/db.types";
import { isSafeDocumentLink, DOCUMENT_STORAGE_BUCKET } from "@/lib/document-upload";
import { requireAppContext } from "@/lib/auth/session";
import { getAccessibleKdkmps, getArchiveDocuments } from "@/lib/auth/queries";
import {
  filterArchiveDocuments,
  parseArchiveListFilters,
  type ArchiveSearchParams,
} from "@/lib/archive-filters";

export async function ArchiveDocumentList({
  documentType,
  searchParams,
}: {
  documentType: "incoming" | "outgoing";
  searchParams: Promise<ArchiveSearchParams>;
}) {
  const context = await requireAppContext();
  const [documents, units, params] = await Promise.all([
    getArchiveDocuments(context, documentType),
    getAccessibleKdkmps(context),
    searchParams,
  ]);
  const filters = parseArchiveListFilters(params);
  const visibleDocuments = filterArchiveDocuments(documents, filters);
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]));
  const isIncoming = documentType === "incoming";

  const documentLinks = await Promise.all(visibleDocuments.map(async (document) => [
    document.id,
    await getDocumentLinks(context.supabase, document),
  ] as const));
  const linksById = new Map(documentLinks);

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-emerald-800">E-Arsip Digital</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">{isIncoming ? "Surat Masuk" : "Surat Keluar"}</h1>
          <p className="mt-2 text-sm text-slate-500">
            Arsip surat {isIncoming ? "yang diterima" : "yang diterbitkan"} untuk unit dalam kewenangan Anda.
          </p>
        </div>
        <Link
          href={`/archive/new?type=${documentType}`}
          className="rounded-xl bg-emerald-800 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-900"
        >
          Tambah dokumen
        </Link>
      </div>

      <form method="get" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <input
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
          name="q"
          maxLength={200}
          placeholder="Cari nama, nomor, kategori, atau keterangan"
          defaultValue={filters.query}
        />
        <label className="text-xs font-medium text-slate-600">
          Tanggal dari
          <input
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
            name="date_from"
            type="date"
            defaultValue={filters.dateFrom}
          />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Tanggal sampai
          <input
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
            name="date_to"
            type="date"
            defaultValue={filters.dateTo}
          />
        </label>
        <div className="flex items-end gap-2">
          <button className="flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">Terapkan</button>
          <Link
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={isIncoming ? "/archive/incoming" : "/archive/outgoing"}
          >
            Reset
          </Link>
        </div>
      </form>

      {filters.error ? <p role="alert" className="mt-3 text-sm text-red-700">{filters.error}</p> : null}

      <section className="mt-5 space-y-3">
        {visibleDocuments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {documents.length === 0
              ? `Belum ada arsip ${isIncoming ? "surat masuk" : "surat keluar"}.`
              : "Tidak ada dokumen yang cocok dengan pencarian atau rentang tanggal."}
          </div>
        ) : visibleDocuments.map((document) => {
          const documentLinks = linksById.get(document.id);
          return (
            <article key={document.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{document.title}</h2>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isIncoming ? "bg-sky-100 text-sky-800" : "bg-violet-100 text-violet-800"}`}>
                      {isIncoming ? "Masuk" : "Keluar"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    {document.category}
                    {document.document_number ? ` · No. ${document.document_number}` : ""}
                    {document.document_date ? ` · ${document.document_date}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{unitNames.get(document.kdkmp_id) ?? "Unit KDKMP"}</p>
                  {document.description ? (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{document.description}</p>
                  ) : null}
                </div>
                {documentLinks ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <a
                      className="rounded-lg border border-emerald-800 px-3 py-2 text-center text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
                      href={documentLinks.viewHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {documentLinks.isExternal ? "Buka tautan" : "Lihat"}
                    </a>
                    {documentLinks.downloadHref ? (
                      <a
                        className="rounded-lg bg-emerald-800 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-900"
                        href={documentLinks.downloadHref}
                      >
                        Unduh
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

async function getDocumentLinks(
  supabase: ReturnType<typeof import("@/lib/supabase/admin").createSupabaseAdminClient>,
  document: ArchiveDocument,
): Promise<{ viewHref: string; downloadHref: string | null; isExternal: boolean }> {
  if (isSafeDocumentLink(document.file_path)) {
    return { viewHref: document.file_path, downloadHref: null, isExternal: true };
  }

  const storage = supabase.storage.from(DOCUMENT_STORAGE_BUCKET);
  const [viewResult, downloadResult] = await Promise.all([
    storage.createSignedUrl(document.file_path, 10 * 60),
    storage.createSignedUrl(document.file_path, 10 * 60, { download: getDownloadFileName(document) }),
  ]);
  if (viewResult.error || downloadResult.error) {
    throw new Error("Tautan dokumen tidak dapat dibuat.");
  }
  return {
    viewHref: viewResult.data.signedUrl,
    downloadHref: downloadResult.data.signedUrl,
    isExternal: false,
  };
}

function getDownloadFileName(document: ArchiveDocument): string {
  const lastSegment = document.file_path.split("/").pop() ?? "";
  const extension = lastSegment.includes(".") ? lastSegment.split(".").pop() : "";
  const safeTitle = document.title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .trim()
    .replace(/[. ]+$/, "") || "dokumen";
  return extension ? `${safeTitle}.${extension}` : safeTitle;
}
