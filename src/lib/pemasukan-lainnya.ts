export const PEMASUKAN_LAINNYA_CATEGORIES = [
  "Hibah / Bantuan",
  "Bunga Bank / Jasa Giro",
  "Sewa Aset",
  "Penjualan Aset Bekas",
  "Donasi / Sumbangan",
  "Lainnya",
] as const;

export const PEMASUKAN_LAINNYA_PAYMENT_METHODS = [
  "Tunai",
  "Transfer Bank",
  "QRIS",
  "E-Wallet",
  "Lainnya",
] as const;

export const PEMASUKAN_LAINNYA_BUCKET = "bukti-pemasukan";

export type PemasukanLainnyaCategory = (typeof PEMASUKAN_LAINNYA_CATEGORIES)[number];
export type PemasukanLainnyaPaymentMethod = (typeof PEMASUKAN_LAINNYA_PAYMENT_METHODS)[number];

export type PemasukanLainnyaEntry = {
  id: string;
  tanggal: string;
  kategori: string;
  nama_pemasukan: string;
  sumber: string;
  deskripsi: string | null;
  nominal: number;
  metode_pembayaran: string;
  bukti_url: string | null;
  created_at: string;
  kdkmp_id: number;
  kdkmp_name: string;
};

export type PemasukanLainnyaActionResult =
  | { ok: true; entry: PemasukanLainnyaEntry }
  | { ok: false; error: string };

export type DeletePemasukanLainnyaActionResult =
  | { ok: true; warning?: string }
  | { ok: false; error: string };

export function createSamplePemasukanLainnyaEntries(
  date: string,
  kdkmp: { id: number; name: string },
): PemasukanLainnyaEntry[] {
  return [
    {
      id: "demo-pemasukan-lainnya-1",
      tanggal: date,
      kategori: "Bunga Bank / Jasa Giro",
      nama_pemasukan: "Jasa Giro Desember",
      sumber: "Bank Mandiri",
      deskripsi: "Penerimaan jasa giro rekening koperasi.",
      nominal: 42500,
      metode_pembayaran: "Transfer Bank",
      bukti_url: null,
      created_at: `${date}T00:00:00.000Z`,
      kdkmp_id: kdkmp.id,
      kdkmp_name: kdkmp.name,
    },
    {
      id: "demo-pemasukan-lainnya-2",
      tanggal: date,
      kategori: "Hibah / Bantuan",
      nama_pemasukan: "Bantuan Operasional Desa",
      sumber: "Pemerintah Desa",
      deskripsi: "Contoh transaksi pemasukan non-operasional.",
      nominal: 1500000,
      metode_pembayaran: "Tunai",
      bukti_url: null,
      created_at: `${date}T01:00:00.000Z`,
      kdkmp_id: kdkmp.id,
      kdkmp_name: kdkmp.name,
    },
  ];
}
