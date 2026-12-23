import type { ArchiveDocument } from "@/lib/db.types";

export type ArchiveSearchParams = {
  q?: string | string[];
  date_from?: string | string[];
  date_to?: string | string[];
};

export type ArchiveListFilters = {
  query: string;
  dateFrom: string;
  dateTo: string;
  error: string | null;
};

function firstSearchParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function parseArchiveListFilters(params: ArchiveSearchParams): ArchiveListFilters {
  const query = firstSearchParam(params.q);
  let dateFrom = firstSearchParam(params.date_from);
  let dateTo = firstSearchParam(params.date_to);
  let error: string | null = null;

  if (dateFrom && !isCalendarDate(dateFrom)) {
    dateFrom = "";
    error = "Tanggal awal filter tidak valid.";
  }
  if (dateTo && !isCalendarDate(dateTo)) {
    dateTo = "";
    error = "Tanggal akhir filter tidak valid.";
  }
  if (dateFrom && dateTo && dateFrom > dateTo) {
    dateFrom = "";
    dateTo = "";
    error = "Tanggal awal tidak boleh melewati tanggal akhir.";
  }

  return { query, dateFrom, dateTo, error };
}

export function filterArchiveDocuments(
  documents: ArchiveDocument[],
  filters: Pick<ArchiveListFilters, "query" | "dateFrom" | "dateTo">,
): ArchiveDocument[] {
  const query = filters.query.toLocaleLowerCase("id-ID");

  return documents.filter((document) => {
    if (
      query
      && !`${document.title} ${document.document_number ?? ""} ${document.category} ${document.description ?? ""}`
        .toLocaleLowerCase("id-ID")
        .includes(query)
    ) return false;

    const documentDate = document.document_date;
    if ((filters.dateFrom || filters.dateTo) && !documentDate) return false;
    if (filters.dateFrom && documentDate && documentDate < filters.dateFrom) return false;
    if (filters.dateTo && documentDate && documentDate > filters.dateTo) return false;
    return true;
  });
}
