UPDATE applications
SET 
  collateral = '80% SJPP, 20% FD',
  rate_tenure = 'MONTHLY',
  app_details = 'WAITING DOCUMENT'
WHERE company = 'MUAZ MAJU SDN BHD' 
  AND bank = 'Affin Bank' 
  AND name_facility = 'OD-i';

UPDATE applications
SET 
  category = 'COMPANY',
  type_facility = 'OVERDRAFT',
  name_facility = 'CM CASH LINE-i',
  collateral = '80% SJPP',
  profit_rate = 'BFR + 1%',
  rate_tenure = 'MAX 10 YEARS',
  status = 'ON HOLD',
  app_details = 'PENDING DOCS SUBMISSION (DIRECTOR CONSENT FORM SIGNATURE)',
  property_detail = NULL
WHERE company = 'PATRIOT PROTECTION & SECURITY SDN BHD'
  AND (category = 'PROPERTY' OR collateral IN ('HARTANAH', 'PROPERTY'));

UPDATE applications
SET 
  category = 'COMPANY',
  type_facility = 'OVERDRAFT',
  name_facility = 'CM CASH LINE-i',
  collateral = '80% SJPP',
  profit_rate = 'BFR + 1%',
  rate_tenure = 'MAX 10 YEARS',
  status = 'ON HOLD',
  app_details = 'PENDING DOCS SUBMISSION (DIRECTOR CONSENT FORM SIGNATURE)',
  property_detail = NULL
WHERE company = 'GOLDEN IZZ ENTERPRISE'
  AND (category = 'PROPERTY' OR collateral IN ('HARTANAH', 'PROPERTY'));

UPDATE applications
SET 
  category = 'COMPANY',
  type_facility = 'OVERDRAFT',
  name_facility = 'CM CASH LINE-i',
  collateral = '80% SJPP',
  profit_rate = 'BFR + 1%',
  rate_tenure = 'MAX 10 YEARS',
  status = 'ON HOLD',
  app_details = 'PENDING DOCS SUBMISSION (DIRECTOR CONSENT FORM SIGNATURE)',
  property_detail = NULL
WHERE company = 'COMMITTED SECURITY SDN BHD'
  AND (category = 'PROPERTY' OR collateral IN ('HARTANAH', 'PROPERTY'));

UPDATE applications
SET 
  category = 'COMPANY',
  type_facility = 'OVERDRAFT',
  name_facility = 'CM CASH LINE-i',
  collateral = '80% SJPP',
  profit_rate = 'BFR + 1%',
  rate_tenure = 'MAX 10 YEARS',
  status = 'ON HOLD',
  app_details = 'PENDING DOCS SUBMISSION (DIRECTOR CONSENT FORM SIGNATURE)',
  property_detail = NULL
WHERE company = 'TOUGH SECURITY SDN BHD'
  AND (category = 'PROPERTY' OR collateral IN ('HARTANAH', 'PROPERTY'));

UPDATE applications
SET 
  category = 'COMPANY',
  type_facility = 'OVERDRAFT',
  name_facility = 'CM CASH LINE-i',
  collateral = '80% SJPP',
  profit_rate = 'BFR + 1%',
  rate_tenure = 'MAX 10 YEARS',
  status = 'ON HOLD',
  app_details = 'PENDING DOCS SUBMISSION (DIRECTOR CONSENT FORM SIGNATURE)',
  property_detail = NULL
WHERE company = 'AFRA SERVICES SDN BHD'
  AND (category = 'PROPERTY' OR collateral IN ('HARTANAH', 'PROPERTY'));

UPDATE applications
SET 
  category = 'COMPANY',
  type_facility = 'OVERDRAFT',
  name_facility = 'OD-i',
  collateral = '80% SJPP',
  profit_rate = 'BFR + 1%',
  rate_tenure = 'MONTHLY',
  status = 'IN PROGRESS',
  app_details = 'PROCESSING AT BANK',
  property_detail = NULL
WHERE company = 'COMMITTED FIREARMS SDN BHD'
  AND (category = 'PROPERTY' OR collateral IN ('HARTANAH', 'PROPERTY'));

UPDATE applications
SET 
  category = 'COMPANY',
  type_facility = 'OVERDRAFT',
  name_facility = 'CM CASH LINE-i',
  collateral = '80% SJPP',
  profit_rate = 'BFR + 1%',
  rate_tenure = 'MAX 10 YEARS',
  status = 'IN PROGRESS',
  app_details = 'PROCESSING AT BANK',
  property_detail = NULL
WHERE company = 'NELANG SECURITY SDN BHD'
  AND (category = 'PROPERTY' OR collateral IN ('HARTANAH', 'PROPERTY'));

UPDATE applications a
SET collateral_id = c.id
FROM collaterals c
WHERE a.collateral = c.name;

SELECT 
  category,
  company,
  bank,
  name_facility,
  collateral,
  property_detail,
  status
FROM applications
ORDER BY category, company;

SELECT 
  COALESCE(collateral, 'TIADA CAGARAN') AS jenis_cagaran,
  COUNT(*) AS jumlah_permohonan
FROM applications
GROUP BY collateral
ORDER BY jumlah_permohonan DESC;
