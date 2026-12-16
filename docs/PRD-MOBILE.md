# PRD: Finrest Mobile (Android & iOS Native App) — V1.0

- **Status:** Draft Final — Keputusan Inti Terkonfirmasi (Siap Review & Tahap Spesifikasi Teknis)
- **Tanggal:** 16 Desember 2026
- **Workspace:** `Finrest`
- **Dokumen Referensi:** [PRD Web V1.1](./PRD.md), [Capability Map](../spec/capability-map.md), [Design System v3](../DESIGN.md), [Database Schema](../src/db/schema.ts)

---

## 1. Ringkasan Produk & Tujuan (Objective)

**Finrest Mobile** adalah aplikasi mobile native jangka panjang untuk **Android dan iOS** yang dibangun di atas ekosistem **Finrest** (Cloudflare Workers + Cloudflare D1 + Drizzle ORM). Aplikasi ini menghadirkan paritas penuh seluruh **10 modul finansial Finrest Web** dalam pengalaman native 60fps, sekaligus membuka kapabilitas perangkat mobile yang tidak tersedia di PWA:

1. **Smart Capture Multi-Channel & Inbox Review:** Mendeteksi transaksi keluar/masuk dari m-banking & e-wallet Indonesia secara otomatis di Android (pemindai notifikasi on-device) serta melalui **Share Extension OCR**, **Email Forwarding**, dan **Apple Shortcuts / Quick Action** untuk iOS & Android — semuanya masuk ke **Capture Inbox Review** terlebih dahulu agar integritas saldo buku besar tetap 100% akurat.
2. **Keamanan Mobile Berlapis:** Autentikasi token hardware-backed, **Biometrik (Face ID / Touch ID / Fingerprint)**, **App Lock PIN 6 digit**, Auto-Lock Timer, Privacy Shield di App Switcher, serta Mode Privasi 1-tap.
3. **Native Export & Share Laporan:** Pembuatan laporan bulanan **PDF** bergaya Ocean Blue Finrest, ekspor **Excel (`.xlsx`)**, **CSV**, dan **Backup JSON** yang langsung terhubung ke Native Share Sheet (WhatsApp, Email, Telegram, Files, AirDrop, Google Drive).
4. **Akses Cepat & Tahan Gangguan Jaringan:** Arsitektur **Online-First + Cache Baca Lokal + Antrean Mutasi Offline** agar pengguna tetap dapat memeriksa saldo dan mencatat transaksi meski sedang tanpa sinyal.

### Keputusan Produk & Arsitektur Terkonfirmasi

| Area Keputusan | Keputusan Final |
|---|---|
| **Platform & Distribusi** | Rilis publik di **Google Play Store (Android)** dan **Apple App Store (iOS)** |
| **Tech Stack & Struktur Repo** | **React Native (Expo + Dev Client / CNG)** dalam **monorepo Finrest** (berbagi TypeScript types, Zod schema, rumus finansial, katalog bank, dan parser engine) |
| **Cakupan Modul V1** | Paritas penuh seluruh **10 modul Finrest Web** + **4 modul native mobile** |
| **Auto-Capture Android** | Pemindai notifikasi m-banking & e-wallet via `NotificationListenerService` (**100% on-device parsing**) + Share Extension OCR + Email Forwarding + Quick Action |
| **Auto-Capture iOS** | **Share Extension** (screenshot bukti transfer / PDF mutasi + On-Device OCR), **Email Transaction Forwarding** (Cloudflare Email Workers), dan **Apple Shortcuts / App Intents & Clipboard Quick Capture** |
| **Alur Pencatatan Otomatis** | **Selalu masuk Capture Inbox Review** terlebih dahulu — pengguna meninjau rekening, kategori, dan tipe transaksi lalu menekan **Setujui** sebelum saldo berubah |
| **Cakupan Parser Bank V1** | **Semua 4 tier:** Bank Besar (BCA/myBCA, Livin' Mandiri, BRImo, wondr/BNI, BSI), Bank Digital (Bank Jago, blu, SeaBank, Jenius, Superbank), E-Wallet (GoPay, OVO, DANA, ShopeePay), serta Parser Universal + Custom Rule Builder buatan pengguna |
| **Mode Offline & Sync** | **Online-First + Read Cache terenkripsi + Offline Mutation Queue** dengan `Idempotency-Key` & sinkronisasi otomatis saat koneksi kembali |

### Prinsip Desain & Engineering
1. **Integritas Buku Besar di Atas Segalanya:** Aturan ketat Finrest (saldo atomik via `D1.batch()`, netralitas transfer antar rekening, aturan ketat **1 Pos Tabungan = 1 Nomor Rekening**, dan nominal IDR bilangan bulat) tetap menjadi kebenaran tunggal di server. Tidak ada notifikasi m-banking yang mengubah saldo tanpa konfirmasi pengguna di Inbox Review.
2. **Privacy-First (Tanpa Penyimpanan Gambar di Semua Versi):** Teks notifikasi Android diproses **100% di dalam perangkat** dan tidak pernah dikirim ke server. Gambar struk, bukti transfer, dan dokumen transaksi boleh dikirim ke server Finrest **hanya untuk dibaca**, lalu **langsung dibuang** begitu pembacaan selesai atau gagal. Aturan ini berlaku di versi web, Android, dan iOS: gambar/dokumen asli tidak pernah disimpan di database, object storage, cache, ataupun log (termasuk telemetry/crash log). Hanya field transaksi yang disetujui user yang disimpan.
3. **Konsistensi Visual Finrest v3:** Menerapkan sistem desain **Hybrid Bento x Neo-Bank (Ocean Blue)** dari [DESIGN.md](../DESIGN.md) dalam Light Mode dan Dark Mode dengan font `Plus Jakarta Sans` + `IBM Plex Mono` dan angka `tabular-nums`.
4. **Sinkronisasi Penuh Web ↔ Mobile:** Satu akun pengguna dapat digunakan bersamaan di Finrest Web dan Finrest Mobile dengan data real-time yang identik.

---

## 2. Peta Kapabilitas Mobile (Capability Map)

Finrest Mobile mencakup seluruh 10 modul yang telah didefinisikan pada [PRD Web V1.1](./PRD.md) ditambah 4 modul native mobile baru:

### 2.1 Paritas 10 Modul Inti Finrest (Berbagi Backend & Domain Logic)

| Module ID | Cakupan di Mobile V1 | Peningkatan Pengalaman Native |
|---|---|---|
| `auth` | Registrasi, login, ganti/reset password, profil (gaji, tanggungan, mode privasi), manajemen sesi, **hapus akun permanen** | Login berbasis Bearer Token di Keychain/Keystore + Manajemen Daftar Perangkat Aktif |
| `accounts` | CRUD rekening (Operasional, Tabungan Khusus, E-Wallet, Bayar Hutang, Kas), masking, arsip, transfer antar rekening | Kartu virtual `AtmBankCard` swipeable, salin nomor rekening 1-tap + haptic feedback |
| `transactions` | 5 tipe akuntansi (`income`, `expense`, `transfer`, `debt_payment`, `saving_contribution`), kategori (`is_essential`), pencarian & filter multi-kriteria | Bottom sheet input cepat dengan numpad nyaman, swipe row untuk edit/hapus, input offline antrean |
| `budgets` | Batas bulanan per kategori, salin bulan lalu, progres realisasi & peringatan `80%` / `>= 100%` | Push/local notification otomatis saat kategori menyentuh 80% dan 100% |
| `debts` | Daftar hutang, VA/rekening bayar, mesin Avalanche/Snowball/Custom + rollover, jadwal bulanan, bayar cicilan | Perbandingan strategi interaktif, 1-tap salin nomor VA + langsung konfirmasi bayar cicilan |
| `savings` | Pos tabungan ketat **1-ke-1 ke nomor rekening terpisah**, buat rekening baru 1 langkah, strategi 50/30/20 & Target-Based, Kalkulator Dana Darurat | Progress ring & visualisasi target halus 60fps, 1-tap setor ke rekening khusus |
| `recurring` | Jadwal transaksi berulang & pengingat jatuh tempo (`Terlambat`, `Hari Ini`, `H-1`, `H-3`, `7 Hari`) | Local & Push Notification terjadwal dengan aksi cepat "Bayar Sekarang" |
| `planner` | Smart Split 3 fase (Dana Darurat -> Hutang Bunga Tinggi -> Tabungan) & Payday Transfer Checklist | Checklist eksekusi 1-tap dengan tombol salin nomor rekening per baris + haptic konfirmasi |
| `analytics` | Net Worth, arus kas bulanan, tren 6–12 bulan, breakdown kategori, Burn Rate & Runway, Skor Kesehatan Finansial (0–100), Mode Privasi | Grafik native interaktif (`react-native-gifted-charts` / Skia) mendukung sentuh tooltip & mode privasi |
| `data-portability` | Export/Import CSV & Excel (`.xlsx`), Backup/Restore JSON berversi, Laporan Bulanan PDF | Terintegrasi penuh dengan Native Share Sheet & Document Picker (lihat Modul `native-reports-export`) |

### 2.2 4 Modul Native Mobile Baru

| Module ID | Tanggung Jawab Utama | Dependensi |
|---|---|---|
| `mobile-auth-security` | Bearer token auth & refresh, penyimpanan hardware-backed (`SecureStore`), Biometrik (Face ID/Touch ID/Fingerprint), App Lock PIN 6 digit, Auto-Lock, Privacy Shield, Step-Up Auth, Account Deletion | `auth` |
| `smart-capture` | Pemindai notifikasi Android (on-device), Share Extension + On-Device OCR (iOS & Android), Email Forwarding Parser (Cloudflare Email Workers), Apple Shortcuts & Clipboard Quick Capture, Parser Engine 4 tier, Deduplikasi, Transfer Pairing, dan **Capture Inbox Review** | `accounts`, `transactions`, `debts`, `savings` |
| `offline-sync` | Read Cache lokal terenkripsi, deteksi status jaringan, Offline Mutation Queue dengan `Idempotency-Key`, sinkronisasi otomatis & UI resolusi konflik | `mobile-auth-security`, seluruh modul data |
| `native-reports-export` | Generator PDF Laporan Bulanan native, generator `.xlsx`/`.csv`/`.json`, Native Share Sheet, Native Document Picker untuk import/restore, dan Local/Push Notification Reminders | `analytics`, `data-portability`, `recurring`, `budgets` |

---

## 3. Spesifikasi Fungsional — Fitur Native Mobile

### 3.1 Smart Capture Multi-Channel & Capture Inbox Review (`smart-capture`)

#### A. Matriks Kapabilitas Lintas Platform (Android vs iOS)

Karena kebijakan keamanan sistem operasi iOS melarang aplikasi pihak ketiga membaca notifikasi dari aplikasi lain, Finrest menyediakan strategi multi-channel agar pengguna **Android maupun iOS** sama-sama mendapatkan pencatatan transaksi cepat tanpa input manual dari nol:

| Channel Capture | Android | iOS | Pemrosesan | Cara Kerja Utama |
|---|---|---|---|---|
| **1. Notification Listener** | Ya (Otomatis Background) | Tidak didukung OS | **100% On-Device** | `NotificationListenerService` membaca notifikasi dari whitelist aplikasi bank/e-wallet yang dipilih user |
| **2. Share Extension + OCR** | Ya | Ya | **100% On-Device** | User klik *Share* screenshot bukti transfer, struk QRIS, atau PDF mutasi ke Finrest -> ekstraksi teks lewat ML Kit (Android) / Vision (iOS) |
| **3. Email Transaction Forwarding** | Ya (Opt-in) | Ya (Opt-in) | Cloudflare Email Worker (Zero raw email retention) | User mengaktifkan alamat email forward privat untuk email notifikasi resmi transaksi bank |
| **4. Shortcuts / Quick Action / Clipboard** | Ya (Quick Tile & Clipboard) | Ya (Apple Shortcuts, Siri, Action Button & Clipboard) | **100% On-Device** | Trigger otomatis/1-tap via Apple Shortcuts, Deep Link, atau deteksi clipboard teks mutasi |

#### B. Alur Wajib: Capture Inbox Review (Human-in-the-Loop)

Setiap transaksi yang terdeteksi dari seluruh channel **tidak pernah langsung mengubah saldo rekening**. Semuanya masuk ke **Capture Inbox** dengan alur berikut:

1. **Deteksi & Ekstraksi:** Parser mengekstrak `direction` (masuk/keluar), `amount` (integer IDR), `admin_fee` (jika terdeteksi), `bank_id` / sumber aplikasi, `merchant_or_counterparty`, `occurred_at`, `reference_code` (opsional), dan `confidence_score` (`0.0–1.0`).
2. **Filter Anti-Noise Otomatis:** Menolak notifikasi/teks non-transaksi sebelum masuk Inbox (kode OTP, PIN, verifikasi login, promo/diskon, pengingat umum, saldo info tanpa mutasi, atau nominal `<= 0`).
3. **Deduplikasi Cerdas:**
   - Setiap kandidat diberi `fingerprint_hash` berdasarkan kombinasi `(normalized_bank, direction, amount, time_bucket_3min, ref_code_or_merchant)`.
   - Jika pengguna menyalakan Notification Listener **sekaligus** Email Forwarding, dua sinyal untuk transaksi yang sama otomatis terdeteksi sebagai duplikat dan digabungkan menjadi **1 item Inbox** (memperkaya detail referensi/merchant tanpa menggandakan nominal).
4. **Smart Transfer Pairing (Deteksi Transfer Antar Rekening Sendiri):**
   - Jika dalam rentang waktu `<= 5 menit` muncul 1 kandidat `keluar` Rp X dari Rekening A dan 1 kandidat `masuk` Rp X ke Rekening B (keduanya milik user), Capture Inbox menampilkan saran **"Gabungkan sebagai Transfer Antar Rekening?"**.
   - Jika Rekening B terikat pada Pos Tabungan aktif (aturan ketat 1-ke-1 Finrest), sistem otomatis menyarankan tipe **`saving_contribution`** ke pos tabungan tersebut.
   - Jika nominal keluar cocok dengan cicilan hutang aktif atau VA tujuan hutang, sistem menyarankan tipe **`debt_payment`**.
5. **Tampilan Capture Inbox:**
   - Badge angka jumlah item `pending` muncul pada navigasi utama dan banner ringkas di Dashboard.
   - Setiap kartu Inbox menampilkan: ikon bank/channel asal, nominal IDR (menghormati Mode Privasi), arah (Masuk/Keluar/Saran Transfer), waktu transaksi, merchant/catatan terekstrak, usulan Rekening & Kategori (hasil pencocokan otomatis + riwayat merchant sebelumnya).
6. **Aksi Pengguna pada Item Inbox:**
   - **Setujui (Approve 1-Tap atau Edit dulu):** Pengguna dapat mengubah tipe transaksi, rekening, kategori, nominal/biaya admin, atau catatan -> tekan **Setujui** -> sistem mengeksekusi transaksi atomik `D1.batch()` (membuat baris `transactions`, memperbarui saldo `accounts`, sisa `debts` / progres `savings_goals` jika terkait, dan menandai item Inbox sebagai `approved` dengan `linked_transaction_id`).
   - **Setujui Beberapa Sekaligus (Batch Approve):** Untuk item dengan tingkat keyakinan tinggi yang sudah memiliki rekening & kategori valid.
   - **Abaikan (Dismiss):** Menandai item sebagai `dismissed` (saldo tidak berubah) dengan opsi cepat *"Jangan tangkap pola pesan seperti ini lagi"* untuk melatih filter noise lokal.

#### C. Cakupan Parser Engine V1 (4 Tier)

Parser ditulis sebagai modul TypeScript murni di `packages/shared/src/capture-parser/` agar teruji unit (Vitest) dan identik di semua channel:

1. **Tier 1 — Bank Besar Indonesia:**
   - BCA Mobile & myBCA (`com.bca`, `com.bca.mybca.omni.android`, email `bca@bca.co.id`)
   - Livin' by Mandiri (`id.bmri.livin`, email notifikasi Mandiri)
   - BRImo (`id.co.bri.brimo`, email notifikasi BRI)
   - wondr by BNI & BNI Mobile (`id.bni.wondr`, `src.com.bni`)
   - BYOND by BSI & BSI Mobile (`com.bsm.activity2`, `id.co.bankbsi.superapp`)
2. **Tier 2 — Bank Digital:**
   - Bank Jago (`com.jago.digitalBanking`)
   - blu by BCA Digital (`com.bcadigital.blu`)
   - SeaBank (`id.co.bankbkemobile.digitalbank`)
   - Jenius (`com.btpn.dc`)
   - Superbank (`id.co.superbank.app`)
3. **Tier 3 — E-Wallet:**
   - GoPay / Gojek (`com.gojek.gopay`, `com.gojek.app`)
   - OVO (`ovo.id`)
   - DANA (`id.dana`)
   - ShopeePay (`com.shopee.id`)
4. **Tier 4 — Parser Universal & Custom Rule Builder:**
   - **Parser Universal:** Heuristik ekstraksi format angka Indonesia (`Rp 150.000`, `IDR 150,000.00`, `Rp150.000,-`) + klasifikasi arah debit/kredit (`berhasil transfer`, `pembayaran QRIS`, `debit`, `terima dana`, `masuk`, `top up`, `kredit`) + ekstraksi merchant (`ke ...`, `di ...`, `dari ...`).
   - **Custom Rule Builder (Buatan Pengguna):** Pengguna dapat memilih aplikasi tambahan di HP (Android) atau pengirim email, memetakannya ke 1 rekening Finrest, menambahkan kata kunci masuk/keluar atau pola regex opsional, kategori default, dan mengujinya langsung dengan **Live Rule Tester** (tempel contoh teks notifikasi -> lihat hasil ekstraksi seketika).
   - **Remote Parser Catalog Update (Signed JSON):** Definisi pola teks bank dapat diperbarui ringan lewat config JSON terverifikasi dari backend tanpa harus menunggu rilis ulang App Store/Play Store ketika bank mengubah kalimat notifikasinya.

#### D. Detail Teknis Setiap Channel Capture

1. **Android `NotificationListenerService`:**
   - Memerlukan native module Android (Expo Config Plugin + Kotlin `FinrestNotificationListenerService`).
   - **Opt-In Ketat & Whitelist:** Nonaktif secara default. Pengguna wajib membaca **Prominent Disclosure** (penjelasan privasi) sebelum diarahkan ke pengaturan sistem *Notification Access*. Pengguna memilih secara eksplisit aplikasi bank/e-wallet mana yang diizinkan dibaca (bukan semua aplikasi di HP).
   - **Pemetaan Paket ke Rekening:** User dapat memetakan 1 aplikasi bank ke rekening default (dan bila user punya 2+ rekening di bank sama, misal BCA Gaji & BCA Dana Darurat, parser mencocokkan 4 digit terakhir nomor rekening bila tercantum di notifikasi, atau menandai *"Pilih rekening"* di Inbox).
   - **Stabilitas Background OEM Android:** Menyediakan halaman diagnostik status listener + panduan 1-tap untuk mematikan *Battery Optimization* pada perangkat Samsung, Xiaomi/MIUI, OPPO/ColorOS, dan Vivo agar service tidak dimatikan sistem.
2. **Share Extension + On-Device OCR (iOS & Android):**
   - Mendukung input: gambar screenshot (`PNG`, `JPG`, `HEIC`, `WEBP`) dan dokumen `PDF` mutasi/bukti transaksi.
   - Menggunakan **Apple Vision Framework (`VNRecognizeTextRequest`)** di iOS dan **Google ML Kit Text Recognition** di Android (berjalan 100% lokal tanpa biaya API dan tanpa mengirim gambar ke server).
   - Untuk screenshot 1 bukti transfer/QRIS -> langsung menampilkan *Quick Review Sheet* di dalam Share Extension atau meneruskan ke Capture Inbox.
   - Untuk PDF e-statement multi-transaksi -> mengekstrak daftar baris transaksi dengan deduplikasi terhadap riwayat yang sudah ada di Finrest sebelum masuk Inbox Review.
3. **Email Transaction Forwarding (Cloudflare Email Routing + Email Workers):**
   - Pengguna mengaktifkan fitur di `Pengaturan -> Smart Capture -> Email Forwarding` -> backend membuat alamat unik terenkripsi/acak di domain khusus (misal `in-<20-char-token>@capture.finrest.app`).
   - Pengguna dapat **Rotate Alamat** (mencabut alamat lama seketika) atau **Matikan** kapan saja.
   - **Cloudflare Email Worker** menerima email -> memverifikasi token alias -> menjalankan `capture-parser` -> menulis draft terstruktur ke tabel `capture_inbox_items` di Cloudflare D1 -> **segera membuang raw email body & attachment** (zero raw email persistence) -> mengirim silent/alert push notification ke perangkat user.
   - Tersedia panduan langkah demi langkah cara membuat filter *Auto-Forward* di Gmail & Outlook khusus email notifikasi transaksi bank.
4. **Apple Shortcuts / App Intents & Clipboard Quick Capture:**
   - **App Intents (iOS 16+):** Menyediakan 2 Shortcut bawaan yang muncul di aplikasi Apple Shortcuts & Siri:
     - `Catat Transaksi Finrest` (input: Nominal, Tipe Masuk/Keluar, Rekening, Kategori, Catatan -> masuk Inbox atau langsung simpan dengan konfirmasi).
     - `Parse Teks Transaksi ke Inbox Finrest` (menerima teks dari Clipboard / SMS / email / Automation Apple Pay -> dijalankan lewat parser lokal -> masuk Capture Inbox).
   - **Deep Link:** `finrest://capture?...` dan `finrest://transaction/new?...` (tetap menghormati App Lock Biometrik/PIN sebelum membuka data sensitif).
   - **Clipboard Smart Detect (Opt-in):** Nonaktif secara default; bila diaktifkan, saat aplikasi masuk foreground dan clipboard mengandung pola transaksi IDR valid yang belum pernah ditawarkan, tampil banner non-intrusif di atas layar *"Transaksi Rp 75.000 terdeteksi di clipboard — Review?"*.

---

### 3.2 Keamanan Aplikasi Mobile: Biometrik, Lock PIN & Privasi (`mobile-auth-security`)

1. **Autentikasi Sesi Mobile (Hardware-Backed):**
   - Login memakai endpoint mobile yang mengembalikan `accessToken` (masa berlaku pendek, misal 24 jam, sliding/refreshable) dan `refreshToken` (rotasi otomatis per pemakaian, masa berlaku 30 hari) yang keduanya disimpan dalam bentuk SHA-256 hash di tabel `sessions` Cloudflare D1.
   - Token disimpan secara eksklusif di **iOS Keychain** (`kSecAttrAccessibleWhenUnlockedThisDeviceOnly`) dan **Android Keystore** melalui `expo-secure-store` (tidak pernah di `AsyncStorage` biasa).
   - **Manajemen Perangkat Aktif:** Halaman `Pengaturan -> Keamanan -> Perangkat Aktif` menampilkan semua sesi Web & Mobile (nama perangkat, OS, waktu aktif terakhir) dengan tombol **Cabut Sesi** per perangkat atau **Keluar dari Semua Perangkat**.
2. **App Lock — Biometrik & PIN 6 Digit:**
   - **Setup Wajib PIN Fallback:** Saat mengaktifkan App Lock, pengguna membuat **PIN 6 digit** terlebih dahulu, lalu mengaktifkan **Face ID / Touch ID (iOS)** atau **Fingerprint / Biometrik Kuat (Android)** via `expo-local-authentication`.
   - **Penyimpanan PIN Aman:** PIN tidak pernah disimpan plaintext; di-hash lokal menggunakan salt acak + iterasi PBKDF2 dan disimpan di `SecureStore`.
   - **Auto-Lock Timer:** Pilihan interval kunci otomatis setelah aplikasi masuk background: `Segera`, `30 detik` (default rekomendasi), `1 menit`, `5 menit`, `15 menit`.
   - **Proteksi Brute-Force Lokal:**
     - Salah 5x berturut-turut: kunci sementara `30 detik`.
     - Salah 8x: kunci sementara `5 menit`.
     - Salah 10x: token lokal dan cache data sensitif dibersihkan; pengguna wajib login ulang dengan email & password (atau tekan *"Lupa PIN? Login ulang"*).
   - **Step-Up Authentication (Konfirmasi Ulang Aksi Kritis):** Meminta verifikasi biometrik/PIN ulang saat:
     - Mengubah atau mematikan App Lock / PIN.
     - Mengekspor **Backup JSON Penuh** atau **Laporan PDF dengan nomor rekening tidak disensor**.
     - Menghapus akun secara permanen.
3. **Privacy Shield & Mode Privasi (Discreet Mode):**
   - **App Switcher Protection:** Layar otomatis diganti overlay bersih berlogo Finrest setiap kali aplikasi masuk background/recent apps agar saldo tidak terbaca saat berpindah aplikasi.
   - **Anti-Screenshot (Android `FLAG_SECURE`):** Opsi toggle di Pengaturan Keamanan untuk memblokir screenshot & screen recording di dalam aplikasi (default nonaktif agar user tetap leluasa mengambil gambar bila perlu, dapat diaktifkan 1-tap oleh user yang mengutamakan privasi ekstra).
   - **Mode Privasi 1-Tap:** Sinkron dengan kolom `privacy_mode_default` di profil D1; menyamarkan seluruh nominal menjadi `Rp ••••••` dan nomor rekening menjadi `•••• 1234` termasuk pada tooltip grafik. Opsional: *Shake Phone to Toggle Privacy*.
4. **Penghapusan Akun Permanen (Wajib Play Store & App Store):**
   - Tersedia alur `Pengaturan -> Akun -> Hapus Akun Permanen` dengan peringatan jelas, verifikasi password + biometrik/PIN, dan penghapusan menyeluruh (`ON DELETE CASCADE` pada seluruh tabel milik `user_id` di Cloudflare D1 + pencabutan seluruh sesi & token push).

---

### 3.3 Export, Import & Native Share Laporan (`native-reports-export`)

1. **Laporan Bulanan PDF Native:**
   - Pengguna memilih bulan laporan dan opsi privasi (**Sensor Nomor Rekening** [default aktif] vs **Tampilkan Penuh** — butuh Step-Up Auth jika penuh).
   - Template HTML/CSS responsif bergaya **Finrest Ocean Blue** dirender secara native ke file `.pdf` menggunakan `expo-print` berisi:
     1. Header Periode & Nama Akun.
     2. Ringkasan Eksekutif (Net Worth, Total Pemasukan, Total Pengeluaran, Surplus/Defisit, Savings Rate, Burn Rate/Runway).
     3. Skor Kesehatan Finansial (0–100 + rincian 4 pilar + rekomendasi utama).
     4. Tabel Realisasi Budget per Kategori (Batas, Terpakai, Persentase, Status).
     5. Progres Pelunasan Hutang & Progres Pos Tabungan 1-ke-1.
     6. Daftar Ringkas Transaksi Terbesar bulan berjalan.
   - Pengguna melihat **Preview PDF** -> tombol utama **Bagikan (Native Share Sheet)** ke WhatsApp, Email, Telegram, AirDrop, Google Drive, Files, atau **Simpan ke Perangkat / Cetak**.
2. **Export Transaksi Excel (`.xlsx`) & CSV:**
   - Mendukung filter aktif (rentang tanggal, rekening, tipe transaksi, kategori).
   - File `.xlsx` (terformat rapi dengan header tebal & lebar kolom proporsional) dan `.csv` (UTF-8 BOM agar tidak berantakan saat dibuka di Excel) dibuat secara pure-JS -> ditulis ke direktori sementara via `expo-file-system` -> langsung dibagikan via `expo-sharing` atau disimpan lewat SAF (Android) / Files (iOS).
3. **Backup & Restore JSON Berversi (Kompatibel Web ↔ Mobile):**
   - Format JSON identik (`schema_version`) dengan Finrest Web sehingga file backup dari Web dapat di-restore di Mobile dan sebaliknya.
   - Restore menggunakan `expo-document-picker` -> validasi skema Zod -> tampilkan ringkasan jumlah entitas sebelum konfirmasi overwrite akun user tersebut.
4. **Import Transaksi CSV & Excel:**
   - Pilih file `.csv` atau `.xlsx` via `expo-document-picker` -> pemetaan kolom interaktif -> deteksi duplikat otomatis -> batch import atomik ke D1.
5. **Pengingat Push & Local Notification:**
   - Pengingat jatuh tempo hutang & tagihan berulang (`H-3`, `H-1`, `Hari Ini`, `Terlambat`).
   - Peringatan batas anggaran (`80%` & `100%`).
   - Ringkasan harian Capture Inbox (misal pukul 20.00 jika ada item `pending` yang belum direview; jam dapat diatur atau dimatikan).

---

### 3.4 Mode Offline & Sinkronisasi (`offline-sync`)

1. **Arsitektur Online-First + Read Cache Terenkripsi:**
   - Data baca utama (Dashboard, Daftar Rekening, Transaksi 90 hari terakhir, Kategori, Budget bulan berjalan, Hutang aktif, Tabungan 1-ke-1, Recurring, Payday Checklist, Capture Inbox) disimpan dalam cache lokal terenkripsi (`react-native-mmkv` dengan kunci enkripsi dari `SecureStore` + persister `@tanstack/react-query`).
   - Saat aplikasi dibuka tanpa internet, seluruh layar utama langsung terbuka instan dengan banner status halus: *"Mode Offline — Menampilkan data terakhir (HH:MM)"*.
   - Seluruh cache lokal terenkripsi otomatis dihapus bersih saat pengguna Logout atau Hapus Akun.
2. **Offline Mutation Queue (Antrean Mutasi Offline):**
   - Aksi yang dapat dilakukan saat offline:
     - Mencatat transaksi baru (`income`, `expense`, `transfer`, `debt_payment`, `saving_contribution`).
     - Meninjau & menyetujui / mengabaikan item di Capture Inbox (item yang datang dari on-device Android Notification Listener / OCR tetap masuk Inbox lokal walau sedang offline!).
     - Menandai item Payday Transfer Checklist sudah ditransfer.
   - Setiap mutasi offline disimpan di antrean lokal dengan **`Idempotency-Key` (UUID v4)** dan tampil secara optimistik dengan badge *"Menunggu sinkronisasi"*.
   - Begitu jaringan pulih (`@react-native-community/netinfo`), antrean diproses secara berurutan (FIFO) ke backend Cloudflare Workers. Backend menjamin **zero duplicate write** lewat tabel `idempotency_keys`.
   - **Penanganan Konflik:** Jika sebuah item gagal karena perubahan state di server (misal rekening sudah diarsipkan dari Web atau validasi constraint 1-ke-1 gagal), item ditandai *"Perlu Perhatian"* pada banner Sync Center agar pengguna dapat memperbaiki, mencoba ulang, atau membatalkan tanpa memblokir item antrean lainnya.

---

## 4. Pengalaman Pengguna & Sistem Desain Mobile

Mengikuti [DESIGN.md](../DESIGN.md) (**Finrest v3 — Hybrid Bento x Neo-Bank Ocean Blue**):

- **Struktur Navigasi Native (Expo Router):**
  - **Bottom Tab Bar (5 Slot):**
    1. `Beranda` (Dashboard Bento + Kartu ATM + Skor Kesehatan + Banner Capture Inbox)
    2. `Arus Kas` (Ledger Harian + Filter + Akses Cepat Capture Inbox dengan badge counter)
    3. `+` (Center Ocean Blue FAB — Quick Sheet: Catat Transaksi / Scan Bukti / Buka Capture Inbox)
    4. `Rencana` (Segmented Tabs: Budget, Hutang, Tabungan 1-ke-1, Smart Split & Payday Checklist)
    5. `Lainnya` (Rekening & Kartu, Analitik 6–12 Bulan, Berulang & Pengingat, Laporan & Export, Pengaturan & Keamanan)
- **Dual-Theme Parity:** Light Mode (*Crisp Neo-Bank Porcelain* `#F6F9FC` / `#FFFFFF`) dan Dark Mode (*Deep Ocean Obsidian* `#060D19` / `#0C1628`) mengikuti preferensi sistem atau pilihan manual.
- **Interaksi & Ergonomi Mobile:**
  - Target sentuh minimal `44×44pt` (iOS) / `48×48dp` (Android).
  - *Haptic Feedback* ringan saat menyalin nomor rekening/VA, menyetujui item Inbox, dan menandai checklist gajian.
  - *Pull-to-Refresh* pada seluruh layar data utama.
  - Animasi 60fps menggunakan `react-native-reanimated` & `react-native-gesture-handler` dengan menghormati pengaturan OS *Reduce Motion*.

---

## 5. Arsitektur Teknis, Monorepo & Perubahan Backend

### 5.1 Tech Stack Mobile

| Lapisan | Teknologi | Alasan Pemilihan |
|---|---|---|
| **Framework Mobile** | **React Native + Expo SDK (Managed + Prebuild/CNG + Expo Dev Client)** | Satu codebase TypeScript untuk Android & iOS, mendukung native module Kotlin (`NotificationListenerService`) dan Swift (`Share Extension`, `Vision OCR`, `App Intents`) secara bersih lewat Expo Config Plugins |
| **Build, OTA & Release CI/CD** | **EAS Build, EAS Update (OTA) & EAS Submit** | Build cloud `.aab`/`.ipa`, pembaruan UI/JS instan tanpa tunggu review Store via OTA, serta otomatisasi TestFlight / Play Internal Testing |
| **Navigasi** | **Expo Router** | File-based routing (selaras dengan Next.js App Router di Web) + dukungan Deep Linking & Universal Links bawaan |
| **Styling & Animasi** | **NativeWind (Tailwind) atau StyleSheet Tokenized + Reanimated + Gesture Handler** | Konsisten dengan token warna/radius [DESIGN.md](../DESIGN.md) dan performa 60fps |
| **State, Cache & Sync** | **TanStack Query v5 + `react-native-mmkv` (encrypted) + NetInfo** | Cache baca instan, offline mutation queue deterministik, sinkronisasi otomatis |
| **Keamanan Lokal** | **`expo-secure-store` + `expo-local-authentication` + `expo-screen-capture`** | Keychain/Keystore hardware-backed, Face ID/Touch ID/Fingerprint, Privacy Shield |
| **OCR On-Device** | **Native Bridge: Apple Vision (iOS) & Google ML Kit Text Recognition (Android)** | Cepat, akurat untuk teks Indonesia & angka IDR, 100% on-device tanpa biaya cloud |
| **Grafik** | **Victory Native XL (Skia) atau `react-native-gifted-charts`** | Smooth 60fps, interaktif sentuh tooltip, mendukung Mode Privasi |
| **Export & Share** | **`expo-print` + `expo-file-system` + `expo-sharing` + `expo-document-picker` + `write-excel-file` (buffer mode)** | Laporan PDF native tajam + share langsung ke WhatsApp/Email/Files |
| **Pengujian Mobile** | **Vitest** (shared packages & parser engine), **Jest + RNTL** (komponen mobile), **Maestro** (E2E UI Android & iOS) | Menjamin akurasi parser bank, rumus finansial, dan alur kritis di perangkat nyata |

### 5.2 Struktur Monorepo Target (Migrasi Bertahap & Aman)

Menggunakan **npm workspaces** (sesuai `packageManager: "npm"` pada [package.json](../package.json)) agar proyek web yang sudah berjalan tetap stabil:

```text
Finrest/
├── apps/
│   ├── web/                          # Aplikasi Next.js/vinext + Cloudflare Workers + D1 (eksisting)
│   ├── mobile/                       # Aplikasi React Native (Expo + Dev Client)
│   │   ├── app/                      # Expo Router screens ((auth), (tabs), modals, inbox)
│   │   ├── modules/                  # Local Expo Native Modules
│   │   │   ├── notification-listener/  # Kotlin Android NotificationListenerService
│   │   │   ├── share-ocr/              # iOS Share Extension + Vision OCR & Android Intent + ML Kit
│   │   │   └── app-intents/            # iOS Apple Shortcuts / App Intents
│   │   ├── src/
│   │   │   ├── components/           # UI Finrest v3 Native (AtmBankCard, Charts, Sheets)
│   │   │   ├── security/             # Biometrik, PIN Lock, Privacy Shield, SecureStore
│   │   │   ├── sync/                 # MMKV Encrypted Cache + Offline Mutation Queue
│   │   │   └── export/               # Native PDF/Excel/CSV/JSON & Share Sheet
│   │   ├── app.config.ts
│   │   └── eas.json
│   └── email-capture-worker/         # Cloudflare Email Worker (opt-in Email Forwarding -> D1)
├── packages/
│   └── shared/                       # Kode bersama Web & Mobile (TypeScript strict)
│       ├── src/
│       │   ├── finance/              # debt-engine, health-score, savings-planner, smart-split
│       │   ├── schemas/              # Zod schemas & API contract types
│       │   ├── banks/                # Katalog 70+ bank & e-wallet Indonesia
│       │   ├── format/               # formatIDR, maskAccountNumber, date helpers
│       │   └── capture-parser/       # Parser 4 tier + anti-noise + dedup fingerprint + transfer pairing
├── docs/
│   ├── PRD.md                        # PRD Web V1.1
│   └── PRD-MOBILE.md                 # Dokumen ini (PRD Mobile V1.0)
└── spec/
    └── capability-map.md
```

> **Catatan Migrasi Aman:** Pemindahan kode web ke `apps/web` dapat dilakukan pada Fase 0 dengan memverifikasi seluruh suite test (`npm run typecheck`, `npm run test:run`, `npm run build`) dan konfigurasi Wrangler D1 tetap hijau sebelum pengembangan mobile dimulai. Alternatif ringan: biarkan web tetap di root sebagai workspace utama dan tambahkan `apps/mobile` serta `packages/shared` sebagai workspace tambahan.

### 5.3 Ekstensi Backend Cloudflare Workers & Skema D1 (100% Backward Compatible)

Seluruh endpoint web eksisting tetap bekerja tanpa perubahan breaking bagi pengguna browser. Penambahan dilakukan secara aditif:

#### A. Autentikasi Dual Mode (Cookie + Bearer Token)
- `src/modules/auth/cookie.ts` diperluas menjadi resolver sesi dual-mode:
  1. Jika header `Authorization: Bearer <token>` ada -> verifikasi SHA-256 hash pada tabel `sessions` (tidak memerlukan cookie CSRF `Origin` karena browser tidak otomatis menyertakan header `Authorization`).
  2. Jika tidak ada header `Authorization` -> fallback ke cookie `finrest_session` + wajib `verifySameOrigin` (perilaku web eksisting tetap 100% utuh).
- Tambahan kolom pada tabel `sessions`:
  - `client_type TEXT NOT NULL DEFAULT 'web'` (`web` | `ios` | `android`)
  - `device_name TEXT NOT NULL DEFAULT ''`
  - `device_os TEXT NOT NULL DEFAULT ''`
  - `refresh_token_hash TEXT UNIQUE`
  - `refresh_expires_at TEXT`
  - `last_seen_at TEXT`

#### B. Tabel Baru di Cloudflare D1 (Additive Migration)
1. **`idempotency_keys`** (keamanan antrean mutasi offline):
   - `id`, `user_id (FK users)`, `idempotency_key`, `method`, `path`, `response_status`, `response_body`, `created_at`, `expires_at`.
   - Unique Index: `(user_id, idempotency_key)`. Retensi otomatis 7 hari via pembersihan berkala.
2. **`capture_inbox_items`** (antrean review hasil Smart Capture):
   - `id`, `user_id (FK users)`, `source_channel` (`android_notif` | `ios_share_ocr` | `android_share_ocr` | `email_forward` | `shortcut` | `clipboard`), `source_app`, `bank_id`, `detected_type` (`income` | `expense` | `transfer`), `amount (INTEGER)`, `admin_fee (INTEGER DEFAULT 0)`, `occurred_at`, `counterparty`, `suggested_account_id (FK accounts)`, `suggested_destination_account_id (FK accounts)`, `suggested_category_id (FK categories)`, `suggested_debt_id (FK debts)`, `suggested_savings_goal_id (FK savings_goals)`, `confidence_score (REAL)`, `fingerprint_hash`, `status` (`pending` | `approved` | `dismissed` | `merged`), `linked_transaction_id (FK transactions)`, `metadata_json`, `created_at`, `reviewed_at`.
   - Index: `(user_id, status, occurred_at DESC)` dan Index dedup `(user_id, fingerprint_hash)`.
   - **Aturan Privasi Data:** Tidak ada kolom `raw_notification_text`, `raw_email_body`, atau gambar/dokumen asli di database server. Hanya field terstruktur hasil ekstraksi yang disimpan.
3. **`capture_rules`** (pemetaan aplikasi/pengirim -> rekening & aturan kustom user):
   - `id`, `user_id (FK users)`, `source_type` (`android_package` | `email_sender` | `ocr_keyword`), `source_identifier`, `bank_id`, `target_account_id (FK accounts)`, `direction_override`, `default_category_id (FK categories)`, `custom_pattern`, `is_active (INTEGER)`, `created_at`, `updated_at`.
4. **`user_capture_aliases`** (alamat opt-in Email Forwarding):
   - `id`, `user_id (FK users, UNIQUE)`, `alias_token (UNIQUE)`, `is_active (INTEGER)`, `created_at`, `rotated_at`.
5. **`device_push_tokens`** (pengingat tagihan, budget & ringkasan Inbox):
   - `id`, `user_id (FK users)`, `session_id (FK sessions, CASCADE)`, `platform` (`ios` | `android`), `push_token (UNIQUE)`, `reminder_hour (INTEGER DEFAULT 20)`, `is_active (INTEGER)`, `updated_at`.

#### C. Endpoint API Baru (Tenant-Scoped `WHERE user_id = ?`)

| Method & Path | Fungsi |
|---|---|
| `POST /api/auth/mobile/login` | Login mengembalikan `{ user, accessToken, refreshToken, expiresAt, sessionId }` |
| `POST /api/auth/mobile/refresh` | Rotasi `refreshToken` menjadi pasangan token baru (revokasi jika reuse terdeteksi) |
| `GET /api/auth/devices` & `DELETE /api/auth/devices/:id` | Daftar perangkat aktif & cabut sesi perangkat tertentu |
| `DELETE /api/auth/account` | Penghapusan akun & seluruh data secara permanen (wajib verifikasi password) |
| `GET /api/capture/inbox` | Ambil daftar item Capture Inbox (`status=pending` + saran transfer pairing) |
| `POST /api/capture/inbox` | Ingest 1 atau batch item terstruktur dari on-device parser (dengan dedup otomatis) |
| `POST /api/capture/inbox/:id/approve` | Konfirmasi & catat transaksi secara atomik (`D1.batch`), update saldo, mark `approved` |
| `POST /api/capture/inbox/:id/merge-transfer` | Gabungkan 2 item debit+kredit menjadi 1 `transfer` atau `saving_contribution` atomik |
| `POST /api/capture/inbox/:id/dismiss` | Abaikan item tanpa mengubah saldo |
| `GET/POST/PATCH/DELETE /api/capture/rules` | CRUD aturan pemetaan aplikasi/bank & custom rule user |
| `GET /api/capture/parser-config` | Ambil versi terbaru konfigurasi pola parser bank (ter-cache & ringan) |
| `POST /api/capture/email-alias/rotate` & `DELETE /api/capture/email-alias` | Buat/rotate atau nonaktifkan alamat email forward pribadi |
| `POST /api/devices/push-token` | Daftarkan/perbarui token push notification perangkat |

### 5.4 Strategi Pembaruan Cepat (EAS Update / Over-The-Air)

Agar iterasi UI dan perbaikan bug di mobile tetap gesit tanpa selalu menunggu antrean review Store, aplikasi dikonfigurasi sejak awal menggunakan **`expo-updates` + EAS Update**:

- **Cakupan OTA (Tanpa Rebuild & Tanpa Review Store):** Penyesuaian UI/layout, teks, warna/tema, perbaikan bug JavaScript/TypeScript, perubahan alur layar, dan pembaruan logika parser di `packages/shared`. Cukup rilis lewat channel `eas update`, lalu perangkat otomatis mengunduh di background dan menerapkannya pada pembukaan aplikasi berikutnya.
- **Cakupan Native Build (Wajib EAS Build + Submit Store):** Penambahan/perubahan modul native Kotlin/Swift (`NotificationListenerService`, `Share Extension`, `App Intents`), izin OS baru, atau upgrade versi Expo SDK.
- **Pengaman Rilis OTA:**
  - Kebijakan `runtimeVersion` berbasis **fingerprint** (atau `appVersion`) agar bundle JS baru tidak pernah terkirim ke binary native yang tidak kompatibel.
  - Pemisahan channel rilis: `development` -> `preview` (internal QA / TestFlight / Play Internal) -> `production`.
  - Mendukung **staged rollout** bertahap (misal 10% -> 50% -> 100%) dan **instant rollback** 1 perintah jika ditemukan regresi.
  - Opsi pemeriksaan update manual (*"Cek Pembaruan"*) di halaman Pengaturan untuk transparansi versi bundle & build aktif.

---

## 6. Kepatuhan Google Play Store & Apple App Store (Store Compliance)

Karena target V1 adalah **rilis publik di Google Play Store dan Apple App Store**, seluruh persyaratan kepatuhan ini menjadi syarat rilis wajib (*release blocker*):

### 6.1 Google Play Store
1. **Kebijakan `NotificationListenerService` (Tanpa `READ_SMS`):**
   - Aplikasi **tidak meminta izin `READ_SMS` atau `RECEIVE_SMS`** (izin berisiko tinggi yang hampir pasti ditolak Google Play untuk aplikasi keuangan).
   - Penggunaan `BIND_NOTIFICATION_LISTENER_SERVICE` dibatasi ketat untuk fitur *opt-in* pencatatan transaksi m-banking dengan:
     - **Prominent Disclosure Screen** sebelum pengguna membuka Pengaturan Android, menjelaskan secara lugas: (a) hanya aplikasi bank/e-wallet yang dipilih user yang dibaca, (b) pemrosesan teks 100% di perangkat, (c) tidak ada data pesan mentah yang dikirim/dijual, (d) izin dapat dicabut kapan saja.
     - Aplikasi tetap 100% berfungsi penuh bila pengguna menolak/tidak mengaktifkan izin ini.
2. **Deklarasi Data Safety & Kebijakan Privasi Publik:** Halaman Privacy Policy publik (dihosting di domain Finrest) yang transparan mengenai data akun, transaksi, on-device notification/OCR processing, dan opt-in email forwarding.
3. **In-App Account Deletion:** Fitur hapus akun permanen tersedia langsung di aplikasi **dan** tautan web publik untuk permintaan penghapusan akun (kewajiban Google Play).

### 6.2 Apple App Store
1. **Zero Private API / Sandbox Compliance:** Versi iOS tidak menyertakan kode atau referensi pemindai notifikasi lintas aplikasi; seluruh otomatisasi iOS murni memakai API resmi Apple (`Share Extension`, `Vision OCR`, `App Intents / Shortcuts`, `LocalAuthentication`, `Keychain`).
2. **Guideline 4.2 (Minimum Functionality):** Terpenuhi penuh karena UI 100% native React Native, Face ID/PIN Lock, Share Extension OCR, Apple Shortcuts, Offline Queue, dan Native Share Sheet.
3. **Guideline 5.1.1(v) (Account Deletion):** Alur hapus akun permanen tersedia penuh di dalam aplikasi iOS.
4. **Demo Reviewer Account:** Menyediakan akun demo dengan data contoh + panduan singkat (termasuk contoh gambar bukti transfer untuk menguji Share Extension OCR) pada catatan App Review agar proses persetujuan lancar.
5. **Catatan Sign in with Apple:** Selama Finrest hanya memakai login Email + Password sendiri (tanpa login pihak ketiga seperti Google Sign-In), *Sign in with Apple* tidak diwajibkan. Jika suatu saat Google Sign-In ditambahkan, *Sign in with Apple* wajib ditambahkan bersamaan.
6. **Guideline 3.3.2 (Kepatuhan OTA Update):** Pembaruan melalui EAS Update dibatasi ketat hanya untuk penyempurnaan UI, aset, perbaikan bug, dan logika JavaScript/TypeScript yang tetap konsisten dengan deskripsi & tujuan aplikasi di App Store (tidak mengubah fungsi inti ataupun memuat kode native baru).

---

## 7. Kebutuhan Non-Fungsional (NFR)

- **Performa:**
  - *Cold start* hingga layar siap (atau layar App Lock): `< 2,0 detik` pada perangkat kelas menengah.
  - Transisi antar tab & scroll daftar transaksi (1.000+ baris via `FlashList`): stabil `60fps`.
  - Waktu parsing 1 notifikasi on-device: `< 50 ms`; waktu OCR 1 screenshot bukti transfer: `< 1,5 detik`.
- **Akurasi Parser Target V1:**
  - `>= 95%` akurasi ekstraksi nominal & arah pada 14 bank/e-wallet Tier 1–3 berdasarkan korpus uji minimal 150 contoh notifikasi & struk nyata (dianonimkan).
  - `0%` false auto-post ke saldo (dijamin oleh arsitektur wajib **Capture Inbox Review**).
  - `>= 98%` penolakan pesan noise (OTP, promo, info login).
- **Keamanan & Privasi:**
  - Seluruh komunikasi HTTPS (TLS 1.2/1.3).
  - PII Scrubbing: Tidak ada nominal, nomor rekening, teks notifikasi, atau gambar struk yang pernah masuk ke console log produksi atau crash reporter.
  - Seluruh mutasi keuangan tetap menggunakan `D1.batch()` atomik dan `WHERE user_id = ?` di sisi server.
- **Aksesibilitas:** Kontras minimal WCAG AA (`>= 4.5:1` teks normal) pada Light & Dark Mode sesuai [DESIGN.md](../DESIGN.md), dukungan scaling teks sistem (*Dynamic Type*), serta label screen reader pada kontrol ikon (Privacy Toggle, Copy Account Number, Approve/Dismiss Inbox).

---

## 8. Roadmap Implementasi Bertahap & Kriteria Penerimaan

### Fase 0 — Fondasi Monorepo & Backend Mobile Readiness
- Ekstraksi `packages/shared` (kalkulator finansial, Zod schema, katalog bank, formatter IDR) tanpa memutus build/test Web.
- Migrasi D1 aditif: ekstensi `sessions`, `idempotency_keys`, `capture_inbox_items`, `capture_rules`, `user_capture_aliases`, `device_push_tokens`.
- Implementasi Dual Auth (`Bearer` + `Cookie`), endpoint mobile login/refresh/devices, endpoint Capture Inbox & Rules, serta endpoint `DELETE /api/auth/account`.
- **Kriteria Selesai:** Seluruh test Web eksisting tetap lulus 100% + tes integrasi baru untuk Bearer auth, token rotation, idempotency anti-duplikat, dan isolasi multi-user pada tabel Capture lulus.

### Fase 1 — Core Mobile Shell, Keamanan & Offline Sync
- Inisialisasi `apps/mobile` (Expo SDK + Expo Router + Expo Dev Client + EAS Build & **EAS Update OTA** dengan channel `preview`/`production` dan `runtimeVersion` fingerprint).
- Implementasi Design System Finrest v3 (Light & Dark Mode, font `Plus Jakarta Sans` & `IBM Plex Mono`).
- Alur Login/Register, `SecureStore`, Biometrik (Face ID/Touch ID/Fingerprint), App Lock PIN 6 digit, Auto-Lock Timer, Privacy Shield, dan Manajemen Perangkat.
- Implementasi `MMKV` Encrypted Read Cache + Offline Mutation Queue + Sync Center UI.
- **Kriteria Selesai:** Aplikasi berjalan di perangkat fisik Android & iOS via Dev Client; kunci biometrik/PIN, auto-lock, dan input transaksi saat mode pesawat lalu auto-sync saat online terverifikasi.

### Fase 2 — Paritas Penuh 10 Modul Finrest
- Pembangunan seluruh layar & alur: Dashboard Bento, Rekening & `AtmBankCard`, Arus Kas & Kategori, Budget, Hutang (Avalanche/Snowball/Custom), Tabungan Ketat 1-ke-1 & Kalkulator Dana Darurat, Berulang & Pengingat, Smart Split & Payday Transfer Checklist, Analitik 6–12 Bulan & Skor Kesehatan Finansial, serta Pengaturan & Hapus Akun.
- **Kriteria Selesai:** Setiap angka perhitungan (Net Worth, Skor Kesehatan, Debt Rollover, Smart Split, Constraint 1-ke-1) menghasilkan nilai 100% identik antara Web dan Mobile untuk akun yang sama.

### Fase 3 — Smart Capture Multi-Channel & Parser Engine
- Pembuatan `packages/shared/src/capture-parser` (Tier 1–3 + Universal + Anti-Noise + Dedup Fingerprint + Smart Transfer Pairing) lengkap minimal 150 unit test case.
- UI **Capture Inbox Review** (Approve, Batch Approve, Edit, Merge Transfer, Dismiss) + **Custom Rule Builder & Live Tester**.
- Native Module Android `NotificationListenerService` + Prominent Disclosure + Whitelist App Picker + Panduan Battery Optimization.
- Native Share Extension + On-Device OCR (iOS Apple Vision & Android ML Kit) untuk screenshot bukti transfer & PDF mutasi.
- Deploy `apps/email-capture-worker` (Cloudflare Email Worker) + UI aktivasi/rotate alamat email forward.
- Implementasi Apple Shortcuts / App Intents (iOS), Deep Links, dan Clipboard Smart Detect (opt-in).
- **Kriteria Selesai:** Di Android, notifikasi uji m-banking muncul di Inbox Review `< 3 detik` dan tidak mengubah saldo sebelum disetujui; di iOS, share screenshot bukti transfer, forward email transaksi, dan Apple Shortcut semuanya menghasilkan draft akurat di Inbox Review; duplikat lintas channel tergabung otomatis.

### Fase 4 — Native Export/Share, Reminders & Rilis Publik Store
- Implementasi Laporan Bulanan PDF Native (`expo-print`), Export `.xlsx`/`.csv`/`.json` + Native Share Sheet, Import CSV/Excel, dan Restore JSON via Document Picker.
- Aktivasi pengingat Push/Local Notification (jatuh tempo, budget 80%/100%, ringkasan Capture Inbox).
- Audit keamanan (PII scrubbing, SecureStore, Step-Up Auth), uji coba rilis & rollback **EAS Update (OTA)** pada channel `preview`, E2E test Maestro pada alur kritis, Privacy Policy publik, dan Closed/Internal Testing (Google Play Internal Testing & Apple TestFlight).
- **Kriteria Selesai:** Lolos review Google Play Store dan Apple App Store untuk rilis publik Finrest Mobile V1.0.

---

## 9. Risiko Utama & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| **Bank mengubah format teks notifikasi/email** | Parser gagal mengekstrak nominal/arah | Kombinasi **Remote Parser Config JSON** (update pola tanpa rilis app), **Parser Universal** sebagai fallback, dan **Custom Rule Builder** oleh pengguna |
| **OEM Android (Xiaomi/OPPO/Vivo/Samsung) mematikan background listener** | Notifikasi terlewat saat HP lama idle | Panduan setup *Battery Optimization* interaktif, indikator status listener di aplikasi, plus channel cadangan Email Forwarding & Share OCR |
| **Review Google Play menolak izin Notification Listener** | Rilis Android tertunda | Zero `READ_SMS`, Prominent Disclosure yang jelas & jujur, whitelist opt-in, pemrosesan 100% on-device, video demo jelas untuk reviewer Play Console |
| **Transfer antar rekening sendiri tercatat ganda (keluar + masuk)** | Arus kas terdistorsi | Wajib masuk **Capture Inbox Review** + deteksi otomatis **Smart Transfer Pairing** (rentang `<= 5 menit`, nominal sama) |
| **Perbedaan kalkulasi Web vs Mobile** | Ketidakpercayaan pengguna pada angka keuangan | Seluruh rumus murni (`debt-engine`, `health-score`, `savings-planner`, `smart-split`) hidup di satu sumber tunggal `packages/shared` dan diverifikasi server di D1 |
| **Pengguna gagal paham keterbatasan iOS pada pemindai notifikasi** | Ekspektasi pengguna iOS kecewa | Onboarding khusus iOS menampilkan cara tercepat (1-tap setup Share Extension, panduan 2 menit Auto-Forward Email Bank, dan preset Apple Shortcuts) secara positif dan transparan |
