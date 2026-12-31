# FM Data — Dokumen Serahan Sistem (Handover)

Disediakan: 20 Disember 2026. Dikemas kini: 31 Disember 2026. Untuk: HOD.
Skop: semua perkara teknikal dan operasi sistem FM Data, selain pemindahan pemilikan akaun (GitHub, Supabase, Cloudinary, hosting), yang diuruskan berasingan.

---

## 1. Ringkasan sistem

FM Data ialah sistem web untuk merekod dan memantau permohonan kemudahan pembiayaan syarikat klien dengan bank partner. Ia menggantikan fail Excel `SUMMARY FACILITIES - LATEST.xlsm` (tidak disimpan dalam repo kerana mengandungi data sebenar; salinan diserahkan berasingan).

| Komponen | Teknologi | Lokasi |
| --- | --- | --- |
| Frontend | HTML + Vanilla JavaScript + CSS (tiada build step) | `public/` |
| Halaman awam | Landing page | `public/landing.html`, `public/css/landing.css`, `public/js/landing.js` |
| Database + login | Supabase (PostgreSQL, Auth, Row Level Security) | `public/js/config/supabase.js` (URL projek + anon key) |
| Simpanan fail lampiran | Cloudinary (unsigned upload) | `public/js/config/cloudinary.js` |
| Carta | Apache ECharts 5 (CDN) | `public/js/core/charts.js` |
| Eksport PDF | html2canvas + jsPDF (CDN) | `public/js/pages/reports/export-pdf.js` |
| Hosting | Netlify (laman statik, auto-deploy dari branch `main`, tiada build command, publish directory `public` ditetapkan dalam `netlify.toml`) | https://mf-facilitybank.netlify.app |
| Kod sumber | Git, organisasi GitHub `muazforce` | `github.com/muazforce/facility` |

Library luar dimuatkan dari CDN (jsdelivr, cdnjs, unpkg). Kalau CDN tak dapat dicapai, sistem tak berfungsi.

---

## 2. Modul / halaman

| Halaman | Kegunaan |
| --- | --- |
| Dashboard | Ringkasan permohonan, kadar kelulusan, pecahan status, bank, syarikat, sebab tolak |
| Applications | Tambah / edit / lihat / padam permohonan; status, hold & decline reason, discharge, surat pembatalan bank, tarikh doc sent & follow-up berserta nota dan sejarah |
| Companies | Senarai syarikat klien dan statistik |
| Banks & BFR | Bank partner dan kadar BFR |
| Collateral | Cagaran (hartanah dll.) |
| Reports | Laporan, eksport CSV dan PDF mengikut julat tahun yang dipilih |
| HOD Review | Lulus / tolak semua request staff (permohonan, syarikat, bank, collateral), dengan nota semakan |
| My Requests | Staff/HOD jejak request sendiri: menunggu, diluluskan atau ditolak, berserta nota penyemak |
| Review History | Sejarah keputusan semakan, butang Restore (super admin) |
| Audit Trail | Log setiap tambah/ubah/padam data (siapa, bila, apa berubah) |
| Users | Urus akaun pengguna, peranan, tanda "HOD" |
| Settings | Kebenaran halaman ikut peranan, paparan carta dashboard |

Manual pengguna (BM): `docs/user-manual/Manual-Pengguna-FM-Data.pdf` (penuh) dan `docs/user-manual/Manual-Ringkas-FM-Data.pdf` (ringkas). Versi ringkas boleh dibuka dari menu **User Manual** dalam sistem. Screenshot setiap modul: `docs/screenshots/`.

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
- Akaun yang tak aktif 45 minit akan dilog keluar automatik (amaran 2 minit sebelum).
- Audit trail tidak merekod login/logout, paparan halaman, muat turun, atau cubaan yang gagal. Ia juga bukan storan kalis-ubah: pemilik database masih boleh mematikan trigger.

---

## 4. Database (Supabase)

Jadual utama: `applications`, `companies`, `banks`, `collaterals`, `bos_review` (legacy), `change_requests`, `profiles`, `page_permissions`, `chart_visibility`, `audit_events`, `application_date_history`.

Semua peraturan akses dikuatkuasakan dalam database (RLS, trigger, fungsi RPC), bukan hanya di skrin. Jangan buka akses jadual terus kepada pengguna tanpa semak semula polisi.

Fail SQL ada dalam folder `database/`. **Amaran:** `database/maintenance/clear_data_for_testing.sql` memadam semua rekod permohonan. Jangan jalankan pada database sebenar.

---

## 5. Kerja yang belum selesai / perlu disahkan

Selesai pada 20 Dis 2026: peranan HOD, auto-logout dan edit/padam sejarah tarikh di-commit (`f858218`); `add_date_history_edit_delete.sql` dan `add_hod_role.sql` dijalankan di Supabase; versi ini live di Netlify.

Selesai pada 21 Dis 2026: `restrict_change_requests.sql` dijalankan di Supabase, struktur kod baru live, repo GitHub ditukar kepada private. Kerja paparan "user friendly" telah siap dalam commit `79785a5`.

Semakan pada 31 Dis 2026: kesemua 30 unit test lulus, dan https://mf-facilitybank.netlify.app boleh dibuka serta menerbitkan commit terakhir di `main` (`eb39f06`). Perkara di bawah perlu diselesaikan dahulu:

- **Ada perubahan yang belum di-commit dan di-deploy:** pilihan julat tahun untuk eksport Reports, menu User Manual, penerangan istilah dan status pada skrin, serta manual ringkas. Dokumen ini menerangkan versi yang merangkumi perubahan tersebut.

Perkara lain:

1. Uji aliran semakan dengan dua akaun: hantar edit dari staff, lulus dari HOD, semak data akhir.
2. Request lama di HOD Review yang tiada data asal dipaparkan dengan nota "cannot be approved" dan tanpa butang Approve. HOD perlu tekan Reject, dan staff berkenaan hantar semula edit tersebut.
3. Sehingga 21 Dis 2026, Netlify menerbitkan seluruh repo dan repo GitHub adalah public, termasuk fail Excel asal dan `setup_database.sql` yang mengandungi data permohonan. Hanya `public/` kini diterbitkan. Repo GitHub dijadikan public semula pada 22 Dis 2026 kerana pelan percuma Netlify tidak membina repo private milik organization, jadi fail Excel dan data permohonan dalam `setup_database.sql` telah dikeluarkan dari repo. Versi lama fail tersebut masih ada dalam sejarah commit. Padam deploy lama di Netlify kerana setiap satu masih boleh dibuka melalui URL deploy sendiri.
4. URL lama `facilitydatabase.netlify.app` sudah tiada; pengguna perlu guna https://mf-facilitybank.netlify.app.
5. Penapis tahun di halaman Applications ditetapkan dalam kod kepada 2022 hingga 2026. Tambah 2027 dalam `public/js/pages/applications/templates.js`.

---

## 6. Backup

Backup tidak termasuk dalam serahan ini. Backup harian semasa kontrak dijalankan dari laptop saya dan berhenti pada 21 Disember 2026. Pelan percuma Supabase tidak menyediakan backup harian automatik, jadi syarikat perlu menggunakan Supabase Pro atau melantik orang untuk menguruskannya. Backup terakhir yang berjaya bertarikh 20 Disember 2026.

---

## 7. Keselamatan dan rahsia

| Perkara | Status / tindakan |
| --- | --- |
| Supabase anon key dalam `public/js/config/supabase.js` | Memang awam (dihantar ke browser). Perlindungan sebenar ialah RLS. **Service role key tidak boleh sekali-kali diletak dalam kod frontend** |
| Cloudinary unsigned preset dalam `public/js/config/cloudinary.js` | Sesiapa yang tahu preset boleh muat naik fail. Pertimbangkan hadkan jenis/saiz fail di tetapan preset Cloudinary |
| `.env` | Kata laluan akaun ujian Playwright. Tidak masuk git. Tukar kata laluan akaun ujian selepas saya keluar |
| Akaun super admin | `install_hod_audit.sql` menetapkan emel saya sebagai super admin. Lantik sekurang-kurangnya satu super admin lain, kemudian turunkan/nyahaktif akaun saya |
| Kata laluan database Supabase | Tukar (reset) selepas saya keluar, kemudian berikan kepada orang yang menjalankan backup |

---

## 8. Dokumen rujukan dalam repo

| Fail | Isi |
| --- | --- |
| `docs/project_summary.md` | Ringkasan modul |
| `docs/user-manual/` | Manual pengguna PDF (penuh dan ringkas) |

Dokumen perancangan asal dan analisis Excel mengandungi data sebenar, jadi ia tidak disimpan dalam repo. Salinannya diserahkan berasingan bersama fail Excel.

---

## 9. Senarai semak serahan

- [ ] Commit dan push perubahan terkini (bahagian 5)
- [x] Jalankan migration tertunda di Supabase
- [x] Lantik HOD sebagai super admin
- [x] Pindah projek Supabase ke organisasi `muazforce`
- [x] Tambah `muazforce.system@gmail.com` sebagai Master Admin Cloudinary
- [x] Pindah repo ke `github.com/muazforce/facility`
- [x] Site Netlify baru dalam akaun HOD: https://mf-facilitybank.netlify.app
- [ ] Tentukan cara menutup repo GitHub yang public dan sejarah commit yang mengandungi data permohonan (bahagian 5, perkara 3)
- [ ] Kemas kini Site URL di Supabase > Authentication > URL Configuration
- [ ] Nyahaktif / turunkan akaun super admin saya
- [ ] Tukar kata laluan database Supabase dan akaun ujian
- [ ] Serahkan salinan backup terakhir kepada jabatan, kemudian padam dari laptop saya
- [ ] Syarikat tetapkan siapa yang bertanggungjawab untuk backup (bahagian 6)
- [ ] Serahkan manual pengguna kepada pengguna
- [ ] Sesi walkthrough dengan pengganti / HOD
- [ ] Keluarkan akaun saya dari Supabase org, Cloudinary, GitHub org `muazforce`
