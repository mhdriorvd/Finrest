# Finrest

Aplikasi web responsif (PWA) multi-user untuk mengatur arus kas (uang masuk dan uang keluar), anggaran bulanan, strategi pelunasan hutang (Avalanche, Snowball, Custom dengan rollover), serta strategi menabung ketat 1-ke-1 dengan nomor rekening masing-masing dan Payday Transfer Checklist.

Dibangun menggunakan **Next.js App Router via `vinext`**, **Cloudflare Workers**, **Cloudflare D1 (SQLite)**, **Drizzle ORM**, **TypeScript**, **Tailwind CSS**, serta **GSAP**, **Motion (`motion/react`)**, dan **Lenis** (khusus desktop dengan dukungan `prefers-reduced-motion`).

## Fitur Utama V1.1

- **Multi-User Independen & Keamanan Sesi:** Registrasi akun (auto-seed kategori bawaan), login dengan Web Crypto `PBKDF2-SHA256` dan lockout rate-limit, sesi cookie `HttpOnly` di Cloudflare D1, ganti password (mencabut sesi perangkat lain), reset token lokal/dev, reset semua data dengan Undo, dan isolasi penuh antar akun.
- **Rekening & Nomor Rekening:** Daftar rekening bank/e-wallet/kas, tombol salin nomor rekening 1-klik, masking privasi, arsip rekening, dan transfer antar rekening atomik (`D1.batch()`).
- **Arus Kas & Kategori:** Pencatatan cepat uang masuk/keluar, edit & hapus dengan rekalkulasi saldo atomik, kategori kustom dengan flag pengeluaran wajib (`is_essential`), pencarian & filter.
- **Anggaran Bulanan:** Batas bulanan per kategori, salin bulan lalu, peringatan otomatis di 80% dan >= 100%.
- **Strategi Pembayaran Hutang:** Simulasi berdampingan Debt Avalanche, Debt Snowball, Custom Priority, dan Minimum Only dengan rollover otomatis, jadwal bulanan, salin nomor VA/rekening bayar, dan pencatatan cicilan atomik.
- **Tabungan Ketat 1-ke-1 & Dana Darurat:** Setiap pos tabungan aktif terikat ke tepat 1 nomor rekening terpisah (ditegakkan Partial Unique Index D1), pembuatan rekening baru seketika dalam 1 langkah, dan target Dana Darurat otomatis dari rata-rata pengeluaran wajib.
- **Smart Split & Payday Transfer Checklist:** Optimasi surplus 3 fase (Dana Darurat Awal -> Hutang Bunga Tinggi -> Akselerasi Tabungan) yang menghasilkan daftar transfer per nomor rekening lengkap tombol salin & konfirmasi 1-klik atomik.
- **Transaksi Berulang & Pengingat Jatuh Tempo:** Jadwal rutin gaji/tagihan digabung dengan jatuh tempo cicilan hutang (`Terlambat`, `Hari Ini`, `H-1`, `H-3`, `7 Hari`).
- **Dashboard, Analitik 6-12 Bulan & Mode Privasi 1-Klik (`Shift + P`):** Donat pengeluaran per kategori, grafik pemasukan dan pengeluaran 6/12 bulan, laju pengeluaran dibanding bulan lalu, Skor Kesehatan Finansial 4 pilar (0-100), serta toggle tema Terang/Gelap.
- **Upload & Scan Transaksi:** Baca foto struk, screenshot, PDF, Excel, dan CSV langsung di perangkat (OCR Tesseract.js, tanpa mengunggah file), lalu periksa sebelum disimpan. Aset OCR disalin otomatis ke `public/ocr/` oleh `npm run dev` dan `npm run build`.
- **Portabilitas Data:** Export CSV & Excel (`.xlsx`) per bulan atau per tahun, Import CSV, Excel & PDF dengan deteksi duplikat, Backup/Restore JSON berversi per akun, dan Laporan Bulanan PDF (termasuk Net Worth dan Burn Rate/Runway).
- **Tampilan Nominal:** Pilihan per perangkat di App Settings untuk menampilkan `Rp` atau tidak, dan menyingkat ribuan menjadi `K` secara tepat (`64,5 K`).

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Terapkan migrasi Cloudflare D1 lokal dan buat tipe binding:
   ```bash
   npm run cf:types
   npm run db:migrate:local
   ```
3. Jalankan server pengembangan lokal (berjalan pada runtime `workerd` Cloudflare):
   ```bash
   npm run dev
   ```
4. Jalankan pengujian & build produksi:
   ```bash
   npm run typecheck
   npm run test:run
   npm run build
   ```

## Deploy ke Cloudflare Workers & D1 Remote

1. Login Wrangler:
   ```bash
   npx wrangler login
   ```
2. Buat database Cloudflare D1 produksi:
   ```bash
   npx wrangler d1 create finrest-db
   ```
3. Salin `database_id` yang dihasilkan ke `wrangler.jsonc` pada bagian `d1_databases`.
4. Terapkan migrasi ke D1 remote lalu deploy:
   ```bash
   npm run db:migrate:remote
   npm run build
   npm run deploy
   ```
