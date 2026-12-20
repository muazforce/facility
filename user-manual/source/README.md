# Sumber manual pengguna

- `manual.html`: teks manual (Bahasa Melayu). Gambar dirujuk dari `img/`.
- `fake-supabase.js` + `shoot.cjs`: ambil semula screenshot dengan data contoh (tiada data sebenar).
- `pdf.cjs`: jana PDF dari `manual.html`.

Jana semula (dari folder projek, dengan `npx http-server -p 8765 -c-1 -s .` sedang berjalan):

    node user-manual/source/shoot.cjs . user-manual/source/img
    node user-manual/source/pdf.cjs "<path penuh>/user-manual/source/manual.html" user-manual/Manual-Pengguna-FM-Data.pdf .
