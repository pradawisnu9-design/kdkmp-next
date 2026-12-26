-- Stock opname entries.
-- Review and execute manually in the intended Supabase project.
-- Access is restricted to service_role until tenant-scoped RLS policies are defined.

CREATE TABLE IF NOT EXISTS public.stock_opname_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tanggal date NOT NULL,
  kode_barang text NOT NULL,
  nama_barang text NOT NULL,
  kategori text NOT NULL,
  satuan text NOT NULL,
  barang_masuk integer NOT NULL DEFAULT 0 CHECK (barang_masuk >= 0),
  stok_sistem_awal integer NOT NULL DEFAULT 0 CHECK (stok_sistem_awal >= 0),
  stok_display_awal integer NOT NULL DEFAULT 0 CHECK (stok_display_awal >= 0),
  total_terjual integer NOT NULL DEFAULT 0 CHECK (total_terjual >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stock_opname_entries_tanggal_idx
  ON public.stock_opname_entries (tanggal DESC);

CREATE INDEX IF NOT EXISTS stock_opname_entries_kode_barang_idx
  ON public.stock_opname_entries (kode_barang);

ALTER TABLE public.stock_opname_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.stock_opname_entries FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.stock_opname_entries TO service_role;
