-- E-Arsip Digital setup for the existing Laravel documents table.
-- Review and execute manually in the intended Supabase project.
-- This is additive: it preserves existing rows and does not drop tables or data.

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS document_type text,
  ADD COLUMN IF NOT EXISTS document_number text;

ALTER TABLE public.documents
  ALTER COLUMN file_path TYPE text
  USING file_path::text;

-- Existing document rows retain NULL document_type until they are classified.
-- The application does not guess whether historical records are incoming/outgoing.

-- Private storage: the app uploads and generates short-lived signed links server-side.
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'kdkmp-documents',
  'kdkmp-documents',
  false,
  10485760,
  ARRAY[
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/bmp'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- No anon/authenticated object policies are added. Browser access is through
-- a signed URL generated server-side after application tenant authorization.
