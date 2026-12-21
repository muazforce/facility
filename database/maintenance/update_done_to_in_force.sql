UPDATE applications 
SET status = 'IN FORCE' 
WHERE status = 'DONE';

SELECT id, company, bank, name_facility, status, total_approved 
FROM applications 
WHERE status = 'IN FORCE';
