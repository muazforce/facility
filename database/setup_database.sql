CREATE TABLE IF NOT EXISTS companies (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users only" ON companies;
CREATE POLICY "Authenticated users only" ON companies
  FOR ALL USING (auth.role() = 'authenticated');

CREATE TABLE IF NOT EXISTS banks (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name         TEXT NOT NULL UNIQUE,
  bfr_current  NUMERIC,
  bfr_previous NUMERIC,
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category         TEXT NOT NULL,
  company          TEXT NOT NULL,
  year_application INTEGER,
  bank             TEXT,
  bfr              TEXT,
  property_detail  TEXT,
  type_facility    TEXT,
  name_facility    TEXT,
  collateral       TEXT,
  profit_rate      TEXT,
  rate_tenure      TEXT,
  fixed_deposit    TEXT,
  status           TEXT NOT NULL,
  app_details      TEXT,
  progress         INTEGER DEFAULT 0,
  date_doc_sent    DATE,
  date_followup    DATE,
  date_doc_sent_note TEXT,
  date_followup_note TEXT,
  date_updated     DATE,
  total_requested  NUMERIC DEFAULT 0,
  total_approved   NUMERIC DEFAULT 0,
  decline_reason   TEXT,
  hold_reason      TEXT,
  cancel_reason    TEXT,
  discharge_note   BOOLEAN DEFAULT false,
  discharge_note_text TEXT,
  officers         JSONB DEFAULT '[]'::jsonb,
  notes            TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bos_review (
  id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  bank_name      TEXT,
  type_facility  TEXT,
  name_facility  TEXT,
  loan_limit     TEXT,
  profit_rate    TEXT,
  tenure         TEXT,
  collateral     TEXT,
  takaful        TEXT,
  legal_fee      TEXT,
  total_offered  NUMERIC DEFAULT 0,
  status         TEXT DEFAULT 'PENDING REVIEW',
  notes          TEXT,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE bos_review ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users only" ON applications;
CREATE POLICY "Authenticated users only" ON applications
  FOR ALL USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users only" ON banks;
CREATE POLICY "Authenticated users only" ON banks
  FOR ALL USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users only" ON bos_review;
CREATE POLICY "Authenticated users only" ON bos_review
  FOR ALL USING (auth.role() = 'authenticated');

INSERT INTO banks (name, bfr_current, bfr_previous) VALUES
  ('BSN', 6.35, 6.60),
  ('Maybank', 6.40, 6.65),
  ('Alliance Bank', 6.42, 6.67),
  ('RHB Bank', 6.45, 6.70),
  ('Standard Chartered', 6.45, 6.70),
  ('AmBank', 6.45, 6.70),
  ('Bank Islam', 6.47, 6.72),
  ('Public Bank', 6.47, 6.72),
  ('HSBC Bank', 6.49, 6.74),
  ('Agro Bank', 6.50, 6.75),
  ('MBSB Bank', 6.50, 6.75),
  ('OCBC Bank', 6.51, 6.76),
  ('Citibank', 6.55, 6.80),
  ('Affin Bank', 6.56, 6.81),
  ('Bank Muamalat', 6.56, 6.81),
  ('UOB Bank', 6.57, 6.82),
  ('Bank Rakyat', 6.58, 6.83),
  ('CIMB Bank', 6.60, 6.85),
  ('Hong Leong Bank', 6.64, 6.89),
  ('SME Bank', 6.75, 7.00)
ON CONFLICT (name) DO UPDATE SET
  bfr_current  = EXCLUDED.bfr_current,
  bfr_previous = EXCLUDED.bfr_previous,
  updated_at   = NOW();

CREATE TABLE IF NOT EXISTS collaterals (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE collaterals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users only" ON collaterals;
CREATE POLICY "Authenticated users only" ON collaterals
  FOR ALL USING (auth.role() = 'authenticated');

ALTER TABLE applications ADD COLUMN IF NOT EXISTS collateral_id UUID REFERENCES collaterals(id) ON DELETE SET NULL;

ALTER TABLE applications ADD COLUMN IF NOT EXISTS bank_cancellation_letter      BOOLEAN DEFAULT false;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS bank_cancellation_letter_path TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS bank_cancellation_letter_name TEXT;

INSERT INTO collaterals (name, description) VALUES
  ('80% SJPP, 20% FD', 'SJPP guarantee with Fixed Deposit top-up'),
  ('80% SJPP', 'SJPP guarantee only'),
  ('FD', 'Fixed Deposit'),
  ('FD / SJPP', 'Fixed Deposit or SJPP guarantee'),
  ('PROPERTY', 'Property/Real estate as collateral'),
  ('80% SJPP / CGC', 'SJPP or Credit Guarantee Corporation')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('super_admin', 'staff')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin');
$$;

DROP POLICY IF EXISTS "Authenticated users can read profiles" ON profiles;
CREATE POLICY "Authenticated users can read profiles"
  ON profiles FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Super admin can update any profile" ON profiles;
CREATE POLICY "Super admin can update any profile"
  ON profiles FOR UPDATE
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'staff');
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS page_permissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('super_admin', 'staff')),
  page_key TEXT NOT NULL,
  is_allowed BOOLEAN DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(role, page_key)
);

ALTER TABLE page_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read page_permissions" ON page_permissions;
CREATE POLICY "Authenticated users can read page_permissions"
  ON page_permissions FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Super admin can insert page_permissions" ON page_permissions;
CREATE POLICY "Super admin can insert page_permissions"
  ON page_permissions FOR INSERT
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Super admin can update page_permissions" ON page_permissions;
CREATE POLICY "Super admin can update page_permissions"
  ON page_permissions FOR UPDATE
  USING (public.is_super_admin());

CREATE TABLE IF NOT EXISTS chart_visibility (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  chart_key TEXT NOT NULL UNIQUE,
  chart_label TEXT NOT NULL,
  is_visible BOOLEAN DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE chart_visibility ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read chart_visibility" ON chart_visibility;
CREATE POLICY "Authenticated users can read chart_visibility"
  ON chart_visibility FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Super admin can manage chart_visibility" ON chart_visibility;
CREATE POLICY "Super admin can manage chart_visibility"
  ON chart_visibility FOR INSERT
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Super admin can update chart_visibility" ON chart_visibility;
CREATE POLICY "Super admin can update chart_visibility"
  ON chart_visibility FOR UPDATE
  USING (public.is_super_admin());

INSERT INTO page_permissions (role, page_key, is_allowed) VALUES
  ('staff', 'dashboard', true),
  ('staff', 'applications', true),
  ('staff', 'companies', true),
  ('staff', 'banks', true),
  ('staff', 'reports', true),
  ('staff', 'bos_review', true),
  ('staff', 'review_history', false),
  ('staff', 'collateral', true),
  ('staff', 'settings', false)
ON CONFLICT (role, page_key) DO NOTHING;

INSERT INTO chart_visibility (chart_key, chart_label, is_visible) VALUES
  ('chart-status-donut', 'Application Status', true),
  ('chart-bank-bar', 'Applications by Bank', true),
  ('chart-company-hbar', 'Top 10 Companies — Requested vs Approved', true),
  ('chart-decline-bar', 'Decline Reasons', true)
ON CONFLICT (chart_key) DO NOTHING;

