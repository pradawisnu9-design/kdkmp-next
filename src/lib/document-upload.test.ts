import assert from "node:assert/strict";
import test from "node:test";
import {
  getAllowedDocumentFile,
  isSafeDocumentLink,
  MAX_DOCUMENT_BYTES,
} from "./document-upload.ts";

test("accepts listed office formats and common raster images", () => {
  assert.equal(getAllowedDocumentFile("report.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", 100)?.label, "Excel");
  assert.equal(getAllowedDocumentFile("letter.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 100)?.label, "Word");
  assert.equal(getAllowedDocumentFile("slides.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation", 100)?.label, "PowerPoint");
  assert.equal(getAllowedDocumentFile("scan.png", "image/png", 100)?.label, "Gambar");
});

test("rejects unsupported extensions, mismatched MIME types, empty files, and oversized files", () => {
  assert.equal(getAllowedDocumentFile("script.svg", "image/svg+xml", 100), null);
  assert.equal(getAllowedDocumentFile("report.xlsx", "text/plain", 100), null);
  assert.equal(getAllowedDocumentFile("empty.doc", "application/msword", 0), null);
  assert.equal(getAllowedDocumentFile("large.doc", "application/msword", MAX_DOCUMENT_BYTES + 1), null);
});

test("document links must use HTTP or HTTPS", () => {
  assert.equal(isSafeDocumentLink("https://example.com/doc"), true);
  assert.equal(isSafeDocumentLink("http://example.com/doc"), true);
  assert.equal(isSafeDocumentLink("javascript:alert(1)"), false);
  assert.equal(isSafeDocumentLink("not a url"), false);
});
