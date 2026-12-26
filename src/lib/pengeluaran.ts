export const PENGELUARAN_SOURCES = [
  "Kas Koperasi",
  "Transfer Bank",
  "Kas Kecil",
  "Lainnya",
] as const;

export const PENGELUARAN_BUCKET = "bukti-pengeluaran";
export {
  getTransactionImageDetails as getPengeluaranImageDetails,
  hasTransactionImageSignature as hasPengeluaranImageSignature,
  MAX_TRANSACTION_IMAGE_BYTES as MAX_PENGELUARAN_IMAGE_BYTES,
} from "./transaction-image.ts";

export type PengeluaranSource = (typeof PENGELUARAN_SOURCES)[number];

export type PengeluaranEntry = {
  id: string;
  tanggal: string;
  nominal: number;
  sumber: string;
  keterangan: string;
  bukti_url: string | null;
  created_at: string;
  kdkmp_id: number;
  kdkmp_name: string;
};

export type PengeluaranActionResult =
  | { ok: true; entry: PengeluaranEntry }
  | { ok: false; error: string };

export type DeletePengeluaranActionResult =
  | { ok: true; warning?: string }
  | { ok: false; error: string };

export function createSamplePengeluaranEntries(
  date: string,
  kdkmp: { id: number; name: string },
): PengeluaranEntry[] {
  return [
    {
      id: "demo-pengeluaran-1",
      tanggal: date,
      nominal: 185000,
      sumber: "Kas Kecil",
      keterangan: "Pembelian bensin operasional",
      bukti_url: null,
      created_at: `${date}T00:00:00.000Z`,
      kdkmp_id: kdkmp.id,
      kdkmp_name: kdkmp.name,
    },
    {
      id: "demo-pengeluaran-2",
      tanggal: date,
      nominal: 72000,
      sumber: "Kas Koperasi",
      keterangan: "Pembelian plastik kemasan",
      bukti_url: null,
      created_at: `${date}T01:00:00.000Z`,
      kdkmp_id: kdkmp.id,
      kdkmp_name: kdkmp.name,
    },
  ];
}
