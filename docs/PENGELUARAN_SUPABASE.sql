-- Operational expense records and private receipt image storage.
-- Review and execute manually in the intended Supabase project.
-- bukti_url stores the private Storage object path; the application returns
-- short-lived signed URLs after checking the authenticated user's KDKMP access.

CREATE TABLE IF NOT EXISTS public.pengeluaran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id bigint NOT NULL REFERENCES public.organizations(id),
  kdkmp_id bigint NOT NULL REFERENCES public.kdkmps(id),
  created_by bigint NOT NULL REFERENCES public.users(id),
  tanggal date NOT NULL,
  nominal numeric(15, 0) NOT NULL CHECK (nominal > 0),
  sumber text NOT NULL,
  keterangan text NOT NULL,
  bukti_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pengeluaran_org_date_idx
  ON public.pengeluaran (organization_id, tanggal DESC);

CREATE INDEX IF NOT EXISTS pengeluaran_kdkmp_date_idx
  ON public.pengeluaran (kdkmp_id, tanggal DESC);

ALTER TABLE public.pengeluaran ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.pengeluaran FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pengeluaran TO service_role;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'bukti-pengeluaran',
  'bukti-pengeluaran',
  false,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- No anon/authenticated object policies are added. Uploads and signed URLs
-- are handled server-side after application tenant authorization.
