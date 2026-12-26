import assert from "node:assert/strict";
import test from "node:test";
import { getRemainingStock } from "./stock-opname.ts";

test("remaining stock excludes incoming goods from both calculations", () => {
  const entry = {
    stok_sistem_awal: 15,
    stok_display_awal: 12,
    total_terjual: 5,
    barang_masuk: 100,
  };

  assert.deepEqual(getRemainingStock(entry), { system: 10, display: 7 });
});
