SELECT 'applications' AS table_name, COUNT(*) AS total_records FROM applications
UNION ALL
SELECT 'banks', COUNT(*) FROM banks
UNION ALL
SELECT 'bos_review', COUNT(*) FROM bos_review;

SELECT * FROM applications ORDER BY created_at ASC;

SELECT * FROM banks ORDER BY name ASC;

SELECT * FROM bos_review ORDER BY created_at ASC;
