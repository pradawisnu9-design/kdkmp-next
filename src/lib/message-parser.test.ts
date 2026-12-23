import assert from "node:assert/strict";
import test from "node:test";
import { classifyUrl, parseMessage } from "./message-parser.ts";

test("classifies Google Forms, Sheets, Drive, Docs, and ordinary websites", () => {
  assert.equal(classifyUrl("https://forms.gle/abc"), "google_forms");
  assert.equal(classifyUrl("https://docs.google.com/forms/d/e/abc"), "google_forms");
  assert.equal(classifyUrl("https://docs.google.com/spreadsheets/d/abc"), "google_sheets");
  assert.equal(classifyUrl("https://drive.google.com/file/d/abc"), "google_drive");
  assert.equal(classifyUrl("https://docs.google.com/document/d/abc"), "google_docs");
  assert.equal(classifyUrl("https://docs.google.com.evil.example/forms/abc"), "website");
});

test("extracts unique URLs, dates, instructions, and keeps human review enabled", () => {
  const parsed = parseMessage(
    "Mohon isi laporan sebelum 25/12/2026.\nBatas waktu besok.\nhttps://forms.gle/example https://docs.google.com/spreadsheets/d/example",
    new Date("2026-12-20T12:00:00.000Z"),
  );

  assert.equal(parsed.title_candidate, "Mohon isi laporan sebelum");
  assert.equal(parsed.urls.length, 2);
  assert.deepEqual(parsed.date_candidates, ["25/12/2026", "besok"]);
  assert.equal(parsed.deadline_candidates[0].normalized_date, "2026-12-25");
  assert.equal(parsed.deadline_candidates[1].normalized_date, "2026-12-21");
  assert.equal(parsed.google_forms_sheets.length, 2);
  assert.equal(parsed.requires_human_review, true);
  assert.ok(parsed.confidence_score > 0 && parsed.confidence_score <= 1);
});

test("recognizes Indonesian month names and rejects impossible dates", () => {
  const parsed = parseMessage(
    "Kumpulkan paling lambat 22 Desember 2026 dan cek tanggal 32/13/2026",
    new Date("2026-01-01T00:00:00.000Z"),
  );

  assert.deepEqual(parsed.date_candidates, ["22 Desember 2026", "32/13/2026"]);
  assert.equal(parsed.deadline_candidates[0].normalized_date, "2026-12-22");
  assert.equal(parsed.deadline_candidates[1].normalized_date, null);
  assert.equal(parsed.deadline_candidates[0].is_deadline, true);
});
