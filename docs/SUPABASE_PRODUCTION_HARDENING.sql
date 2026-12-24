-- KDKMP Next.js production hardening for Supabase.
-- Review and execute manually. This file does not create, migrate, truncate, or delete application data.

BEGIN;

-- Allow PostgREST roles to use public schema.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- The application reads and writes Laravel tables using SUPABASE_SERVICE_ROLE_KEY.
-- Restoring table privileges is required for each existing application table.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'organizations',
    'kdkmps',
    'users',
    'kdkmp_memberships',
    'tasks',
    'links',
    'incoming_messages',
    'whatsapp_sender_mappings',
    'audit_logs',
    'kdkmp_daily_financials'
  ]
  LOOP
    IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO service_role', table_name);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);

      -- No browser/PostgREST role should access application data directly.
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM anon, authenticated', table_name);
    END IF;
  END LOOP;
END $$;

-- Grant only sequence usage to the server role for tables that insert generated IDs.
DO $$
DECLARE
  sequence_name text;
BEGIN
  FOR sequence_name IN
    SELECT sequencename
    FROM pg_catalog.pg_sequences
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format(
      'GRANT USAGE, SELECT ON SEQUENCE public.%I TO service_role',
      sequence_name
    );
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON SEQUENCE public.%I FROM anon, authenticated',
      sequence_name
    );
  END LOOP;
END $$;

COMMIT;

-- Authentication compatibility audit:
-- 1) Auth users missing from public.users (must be provisioned).
-- 2) active application users missing from Supabase Auth (must be invited or created).
SELECT
  au.id AS auth_user_id,
  au.email,
  au.email_confirmed_at
FROM auth.users au
LEFT JOIN public.users pu ON lower(pu.email) = lower(au.email)
WHERE pu.id IS NULL;

SELECT
  pu.id,
  pu.email,
  pu.role,
  pu.is_active,
  pu.organization_id,
  pu.kdkmp_id
FROM public.users pu
LEFT JOIN auth.users au ON lower(au.email) = lower(pu.email)
WHERE pu.is_active = true
  AND pu.role IN ('super_admin', 'area_admin', 'manager')
  AND au.id IS NULL;

-- RLS and privilege audit after execution.
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'organizations',
    'kdkmps',
    'users',
    'kdkmp_memberships',
    'tasks',
    'links',
    'incoming_messages',
    'whatsapp_sender_mappings',
    'audit_logs',
    'kdkmp_daily_financials'
  )
ORDER BY c.relname;

SELECT
  grantee,
  table_name,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN (
    'organizations',
    'kdkmps',
    'users',
    'kdkmp_memberships',
    'tasks',
    'links',
    'incoming_messages',
    'whatsapp_sender_mappings',
    'audit_logs',
    'kdkmp_daily_financials'
  )
ORDER BY table_name, grantee, privilege_type;
