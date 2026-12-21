BEGIN;

DROP POLICY IF EXISTS "Change requests visible to owner or reviewer" ON public.change_requests;
CREATE POLICY "Change requests visible to owner or reviewer" ON public.change_requests
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (requested_by = auth.uid() OR public.can_review_application_edits());

DROP POLICY IF EXISTS "Change requests not decided by requester" ON public.change_requests;
CREATE POLICY "Change requests not decided by requester" ON public.change_requests
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (requested_by IS DISTINCT FROM auth.uid() OR public.is_super_admin())
  WITH CHECK (requested_by IS DISTINCT FROM auth.uid() OR public.is_super_admin());

COMMIT;
