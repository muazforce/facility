# Sumber manual pengguna

- `manual.html`: teks manual (Bahasa Melayu). Gambar dirujuk dari `img/`.
- `fake-supabase.js` + `shoot.cjs`: ambil semula screenshot dengan data contoh (tiada data sebenar).
- `pdf.cjs`: jana PDF dari `manual.html`.

Jana semula (dari folder projek, dengan `npx http-server public -p 8765 -c-1 -s` sedang berjalan):

    node docs/user-manual/source/shoot.cjs "<path penuh projek>" docs/user-manual/source/img
    node docs/user-manual/source/pdf.cjs "<path penuh projek>/docs/user-manual/source/manual.html" docs/user-manual/Manual-Pengguna-FM-Data.pdf "<path penuh projek>"
