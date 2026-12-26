import assert from "node:assert/strict";
import test from "node:test";
import {
  getPengeluaranImageDetails,
  hasPengeluaranImageSignature,
  MAX_PENGELUARAN_IMAGE_BYTES,
} from "./pengeluaran.ts";

test("expense receipt validation accepts allowed image types up to two megabytes", () => {
  assert.deepEqual(getPengeluaranImageDetails("image/jpeg", MAX_PENGELUARAN_IMAGE_BYTES), { extension: "jpg" });
  assert.deepEqual(getPengeluaranImageDetails("image/png", 100), { extension: "png" });
  assert.deepEqual(getPengeluaranImageDetails("image/webp", 100), { extension: "webp" });
  assert.equal(getPengeluaranImageDetails("image/jpeg", MAX_PENGELUARAN_IMAGE_BYTES + 1), null);
  assert.equal(getPengeluaranImageDetails("image/svg+xml", 100), null);
});

test("expense receipt validation checks image signatures", () => {
  assert.equal(hasPengeluaranImageSignature("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff])), true);
  assert.equal(hasPengeluaranImageSignature("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
  assert.equal(hasPengeluaranImageSignature("image/webp", new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), true);
  assert.equal(hasPengeluaranImageSignature("image/png", new Uint8Array([1, 2, 3])), false);
});
