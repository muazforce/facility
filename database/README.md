# Database

Tiada alat migration automatik. Setiap fail dijalankan sendiri di Supabase SQL Editor. Ambil backup dahulu (`scripts/backup-db.ps1`).

| Lokasi | Isi |
| --- | --- |
| `setup_database.sql` | Skema asas dan data permohonan asal dari Excel. Untuk database kosong sahaja |
| `migrations/` | Perubahan skema, akses dan fungsi |
| `maintenance/` | Skrip data sekali guna. Bukan sebahagian daripada pemasangan |

## Database yang sedang digunakan

Kekalkan data sedia ada. Jangan jalankan semula `setup_database.sql`. Jalankan hanya migration yang belum dijalankan; statusnya ada dalam `docs/HANDOVER.md`, bahagian 5.

## Pemasangan pada database kosong

Cipta dahulu akaun super admin di Supabase Authentication. Emelnya mesti sama dengan emel yang ditetapkan dalam `install_hod_audit.sql`; tukar emel dalam fail itu jika perlu. Kemudian jalankan mengikut urutan:

1. `setup_database.sql`
2. `migrations/add_hold_reason_column.sql`
3. `migrations/add_application_status_columns.sql`
4. `migrations/add_application_officers_column.sql`
5. `migrations/add_bank_cancellation_letter_columns.sql`
6. `migrations/add_discharge_note_text_column.sql`
7. `migrations/add_super_admin_insert_profile.sql`
8. `migrations/install_hod_audit.sql`
9. `migrations/add_attachments_page.sql`
10. `migrations/enable_super_admin_instant_changes.sql`
11. `migrations/add_application_date_history.sql`
12. `migrations/add_date_history_edit_delete.sql`
13. `migrations/add_hod_role.sql`
14. `migrations/restrict_change_requests.sql`

Urutan ini telah diuji pada PostgreSQL kosong (PGlite) dengan jadual login tiruan, bukan pada projek Supabase baru.

Empat fail tidak perlu dijalankan berasingan kerana `install_hod_audit.sql` sudah menggabungkannya: `prepare_review_audit.sql`, `add_change_requests_table.sql`, `add_application_edit_review.sql` dan `add_audit_trail.sql`. Jika salah satu diubah, kemas kini installer juga. `add_change_request_restore_columns.sql` juga sudah diliputi.

## Skrip penyelenggaraan

| Fail | Kegunaan |
| --- | --- |
| `backup_data.sql` | Papar kandungan jadual untuk disalin. Untuk backup penuh, guna `scripts/backup-db.ps1` |
| `clear_data_for_testing.sql` | **BAHAYA.** Memadam semua permohonan dan `bos_review` |
| `merge_duplicate_banks.sql` | Gabung bank berganda. Jalankan query preview dahulu, kemudian blok `BEGIN` hingga `COMMIT` |
| `remove_duplicates.sql` | Buang permohonan berganda. Jalankan `SELECT` pertama untuk semak dahulu |
| `fix_property_collaterals.sql`, `rename_hartanah_to_property.sql`, `update_done_to_in_force.sql` | Pembetulan data lama |

## Migration baru

Tambah fail baru dalam `migrations/` dengan nama yang menerangkan perubahan, tambah namanya di hujung senarai di atas, dan tulis supaya selamat dijalankan semula (`IF NOT EXISTS`, `CREATE OR REPLACE`). Jangan ubah migration yang sudah dijalankan.
