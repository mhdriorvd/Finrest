# PRD: Finrest (Aplikasi Pengaturan Finansial Multi-User) - V1.1

Status: Disetujui (Approved V1.1 - Siap Tahap Perencanaan & Implementasi)
Tanggal: 7 Desember 2026
Workspace: `Finrest`

---

## 1. Ringkasan Produk & Tujuan (Objective)

**Finrest** adalah aplikasi web responsif (PWA) **multi-user** berbasis ekosistem **Cloudflare (Cloudflare Workers + Cloudflare D1)** untuk mengatur keuangan secara menyeluruh: mencatat uang masuk dan uang keluar, mengontrol anggaran bulanan, menjalankan strategi pelunasan hutang secara matematis, serta membangun tabungan disiplin dengan aturan ketat **1 Pos Tabungan = 1 Nomor Rekening Terpisah** yang dilengkapi panduan transfer hari gajian (Payday Transfer Checklist).

### Masalah yang Diselesaikan
1. **Arus kas tidak terukur:** Pengguna sulit melacak kebocoran pengeluaran harian dan tidak tahu berapa surplus riil yang tersedia setiap bulan.
2. **Pembayaran hutang tanpa strategi:** Membayar cicilan sekadar minimum tanpa urutan prioritas membuat beban bunga menumpuk dan bebas hutang tertunda bertahun-tahun.
3. **Dana tabungan tercampur di satu rekening:** Uang tabungan sering terpakai karena berada di rekening operasional yang sama. Aturan ketat 1-ke-1 per nomor rekening memastikan batas fisik yang jelas antar tujuan finansial.
4. **Kebingungan membagi surplus di hari gajian:** Pengguna sering ragu apakah surplus bulan ini harus masuk ke dana darurat, percepatan hutang, atau pos tabungan tertentu, serta repot menghitung dan menyalin nomor rekening satu per satu saat transfer.

### Keputusan Produk & Arsitektur Terkonfirmasi (V1.1)
- **Platform:** Web App responsif (mobile-first, optimal di HP & desktop, dapat di-install sebagai PWA).
- **Model Pengguna:** **Multi-User Platform** dengan sistem autentikasi penuh (registrasi, login, manajemen sesi, ganti password, pemulihan akun) sehingga banyak pengguna dapat memakai aplikasi yang sama dengan isolasi data pribadi yang ketat per pengguna.
- **Database & Infrastruktur:** **Cloudflare D1** (Serverless SQLite) + **Drizzle ORM** + **Next.js (App Router)** yang dijalankan dan di-deploy ke **Cloudflare Workers** menggunakan **`vinext`** (rekomendasi resmi Cloudflare untuk proyek Next.js baru di Workers), sehingga data cepat diakses dan sinkron lintas perangkat (HP & desktop).
- **Pemetaan Tabungan:** **Ketat 1-ke-1** (setiap pos tabungan wajib terhubung ke tepat 1 rekening dengan nomor rekening terpisah) + **Payday Transfer Checklist**.
- **Fitur Tambahan Terpilih Masuk V1:**
  1. Budgeting bulanan per kategori & peringatan batas (80% / 100%).
  2. Pengingat jatuh tempo cicilan & transaksi berulang (gaji, tagihan rutin).
  3. Kalkulator Dana Darurat otomatis & Smart Split (prioritas Hutang vs Tabungan).
  4. Mode Privasi 1-klik (sembunyikan nominal Rupiah & sensor nomor rekening).
  5. Analitik tren 6-12 bulan & Skor Kesehatan Finansial (DTI, Burn Rate, Savings Rate).
  6. Export/Import CSV/Excel, backup/restore JSON, & laporan bulanan PDF.

---

## 2. Peta Kapabilitas & Modul (Capability Map)

Sistem dibagi menjadi 10 modul terpisah dengan dependensi satu arah (terdokumentasi juga di [capability-map.md](../spec/capability-map.md)):

| Module ID | Tanggung Jawab Utama | Dependensi |
|---|---|---|
| `auth` | Registrasi multi-user, login, sesi cookie HttpOnly di D1, ganti/reset password, proteksi rate-limit, profil, dan enforcement isolasi `user_id` | Tidak ada |
| `accounts` | CRUD rekening bank/e-wallet/kas per user, nomor rekening, salin cepat, masking, saldo berjalan, transfer antar rekening | `auth` |
| `transactions` | Pencatatan uang masuk, uang keluar, transfer, bayar hutang, setor tabungan, kategori, filter/pencarian, rekalkulasi saldo atomik (`D1.batch`) | `accounts` |
| `budgets` | Batas anggaran bulanan per kategori, pelacakan realisasi, salin bulan lalu, dan peringatan batas 80% / 100% | `transactions` |
| `debts` | Daftar hutang, mesin strategi pelunasan (Avalanche, Snowball, Custom), simulasi extra payment & rollover, pencatatan cicilan | `accounts`, `transactions` |
| `savings` | Pos tabungan ketat 1-ke-1 ke nomor rekening terpisah, aturan alokasi menabung, dan Kalkulator Dana Darurat otomatis | `accounts`, `transactions` |
| `recurring` | Jadwal transaksi berulang (gaji, tagihan rutin) dan pengingat jatuh tempo cicilan hutang & tagihan | `accounts`, `transactions`, `debts` |
| `planner` | Mesin Smart Split (Dana Darurat vs Hutang vs Tabungan) dan Payday Transfer Checklist eksekusi 1-klik | `accounts`, `transactions`, `debts`, `savings` |
| `analytics` | Ringkasan Home, arus kas, DTI, Savings Rate, Net Worth & Burn Rate (untuk Laporan PDF), grafik tren 6-12 bulan, Skor Kesehatan Finansial, dan Mode Privasi 1-klik | `accounts`, `transactions`, `budgets`, `debts`, `savings`, `recurring` |
| `data-portability` | Export/Import CSV & Excel (dengan deteksi duplikat), Backup/Restore JSON penuh per user, dan Laporan Bulanan PDF | `accounts`, `transactions`, `budgets`, `debts`, `savings`, `recurring`, `analytics` |

**Urutan Pembangunan (Build Order):**
1. `auth`
2. `accounts`
3. `transactions`
4. `budgets`, `debts`, `savings` (dapat paralel)
5. `recurring`, `planner` (dapat paralel)
6. `analytics`
7. `data-portability`

---

## 3. Spesifikasi Fungsional V1.1

### 3.1 Sistem Login Multi-User, Keamanan & Profil (`auth`)
- **Registrasi & Login:** Pengguna baru dapat mendaftar menggunakan email, nama tampilan, dan password kuat (minimal 8 karakter). Saat pendaftaran berhasil, sistem otomatis membuatkan kategori bawaan default milik pengguna tersebut agar langsung siap pakai.
- **Manajemen Sesi Aman (Cloudflare Workers + D1):**
  - Hashing password menggunakan **Web Crypto API** (`PBKDF2-SHA256` dengan random salt per user dan iterasi tinggi, kompatibel penuh di runtime V8 Cloudflare Workers tanpa native C++ binary).
  - Sesi disimpan dalam tabel `sessions` di Cloudflare D1 (token acak kriptografis disimpan dalam bentuk SHA-256 hash), dikirim ke browser melalui cookie `HttpOnly`, `Secure`, `SameSite=Lax`.
  - Fitur **Logout**, **Logout dari Semua Perangkat**, **Ganti Password** (otomatis mencabut sesi lain), dan alur **Reset Password** (token sekali pakai berbatas waktu).
  - Proteksi dasar terhadap brute-force pada endpoint login & registrasi (tracking percobaan gagal / rate limit) serta pemeriksaan `Origin` untuk mencegah CSRF.
- **Isolasi Data Antar Pengguna (Strict Multi-Tenant Isolation):**
  - Karena Cloudflare D1 (SQLite) tidak menggunakan Row Level Security (RLS) seperti PostgreSQL, seluruh query baca, ubah, dan hapus di sisi server **wajib** memakai `session.userId` yang terverifikasi dan menyertakan klausa `WHERE user_id = ?`.
  - Setiap operasi tulis wajib melakukan pemeriksaan kepemilikan (*ownership check*) terhadap semua foreign key (`account_id`, `destination_account_id`, `category_id`, `debt_id`, `savings_goal_id`) agar tidak terjadi akses silang antar user (IDOR).
- **Pengaturan Profil:** Nama tampilan, foto, status tanggungan dan target bulan dana darurat (`Lajang tanpa tanggungan`, `Lajang dengan tanggungan`, `Menikah tanpa anak`, `Menikah dengan anak`, `Pendapatan tidak tetap`). Tanggal gajian default dan preferensi Mode Privasi default tetap tersimpan di database, tetapi tidak lagi diatur di App Settings: tidak ada fitur yang membaca tanggal gajian, dan ikon mata diingat per perangkat.
- **Tampilan Nominal (per perangkat):** `Show Rp` (bawaan menyala) dan `Shorten thousands to K` (bawaan mati). K selalu tepat tanpa pembulatan (`1.500 K`, `64,5 K`). Kolom isian, PDF, Excel, CSV dan sumbu grafik tetap memakai angka penuh.
- **Reset Semua Data:** Menghapus semua rekening, transaksi, anggaran, hutang, pos tabungan, tagihan rutin dan checklist gajian milik pengguna dalam satu batch, lalu mengembalikan kategori bawaan. Login, nama, foto dan pengaturan dana darurat tetap ada. Sebelum reset tersedia unduhan backup, dan reset bisa dibatalkan lewat Undo selama halaman masih terbuka (`POST /api/portability/reset`).

### 3.2 Manajemen Rekening & Nomor Rekening (`accounts`)
- Mendukung jenis rekening: `Rekening Operasional`, `Rekening Tabungan (Khusus Pos)`, `E-Wallet`, `Rekening Bayar Hutang`, dan `Kas Tunai`.
- Atribut wajib/opsional:
  - Nama label rekening (contoh: "BCA Gaji", "Jago Dana Darurat", "Blu DP Rumah").
  - Nama bank / penyedia (daftar preset bank & e-wallet Indonesia + input kustom).
  - **Nomor rekening / nomor akun** (wajib untuk bank/e-wallet dan wajib untuk rekening tabungan; opsional untuk kas tunai).
  - Nama pemilik (atas nama), saldo awal (`INTEGER` IDR), saldo aktual terhitung otomatis, warna identitas rekening, dan status (`Aktif` / `Arsip`).
- **Salin Nomor Rekening 1-Klik:** Setiap tampilan nomor rekening menyediakan tombol salin ke clipboard dengan notifikasi konfirmasi singkat.
- **Masking Nomor Rekening:** Nomor rekening disensor (`•••• 4821`) secara otomatis saat Mode Privasi aktif, dengan tetap menyediakan tombol salin nomor rekening asli saat pengguna membutuhkannya untuk transfer.
- **Transfer Antar Rekening:** Mengurangi saldo rekening asal, menambah saldo rekening tujuan, mendukung biaya admin opsional (otomatis tercatat sebagai pengeluaran kategori `Biaya Admin`), dan **netral** terhadap total pemasukan/pengeluaran bulanan.
- **Aturan Arsip:** Rekening yang sudah memiliki riwayat transaksi atau sedang terhubung ke pos tabungan aktif tidak dapat dihapus permanen; pengguna dapat mengarsipkannya setelah melepas/menutup pos tabungan terkait.

### 3.3 Arus Kas - Uang Masuk & Uang Keluar (`transactions`)
- Lima tipe transaksi yang konsisten secara akuntansi:
  1. `income` (Uang Masuk): menambah saldo rekening tujuan.
  2. `expense` (Uang Keluar): mengurangi saldo rekening asal.
  3. `transfer` (Transfer Antar Rekening): memindahkan saldo dari rekening asal ke tujuan (bukan income/expense).
  4. `debt_payment` (Bayar Hutang): mengurangi saldo rekening asal dan mengurangi sisa pokok hutang tertentu (mencatat komponen pokok & bunga).
  5. `saving_contribution` (Setor Tabungan): memindahkan saldo dari rekening sumber ke rekening khusus pos tabungan tertentu (atau setoran langsung) yang menambah progres pos tabungan.
- Kategori bawaan per pengguna (pemasukan: Gaji, Bisnis/Freelance, Bonus, Hasil Investasi, Lainnya; pengeluaran wajib: Tempat Tinggal/Kos/KPR, Makanan Pokok, Transportasi, Listrik/Air/Internet, Kesehatan, Pendidikan; pengeluaran keinginan: Jajan/Kafe, Hiburan, Belanja, Langganan; finansial: Cicilan Hutang, Biaya Admin, Donasi) + CRUD kategori kustom dengan flag `is_essential` (Wajib vs Keinginan, dipakai oleh Kalkulator Dana Darurat dan aturan 50/30/20).
- Pencarian teks (berdasarkan catatan/deskripsi) serta filter multi-kriteria (rentang tanggal, rekening, tipe transaksi, kategori).
- Edit dan hapus transaksi selalu memicu rekalkulasi atomik pada saldo rekening, sisa pokok hutang, dan progres pos tabungan melalui `D1Database.batch()`.

### 3.4 Budgeting Bulanan & Peringatan Batas (`budgets`)
- Pengguna dapat menetapkan batas anggaran bulanan (Rp) per kategori pengeluaran (atau menyalin otomatis dari anggaran bulan sebelumnya).
- Tampilan progres tiap kategori anggaran: Terpakai (Rp), Sisa Anggaran (Rp), Persentase pemakaian (%).
- **Sistem Peringatan Bertingkat:**
  - `< 80%`: Status `Aman`.
  - `80% - 99%`: Status `Mendekati Batas` (indikator peringatan visual muncul di halaman Budget & Dashboard).
  - `>= 100%`: Status `Melebihi Batas / Overbudget` (menampilkan selisih kelebihan dalam Rupiah dan memengaruhi komponen skor kepatuhan anggaran di Skor Kesehatan Finansial).
- Opsi **Salin Bulan Lalu** agar pengguna tidak perlu mengetik ulang seluruh anggaran setiap awal bulan.

### 3.5 Strategi Pembayaran Hutang (`debts`)
- Manajemen daftar hutang lengkap:
  - Nama hutang, kreditor, jenis (`Kartu Kredit`, `PayLater`, `KTA`, `KPR`, `Kendaraan`, `Pinjaman Pribadi`, `Lainnya`).
  - Pokok awal, sisa pokok berjalan, suku bunga tahunan (`% p.a.`), jenis bunga (`Efektif/Anuitas`, `Flat`, `0% Tanpa Bunga`).
  - Pembayaran minimum bulanan, tanggal jatuh tempo (1-31).
  - Rekening pembayar default serta informasi **Rekening Tujuan Pembayaran / Nomor Virtual Account** (Nama Bank + Nomor Rekening/VA + tombol salin) untuk mempercepat proses bayar cicilan.
- **Mesin Strategi Pelunasan (Debt Payoff Engine):**
  1. **Debt Avalanche:** Memprioritaskan dana ekstra ke hutang dengan suku bunga tertinggi untuk meminimalkan total biaya bunga.
  2. **Debt Snowball:** Memprioritaskan dana ekstra ke hutang dengan sisa saldo terkecil untuk mempercepat jumlah hutang yang lunas (efek psikologis).
  3. **Custom Priority:** Pengguna menentukan urutan prioritas manual (drag/reorder).
- **Simulasi & Rollover Schedule:**
  - Input "Dana Ekstra Bayar Hutang per Bulan" (dapat diambil otomatis dari rekomendasi Smart Split).
  - Mekanisme **Rollover**: saat satu hutang lunas, seluruh cicilan minimum + dana ekstranya otomatis digulirkan menambah pembayaran hutang prioritas berikutnya.
  - Perbandingan berdampingan **Minimum Only vs Avalanche vs Snowball vs Custom**: Tanggal Bebas Hutang, Total Bulan, Total Bunga Dibayar, dan Total Penghematan Bunga.
  - Tabel jadwal pembayaran per bulan (perincian cicilan pokok, bunga, dan sisa pokok tiap hutang).
- Aksi **Bayar Cicilan** langsung dari daftar hutang atau pengingat jatuh tempo yang otomatis membuat transaksi `debt_payment` dan memperbarui sisa pokok hutang serta saldo rekening pembayar secara atomik.

### 3.6 Strategi Menabung Ketat 1-ke-1 per Nomor Rekening & Dana Darurat (`savings`)
- **Aturan Ketat 1-ke-1 (Database-Enforced di Cloudflare D1):**
  - Setiap Pos Tabungan aktif **wajib** dipetakan ke tepat **1 Rekening Tabungan dengan Nomor Rekening terpisah**, ditegakkan di level SQLite/D1 lewat Partial Unique Index:
    `CREATE UNIQUE INDEX idx_savings_goals_active_account ON savings_goals(user_id, account_id) WHERE status = 'active';`
  - Satu rekening yang sudah dipakai oleh pos tabungan aktif **tidak dapat** dipilih lagi oleh pos tabungan lain.
  - Jika pengguna membuat pos tabungan baru dan belum memiliki rekening kosong, form menyediakan alur cepat **"Buat Rekening Baru Sekaligus"** (input Nama Bank, Nama Rekening, Nomor Rekening, Saldo Awal) dalam satu langkah atomik.
  - Saldo terkumpul pos tabungan selalu terikat sinkron dengan saldo aktual rekening khususnya, sehingga angka di aplikasi mencerminkan kenyataan fisik di bank.
- **Atribut Pos Tabungan:** Nama tujuan, jenis pos (`Dana Darurat` atau `Tujuan Umum`), target nominal (Rp), tanggal target (opsional), prioritas (`Tinggi`, `Sedang`, `Rendah`), aturan setoran (persentase pemasukan atau nominal tetap bulanan), rekening & nomor rekening tujuan (lengkap tombol salin).
- **Strategi Alokasi Menabung:**
  1. **Persentase Pemasukan:** Mendukung preset `50/30/20` (Kebutuhan/Keinginan/Tabungan & Hutang) atau persentase kustom per pos.
  2. **Pay Yourself First:** Alokasi nominal tetap yang disisihkan di awal saat pemasukan diterima.
  3. **Target-Based Planner:** Menghitung setoran bulanan minimum dari `(Target - Saldo Saat Ini) / Sisa Bulan`, atau menghitung estimasi bulan tercapai dari setoran rutin saat ini.
- **Kalkulator Dana Darurat Otomatis:**
  - Menghitung otomatis `Rata-rata Pengeluaran Wajib Bulanan` dari riwayat transaksi kategori `is_essential = 1` (3 bulan terakhir, dengan opsi override manual jika pengguna baru belum punya riwayat 3 bulan).
  - Mengalikan dengan faktor profil tanggungan:
    - Lajang tanpa tanggungan: `3x` sampai `6x` (default `6x`, bisa disesuaikan)
    - Lajang dengan tanggungan / Menikah tanpa anak: `6x` sampai `9x` (default `6x`)
    - Menikah dengan anak / Pendapatan tidak tetap: `9x` sampai `12x` (default `12x`)
  - Menyediakan tombol 1-klik **"Terapkan sebagai Pos Tabungan Dana Darurat"** (yang tetap mewajibkan pemilihan/pembuatan 1 nomor rekening khusus Dana Darurat).

### 3.7 Transaksi Berulang & Pengingat Jatuh Tempo (`recurring`)
- **Transaksi Berulang (Recurring Templates):**
  - Jadwal rutin untuk pemasukan tetap (gaji, uang sewa) dan pengeluaran tetap (listrik, internet, kos, langganan, premi asuransi).
  - Frekuensi: Mingguan, Bulanan (tanggal tertentu), atau Tahunan.
  - Mode eksekusi: **Konfirmasi 1-Klik** (muncul di daftar "Siap Dicatat" pada tanggal jatuh tempo agar pengguna tetap mengontrol kebenaran nominal tagihan fluktuatif) atau **Catat Otomatis** (dijalankan saat pengguna membuka aplikasi atau via Cloudflare Workers Cron Trigger untuk nominal pasti).
- **Pengingat Jatuh Tempo (Due Date Reminders):**
  - Menggabungkan tanggal jatuh tempo dari `debts` (cicilan hutang) dan `recurring` (tagihan rutin).
  - Menampilkan daftar tagihan/cicilan jatuh tempo dalam 7 hari ke depan, status `H-3`, `H-1`, `Hari Ini`, dan `Terlambat (Overdue)` pada Dashboard dan halaman Pengingat.
  - Tombol aksi cepat **Bayar Sekarang** (langsung menampilkan nomor rekening/VA tujuan jika ada, lalu mencatat transaksi dan menandai periode bulan ini selesai).

### 3.8 Smart Split & Payday Transfer Checklist (`planner`)
- **Mesin Smart Split (Optimasi Surplus: Dana Darurat vs Hutang vs Tabungan):**
  - Menghitung `Surplus Tersedia = Pemasukan Bulan Ini (atau Gaji Terpilih) - Total Pengeluaran Wajib / Budget - Total Cicilan Minimum Hutang`.
  - Memberikan rekomendasi pembagian surplus berbasis 3 fase finansial yang transparan:
    1. **Fase 1 (Jaring Pengaman Awal):** Jika Dana Darurat < `1x` pengeluaran wajib bulanan -> sarankan `70%` surplus ke Dana Darurat Awal dan `30%` ke percepatan hutang/tabungan prioritas.
    2. **Fase 2 (Tumpas Hutang Bunga Tinggi):** Jika Dana Darurat awal sudah aman (`>= 1x`) dan terdapat hutang aktif berbunga tinggi (`> 12% p.a.` seperti Kartu Kredit/PayLater/KTA mahal) -> sarankan `65%` surplus sebagai dana ekstra pelunasan hutang (sesuai urutan Avalanche/Snowball aktif), `25%` melanjutkan Dana Darurat hingga target penuh, dan `10%` ke pos tabungan prioritas.
    3. **Fase 3 (Stabil & Akselerasi Tabungan):** Jika bebas hutang berbunga tinggi -> sarankan pemenuhan Dana Darurat penuh (`50%` jika belum penuh) dan sisanya didistribusikan ke seluruh pos tabungan tujuan sesuai bobot/target (plus opsional percepatan hutang bunga rendah seperti KPR).
  - Pengguna selalu dapat mengubah persentase/nominal secara manual lewat slider atau input angka; aplikasi memvalidasi agar total alokasi tidak melebihi surplus tersedia.
- **Payday Transfer Checklist:**
  - Menghasilkan daftar instruksi pemindahan dana per bulan / per peristiwa gajian:
    - Kelompok A: Pembayaran Cicilan & Ekstra Hutang (Nama Hutang, Bank/VA Tujuan, Nomor Rekening/VA + tombol Salin, Nominal).
    - Kelompok B: Setoran Pos Tabungan (Nama Pos, Nama Bank, **Nomor Rekening Khusus 1-ke-1** + tombol Salin, Nominal).
  - Setiap baris memiliki tombol **Tandai Sudah Ditransfer** yang mengeksekusi transaksi `debt_payment` atau `saving_contribution` dari rekening gaji ke rekening tujuan dalam satu batch D1 atomik, dan menampilkan progres penyelesaian checklist (misal `3 dari 5 transfer selesai`).

### 3.9 Dashboard, Analitik 6-12 Bulan, Skor Kesehatan & Mode Privasi (`analytics`)
- **Mode Privasi 1-Klik (Discreet Mode):**
  - Tombol toggle (ikon mata) selalu tersedia di navigasi utama + shortcut keyboard (`Shift + P`).
  - Saat aktif: seluruh nominal uang di seluruh halaman dan tooltip grafik disamarkan menjadi `Rp ••••••`, dan seluruh nomor rekening ditampilkan tersensor (`•••• 1234`). Preferensi tersimpan lokal di browser & bisa disinkronkan dengan preferensi profil.
- **Dashboard Ringkasan:**
  - KPI Utama: **Saldo Total** semua rekening, **Sisa Bulan Ini** (Masuk, Keluar, Surplus/Defisit), dan ringkasan Skor Kesehatan. Total tabungan dan sisa hutang ada di halamannya masing-masing; **Net Worth** (`Total Aset Rekening & Tabungan - Total Sisa Hutang`) ada di Laporan PDF.
  - Indikator status cepat: Peringatan Budget (>= 80%), Pengingat Jatuh Tempo Terdekat (7 hari), dan Shortcut Payday Checklist.
- **Analitik Tren 6-12 Bulan:**
  - **Pengeluaran per kategori (donat)** untuk bulan yang dipilih: lima kategori terbesar, sisanya satu baris yang bisa dibuka. Setiap kategori punya satu warna tetap, sama di donat dan di ikonnya. Kategori yang dipilih menampilkan nominal dan porsinya, dengan tautan ke transaksinya di Arus Kas.
  - **Pemasukan dan pengeluaran (batang)** per bulan, dengan pilihan rentang 6 bulan & 12 bulan.
  - **Laju pengeluaran (garis):** pengeluaran bulan berjalan per hari dibanding tanggal yang sama bulan lalu, beserta selisihnya.
  - **Burn Rate & Runway:** Rata-rata pengeluaran dari 3 bulan penuh terakhir dan estimasi daya tahan hidup (dalam bulan) berdasarkan saldo likuid + dana darurat. Hanya ditampilkan di Laporan PDF.
- **Skor Kesehatan Finansial (0 - 100):**
  - Savings Rate dan DTI memakai rata-rata 3 bulan penuh terakhir, mulai dari bulan pertama yang punya pemasukan. Bulan berjalan hanya dipakai bila belum ada pemasukan sebelumnya, sehingga skor tidak jatuh di awal bulan sebelum gaji masuk.
  - Dihitung transparan dari 4 pilar (masing-masing 25 poin):
    1. **Savings Rate (25 poin):** `(Surplus / Pemasukan) x 100%` -> `>= 20%` = 25 poin, skala proporsional hingga `0%` = 0 poin.
    2. **Debt-to-Income / DTI Ratio (25 poin):** `(Total Cicilan Bulanan / Pemasukan) x 100%` -> `<= 20%` = 25 poin, `21-30%` = 20 poin, `31-40%` = 12 poin, `41-50%` = 5 poin, `> 50%` = 0 poin.
    3. **Kecukupan Dana Darurat (25 poin):** `(Saldo Dana Darurat / Target Dana Darurat) x 25` (maks 25 poin).
    4. **Kepatuhan Anggaran / Budget Adherence (25 poin):** Persentase kategori anggaran yang berada `<= 100%` bulan berjalan (bila belum mengatur budget, ditampilkan sebagai "Belum diatur" tanpa penalti palsu dan menyarankan setup budget).
  - Menyajikan label kondisi (`Perlu Perhatian` 0-49, `Cukup Sehat` 50-74, `Sehat` 75-89, `Sangat Sehat` 90-100) beserta satu hal yang paling perlu diperbaiki, diambil dari pilar terlemah.

### 3.10 Portabilitas Data & Laporan PDF (`data-portability`)
- **Export CSV & Excel (`.xlsx`):** Ekspor semua transaksi milik pengguna per bulan atau per tahun, tanpa batas jumlah, dengan kolom Tanggal, Tipe, Rekening, Tujuan (rekening lain atau hutang), Kategori, Nominal, Biaya, dan Catatan. Tanggal dan nominal di Excel berupa tanggal dan angka asli, sehingga bisa diurutkan dan dijumlahkan.
- **Import CSV, Excel (`.xlsx`) & PDF:** memakai pembaca dan daftar review yang sama dengan tab Upload (3.11), maksimal 500 transaksi sekali simpan.
- **Backup & Restore JSON:**
  - Unduh 1 file `.json` berversi (`schema_version`) berisi seluruh entitas milik pengguna yang sedang login, termasuk checklist Payday Split dan tanda transfer yang sudah dikirim. File lama tanpa checklist tetap bisa dipulihkan.
  - Fitur Restore dengan validasi skema Zod ketat dan konfirmasi eksplisit yang membandingkan isi sekarang dengan isi file sebelum memulihkan data milik pengguna tersebut (tidak pernah menyentuh data pengguna lain). Salinan data sekarang diunduh lebih dulu, dan pemulihan bisa dibatalkan lewat Undo.
- **Laporan Bulanan PDF:**
  - Generate & unduh dokumen PDF rapi untuk bulan yang dipilih berisi: Ringkasan Arus Kas, Skor Kesehatan Finansial, Pengeluaran per Kategori, Realisasi Budget, Net Worth dengan Burn Rate & Runway, Progres Pos Tabungan, dan Sisa Hutang. Saldo dan sisa hutang adalah posisi pada akhir bulan tersebut (untuk bulan berjalan: posisi hari ini). Nomor rekening selalu tersensor.

### 3.11 Upload & Scan Transaksi
- **Sumber:** kamera (HP), galeri, seret atau tempel screenshot (desktop), PDF (maksimal 20 halaman, termasuk yang ber-password), Excel (`.xlsx`), dan CSV.
- **Versi gratis membaca semuanya di perangkat** dengan OCR Tesseract.js dan kode, tanpa AI. Gambar, dokumen, dan password PDF tidak pernah dikirim ke server; yang dikirim hanya transaksi hasil review.
- **Satu struk** tampil sebagai konfirmasi yang bisa diedit. Daftar item tidak disimpan. Satu struk bisa dipecah menjadi satu transaksi per kategori, dengan pajak dan diskon dibagi sebanding.
- **Banyak transaksi** tampil sebagai daftar review. Baris yang meragukan, mungkin duplikat, atau mungkin transfer antar rekening sendiri tidak tercentang dari awal.
- Tidak ada transaksi yang tersimpan tanpa persetujuan pengguna. Satu kali simpan bersifat atomik, dan pengulangan tidak menggandakan transaksi.
- **Rencana fitur berbayar:** scan dengan AI. Di semua versi, gambar hanya dikirim ke server untuk dibaca, langsung dibuang setelahnya, dan tidak pernah disimpan, termasuk di log.

---

## 4. Tech Stack & Arsitektur Cloudflare

| Lapisan | Teknologi | Alasan Pemilihan |
|---|---|---|
| Framework Fullstack | **Next.js (App Router) + TypeScript** | Mendukung SSR, Route Handlers, Server Actions, PWA, dan antarmuka React responsif |
| Hosting & Runtime | **Cloudflare Workers via `vinext`** | Rekomendasi resmi Cloudflare untuk proyek Next.js baru di Workers: Vite HMR cepat, runtime `workerd` lokal, dan akses binding D1 langsung via `import { env } from "cloudflare:workers"` |
| Database | **Cloudflare D1 (Serverless SQLite)** | Database SQL relasional bawaan Cloudflare yang cepat, hemat biaya, mendukung transaksi atomik via `D1.batch()`, dan mudah dikelola lewat Wrangler CLI |
| ORM & Migrasi | **Drizzle ORM (`drizzle-orm/d1`) + Drizzle Kit** | Ringan (tanpa overhead cold start Workers), type-safe, mendukung migrasi SQL standar yang kompatibel dengan `wrangler d1 migrations` |
| Autentikasi Multi-User | **Session Auth di D1 + Web Crypto API (`PBKDF2-SHA256`)** *(atau Better Auth D1 adapter)* | 100% kompatibel runtime V8 Cloudflare Workers tanpa vendor lock-in maupun native C++ bindings |
| Styling & UI | **Tailwind CSS** | Pengembangan responsif mobile-first yang konsisten |
| Validasi Skema | **Zod** | Validasi runtime terpadu untuk form, API/Server Actions, import CSV/Excel, dan restore JSON |
| Grafik & Visualisasi | **SVG & HTML buatan sendiri** (tanpa pustaka grafik) | Donat, batang, dan garis yang ringan, bisa disentuh dan dipakai lewat keyboard, serta terintegrasi dengan Mode Privasi |
| Export/Import & PDF | **SheetJS (`xlsx`) / PapaParse** & **jsPDF + jspdf-autotable** (pure-JS, diproses di client dari data terautentikasi) | Menghindari batas CPU/memori Cloudflare Workers dan memberikan unduhan instan bagi pengguna |
| Pengujian | **Vitest** (unit & integration dengan SQLite/Miniflare) + **Playwright** (E2E kritis) | Verifikasi ketat rumus finansial, isolasi multi-user, dan transaksi atomik D1 |
| PWA | **Web App Manifest + Service Worker** | Dapat di-install di layar utama HP (Android/iOS) |

### Skema Tabel Inti Cloudflare D1 (SQLite)
Seluruh tabel memakai `TEXT` untuk ID (UUID/ULID) & tanggal ISO-8601, serta `INTEGER` (64-bit signed integer) untuk nominal IDR dan boolean (`0`/`1`):

- `users`: `id`, `email (UNIQUE)`, `password_hash`, `password_salt`, `display_name`, `payday_date`, `dependent_status`, `emergency_months_target`, `privacy_mode_default`, `created_at`, `updated_at`.
- `sessions`: `id`, `user_id (FK users)`, `token_hash (UNIQUE)`, `expires_at`, `user_agent`, `created_at`.
- `password_reset_tokens`: `id`, `user_id (FK users)`, `token_hash (UNIQUE)`, `expires_at`, `used_at`, `created_at`.
- `accounts`: `id`, `user_id (FK users)`, `name`, `bank_name`, `account_number`, `account_holder`, `role`, `initial_balance (INTEGER)`, `current_balance (INTEGER)`, `color`, `is_archived (INTEGER)`, `created_at`. Index `(user_id, is_archived)`.
- `categories`: `id`, `user_id (FK users)`, `name`, `type (income|expense)`, `is_essential (INTEGER)`, `icon`, `is_default (INTEGER)`. Index `(user_id, type)`.
- `transactions`: `id`, `user_id (FK users)`, `type`, `amount (INTEGER)`, `admin_fee (INTEGER)`, `date`, `account_id (FK accounts)`, `destination_account_id (FK accounts)`, `category_id (FK categories)`, `debt_id (FK debts)`, `savings_goal_id (FK savings_goals)`, `recurring_id (FK recurring_rules)`, `note`, `tags_json`, `created_at`. Index `(user_id, date DESC)`.
- `budgets`: `id`, `user_id (FK users)`, `category_id (FK categories)`, `month (YYYY-MM)`, `limit_amount (INTEGER)`. Unique `(user_id, category_id, month)`.
- `debts`: `id`, `user_id (FK users)`, `name`, `creditor`, `debt_type`, `principal_amount (INTEGER)`, `remaining_amount (INTEGER)`, `annual_interest_rate (REAL)`, `interest_type`, `minimum_payment (INTEGER)`, `due_day`, `default_source_account_id (FK accounts)`, `payment_bank_name`, `payment_account_number`, `custom_priority`, `status`. Index `(user_id, status)`.
- `savings_goals`: `id`, `user_id (FK users)`, `name`, `goal_type (emergency|general)`, `account_id (FK accounts)`, `target_amount (INTEGER)`, `target_date`, `allocation_mode`, `allocation_value`, `priority`, `status`. **Partial Unique Index:** `(user_id, account_id) WHERE status = 'active'`.
- `recurring_rules`: `id`, `user_id (FK users)`, `title`, `type`, `amount (INTEGER)`, `account_id (FK accounts)`, `category_id (FK categories)`, `frequency`, `next_run_date`, `auto_post (INTEGER)`, `is_active (INTEGER)`.
- `payday_checklists` & `payday_checklist_items`: menyimpan rencana distribusi hari gajian per user, status transfer per item (`pending` / `completed`), dan referensi `transaction_id` hasil eksekusi.

> **Catatan Integritas Atomik Cloudflare D1:** Seluruh mutasi lintas tabel (catat/edit/hapus transaksi, transfer, bayar hutang, setor tabungan dari Payday Checklist) **wajib** dibungkus ke dalam satu panggilan **`env.DB.batch([...])`** (atau `db.batch([...])` Drizzle D1). Di Cloudflare D1, `batch()` berjalan di dalam satu transaksi SQLite atomik sehingga kegagalan pada satu pernyataan otomatis membatalkan seluruh batch.

---

## 5. Perintah Proyek (Commands - Target Setelah Inisialisasi)

```bash
Dev (Next + D1 Lokal):     npm run dev
Build:                     npm run build
Build Cloudflare Worker:   npm run cf:build
Deploy Cloudflare:         npm run deploy
Generate Migrasi Drizzle:  npm run db:generate
Migrasi D1 Lokal:          npx wrangler d1 migrations apply finrest-db --local
Migrasi D1 Remote:         npx wrangler d1 migrations apply finrest-db --remote
Lint:                      npm run lint
Typecheck:                 npm run typecheck
Unit & Integration Test:   npm run test -- --run
Coverage:                  npm run test:coverage
E2E Test:                  npm run test:e2e
```

---

## 6. Struktur Proyek (Project Structure - Target)

```text
Finrest/
├── docs/
│   └── PRD.md                      # Dokumen PRD utama
├── spec/
│   ├── capability-map.md           # Peta 10 modul & dependensi
│   └── SPEC-<module>.md            # Spesifikasi detail per modul
├── drizzle/
│   └── migrations/                 # File migrasi SQL Cloudflare D1 (dijalankan via Wrangler)
├── wrangler.jsonc                  # Konfigurasi Cloudflare Workers (observability, nodejs_compat) & binding D1
├── vite.config.ts                  # Konfigurasi Vite + vinext + Cloudflare plugin
├── src/
│   ├── app/                        # Next.js App Router (halaman auth, app dashboard, API routes, manifest PWA)
│   ├── components/                 # Komponen UI lintas halaman (Navigasi, PrivacyToggle, CopyAccountButton)
│   ├── db/                         # Skema Drizzle D1, koneksi binding Cloudflare, helper batch atomik
│   ├── modules/                    # Domain modul sesuai capability-map (auth, accounts, transactions, dll.)
│   └── lib/                        # Utilitas bersama (crypto Web API, formatter IDR, kalkulator finansial murni)
├── tests/
│   ├── unit/                       # Unit test rumus finansial (ledger, Avalanche/Snowball, Smart Split, Skor)
│   └── integration/                # Tes integrasi SQLite/D1 (isolasi multi-user, constraint 1-ke-1, batch rollback)
└── e2e/                            # Tes End-to-End alur inti pengguna (Playwright)
```

---

## 7. Standar Kode & Strategi Pengujian

### Konvensi Kode
- TypeScript `strict: true` di seluruh proyek.
- Seluruh fungsi perhitungan finansial ditulis sebagai **pure functions** tanpa ketergantungan UI maupun database agar deterministik dan mudah diaudit.
- Semua repository database menerima `userId: string` sebagai parameter wajib pertama (pola *tenant-scoped repository*) untuk mencegah kebocoran data lintas user.
- Semua nilai mata uang IDR bertipe `number` bilangan bulat (`Number.isSafeInteger`), disimpan sebagai `INTEGER` 64-bit di Cloudflare D1.

```ts
// Contoh gaya fungsi murni kalkulasi finansial
export interface DebtInput {
  id: string;
  name: string;
  remainingAmount: number; // integer IDR
  annualInterestRate: number; // contoh: 18.5 untuk 18.5% p.a.
  minimumPayment: number; // integer IDR
  customPriority?: number;
}

export function sortDebtsByStrategy(
  debts: readonly DebtInput[],
  strategy: "avalanche" | "snowball" | "custom"
): DebtInput[] {
  return [...debts].sort((a, b) => {
    if (strategy === "avalanche") {
      return b.annualInterestRate - a.annualInterestRate || a.remainingAmount - b.remainingAmount;
    }
    if (strategy === "snowball") {
      return a.remainingAmount - b.remainingAmount || b.annualInterestRate - a.annualInterestRate;
    }
    return (a.customPriority ?? 999) - (b.customPriority ?? 999);
  });
}
```

### Strategi Pengujian
- **Unit Test (Vitest - target cakupan >= 90% untuk `src/lib/` dan mesin kalkulasi):**
  - Hashing & verifikasi password Web Crypto API (`PBKDF2-SHA256`), validasi token sesi.
  - Konsistensi saldo rekening (tambah, ubah, hapus transaksi & transfer).
  - Simulasi Debt Avalanche, Snowball, Custom, rollover pelunasan, bunga 0%, bunga efektif, bunga flat, dan deteksi amortisasi negatif.
  - Kalkulator Dana Darurat, Smart Split di ketiga fase kondisi keuangan, dan 4 pilar Skor Kesehatan Finansial.
  - Parser import CSV/Excel & deteksi duplikat, serta validator backup/restore JSON.
- **Integration Test (SQLite/D1):**
  - **Tes Isolasi Multi-User:** Memastikan User A tidak bisa membaca, mengubah, menghapus, atau merujuk `account_id`/`debt_id`/`savings_goal_id` milik User B.
  - **Tes Constraint 1-ke-1:** Memastikan 1 rekening tabungan ditolak jika dicoba dipakai oleh 2 pos tabungan aktif milik user yang sama.
  - **Tes Atomik Rollback:** Memastikan jika mutasi gagal di tengah batch, saldo rekening dan sisa hutang tetap utuh seperti sebelum aksi.
- **E2E Test (Playwright):** Alur penuh registrasi -> login -> buat rekening -> catat gaji -> jalankan Payday Transfer Checklist -> bayar cicilan hutang -> aktifkan Mode Privasi -> verifikasi Dashboard & ekspor laporan -> logout.

---

## 8. Batasan Proyek (Boundaries)

- **Selalu dilakukan (Always):**
  - Menjalankan validasi input ketat (Zod di client & server) dan constraint integritas di Cloudflare D1.
  - Mengikat seluruh query dan mutasi server ke `session.userId` terverifikasi + ownership check untuk semua foreign key.
  - Menggunakan `D1.batch()` untuk setiap mutasi finansial lintas tabel.
  - Menulis unit test untuk setiap rumus finansial dan integration test untuk isolasi multi-user.
  - Memastikan setiap state UI (`empty`, `loading`, `error`) tersedia dan layout responsif rapi di mobile (375px) hingga desktop.
- **Tanya terlebih dahulu (Ask First):**
  - Perubahan struktur migrasi D1 yang sudah diterapkan ke database remote/produksi.
  - Penambahan layanan eksternal berbayar (misal penyedia email SMTP/Resend untuk email reset password produksi) di luar Cloudflare.
  - Perubahan cakupan fitur V1 (memasukkan item V2 ke V1).
- **Jangan pernah dilakukan (Never):**
  - Menyimpan data kredensial perbankan sensitif (PIN, password bank, CVV, OTP, token internet banking).
  - Menyimpan password user dalam plaintext atau memakai hash lemah (MD5/SHA1/SHA256 tanpa salt & KDF).
  - Menyimpan saldo atau nilai transaksi menggunakan tipe `REAL` / `FLOAT`.
  - Melakukan commit file `.dev.vars`, `.env`, atau API token Cloudflare ke repositori.
  - Mengabaikan atau menghapus test yang gagal demi membuat build terlihat hijau.

---

## 9. Kriteria Keberhasilan V1 (Success Criteria)

1. Banyak pengguna dapat mendaftar akun masing-masing, login, logout, dan mengakses data yang sinkron dari HP maupun desktop (dengan dukungan install PWA) di atas Cloudflare Workers + D1.
2. Isolasi multi-user terverifikasi 100% melalui tes integrasi: tidak ada celah lintas user (IDOR) pada seluruh endpoint dan tabel.
3. Pengguna dapat mengelola rekening beserta nomor rekeningnya, menyalin nomor rekening 1-klik, dan melakukan transfer antar rekening tanpa memengaruhi total income/expense.
4. Pencatatan, edit, dan hapus transaksi selalu menjaga saldo rekening, sisa pokok hutang, dan saldo pos tabungan 100% konsisten melalui `D1.batch()` atomik.
5. Aturan ketat 1-ke-1 pos tabungan ditegakkan hingga level indeks unik Cloudflare D1: 1 rekening tabungan hanya bisa dipakai oleh 1 pos tabungan aktif.
6. Mesin strategi hutang (Avalanche, Snowball, Custom) lulus seluruh unit test (termasuk rollover dan perbandingan total bunga/tanggal bebas hutang).
7. Budgeting bulanan menampilkan status `Aman`, `Mendekati Batas (>= 80%)`, dan `Overbudget (>= 100%)` secara akurat.
8. Transaksi berulang dan pengingat jatuh tempo menampilkan daftar tagihan/cicilan mendatang dan overdue beserta aksi cepat pembayaran.
9. Kalkulator Dana Darurat, Smart Split, dan Payday Transfer Checklist terhubung langsung dengan daftar nomor rekening tujuan dan mencatat mutasi secara atomik saat ditandai selesai.
10. Mode Privasi 1-klik menyamarkan seluruh nominal Rupiah dan nomor rekening di semua halaman dan grafik tanpa reload.
11. Analitik menampilkan pengeluaran per kategori, pemasukan dan pengeluaran 6-12 bulan, laju pengeluaran dibanding bulan lalu, dan Skor Kesehatan Finansial (0-100) berdasarkan data aktual.
12. Pengguna dapat mengekspor/mengimpor CSV/Excel dengan deteksi duplikat, melakukan backup/restore JSON penuh, dan mengunduh Laporan Bulanan PDF.

---

## 10. Out of Scope (Ditunda ke V2 / Backlog)

- **Shared Household / Rekening Bersama Antar User (Kolaborasi Pasangan/Tim):** V1 mendukung banyak user independen (masing-masing mengelola keuangannya sendiri). Fitur berbagi dompet/workspace antar beberapa akun terdaftar ditunda ke V2 kecuali dikonfirmasi dibutuhkan di V1.
- **Role Admin Panel / Manajemen Langganan Berbayar (Billing SaaS):** Ditunda ke V2; V1 berfokus pada pengalaman aplikasi pengguna akhir yang solid.
- **Integrasi Open Banking / Auto-Sync Mutasi Bank Langsung:** Ditunda karena regulasi, biaya penyedia aggregator, dan keamanan kredensial bank lokal.
- **Tracking Investasi Real-Time (Saham, Reksa Dana, Emas, Kripto):** Ditunda ke V2; di V1 rekening investasi tetap dapat dicatat saldonya secara manual di modul `accounts`.
- **Multi-Mata Uang dengan Kurs Real-Time:** V1 berfokus penuh pada IDR; dukungan multi-currency masuk backlog V2.

---

## 11. Keputusan Final (Terkonfirmasi)

1. **Model Multi-User V1:** Masing-masing pengguna independen (setiap akun terisolasi penuh; fitur berbagi rekening/workspace bersama keluarga tetap masuk backlog V2).
2. **Alur Reset Password V1:** Ganti Password langsung dari dalam akun (mencabut sesi perangkat lain) + mekanisme reset token lokal/dev (integrasi email transaksional masuk backlog V2 / opsional).
3. **Status Persetujuan:** PRD V1.1 dan [capability-map.md](../spec/capability-map.md) telah disetujui dan dilanjutkan ke [plan.md](../tasks/plan.md) serta [todo.md](../tasks/todo.md).
