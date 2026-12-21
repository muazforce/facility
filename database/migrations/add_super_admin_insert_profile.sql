DROP POLICY IF EXISTS "Super admin can insert any profile" ON profiles;
CREATE POLICY "Super admin can insert any profile"
  ON profiles FOR INSERT
  WITH CHECK (public.is_super_admin());
