UPDATE applications
SET collateral = 'PROPERTY'
WHERE collateral = 'HARTANAH';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM collaterals WHERE name = 'HARTANAH') THEN
    IF EXISTS (SELECT 1 FROM collaterals WHERE name = 'PROPERTY') THEN
      UPDATE applications
      SET collateral_id = (SELECT id FROM collaterals WHERE name = 'PROPERTY')
      WHERE collateral_id = (SELECT id FROM collaterals WHERE name = 'HARTANAH');

      DELETE FROM collaterals WHERE name = 'HARTANAH';
    ELSE
      UPDATE collaterals SET name = 'PROPERTY' WHERE name = 'HARTANAH';
    END IF;
  END IF;
END $$;

UPDATE applications a
SET collateral_id = c.id
FROM collaterals c
WHERE a.collateral = c.name;

SELECT name, description FROM collaterals ORDER BY name;
SELECT collateral, COUNT(*) AS jumlah FROM applications GROUP BY collateral ORDER BY jumlah DESC;
