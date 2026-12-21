BEGIN;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS can_review boolean NOT NULL DEFAULT false;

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

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() AND role = 'staff' AND can_review = false);

COMMIT;
