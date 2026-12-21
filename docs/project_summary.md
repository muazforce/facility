# FM Data: Ringkasan Keseluruhan Projek

**FM Data** ialah sebuah sistem pengurusan & analitik permohonan kemudahan pembiayaan kewangan (*financing facilities*) gred korporat B2B yang direka khas untuk memantau, menganalisis, dan mengurus keseluruhan permohonan pembiayaan syarikat mengikut partner bank, kadar BFR, semakan HOD (*HOD Review*), serta kawalan akses pengguna (*RBAC*).

---

## 1. Teknologi & Seni Bina Sistem

| Komponen | Teknologi |
| :--- | :--- |
| **Seni Bina Utama** | Single Page Application (SPA) — Vanilla JavaScript (ES6+), HTML5 |
| **Penggayaan (CSS)** | CSS sendiri (`public/css/`), tanpa framework |
| **Pangkalan Data & Auth** | Supabase (PostgreSQL, Supabase Auth, Row Level Security) |
| **Carta & Analitik** | Apache ECharts 5.x |
| **Pengujian (Testing)** | Playwright (E2E) dan `node --test` (`tests/unit/`) |
| **Peluapan (Export)** | CSV Data Export & Executive PDF Printable Report (`window.print`) |

---

## 2. Modul-Modul Utama Sistem (Modul Teras)

### Modul 1: Dashboard (Papan Pemuka Eksekutif)
- **Insight Alert Banner**: Banner amaran dinamik (*"Decline rate exceeds completion rate"*) yang muncul secara automatik apabila kadar permohonan ditolak melebihi permohonan selesai.
- **Pipeline Metric Block**: Kad berangkai 4-lajur (*Total Applications*, *Done*, *In Progress*, *Declined*) berserta penyerlahan warna merah (*Declined ↗*).
- **Funding and Approval Overview**: Meter Donut SVG peratusan kelulusan (`% approved`) berserta bar perbandingan *Requested vs Approved* (`RM`).
- **Application Status Distribution**: Multi-color stacked progress bar mengikut status (*Done*, *In Progress*, *Hold*, *Declined*, *Pending*) berserta peratusan petunjuk.
- **Applications by Partner Bank**: Bar kemajuan bank utama berserta butang kembangan dinamik (*Show X more banks*).
- **Top Companies — Requested vs Approved**: Senarai syarikat utama dengan dual progress bar & angka RM monospaced.
- **Decline Reasons Analysis**: Analisis sebab penolakan permohonan kewangan.
- **Recent Applications**: Jadual 5 aplikasi terkini berserta lencana status & pautan `View all →`.

### Modul 2: Applications (Pengurusan Permohonan)
- Pengurusan penuh permohonan kemudahan pembiayaan.
- Bar penapis (*filter bar*) teras: Carian teks dinamik, dropdown *Status*, *Bank*, *Year*, dan *Category*.
- Operasi CRUD Penuh (Tambah, Kemaskini, Lihat Butiran, Padam).
- Pengurusan automatik *Hold Reason* dan *Decline Reason*.
- Jadual data responsif 100% lebar skrin (*density 6*) tanpa *horizontal scroll* pada zoom 100%.

### Modul 3: Companies (Pengurusan Syarikat)
- Grid kad syarikat (*Company Cards Grid*) memaparkan avatar logo awal syarikat, lencana peratusan kelulusan, dan statistik jumlah dipohon vs diluluskan.
- Interaksi penapis klik terus ke senarai aplikasi syarikat berkaitan.

### Modul 4: Banks & BFR (Bank & Kadar BFR)
- Pengurusan kadar Base Financing Rate (BFR) semasa dan terdahulu mengikut bank partner.
- Carta ECharts bersebelahan: *BFR Comparison Rate* & *Bank Success Rate*.
- Jadual pengurusan CRUD Bank.

### Modul 5: Reports & Analytics (Laporan & Analitik)
- Kad ringkasan kewangan eksekutif (*Total Apps*, *Total Requested*, *Total Approved*, *Overall Approval Rate %*).
- Carta trend aplikasi mengikut tahun & pecahan jenis fasiliti.
- **Eksport CSV**: Muat turun keseluruhan data permohonan dalam bentuk CSV.
- **Eksport Laporan PDF**: Penjanaan laporan cetakan PDF eksekutif.

### Modul 6: HOD Review dan My Requests
- Semua tambah, ubah dan padam oleh staff masuk ke `change_requests` sebagai PENDING. Data asal tak berubah sehingga diluluskan.
- **HOD Review** hanya untuk penyemak: Super Admin, role HOD, atau staff yang ditanda "Can approve (HOD)". Ia memaparkan request permohonan (tambah/ubah/padam), syarikat (tambah/padam), bank dan collateral (tambah/ubah/padam), dengan nilai asal dan nilai baru. Penyemak boleh Approve atau Reject dengan nota.
- Tiada siapa boleh meluluskan request sendiri. Database turut menguatkuasakan peraturan ini (`restrict_change_requests.sql`).
- **My Requests**: staff dan HOD jejak request sendiri (menunggu, diluluskan, ditolak) berserta nota penyemak. Staff hanya boleh baca request sendiri.
- **Review History**: senarai keputusan. Super Admin boleh Restore keputusan yang salah.

### Modul 7: Users, Settings dan Audit Trail
- **Users** (Super Admin): tambah pengguna, tukar role (Staff, HOD, Super Admin) dan tanda "Can approve (HOD)".
- **Settings**: profil pengguna, kebenaran halaman berasingan untuk role Staff dan HOD, dan paparan carta dashboard.
- **Audit Trail**: log setiap tambah, ubah dan padam, termasuk siapa yang menghantar dan menyemak.
- **Log keluar automatik** selepas 45 minit tanpa aktiviti, dengan amaran 2 minit sebelum itu.

---

## 3. Pangkalan Data & Keselamatan (Supabase Schema)

1. `applications`: Menyimpan maklumat permohonan (syarikat, bank, kategori, amaun dipohon/diluluskan, status, *hold_reason*, *decline_reason*, dsb.).
2. `banks`: Menyimpan maklumat bank partner & kadar BFR semasa/terdahulu.
3. `bos_review`: Menyimpan cadangan pembiayaan untuk kelulusan pihak pengurusan.
4. `profiles`: Menyimpan peranan pengguna (`super_admin` / `hod` / `staff`) dan tanda `can_review`.
5. `page_permissions`: Menyimpan kebenaran akses modul untuk peranan *staff*.
6. `chart_visibility`: Menyimpan kebenaran paparan carta untuk peranan *staff*.

---

## 4. Ujian

- `npm test`: ujian aliran semakan, role, audit, sejarah tarikh, lampiran dan log keluar automatik.
- `npm run test:e2e`: ujian E2E. Perlukan `.env` dengan akaun ujian.

---

## 5. Sistem Reka Bentuk (Design System Highlights)

- **Tema**: latar putih, aksen biru dan sempadan kelabu nipis.
- **Tipografi Tabular**: Menggunakan fon monospaced (`JetBrains Mono`) untuk angka mata wang (`RM`), peratusan, dan kaunter supaya saiz data kekal tersusun.
- **Lencana Status Pastel**: Lencana bermaklumat berserta *status dot* (`.badge-dot`) berwarna hijau (*Done*), biru (*In Progress*), kuning (*Hold/Pending*), dan merah (*Declined*).
