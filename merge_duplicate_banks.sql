-- ============================================================
-- Script: Merge Bank Duplicate (nama sama, beza huruf besar/kecil)
-- ============================================================
-- Contoh: "AFFIN BANK" dan "Affin Bank" ialah bank yang sama.
--
-- Apa skrip ni buat:
--   1. Bagi setiap kumpulan nama yang sama (abaikan huruf besar/kecil & ruang),
--      pilih SATU rekod untuk dikekalkan: yang paling terkini dikemaskini
--      (updated_at terbaru). BFR rekod itu yang dikekalkan.
--   2. Pindahkan semua rujukan ke nama bank yang dikekalkan:
--        - applications.bank
--        - bos_review.bank_name
--        - change_requests yang masih PENDING (payload.bank)
--      Tiada application yang hilang.
--   3. Barulah buang rekod bank yang lebih (selepas semua dah dipindah).
--   4. Tambah unique index pada lower(name) supaya duplicate tak berulang.
--
-- CARA GUNA:
--   1. Ambil backup dulu (scripts\backup-db.ps1).
--   2. Buka Supabase SQL Editor.
--   3. Jalankan BAHAGIAN 1 sahaja dulu untuk preview.
--   4. Kalau OK, jalankan BAHAGIAN 2 (satu transaksi: semua jadi, atau tiada apa berubah).
--
-- Nota: setiap perubahan akan direkod dalam Audit Trail (trigger capture_audit).
-- ============================================================


-- ============================================================
-- BAHAGIAN 1: PREVIEW (tiada perubahan)
-- ============================================================
WITH ranked AS (
  SELECT id, name, bfr_current, bfr_previous, updated_at,
         lower(btrim(name)) AS k,
         row_number() OVER (PARTITION BY lower(btrim(name))
                            ORDER BY updated_at DESC NULLS LAST, id) AS rn,
         count(*) OVER (PARTITION BY lower(btrim(name))) AS n
  FROM banks
)
SELECT r.name                                  AS nama_bank,
       CASE WHEN r.rn = 1 THEN 'KEKAL' ELSE 'MERGE → ' || k.name END AS tindakan,
       r.bfr_current, r.bfr_previous, r.updated_at,
       (SELECT count(*) FROM applications a WHERE a.bank = r.name)       AS jumlah_application,
       (SELECT count(*) FROM bos_review b  WHERE b.bank_name = r.name)   AS jumlah_bos_review
FROM ranked r
JOIN ranked k ON k.k = r.k AND k.rn = 1
WHERE r.n > 1
ORDER BY r.k, r.rn;


-- ============================================================
-- BAHAGIAN 2: MERGE (jalankan selepas preview OK)
-- ============================================================
BEGIN;

-- Rekod bank yang dikekalkan, satu bagi setiap nama
CREATE TEMP TABLE bank_keep ON COMMIT DROP AS
SELECT DISTINCT ON (lower(btrim(name))) id, name, lower(btrim(name)) AS k
FROM banks
ORDER BY lower(btrim(name)), updated_at DESC NULLS LAST, id;

-- 2a. Applications: tukar ke nama yang dikekalkan
UPDATE applications a
SET bank = keep.name
FROM bank_keep keep
WHERE lower(btrim(a.bank)) = keep.k
  AND a.bank IS DISTINCT FROM keep.name;

-- 2b. BOS Review
UPDATE bos_review b
SET bank_name = keep.name
FROM bank_keep keep
WHERE lower(btrim(b.bank_name)) = keep.k
  AND b.bank_name IS DISTINCT FROM keep.name;

-- 2c. Change request yang belum diluluskan (supaya bila HOD approve, nama dah betul)
UPDATE change_requests cr
SET payload = jsonb_set(cr.payload, '{bank}', to_jsonb(keep.name))
FROM bank_keep keep
WHERE cr.status = 'PENDING'
  AND cr.entity = 'application'
  AND jsonb_typeof(cr.payload -> 'bank') = 'string'
  AND lower(btrim(cr.payload ->> 'bank')) = keep.k
  AND cr.payload ->> 'bank' IS DISTINCT FROM keep.name;

-- 3. Buang rekod bank yang lebih (semua rujukan dah dipindah di atas)
DELETE FROM banks b
WHERE NOT EXISTS (SELECT 1 FROM bank_keep keep WHERE keep.id = b.id);

-- 4. Halang duplicate berulang (AFFIN BANK vs Affin Bank tak boleh wujud serentak)
CREATE UNIQUE INDEX IF NOT EXISTS banks_name_lower_key ON banks (lower(btrim(name)));

COMMIT;


-- ============================================================
-- BAHAGIAN 3: SEMAK SELEPAS MERGE
-- ============================================================
-- (a) Sepatutnya kosong: tiada lagi nama bank yang duplicate
SELECT lower(btrim(name)) AS nama, count(*) FROM banks GROUP BY 1 HAVING count(*) > 1;

-- (b) Sepatutnya kosong: setiap application merujuk nama bank yang wujud
SELECT DISTINCT a.bank FROM applications a
WHERE a.bank IS NOT NULL AND a.bank <> ''
  AND NOT EXISTS (SELECT 1 FROM banks b WHERE b.name = a.bank);

-- (c) Bilangan application bagi setiap bank
SELECT b.name, b.bfr_current, count(a.id) AS jumlah_application
FROM banks b LEFT JOIN applications a ON a.bank = b.name
GROUP BY b.name, b.bfr_current
ORDER BY jumlah_application DESC, b.name;
