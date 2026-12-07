# Task List: Finrest V1.1

Plan reference: [tasks/plan.md](./plan.md)
Source spec: [docs/PRD.md](../docs/PRD.md) & [spec/capability-map.md](../spec/capability-map.md)

---

## Phase 1: Foundation & Multi-User Auth

### Task 1: Inisialisasi proyek `vinext`, Cloudflare Workers, PWA & Vitest

**Description:** Menyiapkan fondasi proyek Finrest dengan `vinext` (Next.js App Router + TypeScript strict + Tailwind CSS) yang menarget Cloudflare Workers, konfigurasi `wrangler.jsonc` (binding D1 `DB`, `compatibility_flags: ["nodejs_compat"]`, `observability.enabled` & `observability.traces.enabled`), manifest PWA dasar, serta konfigurasi Vitest, ESLint, dan typecheck.

**Acceptance criteria:**
- [ ] Proyek berjalan di mode dev lokal dengan `vinext` dan `wrangler types` menghasilkan tipe binding `DB` tanpa hand-written `Env`.
- [ ] `wrangler.jsonc` memuat `compatibility_date` terbaru, `compatibility_flags: ["nodejs_compat"]`, `observability.enabled: true`, dan `observability.traces.enabled: true`.
- [ ] File `public/manifest.webmanifest` valid untuk install PWA dan perintah `test`, `lint`, `typecheck`, `build` tersedia di `package.json`.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Verifikasi halaman root terbuka di server dev lokal tanpa error konsol dan `worker-configuration.d.ts` tergenerasi dari `wrangler types`.

**Dependencies:** None

**Files likely touched:**
- `package.json`
- `wrangler.jsonc`
- `vite.config.ts`
- `tsconfig.json`
- `public/manifest.webmanifest`

**Estimated scope:** Medium (5 files + scaffold)

---

### Task 2: Skema Drizzle ORM, migrasi SQL Cloudflare D1 & helper batch atomik

**Description:** Mendefinisikan seluruh skema tabel inti Cloudflare D1 menggunakan Drizzle ORM (`users`, `sessions`, `password_reset_tokens`, `accounts`, `categories`, `transactions`, `budgets`, `debts`, `savings_goals`, `recurring_rules`, `payday_checklists`, `payday_checklist_items`), menghasilkan migrasi SQL awal lengkap dengan Partial Unique Index ketat 1-ke-1 pada `savings_goals(user_id, account_id) WHERE status = 'active'`, serta membuat helper akses DB & transaksi atomik `D1.batch()`.

**Acceptance criteria:**
- [ ] Seluruh nilai nominal menggunakan tipe `INTEGER` (tidak ada `REAL`/`FLOAT` untuk uang) dan seluruh tabel domain memiliki `user_id` dengan foreign key ke `users(id)` serta index terstruktur.
- [ ] Partial Unique Index 1-ke-1 aktif pada `savings_goals(user_id, account_id) WHERE status = 'active'` terpasang di migrasi SQL.
- [ ] Migrasi berhasil diterapkan ke database D1 lokal (`wrangler d1 migrations apply finrest-db --local`).

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/db-schema.test.ts`
- [ ] Build succeeds: `npm.cmd run typecheck`
- [ ] Manual check: Jalankan `npx.cmd wrangler d1 migrations apply finrest-db --local` dan verifikasi daftar tabel & index via `wrangler d1 execute`.

**Dependencies:** Task 1

**Files likely touched:**
- `drizzle.config.ts`
- `src/db/schema.ts`
- `src/db/index.ts`
- `drizzle/migrations/0000_init.sql`
- `tests/unit/db-schema.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 3: Utilitas kriptografi Web Crypto & manajemen token sesi

**Description:** Membangun modul kriptografi murni berbasis Web Crypto API (kompatibel penuh dengan Cloudflare Workers V8) untuk hashing password `PBKDF2-SHA256` dengan random salt per user, verifikasi constant-time, generator token sesi/reset acak kriptografis (`crypto.getRandomValues`), serta hashing SHA-256 token sebelum disimpan ke D1.

**Acceptance criteria:**
- [ ] Hashing password menggunakan random salt 16-byte unik dan >= 100.000 iterasi `PBKDF2-SHA256`.
- [ ] Verifikasi password & token memakai perbandingan waktu konstan (tanpa direct string compare pada secret).
- [ ] Token sesi & reset tidak pernah dihasilkan dengan `Math.random()`.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/crypto.test.ts`
- [ ] Build succeeds: `npm.cmd run typecheck`
- [ ] Manual check: Review kode memastikan tidak ada ketergantungan native Node C++ binary.

**Dependencies:** Task 1

**Files likely touched:**
- `src/lib/security/crypto.ts`
- `src/lib/security/csrf.ts`
- `tests/unit/crypto.test.ts`

**Estimated scope:** Small (3 files)

---

### Task 4: Modul `auth` inti (Register, Login, Session Cookie, Logout & Route Guard)

**Description:** Mengimplementasikan alur autentikasi multi-user lengkap: registrasi akun baru (disertai auto-seed kategori bawaan milik user dalam satu `D1.batch()`), login dengan validasi password + proteksi rate-limit dasar, cookie sesi `HttpOnly`/`SameSite=Lax` yang terverifikasi ke tabel `sessions`, logout, proteksi CSRF `Origin`, helper `requireAuth()`, serta halaman UI Login & Register.

**Acceptance criteria:**
- [ ] User baru dapat mendaftar dan otomatis mendapatkan set kategori bawaan miliknya sendiri.
- [ ] Login berhasil menetapkan cookie `HttpOnly`, memblokir email/password salah dengan pesan umum (tanpa membocorkan apakah email terdaftar), dan membatasi percobaan gagal berulang.
- [ ] Route aplikasi yang diproteksi otomatis mengarahkan pengguna belum login ke `/login`, dan logout langsung mencabut sesi di tabel `sessions`.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/auth.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Daftar 2 akun berbeda di browser, login, refresh halaman (sesi bertahan), lalu logout.

**Dependencies:** Task 2, Task 3

**Files likely touched:**
- `src/modules/auth/service.ts`
- `src/modules/auth/session.ts`
- `src/app/api/auth/[...action]/route.ts`
- `src/app/(auth)/login/page.tsx`
- `src/app/(auth)/register/page.tsx`
- `tests/integration/auth.test.ts`

**Estimated scope:** Medium (6 files - bagi route & UI bila perlu)

---

### Task 5: Pengaturan profil, ganti password & reset password token lokal/dev

**Description:** Menambahkan pengelolaan profil pengguna (nama tampilan, tanggal gajian default, status tanggungan untuk Dana Darurat, preferensi privasi), fitur ganti password di dalam akun (memverifikasi password lama dan mencabut sesi perangkat lain), fitur logout semua perangkat, serta alur reset password menggunakan token sekali pakai berbatas waktu (mode lokal/dev).

**Acceptance criteria:**
- [ ] Ganti password mewajibkan password lama valid dan otomatis menghapus semua sesi aktif selain sesi saat ini.
- [ ] Token reset password hanya berlaku 1 kali, kedaluwarsa dalam 30 menit, dan disimpan dalam bentuk hash di `password_reset_tokens`.
- [ ] Pengaturan profil tersimpan per user tanpa memengaruhi user lain.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/auth-profile.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Ubah profil & ganti password di halaman Pengaturan, lalu verifikasi login memakai password baru berhasil dan password lama ditolak.

**Dependencies:** Task 4

**Files likely touched:**
- `src/modules/auth/profile.ts`
- `src/app/api/auth/password/route.ts`
- `src/app/(app)/settings/page.tsx`
- `tests/integration/auth-profile.test.ts`

**Estimated scope:** Medium (4 files)

---

### Checkpoint 1: After Tasks 1-5 (Foundation & Auth)
- [ ] Seluruh unit & integration test lulus (`npm.cmd run test -- --run`)
- [ ] Migrasi Cloudflare D1 lokal berjalan bersih tanpa error
- [ ] Build & typecheck lulus tanpa peringatan kritis
- [ ] Multi-user daftar -> login -> ubah profil -> ganti password -> logout berfungsi end-to-end

---

## Phase 2: App Shell, Privacy Mode, Accounts & Cashflow

### Task 6: Penetapan `DESIGN.md`, App Shell responsif & Mode Privasi 1-Klik

**Description:** Menyusun arah desain visual Finrest (`DESIGN.md` bersama pengguna), membangun App Shell responsif mobile-first (sidebar desktop + navigasi bawah mobile), state standar `empty/loading/error`, formatter Rupiah IDR, serta komponen **Mode Privasi 1-Klik (`Shift + P`)** yang menyamarkan nominal (`Rp ••••••`) dan nomor rekening (`•••• 1234`) secara global dan persisten.

**Acceptance criteria:**
- [ ] Navigasi responsif berjalan mulus di viewport 375px (mobile) dan 1280px+ (desktop) tanpa horizontal overflow dan seluruh target sentuh >= 44px.
- [ ] Toggle Mode Privasi (klik tombol atau tekan `Shift + P`) langsung menyamarkan nominal Rupiah dan nomor rekening di seluruh komponen tanpa reload dan bertahan saat berpindah halaman.
- [ ] Semua komponen mematuhi kontras WCAG AA dan dapat dioperasikan penuh lewat keyboard.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/formatters.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Uji navigasi, fokus keyboard, dan toggle Mode Privasi di lebar 375px dan 1280px.

**Dependencies:** Task 4

**Files likely touched:**
- `DESIGN.md`
- `src/components/layout/AppShell.tsx`
- `src/components/privacy/PrivacyProvider.tsx`
- `src/lib/format/currency.ts`
- `tests/unit/formatters.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 7: Modul `accounts` (CRUD Rekening, Nomor Rekening, Salin 1-Klik & Arsip)

**Description:** Membangun repository tenant-scoped, API route, dan antarmuka pengelolaan rekening bank, e-wallet, dan kas tunai lengkap dengan nomor rekening, atas nama, peran rekening, saldo awal & berjalan, tombol **Salin Nomor Rekening 1-Klik**, masking saat Mode Privasi aktif, dan aturan arsip rekening.

**Acceptance criteria:**
- [ ] User dapat membuat, mengubah, dan mengarsipkan rekening dengan validasi nomor rekening wajib untuk bank/e-wallet/tabungan.
- [ ] Tombol Salin Nomor Rekening menyalin nomor asli ke clipboard (meski Mode Privasi sedang menyensor tampilan) dengan umpan balik konfirmasi.
- [ ] Tes integrasi membuktikan User A tidak bisa melihat, mengubah, atau mengarsipkan rekening milik User B.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/accounts.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Tambah 3 rekening (BCA Operasional, Jago Dana Darurat, GoPay), uji tombol Salin & Mode Privasi.

**Dependencies:** Task 2, Task 4, Task 6

**Files likely touched:**
- `src/modules/accounts/schema.ts`
- `src/modules/accounts/repository.ts`
- `src/app/api/accounts/route.ts`
- `src/app/(app)/accounts/page.tsx`
- `tests/integration/accounts.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 8: Fitur Transfer Antar Rekening atomik (`D1.batch()`)

**Description:** Mengimplementasikan fitur transfer saldo antar rekening milik user yang sama menggunakan transaksi atomik `D1.batch()`, termasuk dukungan biaya admin opsional (otomatis tercatat pada pengeluaran kategori Biaya Admin) serta jaminan transfer bersifat netral terhadap laporan income/expense bulanan.

**Acceptance criteria:**
- [ ] Transfer Rp X dari Rekening A ke Rekening B (dengan biaya admin Rp Y) mengurangi Rekening A sebesar `X + Y` dan menambah Rekening B sebesar `X` dalam 1 batch atomik.
- [ ] Sistem menolak transfer ke rekening yang sama atau ke rekening milik user lain (ownership check).
- [ ] Transaksi transfer tidak menambah angka Total Pemasukan maupun Total Pengeluaran (kecuali komponen biaya admin bila > 0).

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/transfer.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Lakukan transfer antar rekening di UI dengan dan tanpa biaya admin, lalu periksa perubahan saldo kedua rekening.

**Dependencies:** Task 7

**Files likely touched:**
- `src/modules/accounts/transfer.ts`
- `src/app/api/accounts/transfer/route.ts`
- `src/components/accounts/TransferModal.tsx`
- `tests/integration/transfer.test.ts`

**Estimated scope:** Small (4 files)

---

### Task 9: Modul `transactions` (Kategori `is_essential`, Arus Kas, Edit/Hapus Atomik & Filter)

**Description:** Membangun pengelolaan kategori pemasukan/pengeluaran (termasuk flag `is_essential`), form pencatatan cepat uang masuk dan uang keluar, edit dan hapus transaksi dengan rekalkulasi saldo atomik (`D1.batch()`), serta pencarian teks dan filter periode/rekening/tipe/kategori beserta ringkasan arus kas.

**Acceptance criteria:**
- [ ] Menambah, mengubah nominal/rekening, atau menghapus transaksi selalu memperbarui `current_balance` rekening terkait secara akurat dan atomik.
- [ ] Filter rentang tanggal, rekening, tipe transaksi, kategori, dan pencarian catatan menampilkan hasil tepat dan ringkasan Masuk/Keluar/Surplus/Savings Rate yang konsisten.
- [ ] Ownership check memblokir transaksi yang merujuk rekening atau kategori milik user lain.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/transactions.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Catat pemasukan & pengeluaran, edit nominalnya, hapus satu transaksi, dan verifikasi saldo rekening selalu cocok.

**Dependencies:** Task 7, Task 8

**Files likely touched:**
- `src/modules/transactions/schema.ts`
- `src/modules/transactions/repository.ts`
- `src/app/api/transactions/route.ts`
- `src/app/(app)/transactions/page.tsx`
- `tests/integration/transactions.test.ts`

**Estimated scope:** Medium (5 files)

---

### Checkpoint 2: After Tasks 6-9 (App Shell, Accounts & Cashflow)
- [ ] Seluruh unit & integration test lulus
- [ ] Rekening, salin nomor rekening, transfer atomik, dan arus kas bekerja mulus di mobile & desktop
- [ ] Isolasi data lintas user terverifikasi pada rekening, kategori, dan transaksi

---

## Phase 3: Budgets, Debt Strategy & 1-to-1 Savings

### Task 10: Modul `budgets` (Anggaran Bulanan, Salin Bulan Lalu & Peringatan 80%/100%)

**Description:** Mengimplementasikan penetapan batas anggaran bulanan per kategori pengeluaran, tombol "Salin Anggaran Bulan Lalu", kalkulasi realisasi pemakaian terhadap transaksi bulan berjalan, serta indikator peringatan bertingkat (`Aman <80%`, `Mendekati Batas 80-99%`, `Overbudget >=100%`).

**Acceptance criteria:**
- [ ] Setiap kategori pengeluaran hanya boleh memiliki 1 batas anggaran per bulan per user (`UNIQUE(user_id, category_id, month)`).
- [ ] Pemakaian 80% memicu status `Mendekati Batas` dan pemakaian >= 100% memicu status `Overbudget` lengkap dengan selisih nominal Rupiah.
- [ ] Salin bulan lalu menyalin seluruh target anggaran bulan sebelumnya ke bulan berjalan tanpa menimpa kategori yang sudah diatur.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/budgets.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Buat budget kategori Makan, catat pengeluaran hingga 85% dan 110%, lalu verifikasi perubahan status & peringatan.

**Dependencies:** Task 9

**Files likely touched:**
- `src/modules/budgets/service.ts`
- `src/app/api/budgets/route.ts`
- `src/app/(app)/budgets/page.tsx`
- `tests/integration/budgets.test.ts`

**Estimated scope:** Medium (4 files)

---

### Task 11: Mesin Kalkulasi Strategi Hutang murni (`src/lib/finance/debt-engine.ts`)

**Description:** Membangun mesin perhitungan strategi pelunasan hutang sebagai fungsi murni: urutan **Debt Avalanche**, **Debt Snowball**, dan **Custom Priority**, dukungan bunga `Efektif/Anuitas`, `Flat`, dan `0%`, mekanisme **Rollover** otomatis saat satu hutang lunas, deteksi amortisasi negatif (cicilan <= bunga), jadwal amortisasi bulan per bulan, serta perbandingan total bunga dan tanggal bebas hutang antar strategi.

**Acceptance criteria:**
- [ ] Simulasi Avalanche menghasilkan total bunga <= Snowball pada skenario multi-hutang dengan suku bunga berbeda.
- [ ] Rollover mengalihkan 100% cicilan hutang yang telah lunas ke hutang prioritas berikutnya pada bulan berikutnya.
- [ ] Kasus tepi (bunga 0%, extra payment 0, cicilan < bunga bulanan, hutang sudah lunas) tertangani tanpa infinite loop dan menghasilkan pesan peringatan jelas.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/debt-engine.test.ts`
- [ ] Build succeeds: `npm.cmd run typecheck`
- [ ] Manual check: Verifikasi cakupan unit test `debt-engine.ts` >= 95%.

**Dependencies:** Task 1

**Files likely touched:**
- `src/lib/finance/debt-engine.ts`
- `tests/unit/debt-engine.test.ts`

**Estimated scope:** Small (2 files)

---

### Task 12: Modul `debts` (CRUD Hutang, Simulasi Strategi UI & Bayar Cicilan Atomik)

**Description:** Menghubungkan mesin strategi hutang ke Cloudflare D1 dan UI: CRUD daftar hutang (termasuk rekening/VA tujuan bayar + salin cepat), tampilan perbandingan berdampingan **Minimum Only vs Avalanche vs Snowball vs Custom** dengan slider Dana Ekstra Bulanan, tabel jadwal pelunasan bulanan, serta aksi **Bayar Cicilan** atomik (`debt_payment` via `D1.batch()`).

**Acceptance criteria:**
- [ ] Mencatat pembayaran cicilan mengurangi saldo rekening pembayar, mencatat transaksi `debt_payment`, dan mengurangi `remaining_amount` hutang secara atomik.
- [ ] Hutang dengan `remaining_amount = 0` otomatis berubah status menjadi `paid_off` tanpa menghapus riwayat pembayaran.
- [ ] Mengubah dana ekstra bulanan langsung memperbarui estimasi tanggal bebas hutang dan penghematan bunga di UI.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/debts.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Input 3 hutang berbeda bunga & saldo, bandingkan Avalanche vs Snowball, lalu catat 1 pembayaran cicilan dan cek saldo rekening & sisa hutang.

**Dependencies:** Task 9, Task 11

**Files likely touched:**
- `src/modules/debts/repository.ts`
- `src/app/api/debts/route.ts`
- `src/app/api/debts/[id]/pay/route.ts`
- `src/app/(app)/debts/page.tsx`
- `tests/integration/debts.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 13: Modul `savings` (Pos Tabungan Ketat 1-ke-1, Buat Rekening Inline & Dana Darurat)

**Description:** Membangun pengelolaan Pos Tabungan yang menegakkan aturan ketat **1 Pos Tabungan Aktif = 1 Nomor Rekening Terpisah** (Partial Unique Index D1), form pembuatan rekening baru seketika jika belum punya rekening kosong, strategi alokasi (`50/30/20`, `Pay Yourself First`, `Target-Based`), serta **Kalkulator Dana Darurat Otomatis** berbasis pengeluaran kategori `is_essential` x pengali profil tanggungan.

**Acceptance criteria:**
- [ ] Upaya menghubungkan 2 pos tabungan aktif ke `account_id` yang sama ditolak oleh validasi layanan maupun indeks unik D1 dengan pesan error yang ramah.
- [ ] Saldo terkumpul pos tabungan selalu mencerminkan saldo aktual rekening khususnya secara real-time, lengkap dengan tampilan nama bank, nomor rekening, dan tombol Salin 1-klik.
- [ ] Kalkulator Dana Darurat menghitung rata-rata pengeluaran wajib (3 bulan terakhir atau override manual) x pengali profil dan menyediakan tombol terapkan sebagai pos Dana Darurat 1-ke-1.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/savings-planner.test.ts tests/integration/savings.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Buat 2 pos tabungan dengan rekening berbeda, uji penolakan saat mencoba memakai ulang rekening yang sudah dipakai, lalu uji Kalkulator Dana Darurat.

**Dependencies:** Task 9

**Files likely touched:**
- `src/lib/finance/savings-planner.ts`
- `src/modules/savings/repository.ts`
- `src/app/api/savings/route.ts`
- `src/app/(app)/savings/page.tsx`
- `tests/unit/savings-planner.test.ts`
- `tests/integration/savings.test.ts`

**Estimated scope:** Medium (6 files - pisahkan komponen kalkulator jika perlu)

---

### Checkpoint 3: After Tasks 10-13 (Budgets, Debts & 1-to-1 Savings)
- [ ] Seluruh unit & integration test lulus (termasuk uji constraint 1-ke-1 D1 dan mesin hutang)
- [ ] Alur budget, simulasi pelunasan hutang, dan pos tabungan 1-ke-1 berjalan mulus
- [ ] Build bersih tanpa error TypeScript

---

## Phase 4: Recurring, Reminders, Smart Split & Payday Checklist

### Task 14: Modul `recurring` (Transaksi Berulang & Pengingat Jatuh Tempo Gabungan)

**Description:** Membangun jadwal transaksi berulang untuk gaji dan tagihan rutin (mingguan, bulanan, tahunan; mode konfirmasi 1-klik & auto-post), menggabungkannya dengan jadwal jatuh tempo dari `debts` menjadi daftar Pengingat Jatuh Tempo (`Overdue`, `Hari Ini`, `H-1`, `H-3`, `7 Hari`), serta tombol aksi cepat "Catat / Bayar Sekarang".

**Acceptance criteria:**
- [ ] Menjalankan item berulang mencatat transaksi atomik ke rekening terkait dan otomatis memajukan `next_run_date` ke periode berikutnya tanpa duplikasi.
- [ ] Pengingat menggabungkan tagihan rutin & cicilan hutang aktif yang belum dibayar pada periode berjalan, diurutkan dari paling mendesak (`Overdue` teratas).
- [ ] Setelah cicilan hutang atau tagihan dibayar pada bulan berjalan, pengingat untuk bulan tersebut langsung berstatus selesai.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/recurring.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Buat jadwal gaji bulanan + tagihan listrik + jatuh tempo hutang, verifikasi badge status pengingat dan eksekusi 1-klik.

**Dependencies:** Task 9, Task 12

**Files likely touched:**
- `src/modules/recurring/service.ts`
- `src/app/api/recurring/route.ts`
- `src/app/api/reminders/route.ts`
- `src/app/(app)/recurring/page.tsx`
- `tests/integration/recurring.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 15: Mesin Smart Split 3 Fase (`src/lib/finance/smart-split.ts`)

**Description:** Membangun fungsi murni **Smart Split** yang menghitung surplus tersedia dari pemasukan dan merekomendasikan pembagian rasional antar Dana Darurat, Percepatan Hutang (Avalanche/Snowball), dan Pos Tabungan berdasarkan 3 fase kondisi keuangan pengguna, lengkap dengan dukungan override persentase manual yang tervalidasi.

**Acceptance criteria:**
- [ ] Fase 1 aktif bila Dana Darurat < 1x pengeluaran wajib bulanan (rekomendasi 70% Dana Darurat Awal / 30% prioritas lain).
- [ ] Fase 2 aktif bila Dana Darurat awal aman & ada hutang bunga > 12% p.a. (rekomendasi 65% ekstra hutang / 25% Dana Darurat / 10% tabungan).
- [ ] Fase 3 aktif bila bebas hutang berbunga tinggi (rekomendasi pemenuhan Dana Darurat penuh lalu distribusi ke pos tabungan tujuan), dan total pembagian selalu tepat sama dengan surplus (tidak ada selisih pembulatan yang hilang).

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/smart-split.test.ts`
- [ ] Build succeeds: `npm.cmd run typecheck`
- [ ] Manual check: Verifikasi seluruh skenario (surplus 0, defisit, fase 1/2/3, override manual) lulus unit test.

**Dependencies:** Task 11, Task 13

**Files likely touched:**
- `src/lib/finance/smart-split.ts`
- `tests/unit/smart-split.test.ts`

**Estimated scope:** Small (2 files)

---

### Task 16: Modul `planner` (UI Smart Split & Payday Transfer Checklist Atomik)

**Description:** Membangun halaman Perencana Hari Gajian yang menampilkan rekomendasi Smart Split (dengan slider penyesuaian manual) dan menghasilkan **Payday Transfer Checklist** berisi daftar transfer ke masing-masing rekening/VA cicilan hutang serta **Nomor Rekening Khusus 1-ke-1** tiap pos tabungan, lengkap tombol Salin dan **Tandai Sudah Ditransfer** yang mengeksekusi transaksi atomik `D1.batch()`.

**Acceptance criteria:**
- [ ] Setiap item checklist menampilkan nama tujuan, nama bank, nomor rekening/VA, tombol Salin 1-klik, nominal alokasi, dan status selesai/belum.
- [ ] Menekan "Tandai Sudah Ditransfer" pada item tabungan memindahkan saldo dari rekening gaji ke rekening pos tabungan 1-ke-1 secara atomik dan mencegah eksekusi ganda pada item yang sama.
- [ ] Menekan "Tandai Sudah Ditransfer" pada item hutang mencatat `debt_payment` dan memperbarui sisa pokok hutang secara atomik.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/planner.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Simulasikan hari gajian: input gaji -> generate Payday Checklist -> salin nomor rekening -> tandai semua item selesai -> cek saldo seluruh rekening & progres tabungan/hutang.

**Dependencies:** Task 12, Task 13, Task 15

**Files likely touched:**
- `src/modules/planner/repository.ts`
- `src/app/api/planner/checklists/route.ts`
- `src/app/api/planner/checklists/[itemId]/execute/route.ts`
- `src/app/(app)/planner/page.tsx`
- `tests/integration/planner.test.ts`

**Estimated scope:** Medium (5 files)

---

### Checkpoint 4: After Tasks 14-16 (Recurring & Payday Strategy)
- [ ] Seluruh unit & integration test lulus
- [ ] Alur Gaji -> Smart Split -> Payday Transfer Checklist -> mutasi atomik terverifikasi mulus
- [ ] Pengingat jatuh tempo gabungan muncul tepat waktu tanpa duplikasi

---

## Phase 5: Dashboard & Analytics

### Task 17: Mesin Analitik Tren 6-12 Bulan, Burn Rate & Skor Kesehatan Finansial

**Description:** Membangun fungsi kalkulasi murni untuk agregasi tren arus kas & Net Worth 6-12 bulan, perhitungan **Burn Rate & Runway**, perbandingan kategori pengeluaran terbesar bulan ini vs rata-rata 3 bulan terakhir, serta **Skor Kesehatan Finansial (0-100)** berbasis 4 pilar transparan (Savings Rate 25, DTI 25, Dana Darurat 25, Kepatuhan Budget 25) lengkap dengan saran aksi konkret.

**Acceptance criteria:**
- [ ] Setiap pilar skor dihitung transparan dengan batas minimum 0 dan maksimum 25; total skor selalu dalam rentang 0-100.
- [ ] Jika user belum mengatur budget bulanan, pilar Kepatuhan Budget tidak memberi penalti palsu dan menampilkan status "Belum diatur" beserta saran setup.
- [ ] Burn Rate & Runway menangani kasus pengeluaran 0 atau saldo likuid 0 secara aman (tanpa `Infinity` atau `NaN`).

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/health-score.test.ts`
- [ ] Build succeeds: `npm.cmd run typecheck`
- [ ] Manual check: Verifikasi semua 4 label kondisi (`Perlu Perhatian`, `Cukup Sehat`, `Sehat`, `Sangat Sehat`) dan rekomendasi pilar terlemah.

**Dependencies:** Task 10, Task 12, Task 13

**Files likely touched:**
- `src/lib/finance/health-score.ts`
- `src/lib/finance/analytics.ts`
- `tests/unit/health-score.test.ts`

**Estimated scope:** Small (3 files)

---

### Task 18: Halaman Dashboard Ringkasan & Halaman Analitik (Recharts + Mode Privasi)

**Description:** Membangun halaman utama Dashboard (KPI Net Worth, Arus Kas Bulan Ini, Total Tabungan, Total Sisa Hutang, peringatan budget >=80%, pengingat jatuh tempo terdekat, shortcut Payday Checklist) dan halaman Analitik (grafik Recharts tren 6 & 12 bulan, tren Net Worth vs Hutang, breakdown kategori, Burn Rate/Runway, dan kartu Skor Kesehatan Finansial) dengan dukungan penuh Mode Privasi 1-Klik.

**Acceptance criteria:**
- [ ] Seluruh angka KPI, rasio DTI/Savings Rate, dan titik grafik berasal 100% dari data aktual user di Cloudflare D1 (termasuk empty state informatif untuk user baru).
- [ ] Saat Mode Privasi aktif, seluruh nilai KPI, sumbu/tooltip grafik, dan detail angka disamarkan tanpa error render.
- [ ] Semua grafik responsif rapi di layar mobile 375px maupun desktop 1280px+.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/analytics.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Uji Dashboard & Analitik pada akun kosong (empty state) dan akun berisi data multi-bulan, lalu aktifkan Mode Privasi.

**Dependencies:** Task 6, Task 14, Task 16, Task 17

**Files likely touched:**
- `src/modules/analytics/service.ts`
- `src/app/api/analytics/route.ts`
- `src/app/(app)/dashboard/page.tsx`
- `src/app/(app)/analytics/page.tsx`
- `tests/integration/analytics.test.ts`

**Estimated scope:** Medium (5 files)

---

### Checkpoint 5: After Tasks 17-18 (Dashboard & Analytics)
- [ ] Seluruh unit & integration test lulus
- [ ] Dashboard dan grafik 6-12 bulan akurat serta mendukung Mode Privasi penuh
- [ ] Empty state untuk user baru yang baru mendaftar tampil jelas dan mengarahkan onboarding

---

## Phase 6: Data Portability, PDF & Release Readiness

### Task 19: Export & Import CSV/Excel (`.xlsx`) dengan Deteksi Duplikat

**Description:** Mengimplementasikan fitur ekspor riwayat transaksi (sesuai filter/rentang tanggal) ke `.csv` dan `.xlsx`, serta alur impor 3 langkah (Unggah File -> Pemetaan Kolom & Rekening Default -> Preview Validasi & Deteksi Duplikat) yang menyimpan baris terpilih dalam chunk batch atomik di D1.

**Acceptance criteria:**
- [ ] File ekspor CSV & XLSX dapat dibuka rapi di Excel/Google Sheets dengan format tanggal & nominal IDR benar.
- [ ] Deteksi duplikat menandai baris yang cocok dengan kombinasi `(date, amount, account_id, normalized_note)` dan mencegah impor ganda kecuali diizinkan eksplisit.
- [ ] Impor batch memperbarui `current_balance` rekening tujuan secara atomik dan menolak baris dengan nominal tidak valid.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/unit/csv-import.test.ts tests/integration/import-export.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Ekspor transaksi ke CSV/XLSX, lalu impor kembali file yang sama dan pastikan duplikat terdeteksi otomatis.

**Dependencies:** Task 9

**Files likely touched:**
- `src/lib/portability/spreadsheet.ts`
- `src/app/api/portability/import/route.ts`
- `src/components/portability/ImportWizard.tsx`
- `tests/unit/csv-import.test.ts`
- `tests/integration/import-export.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 20: Backup/Restore JSON Berversi & Generator Laporan Bulanan PDF

**Description:** Membangun fitur Backup penuh seluruh data milik user ke 1 file `.json` berversi (`schema_version`), Restore JSON dengan validasi Zod ketat & konfirmasi eksplisit (hanya memulihkan data milik user yang sedang login), serta generator **Laporan Finansial Bulanan PDF** (Net Worth, Arus Kas, Budget, Hutang, Pos Tabungan 1-ke-1 dengan opsi nomor rekening tersensor/penuh, dan Skor Kesehatan).

**Acceptance criteria:**
- [ ] Backup JSON hanya memuat data milik `session.userId` dan tidak menyertakan `password_hash`, `password_salt`, atau `sessions`.
- [ ] Restore JSON memvalidasi skema Zod, berjalan atomik hanya untuk data milik user login, dan tidak pernah menyentuh baris user lain.
- [ ] Laporan Bulanan PDF terunduh rapi dalam 1 klik dengan pilihan menyensor atau menampilkan penuh nomor rekening tabungan.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run tests/integration/backup-restore.test.ts`
- [ ] Build succeeds: `npm.cmd run build`
- [ ] Manual check: Unduh backup JSON, uji restore ke akun test, dan buka file Laporan Bulanan PDF untuk verifikasi tata letak.

**Dependencies:** Task 18, Task 19

**Files likely touched:**
- `src/modules/portability/backup.ts`
- `src/lib/portability/pdf-report.ts`
- `src/app/api/portability/backup/route.ts`
- `src/app/(app)/reports/page.tsx`
- `tests/integration/backup-restore.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 21: E2E Multi-User (Playwright), Audit Mobile/A11y & Kesiapan Deploy Cloudflare

**Description:** Menulis dan menjalankan Playwright E2E untuk seluruh perjalanan inti multi-user (registrasi 2 akun + verifikasi isolasi, transaksi, transfer, budget, strategi hutang, tabungan 1-ke-1, Payday Checklist, Mode Privasi, export/PDF), melakukan audit mobile 375px & keyboard/WCAG AA, serta memverifikasi bundle Cloudflare Workers dan mendokumentasikan langkah provisioning D1 remote & deploy.

**Acceptance criteria:**
- [ ] Seluruh Playwright E2E test lulus tanpa error konsol browser.
- [ ] Verifikasi isolasi multi-user (User A vs User B) lulus pada level API dan UI.
- [ ] Build produksi Cloudflare Workers (`npm.cmd run build`) lulus bersih dan panduan deploy Cloudflare D1 (`README.md`) akurat & terverifikasi.

**Verification:**
- [ ] Tests pass: `npm.cmd run test -- --run` & `npm.cmd run test:e2e`
- [ ] Build succeeds: `npm.cmd run build` & `npm.cmd run lint` & `npm.cmd run typecheck`
- [ ] Manual check: Click-through seluruh elemen interaktif pada mobile (375px) dan desktop (1280px+).

**Dependencies:** Task 20

**Files likely touched:**
- `e2e/finrest-core.spec.ts`
- `e2e/multi-user-isolation.spec.ts`
- `README.md`

**Estimated scope:** Medium (3 files)

---

### Checkpoint 6: Complete (Release V1.1)
- [ ] Seluruh 12 Kriteria Keberhasilan di [docs/PRD.md](../docs/PRD.md) terpenuhi
- [ ] Semua unit test, integration test, dan Playwright E2E test lulus
- [ ] Build Cloudflare Workers + migrasi D1 siap deploy
- [ ] Siap untuk review akhir pengguna
