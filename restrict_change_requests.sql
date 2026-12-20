-- Restrict who can read and decide change requests.
-- Run in the Supabase SQL Editor after add_hod_role.sql. Safe to rerun.
--
-- 1. A user reads only the requests they submitted, unless they can review
--    (super admin, HOD, or staff ticked "Can approve (HOD)").
-- 2. A reviewer cannot approve or reject their own request; only a super
--    admin may change a request they submitted (for example, restore).
--
-- Restrictive policies narrow the existing permissive "Authenticated users only" policy.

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
