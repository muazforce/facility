-- HOD role and per-account HOD flag.
-- Run after install_hod_audit.sql (or the individual migrations it bundles).
-- Safe to rerun. One transaction: a failure rolls everything back.
--
-- Who can approve or reject staff changes after this migration:
--   * role super_admin
--   * role hod
--   * role staff with profiles.can_review = true (the "HOD" tick on the Users page)
-- Only these accounts see and open the HOD Review page. Its page_permissions rows
-- are no longer used by the app and are hidden from Settings.
BEGIN;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS can_review boolean NOT NULL DEFAULT false;

-- Allow the new role in both tables. Old CHECK constraints may have generated names.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conrelid::regclass AS tbl, conname FROM pg_constraint
    WHERE contype = 'c'
      AND conrelid IN ('public.profiles'::regclass, 'public.page_permissions'::regclass)
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', c.tbl, c.conname);
  END LOOP;
END;
$$;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('super_admin', 'hod', 'staff'));
ALTER TABLE public.page_permissions ADD CONSTRAINT page_permissions_role_check
  CHECK (role IN ('super_admin', 'hod', 'staff'));

-- HOD starts with the same page access as staff, plus HOD Review and Review History.
INSERT INTO public.page_permissions(role, page_key, is_allowed)
SELECT 'hod', s.page_key, s.is_allowed OR s.page_key IN ('bos_review', 'review_history')
FROM public.page_permissions s
WHERE s.role = 'staff'
  AND NOT EXISTS (SELECT 1 FROM public.page_permissions h WHERE h.role = 'hod' AND h.page_key = s.page_key);

CREATE OR REPLACE FUNCTION public.can_review_application_edits()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND (p.role IN ('super_admin', 'hod') OR (p.role = 'staff' AND p.can_review))
  );
$$;

-- Users must never grant themselves a role or the HOD flag.
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() AND role = 'staff' AND can_review = false);

COMMIT;
