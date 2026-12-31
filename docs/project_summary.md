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
| **Simpanan Lampiran** | Cloudinary (surat pembatalan bank) |
| **Hosting** | Netlify (laman statik dari folder `public/`) |
| **Pengujian (Testing)** | Playwright dan Node.js |
| **Peluapan (Export)** | CSV, dan PDF yang dimuat turun terus (html2canvas + jsPDF) |

---

## 2. Modul-Modul Utama Sistem (Modul Teras)

### Modul 1: Dashboard (Papan Pemuka Eksekutif)
- **Insight Alert Banner**: Banner amaran dinamik (*"Decline rate exceeds completion rate"*) yang muncul secara automatik apabila kadar permohonan ditolak melebihi permohonan selesai.
- **Pipeline Metric Block**: Kad berangkai 4-lajur (*Total applications*, *In force*, *In progress*, *Declined*) berserta penyerlahan warna merah (*Declined ↗*).
- **Funding and Approval Overview**: Meter Donut SVG peratusan kelulusan (`% approved`) berserta bar perbandingan *Requested vs Approved* (`RM`).
- **Application Status Distribution**: Multi-color stacked progress bar mengikut status (*In force*, *In progress*, *Hold*, *Declined*, *Pending*) berserta peratusan petunjuk.
- **Applications by Partner Bank**: Bar kemajuan bank utama berserta butang kembangan dinamik (*Show X more banks*).
- **Top Companies — Requested vs Approved**: Tiga syarikat dengan jumlah dipohon tertinggi, berserta bar kelulusan dan angka RM.
- **Decline Reasons Analysis**: Analisis sebab penolakan permohonan kewangan.
- **Recent Applications**: Jadual 5 aplikasi terkini berserta lencana status & pautan `View all →`.

### Modul 2: Applications (Pengurusan Permohonan)
- Pengurusan penuh permohonan kemudahan pembiayaan.
- Bar penapis (*filter bar*) teras: Carian teks dinamik, dropdown *Status*, *Bank*, *Year*, dan *Category*.
- Operasi CRUD Penuh (Tambah, Kemaskini, Lihat Butiran, Padam).
- Medan khusus mengikut status: *Hold Reason*, *Decline Reason*, *Discharge Note* dan surat pembatalan bank (PDF atau imej).
- Tarikh *Doc Sent* dan *Follow-up* berserta nota dan sejarah. Hanya Super Admin boleh edit atau padam rekod sejarah.
- Penerangan ringkas dipaparkan pada lencana status dan istilah seperti BFR dan Collateral.

### Modul 3: Companies (Pengurusan Syarikat)
- Grid kad syarikat (*Company Cards Grid*) memaparkan avatar logo awal syarikat, lencana peratusan kelulusan, dan statistik jumlah dipohon vs diluluskan.
- Interaksi penapis klik terus ke senarai aplikasi syarikat berkaitan.

### Modul 4: Banks & BFR (Bank & Kadar BFR)
- Pengurusan kadar Base Financing Rate (BFR) semasa dan terdahulu mengikut bank partner.
- Carta ECharts bersebelahan: *BFR Comparison Rate* & *Bank Success Rate*.
- Jadual pengurusan CRUD Bank.

### Modul 5: Reports & Analytics (Laporan & Analitik)
- Amaran permohonan yang tersekat lebih 14 hari, dan amaran apabila satu syarikat memegang lebih 30% jumlah dipohon.
- Carta trend aplikasi mengikut tahun, pecahan jenis fasiliti dan taburan cagaran.
- Jadual kedudukan prestasi bank.
- **Export period**: pilih julat tahun permohonan untuk eksport CSV dan PDF. Satu tahun memaparkan trend bulanan, beberapa tahun memaparkan trend tahunan.
- **Eksport CSV** dan **Eksport Laporan PDF** mengikut julat tahun tersebut.

### Modul 6: Collateral (Cagaran)
- Senarai jenis cagaran yang digunakan dalam permohonan: tambah, ubah dan padam.

### Modul 7: HOD Review dan My Requests
- Semua tambah, ubah dan padam oleh staff masuk ke `change_requests` sebagai PENDING. Data asal tak berubah sehingga diluluskan.
- **HOD Review** hanya untuk penyemak: Super Admin, role HOD, atau staff yang ditanda "Can approve (HOD)". Ia memaparkan request permohonan (tambah/ubah/padam), syarikat (tambah/padam), bank dan collateral (tambah/ubah/padam), dengan nilai asal dan nilai baru. Penyemak boleh Approve atau Reject dengan nota.
- Staff dan HOD tidak boleh meluluskan request sendiri. Database turut menguatkuasakan peraturan ini (`restrict_change_requests.sql`). Perubahan oleh Super Admin disimpan terus tanpa semakan.
- **My Requests**: staff dan HOD jejak request sendiri (menunggu, diluluskan, ditolak) berserta nota penyemak. Staff hanya boleh baca request sendiri.
- **Review History**: senarai keputusan. Super Admin boleh Restore keputusan yang salah.

### Modul 8: Users, Settings dan Audit Trail
- **Users** (Super Admin): tambah pengguna, tukar role (Staff, HOD, Super Admin) dan tanda "Can approve (HOD)".
- **Settings**: profil pengguna, kebenaran halaman berasingan untuk role Staff dan HOD, dan paparan carta dashboard.
- **Audit Trail**: log setiap tambah, ubah dan padam, termasuk siapa yang menghantar dan menyemak.
- **Log keluar automatik** selepas 45 minit tanpa aktiviti, dengan amaran 2 minit sebelum itu.
- **User Manual**: manual ringkas boleh dibuka terus dari menu sistem.

---

## 3. Pangkalan Data & Keselamatan (Supabase Schema)

1. `applications`: Menyimpan maklumat permohonan (syarikat, bank, kategori, amaun dipohon/diluluskan, status, *hold_reason*, *decline_reason*, dsb.).
2. `banks`: Menyimpan maklumat bank partner & kadar BFR semasa/terdahulu.
3. `companies`: Menyimpan senarai syarikat klien.
4. `collaterals`: Menyimpan jenis cagaran.
5. `change_requests`: Menyimpan request tambah, ubah dan padam yang menunggu atau telah disemak.
6. `application_date_history`: Menyimpan sejarah tarikh *Doc Sent* dan *Follow-up* berserta nota.
7. `audit_events`: Menyimpan log perubahan data.
8. `profiles`: Menyimpan peranan pengguna (`super_admin` / `hod` / `staff`) dan tanda `can_review`.
9. `page_permissions`: Menyimpan kebenaran akses modul untuk peranan *staff* dan *hod*.
10. `chart_visibility`: Menyimpan kebenaran paparan carta untuk peranan *staff*.
11. `bos_review`: Jadual lama yang tidak lagi digunakan oleh kod semasa.

---


## 4. Sistem Reka Bentuk (Design System Highlights)

- **Tema**: latar putih, aksen biru dan sempadan kelabu nipis.
- **Tipografi Tabular**: Menggunakan fon monospaced untuk angka mata wang (`RM`), peratusan, dan kaunter supaya saiz data kekal tersusun.
- **Lencana Status Pastel**: Lencana bermaklumat berserta *status dot* (`.badge-dot`) berwarna hijau (*In Force*, *Done*), biru (*In Progress*), kuning (*Hold/Pending*), dan merah (*Declined*).
