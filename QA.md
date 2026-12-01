# Pemeriksaan Sibarbe

## Menjalankan ulang

Server pengembangan dikelola oleh Make; jangan menjalankan server kedua.

```sh
pnpm exec node --experimental-strip-types --test tests/catalog.test.mjs
pnpm exec node scripts/smoke-test.mjs
pnpm exec tsc --noEmit
figma make verify-deploy
```

Pengujian HTTP secara default tidak membuat data. Untuk menguji daftar akun,
dua sesi independen, permintaan pribadi, favorit, logout dan login ulang:

```sh
SIBARBE_TEST_WRITES=1 pnpm exec node scripts/smoke-test.mjs
```

Mode ini membuat dua akun `@sibarbe.example.invalid` dan satu permintaan
berlabel `[Uji QA ...]`. Rekaman sengaja dipertahankan untuk audit; tidak ada
penghapusan data otomatis. Kata sandi dihasilkan acak di memori dan tidak
dicetak atau disimpan. Jangan menjalankan mode tulis pada situs publik
tanpa izin pemiliknya. `SIBARBE_TEST_URL` dapat menunjuk lingkungan uji yang
diizinkan; tanpa itu pengujian menggunakan server lokal yang sudah berjalan.

## Cakupan

- Filter kota, kategori, kondisi, harga, kata kunci, favorit, urutan dan hasil kosong.
- Kata kunci judul, deskripsi, kategori dan area; pencarian tanpa peka huruf besar.
- Beranda anonim, 404, gambar katalog dan respons tanpa cache untuk sesi pribadi.
- Validasi server dan penolakan mutasi lintas situs.
- Pendaftaran, password salah, logout, login ulang dan data yang tetap tersimpan.
- Dua akun dengan daftar kiriman dan permintaan yang terpisah.
- Gerbang login untuk chat dan unggah foto.

## Batas verifikasi

- Pemeriksaan HTTP bukan pengujian interaksi browser. Autofill, fokus keyboard,
  pembaca layar, ukuran sentuh, dan tata letak 360/390/768/1440 px harus diuji
  langsung saat alat browser tersedia.
- Build produksi tidak sama dengan Publish. Setelah Publish, uji kembali
  login/cookie, gambar dan data baru pada alamat situs terpublikasi.
- `/` adalah halaman request-time karena menggabungkan inventaris operasional
  dan sesi. Perubahan katalog terlihat pada permintaan halaman berikutnya,
  bukan snapshot build. Tidak ada klaim pengujian produksi runtime dari build saja.
- Admin tetap memakai autentikasi CMS/Figma; akses halaman `/admin` dengan HTTP
  200 tidak membuktikan identitas admin atau urutan login CMS/app di browser.
- Barang bertanda contoh bukan penawaran penjual aktif. Foto unggahan bersifat
  publik sebagaimana dijelaskan pada formulir.
- Pengujian ini tidak mensertifikasi chat/tawar-menawar sebagai seluruh alur PRD:
  batas nego, masa berlaku tawaran, batas putaran, reservasi atomik, serah terima,
  sengketa, pemulihan kata sandi dan pembayaran memerlukan pemeriksaan/pekerjaan
  tersendiri sebelum peluncuran publik.
