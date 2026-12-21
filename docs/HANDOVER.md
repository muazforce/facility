# FM Data — Dokumen Serahan Sistem (Handover)

Disediakan: 20 Disember 2026. Untuk: HOD.
Skop: semua perkara teknikal dan operasi sistem FM Data, selain pemindahan pemilikan akaun (GitHub, Supabase, Cloudinary, hosting), yang diuruskan berasingan.

---

## 1. Ringkasan sistem

FM Data ialah sistem web untuk merekod dan memantau permohonan kemudahan pembiayaan syarikat klien dengan bank partner. Ia menggantikan fail Excel `SUMMARY FACILITIES - LATEST.xlsm` (ada dalam `docs/reference/` sebagai rujukan asal).

| Komponen | Teknologi | Lokasi |
| --- | --- | --- |
| Frontend | HTML + Vanilla JavaScript + CSS (tiada build step) | `public/` (struktur dan panduan ubah kod: `README.md`) |
| Halaman awam | Landing page | `public/landing.html`, `public/css/landing.css`, `public/js/landing.js` |
| Database + login | Supabase (PostgreSQL, Auth, Row Level Security) | `public/js/config/supabase.js` (URL projek + anon key) |
| Simpanan fail lampiran | Cloudinary (unsigned upload) | `public/js/config/cloudinary.js` |
| Carta | Apache ECharts 5 (CDN) | `public/js/core/charts.js` |
| Eksport PDF | html2canvas + jsPDF (CDN) | `public/js/pages/reports/export-pdf.js` |
| Hosting | Netlify (laman statik, auto-deploy dari branch `main`, tiada build command, publish directory `public` ditetapkan dalam `netlify.toml`) | https://mz-facilitybank.netlify.app |
| Kod sumber | Git, organisasi GitHub `muazforce` | `github.com/muazforce/facility` |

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
| HOD Review | Lulus / tolak semua request staff (permohonan, syarikat, bank, collateral), dengan nota semakan |
| My Requests | Staff/HOD jejak request sendiri: menunggu, diluluskan atau ditolak, berserta nota penyemak |
| Review History | Sejarah keputusan semakan, butang Restore (super admin) |
| Audit Trail | Log setiap tambah/ubah/padam data (siapa, bila, apa berubah) |
| Users | Urus akaun pengguna, peranan, tanda "HOD" |
| Settings | Kebenaran halaman ikut peranan, paparan carta dashboard |

Manual pengguna (BM): `docs/user-manual/Manual-Pengguna-FM-Data.pdf`. Screenshot setiap modul: `docs/screenshots/`.

---

## 3. Peranan dan aliran kerja

| Peranan | Boleh buat |
| --- | --- |
| `super_admin` | Semua. Perubahan disimpan terus tanpa semakan HOD. Satu-satunya yang boleh edit/padam rekod sejarah tarikh, dan Restore keputusan semakan |
| `hod` | Akses seperti staff + HOD Review + Review History |
| `staff` | Ikut kebenaran halaman di Settings. Semua tambah/ubah/padam (permohonan, syarikat, bank, collateral) masuk ke `change_requests` sebagai PENDING sehingga diluluskan. Status boleh dijejak di halaman My Requests |
| `staff` + tanda HOD (`can_review`) | Staff yang boleh meluluskan perubahan orang lain |

Peraturan penting:
- Edit oleh staff tidak mengubah data asal sehingga orang **lain** meluluskannya. Penolakan hanya menutup permintaan.
- HOD Review memaparkan semua jenis request yang boleh dilaksanakan: permohonan (tambah/ubah/padam), syarikat (tambah/padam), bank dan collateral (tambah/ubah/padam).
- Staff hanya nampak request sendiri (My Requests). Penyemak nampak semua.
- Akaun yang tak aktif 45 minit akan dilog keluar automatik (amaran 2 minit sebelum) — `public/js/core/idle.js`.
- Audit trail tidak merekod login/logout, paparan halaman, muat turun, atau cubaan yang gagal. Ia juga bukan storan kalis-ubah: pemilik database masih boleh mematikan trigger.

---

## 4. Database (Supabase)

Jadual utama: `applications`, `companies`, `banks`, `collaterals`, `bos_review` (legacy), `change_requests`, `profiles`, `page_permissions`, `chart_visibility`, `audit_events`, `application_date_history`.

Semua peraturan akses dikuatkuasakan dalam database (RLS, trigger, fungsi RPC), bukan hanya di skrin. Jangan buka akses jadual terus kepada pengguna tanpa semak semula polisi.

### Fail SQL (migration) — dijalankan manual di Supabase SQL Editor

Tiada alat migration automatik. Setiap fail `.sql` dalam folder `database/` dijalankan dengan tangan. Urutan penuh untuk database kosong ada dalam `database/README.md`. Kebanyakannya selamat dijalankan semula (transactional).

| Fail (dalam `migrations/` atau `maintenance/`) | Fungsi |
| --- | --- |
| `setup_database.sql` | Skema asas (pemasangan baru) |
| `install_hod_audit.sql` | Pemasang lengkap HOD Review + Audit Trail (gabungan `prepare_review_audit.sql`, `add_change_requests_table.sql`, `add_application_edit_review.sql`, `add_audit_trail.sql`). Kalau ubah salah satu sumber, kemas kini installer ini juga |
| `enable_super_admin_instant_changes.sql` | Super admin simpan terus tanpa semakan |
| `add_application_date_history.sql` | Sejarah tarikh doc sent / follow-up + nota |
| `add_date_history_edit_delete.sql` | Edit/padam (soft delete) rekod sejarah tarikh oleh super admin |
| `add_hod_role.sql` | Peranan `hod` dan tanda `can_review` |
| `restrict_change_requests.sql` | **Baru, belum dijalankan di Supabase.** Pengguna hanya baca request sendiri (kecuali penyemak); penyemak tak boleh putuskan request sendiri |
| `merge_duplicate_banks.sql` | Gabung bank berganda (sudah digunakan, commit terakhir) |
| `add_*.sql` lain, `rename_*`, `fix_*`, `update_*`, `remove_duplicates.sql` | Migration kecil terdahulu |
| `clear_data_for_testing.sql` | **BAHAYA** — memadam data. Jangan jalankan pada database sebenar |
| `backup_data.sql` | Skrip backup lama |

Urutan untuk ciri semakan: `install_hod_audit.sql`, `enable_super_admin_instant_changes.sql`, `add_application_date_history.sql`, `add_date_history_edit_delete.sql`, `add_hod_role.sql`, `restrict_change_requests.sql`.

Cara guna skrip data:
- `merge_duplicate_banks.sql`: ambil backup dahulu. Query pertama (`WITH ... SELECT`, sebelum `BEGIN`) ialah preview; jalankan itu dahulu, kemudian blok `BEGIN` hingga `COMMIT`, dan akhir sekali query semakan di bawahnya.
- `remove_duplicates.sql`: jalankan query `SELECT` pertama untuk semak, kemudian `DELETE`, kemudian query semakan terakhir.
- `clear_data_for_testing.sql`: memadam semua rekod `applications` dan `bos_review`. Jalankan `backup_data.sql` atau `scripts/backup-db.ps1` dahulu.

Nota kod:
- Tempoh log keluar automatik ditetapkan oleh `TIMEOUT_MS` dalam `public/js/core/idle.js`. Mesej di `public/pages/login.html` juga menyebut 45 minit.
- Halaman yang tiada baris dalam `page_permissions` ditolak secara automatik. HOD Review tidak ikut jadual ini; ia ikut `Auth.isReviewer()`.
- `Auth.isReviewer()` dan fungsi SQL `can_review_application_edits()` mesti ikut peraturan yang sama.

Nota lanjut setiap ciri: `docs/features/`.

---

## 5. Kerja yang belum selesai / perlu disahkan

Selesai pada 20 Dis 2026: peranan HOD, auto-logout dan edit/padam sejarah tarikh di-commit (`f858218`); `add_date_history_edit_delete.sql` dan `add_hod_role.sql` dijalankan di Supabase; versi ini live di Netlify.

1. Jalankan `restrict_change_requests.sql` di Supabase **sebelum** push kod terbaru (HOD Review untuk semua jenis request, halaman My Requests).
2. Kerja "user friendly" (mesej commit `f858218`) belum siap.
3. Uji aliran semakan dengan dua akaun: hantar edit dari staff, lulus dari HOD, semak data akhir.
4. Data HOD Review yang lama tanpa "original snapshot" perlu ditolak dan dihantar semula.
5. Selepas deploy struktur baru, pastikan `https://mz-facilitybank.netlify.app/database/setup_database.sql` memberi 404. Sebelum ini Netlify menerbitkan seluruh repo, termasuk fail Excel asal dan `setup_database.sql` yang mengandungi data permohonan. Padam deploy lama di Netlify kerana setiap satu masih boleh dibuka melalui URL deploy sendiri.
6. URL lama `facilitydatabase.netlify.app` sudah tiada; pengguna perlu guna URL baru.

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
| Supabase anon key dalam `public/js/config/supabase.js` | Memang awam (dihantar ke browser). Perlindungan sebenar ialah RLS. **Service role key tidak boleh sekali-kali diletak dalam kod frontend** |
| Cloudinary unsigned preset dalam `public/js/config/cloudinary.js` | Sesiapa yang tahu preset boleh muat naik fail. Pertimbangkan hadkan jenis/saiz fail di tetapan preset Cloudinary |
| `.env` | Kata laluan akaun ujian Playwright. Tidak masuk git. Tukar kata laluan akaun ujian selepas saya keluar |
| Akaun super admin | `install_hod_audit.sql` menetapkan emel saya sebagai super admin. Lantik sekurang-kurangnya satu super admin lain, kemudian turunkan/nyahaktif akaun saya |
| Kata laluan database Supabase | Tukar (reset) selepas saya keluar, kemudian kemas kini connection string backup |

---

## 8. Cara menjalankan dan menguji

```powershell
npm install
npm start                # http://localhost:8080
npm test                 # ujian unit, SQL dan skrin
npm run test:e2e         # E2E, perlukan .env dengan akaun ujian
```

Tiada build step. Netlify deploy automatik setiap kali push ke `main`. Kod tidak menggunakan environment variable Netlify. Jalankan migration SQL baru di Supabase **sebelum** push kod yang bergantung padanya.

---

## 9. Dokumen rujukan dalam repo

| Fail | Isi |
| --- | --- |
| `README.md` | Struktur kod dan panduan mengubahnya |
| `database/README.md` | Urutan dan kegunaan fail SQL |
| `docs/reference/master_document.md` | Dokumen perancangan asal: analisis Excel asal, keputusan teknikal, skema, pelan projek |
| `docs/project_summary.md` | Ringkasan modul |
| `docs/reference/documentation_excel_analysis.md` | Analisis struktur Excel |
| `docs/features/` | Cara pasang dan had setiap ciri |
| `docs/user-manual/` | Manual pengguna PDF + sumber untuk jana semula |

---

## 10. Senarai semak serahan

- [x] Commit dan push semua perubahan
- [x] Jalankan migration tertunda dan deploy ke Netlify
- [x] Lantik HOD sebagai super admin
- [x] Pindah projek Supabase ke organisasi `muazforce`
- [x] Tambah `muazforce.system@gmail.com` sebagai Master Admin Cloudinary
- [x] Pindah repo ke `github.com/muazforce/facility`
- [x] Site Netlify baru dalam akaun HOD: https://mz-facilitybank.netlify.app
- [ ] Kemas kini Site URL di Supabase > Authentication > URL Configuration
- [ ] Nyahaktif / turunkan akaun super admin saya
- [ ] Tukar kata laluan database Supabase dan akaun ujian
- [ ] Pindahkan folder backup ke lokasi jabatan; sediakan skrip backup di komputer pengganti
- [ ] Serahkan manual pengguna kepada pengguna
- [ ] Sesi walkthrough dengan pengganti / HOD
- [ ] Keluarkan akaun saya dari Supabase org, Cloudinary, GitHub org `muazforce`
