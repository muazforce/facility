SELECT 'applications' AS table_name, COUNT(*) AS total_records FROM applications
UNION ALL
SELECT 'banks', COUNT(*) FROM banks
UNION ALL
SELECT 'bos_review', COUNT(*) FROM bos_review;

DELETE FROM applications;

DELETE FROM bos_review;

SELECT 'applications' AS table_name, COUNT(*) AS total_records FROM applications
UNION ALL
SELECT 'banks', COUNT(*) FROM banks
UNION ALL
SELECT 'bos_review', COUNT(*) FROM bos_review;

