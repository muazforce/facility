# FM Data

Sistem web untuk merekod dan memantau permohonan kemudahan pembiayaan syarikat dengan bank. Frontend ialah HTML, CSS dan JavaScript biasa tanpa framework atau build step. Database, login dan peraturan akses berada di Supabase. Fail lampiran disimpan di Cloudinary, dan laman dihoskan di Netlify.

Baru ambil alih sistem ini? Baca fail ini dahulu, kemudian [docs/HANDOVER.md](docs/HANDOVER.md).

## Mula

Perlukan Node.js 22 atau lebih baru.

```powershell
npm install
npx playwright install chromium
npm start
```

Buka http://localhost:8080. Versi lokal menggunakan database Supabase yang **sama** dengan laman sebenar, jadi perubahan data di sini ialah perubahan sebenar.

| Arahan | Kegunaan |
| --- | --- |
| `npm start` | Jalankan laman di port 8080 |
| `npm test` | Ujian unit, SQL dan skrin dengan data palsu. Tak sentuh database sebenar |
| `npm run test:e2e` | Ujian E2E. Perlukan `.env` (salin `.env.example`) dan log masuk ke Supabase sebenar |

## Struktur folder

```
public/              Satu-satunya folder yang diterbitkan ke internet
  index.html         Aplikasi utama; senarai semua fail CSS dan JS
  landing.html       Halaman awam
  pages/login.html   Halaman log masuk
  assets/            Gambar
  css/
  js/
database/            Skema, migration dan skrip penyelenggaraan SQL
docs/                Handover, nota ciri, manual pengguna, rujukan asal
scripts/             Skrip backup database
tests/unit/          Dijalankan oleh npm test
tests/e2e/           Dijalankan oleh npm run test:e2e
netlify.toml         Menetapkan public/ sebagai folder terbitan
```

Jangan letak SQL, dokumen dalaman atau data dalam `public/`. Semua fail di situ boleh dibuka oleh sesiapa.

### `public/js`

| Folder | Isi |
| --- | --- |
| `config/` | Sambungan Supabase dan Cloudinary |
| `core/` | Asas yang dikongsi: `Auth` (sesi dan role), `IdleSession` (log keluar automatik), `UI` (jadual, borang, modal, toast), `Charts`, animasi |
| `components/` | Komponen yang dipakai di beberapa tempat, contohnya popup sejarah tarikh |
| `data/` | Semua panggilan ke Supabase dan Cloudinary, satu fail bagi setiap jenis data |
| `app/` | Menu, navigasi, ikon, senarai status permohonan dan jenis request |
| `pages/` | Satu fail atau folder bagi setiap halaman |
| `main.js` | Memulakan aplikasi |

### `public/css`

`base.css` untuk warna dan reset, `layout.css` untuk sidebar dan topbar, `components/` untuk butang, borang, jadual dan modal, `pages/` untuk gaya khas halaman. `responsive.css` ialah peraturan skrin kecil yang umum.

## Cara kod berhubung

Kod menggunakan beberapa objek global: `App`, `DB`, `UI`, `Auth`, `Charts`, `ApplicationStatus` dan `IdleSession`. Fail pertama mencipta objek itu dan fail lain menambah fungsi kepadanya:

```js
Object.assign(DB, {
    async fetchCompanies() { }
});
```

Sebab itu **urutan `<script>` dalam `index.html` penting**. Fail yang mencipta objek (`core/ui.js`, `data/db.js`, `app/app.js`) mesti dimuatkan sebelum fail yang menambah kepadanya, dan `main.js` mesti terakhir. Nama fungsi dalam objek yang sama mesti unik; nama berulang akan menggantikan yang terdahulu tanpa ralat.

Perjalanan biasa:

1. Pengguna klik menu. Alamat bertukar kepada `#companies`.
2. `App.navigate` semak kebenaran, kemudian panggil `App.renderCompanies`.
3. Halaman baca data melalui `DB.fetchCompanies`.
4. Simpanan dibuat melalui `DB.saveChange`. Super admin disimpan terus. Staff dan HOD masuk ke `change_requests` untuk kelulusan.

Halaman tidak memanggil Supabase terus; semuanya melalui `DB`. Peraturan akses sebenar berada dalam database (RLS, trigger dan fungsi SQL). Menyembunyikan butang di skrin sahaja tidak melindungi data.

## Nak ubah apa, buka fail mana

| Perkara | Fail |
| --- | --- |
| Senarai dan penapis permohonan | `js/pages/applications/page.js` |
| HTML borang permohonan | `js/pages/applications/templates.js` |
| Logik borang dan simpan permohonan | `js/pages/applications/form.js` |
| Popup View permohonan | `js/pages/applications/detail.js` |
| Kumpulan status, peratus progress, status yang perlukan sebab | `js/app/application-status.js` |
| Warna lencana status | `UI.statusBadge` dalam `js/core/ui.js` |
| Kiraan dashboard dan laporan | `js/data/statistics.js` |
| Laporan PDF dan CSV | `js/pages/reports/export-pdf.js`, `export-csv.js` |
| Aliran hantar, lulus, tolak dan Restore | `js/data/change-requests.js` dan fungsi SQL berkaitan |
| Siapa boleh meluluskan | `Auth.isReviewer()` **dan** SQL `can_review_application_edits()`. Kedua-duanya mesti sama |
| Tempoh log keluar automatik | `TIMEOUT_MS` dalam `js/core/idle.js`, dan teks 45 minit dalam `pages/login.html` |

### Tambah halaman baru

1. Cipta `js/pages/nama.js` dengan `Object.assign(App, { async renderNama(el) { } })`.
2. Tambah `<script>` dalam `index.html`, sebelum `main.js`.
3. Dalam `js/app/app.js`, tambah entri di `pages` dan satu `case` di `navigate`.
4. Tambah baris `page_permissions` untuk role `staff` dan `hod` melalui migration. Halaman tanpa baris ini ditolak untuk semua kecuali super admin. Contoh: `database/migrations/add_attachments_page.sql`.

### Tambah medan pada permohonan

1. Tambah kolum melalui fail baru dalam `database/migrations/`.
2. Tambah input dalam `templates.js`. Atribut `name` mesti sama dengan nama kolum.
3. Paparkan nilainya dalam `detail.js`.
4. Tambah label dalam `requestFieldLabels` di `js/app/change-request-types.js` supaya penyemak nampak nama yang betul.

### Tambah status permohonan

Tambah pilihan pada kedua-dua senarai status dalam `templates.js` (penapis dan borang), kemudian kemas kini `application-status.js`, `UI.statusBadge` dan `js/data/statistics.js`.

## Deploy

Netlify menerbitkan `public/` setiap kali ada push ke `main`. Jika perubahan perlukan SQL baru, jalankan SQL itu di Supabase **sebelum** push. Lihat [database/README.md](database/README.md).
