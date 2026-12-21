SELECT 
  company, 
  bank, 
  name_facility, 
  total_requested, 
  status, 
  COUNT(*) AS jumlah_duplicate
FROM applications
GROUP BY company, bank, name_facility, total_requested, status
HAVING COUNT(*) > 1;

DELETE FROM applications a
WHERE a.id NOT IN (
  SELECT DISTINCT ON (company, bank, COALESCE(name_facility, ''), COALESCE(total_requested, 0), status) id
  FROM applications
  ORDER BY company, bank, COALESCE(name_facility, ''), COALESCE(total_requested, 0), status, updated_at DESC, created_at DESC
);

SELECT 
  company, 
  bank, 
  name_facility, 
  total_requested, 
  collateral, 
  status, 
  progress
FROM applications
WHERE collateral = 'PROPERTY' OR company = 'MUAZ MAJU SDN BHD';
