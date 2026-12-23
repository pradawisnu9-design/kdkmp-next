import assert from "node:assert/strict";
import test from "node:test";
import type { ArchiveDocument } from "./db.types.ts";
import { filterArchiveDocuments, parseArchiveListFilters } from "./archive-filters.ts";

function document(id: number, documentDate: string | null): ArchiveDocument {
  return {
    id,
    organization_id: 1,
    kdkmp_id: 1,
    created_by: 1,
    document_type: "incoming",
    document_number: `N-${id}`,
    title: `Surat ${id}`,
    description: null,
    category: "Undangan",
    file_path: `${id}.docx`,
    document_date: documentDate,
    status: "aktif",
    created_at: null,
    updated_at: null,
  };
}

test("archive date filters include both endpoints and exclude undated documents", () => {
  const documents = [
    document(1, "2026-05-31"),
    document(2, "2026-06-01"),
    document(3, "2026-06-30"),
    document(4, "2026-07-01"),
    document(5, null),
  ];

  const filters = parseArchiveListFilters({ date_from: "2026-06-01", date_to: "2026-06-30" });
  assert.deepEqual(
    filterArchiveDocuments(documents, filters).map(({ id }) => id),
    [2, 3],
  );
});

test("archive search is case-insensitive and accepts repeated query parameters", () => {
  const filters = parseArchiveListFilters({ q: ["SURAT", "ignored"] });
  assert.deepEqual(
    filterArchiveDocuments([document(1, "2026-06-01"), document(2, "2026-06-02")], filters).map(({ id }) => id),
    [1, 2],
  );
});

test("invalid and reversed archive date ranges are reported and not applied", () => {
  const invalidDate = parseArchiveListFilters({ date_from: "2026-02-30" });
  assert.equal(invalidDate.dateFrom, "");
  assert.match(invalidDate.error ?? "", /tidak valid/);

  const reversedRange = parseArchiveListFilters({ date_from: "2026-07-01", date_to: "2026-06-01" });
  assert.equal(reversedRange.dateFrom, "");
  assert.equal(reversedRange.dateTo, "");
  assert.match(reversedRange.error ?? "", /tidak boleh melewati/);
});
