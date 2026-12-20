# FM Data — Dokumen Serahan Sistem (Handover)

Disediakan: 20 Disember 2026. Untuk: HOD.
Skop: semua perkara teknikal dan operasi sistem FM Data, selain pemindahan pemilikan akaun (GitHub, Supabase, Cloudinary, hosting), yang diuruskan berasingan.

---

## 1. Ringkasan sistem

FM Data ialah sistem web untuk merekod dan memantau permohonan kemudahan pembiayaan syarikat klien dengan bank partner. Ia menggantikan fail Excel `SUMMARY FACILITIES - LATEST.xlsm` (masih ada dalam repo sebagai rujukan asal).

| Komponen | Teknologi | Lokasi |
| --- | --- | --- |
| Frontend | HTML + Vanilla JavaScript + CSS (tiada build step) | `index.html`, `js/`, `css/`, `pages/login.html` |
| Halaman awam | Landing page | `landing.html`, `css/landing.css`, `js/landing.js` |
| Database + login | Supabase (PostgreSQL, Auth, Row Level Security) | `js/supabase.js` (URL projek + anon key) |
| Simpanan fail lampiran | Cloudinary (unsigned upload) | `js/cloudinary.js` |
| Carta | Apache ECharts 5 (CDN) | `js/charts.js` |
| Eksport PDF | html2canvas + jsPDF (CDN) | `js/app.js` |
| Hosting | Netlify (laman statik, rancangan asal: drag & drop folder) | — |
| Kod sumber | Git, remote `github.com/syaakiirr/facility` | — |

Library luar dimuatkan dari CDN (jsdelivr, cdnjs, unpkg). Kalau CDN tak dapat dicapai, sistem tak berfungsi.

---

## 2. Modul / halaman

| Halaman | Kegunaan |
| --- | --- |
| Dashboard | Ringkasan permohonan, kadar kelulusan, pecahan status, bank, syarikat, sebab tolak |
| Applications | Tambah / edit / lihat / padam permohonan; status, hold & decline reason, discharge, surat pembatalan bank, tarikh doc sent & follow-up berserta nota dan sejarah |
| Attachments | Senarai lampiran (fail di Cloudinary) |
| Companies | Senarai syarikat klien dan statistik |
| Banks & BFR | Bank partner dan kadar BFR |
| Collateral | Cagaran (hartanah dll.) |
| Reports | Laporan, eksport CSV dan PDF |
| HOD Review | Lulus / tolak perubahan yang dihantar oleh staff, dengan nota semakan |
| Review History | Sejarah keputusan semakan, butang Restore (super admin) |
| Audit Trail | Log setiap tambah/ubah/padam data (siapa, bila, apa berubah) |
| Users | Urus akaun pengguna, peranan, tanda "HOD" |
| Settings | Kebenaran halaman ikut peranan, paparan carta dashboard |

Manual pengguna (BM): `user-manual/Manual-Pengguna-FM-Data.pdf`. Screenshot setiap modul: folder `sistem FM Data/`.

---

## 3. Peranan dan aliran kerja

| Peranan | Boleh buat |
| --- | --- |
| `super_admin` | Semua. Perubahan disimpan terus tanpa semakan HOD. Satu-satunya yang boleh edit/padam rekod sejarah tarikh, dan Restore keputusan semakan |
| `hod` | Akses seperti staff + HOD Review + Review History |
| `staff` | Ikut kebenaran halaman di Settings. Permohonan baru dan edit masuk ke `change_requests` sebagai PENDING sehingga diluluskan |
| `staff` + tanda HOD (`can_review`) | Staff yang boleh meluluskan perubahan orang lain |

Peraturan penting:
- Edit oleh staff tidak mengubah data asal sehingga orang **lain** meluluskannya. Penolakan hanya menutup permintaan.
- Akaun yang tak aktif 45 minit akan dilog keluar automatik (amaran 2 minit sebelum) — `js/idle.js`.
- Audit trail tidak merekod login/logout, paparan halaman, muat turun, atau cubaan yang gagal. Ia juga bukan storan kalis-ubah: pemilik database masih boleh mematikan trigger.

---

## 4. Database (Supabase)

Jadual utama: `applications`, `companies`, `banks`, `collaterals`, `bos_review` (legacy), `change_requests`, `profiles`, `page_permissions`, `chart_visibility`, `audit_events`, `application_date_history`.

Semua peraturan akses dikuatkuasakan dalam database (RLS, trigger, fungsi RPC), bukan hanya di skrin. Jangan buka akses jadual terus kepada pengguna tanpa semak semula polisi.

### Fail SQL (migration) — dijalankan manual di Supabase SQL Editor

Tiada alat migration automatik. Setiap fail `.sql` di root repo dijalankan dengan tangan. Kebanyakannya selamat dijalankan semula (transactional).

| Fail | Fungsi |
| --- | --- |
| `setup_database.sql` | Skema asas (pemasangan baru) |
| `install_hod_audit.sql` | Pemasang lengkap HOD Review + Audit Trail (gabungan `prepare_review_audit.sql`, `add_change_requests_table.sql`, `add_application_edit_review.sql`, `add_audit_trail.sql`). Kalau ubah salah satu sumber, kemas kini installer ini juga |
| `enable_super_admin_instant_changes.sql` | Super admin simpan terus tanpa semakan |
| `add_application_date_history.sql` | Sejarah tarikh doc sent / follow-up + nota |
| `add_date_history_edit_delete.sql` | **Baru, belum commit.** Edit/padam (soft delete) rekod sejarah tarikh oleh super admin |
| `add_hod_role.sql` | **Baru, belum commit.** Peranan `hod` dan tanda `can_review` |
| `merge_duplicate_banks.sql` | Gabung bank berganda (sudah digunakan, commit terakhir) |
| `add_*.sql` lain, `rename_*`, `fix_*`, `update_*`, `remove_duplicates.sql` | Migration kecil terdahulu |
| `clear_data_for_testing.sql` | **BAHAYA** — memadam data. Jangan jalankan pada database sebenar |
| `backup_data.sql` | Skrip backup lama |

Nota lanjut setiap ciri: `HOD-REVIEW.md`, `AUDIT-TRAIL.md`, `DATE-HISTORY.md`.

---

## 5. Kerja yang belum selesai / perlu disahkan

1. **Perubahan belum di-commit** (10 fail diubah + fail baru): peranan HOD, auto-logout bila tidak aktif, edit/padam sejarah tarikh. Ujian tempatan lulus (20/20, 20 Dis 2026). Perlu di-commit dan push ke GitHub sebelum serahan.
2. **Sahkan sama ada `add_hod_role.sql` dan `add_date_history_edit_delete.sql` sudah dijalankan pada Supabase sebenar.** Kalau belum, jalankan **sebelum** deploy JavaScript baru — tanpa `add_date_history_edit_delete.sql`, popup sejarah akan papar "Date history is unavailable".
3. **Deploy versi terkini ke Netlify** selepas langkah 1–2, dan uji dengan dua akaun (hantar edit dari staff, lulus dari HOD, semak data akhir).
4. Data HOD Review yang lama tanpa "original snapshot" perlu ditolak dan dihantar semula.

---

## 6. Backup

- Skrip: `scripts/backup-db.ps1` — dump `roles.sql`, `schema.sql`, `data.sql` melalui Supabase CLI, zip ke `%USERPROFILE%\Backups\Facility`, simpan 30 salinan terkini. Perlukan Docker Desktop dan Node.js.
- Connection string database disimpan **dienkripsi untuk akaun Windows saya sahaja** (`%USERPROFILE%\.facility\backup-db.xml`). Pada komputer pengganti, jalankan sekali:

  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -SetConnection
  ```

  kemudian jadualkan backup (Task Scheduler) dan, jika boleh, `-MirrorPath` ke cakera luar.
- **Backup sedia ada berada dalam laptop saya.** Salin folder `Backups\Facility` ke lokasi jabatan sebelum laptop dipulangkan.
- Fail `LAST_BACKUP_FAILED.txt` muncul dalam folder backup jika backup terakhir gagal.
- Pelan percuma Supabase menjeda projek yang tidak aktif dan tidak menyediakan backup harian automatik; itulah sebab skrip ini wujud.

---

## 7. Keselamatan dan rahsia

| Perkara | Status / tindakan |
| --- | --- |
| Supabase anon key dalam `js/supabase.js` | Memang awam (dihantar ke browser). Perlindungan sebenar ialah RLS. **Service role key tidak boleh sekali-kali diletak dalam kod frontend** |
| Cloudinary unsigned preset dalam `js/cloudinary.js` | Sesiapa yang tahu preset boleh muat naik fail. Pertimbangkan hadkan jenis/saiz fail di tetapan preset Cloudinary |
| `.env` | Kata laluan akaun ujian Playwright. Tidak masuk git. Tukar kata laluan akaun ujian selepas saya keluar |
| Akaun super admin | `install_hod_audit.sql` menetapkan emel saya sebagai super admin. Lantik sekurang-kurangnya satu super admin lain, kemudian turunkan/nyahaktif akaun saya |
| Kata laluan database Supabase | Tukar (reset) selepas saya keluar, kemudian kemas kini connection string backup |
| Fail sejarah dalam repo | `playwright-report/`, `test-results/`, `.playwright-mcp/` tak diperlukan untuk sistem berjalan |

---

## 8. Cara menjalankan dan menguji

```powershell
npm install
npm run serve            # http://localhost:8080
node --test tests/*.test.cjs
npx playwright test      # E2E, perlukan .env dengan akaun ujian
```

Ujian SQL (PGlite) untuk aliran HOD: lihat arahan dalam `HOD-REVIEW.md`.

Tiada build step: untuk deploy, muat naik folder projek (tanpa `node_modules`) ke Netlify.

---

## 9. Dokumen rujukan dalam repo

| Fail | Isi |
| --- | --- |
| `master_document.md` | Analisis Excel asal, keputusan teknikal, skema, pelan projek |
| `project_summary.md` | Ringkasan modul (sebahagiannya lapuk: belum sebut HOD, audit, users) |
| `documentation_excel_analysis.md` | Analisis struktur Excel |
| `HOD-REVIEW.md`, `AUDIT-TRAIL.md`, `DATE-HISTORY.md` | Cara pasang dan had setiap ciri |
| `LANDING-NOTES.md` | Nota landing page |
| `user-manual/` | Manual pengguna PDF + sumber untuk jana semula |

---

## 10. Senarai semak serahan

- [ ] Commit dan push semua perubahan
- [ ] Jalankan migration tertunda (bahagian 5) dan deploy ke Netlify
- [ ] Lantik super admin pengganti; nyahaktif akaun saya
- [ ] Tukar kata laluan database Supabase dan akaun ujian
- [ ] Pindahkan folder backup ke lokasi jabatan; sediakan skrip backup di komputer pengganti
- [ ] Serahkan manual pengguna kepada pengguna
- [ ] Sesi walkthrough dengan pengganti / HOD
- [ ] (Berasingan) pindah pemilikan GitHub, Supabase, Cloudinary, Netlify
