export const STOCK_CATEGORIES = [
  "Sembako",
  "Gas & Energi",
  "Kebutuhan Pokok",
  "Lainnya",
] as const;

export const STOCK_UNITS = ["Pcs", "Kg", "Liter", "Tabung", "Sak", "Box"] as const;

export type StockCategory = (typeof STOCK_CATEGORIES)[number];
export type StockUnit = (typeof STOCK_UNITS)[number];
export type StockOpnameEditableField =
  | "stok_sistem_awal"
  | "stok_display_awal"
  | "total_terjual";

export type StockOpnameEntry = {
  id: string;
  tanggal: string;
  kode_barang: string;
  nama_barang: string;
  kategori: StockCategory;
  satuan: StockUnit;
  barang_masuk: number;
  stok_sistem_awal: number;
  stok_display_awal: number;
  total_terjual: number;
  created_at: string;
};

export type StockProduct = Pick<
  StockOpnameEntry,
  "kode_barang" | "nama_barang" | "kategori" | "satuan"
>;

export function getRemainingStock(entry: Pick<
  StockOpnameEntry,
  "stok_sistem_awal" | "stok_display_awal" | "total_terjual"
>) {
  return {
    system: entry.stok_sistem_awal - entry.total_terjual,
    display: entry.stok_display_awal - entry.total_terjual,
  };
}

export function createSampleStockEntries(date: string): StockOpnameEntry[] {
  const samples: Array<StockProduct & {
    barang_masuk: number;
    stok_sistem_awal: number;
    stok_display_awal: number;
    total_terjual: number;
  }> = [
    {
      kode_barang: "KDK-001",
      nama_barang: "Beras SPHP 5 Kg",
      kategori: "Sembako",
      satuan: "Sak",
      barang_masuk: 12,
      stok_sistem_awal: 34,
      stok_display_awal: 34,
      total_terjual: 5,
    },
    {
      kode_barang: "KDK-002",
      nama_barang: "LPG 3 Kg",
      kategori: "Gas & Energi",
      satuan: "Tabung",
      barang_masuk: 20,
      stok_sistem_awal: 40,
      stok_display_awal: 38,
      total_terjual: 8,
    },
    {
      kode_barang: "KDK-003",
      nama_barang: "Raja Gula 1 Kg",
      kategori: "Kebutuhan Pokok",
      satuan: "Kg",
      barang_masuk: 10,
      stok_sistem_awal: 26,
      stok_display_awal: 26,
      total_terjual: 4,
    },
    {
      kode_barang: "KDK-004",
      nama_barang: "Minyakita 1 L",
      kategori: "Kebutuhan Pokok",
      satuan: "Liter",
      barang_masuk: 15,
      stok_sistem_awal: 30,
      stok_display_awal: 28,
      total_terjual: 7,
    },
    {
      kode_barang: "KDK-005",
      nama_barang: "Telur Ayam",
      kategori: "Lainnya",
      satuan: "Kg",
      barang_masuk: 8,
      stok_sistem_awal: 18,
      stok_display_awal: 18,
      total_terjual: 3,
    },
    {
      kode_barang: "KDK-006",
      nama_barang: "Tepung Terigu 1 Kg",
      kategori: "Sembako",
      satuan: "Kg",
      barang_masuk: 6,
      stok_sistem_awal: 14,
      stok_display_awal: 13,
      total_terjual: 2,
    },
  ];

  return samples.map((sample, index) => ({
    ...sample,
    id: `sample-${index + 1}`,
    tanggal: date,
    created_at: `${date}T00:00:00.000Z`,
  }));
}
