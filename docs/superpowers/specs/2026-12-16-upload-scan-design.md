# Desain: Upload & Scan Transaksi

- **Tanggal:** 2026-12-16
- **Status:** disetujui; direvisi 2026-12-16 menjadi OCR di perangkat
- **Cakupan:** aplikasi web Finrest (HP dan desktop)

Keputusan pemilik produk ditandai **[Diputuskan]**. Usulan penulis desain yang masih bisa dikoreksi ditandai **[Usulan]**.

> **Revisi 2026-12-16 [Diputuskan].** Versi gratis membaca gambar dengan OCR di perangkat, bukan AI di server. Pembacaan dengan AI (Gemma 4 di Workers AI) menjadi fitur berbayar di masa depan; kodenya disimpan tetapi nonaktif untuk semua orang. Paket langganan dan pembayaran adalah proyek terpisah. Jika bagian lain dokumen ini berbeda dengan revisi ini, revisi ini yang berlaku.

## 1. Tujuan

Pengguna bisa mencatat pengeluaran dan pemasukan dari foto struk, screenshot, atau file laporan, tanpa mengetik satu per satu. Hasil bacaan selalu diperiksa pengguna sebelum mengubah saldo.

Alasan di balik fitur ini belum disebutkan langsung oleh pemilik produk. Asumsi kerja **[Usulan]**: mengetik manual terasa repot, sehingga jalur foto struk harus paling cepat, dan ketepatan nominal lebih penting daripada kelengkapan detail.

**Berhasil jika:**

- Struk yang terbaca jelas bisa disimpan tanpa mengetik apa pun.
- Tidak ada transaksi yang tersimpan tanpa disetujui pengguna.
- Nominal yang meragukan selalu ditandai, tidak pernah ditebak diam-diam.

**Gagal jika:** saldo berubah karena angka salah baca yang tidak terlihat, atau gambar pengguna tertinggal di server.

## 2. Di luar cakupan versi ini

- Jepret otomatis. Versi ini memakai tombol manual **[Diputuskan]**.
- Menyimpan foto struk atau daftar item **[Diputuskan]**.
- Template khusus per bank.
- Pencatatan transfer antar rekening dari file (lihat bagian 6).
- Konversi mata uang asing.
- Perubahan pada aplikasi mobile.

## 3. Pendekatan

| Pilihan | Kelebihan | Kekurangan |
|---|---|---|
| A. Semua lewat AI | Paling sederhana | AI bisa salah salin angka atau melewatkan baris |
| **B. Campuran sesuai jenis file [Diputuskan]** | Angka Excel/CSV tidak lewat AI, angka PDF bisa dicek ulang | Lebih banyak bagian yang dibuat dan diuji |
| C. Template per bank | Paling presisi untuk bank yang didukung | Bank lain tidak terbaca, rusak jika format bank berubah |

| Sumber | Pembaca angka | Tugas AI | Pemeriksaan oleh kode |
|---|---|---|---|
| Foto, galeri, screenshot | OCR di perangkat | Tidak dipakai | Total tanpa bukti pendukung kedua ditandai "Check amount" |
| Excel/CSV | Kode | Tidak dipakai | Tanggal dan nominal tiap baris harus valid |
| PDF berisi teks | Kode mengambil teks dan menyusun baris | Tidak dipakai | Saldo awal + masuk − keluar dibandingkan dengan saldo akhir |
| PDF hasil scan | OCR di perangkat per halaman | Tidak dipakai | Semua baris ditandai "perlu dicek" |

Kategori ditebak dari kata kunci pada nama toko dan catatan. Bukti pendukung total: angka yang sama muncul lagi sebagai pembayaran, uang tunai dikurangi kembalian, jumlah item, atau dua kali pembacaan OCR yang sama.

## 4. Tampilan

Teks antarmuka memakai bahasa Inggris, mengikuti aplikasi saat ini, dan gaya mengikuti `DESIGN.md`.

### 4.1 Tab Upload

Tab ketiga di header sheet transaksi: `Expense | Income | Upload` **[Diputuskan]**. Tab hanya muncul saat membuat transaksi baru. Ketiganya harus muat di layar 375px; ikon boleh disembunyikan di layar sempit.

```
HP                                   Desktop
┌──────────────────────────────┐     ┌──────────────────────────────┐
│ Expense  Income [Upload]  ✕  │     │ Expense  Income [Upload]  ✕  │
│ ┌──────────────────────────┐ │     │ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐ │
│ │ Take a photo          ⛶ │ │     │   Drop a receipt or file     │
│ ├──────────────────────────┤ │     │ │ here, or paste (Ctrl+V)  │ │
│ │ Choose from gallery   ▣ │ │     │ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘ │
│ ├──────────────────────────┤ │     │ [ Choose image ]             │
│ │ Upload a document     ▤ │ │     │ [ Upload a document ]        │
│ │ PDF, Excel, or CSV       │ │     │   PDF, Excel, or CSV         │
│ └──────────────────────────┘ │     │                              │
│ Read on this device.         │     │ Read on this device.         │
│ Never uploaded.              │     │ Never uploaded.              │
└──────────────────────────────┘     └──────────────────────────────┘
```

Kamera ditujukan untuk HP; desktop memakai drag & drop dan paste **[Diputuskan]**.

### 4.2 Kamera

Layar penuh, mengikuti alur video referensi dengan gaya Finrest sendiri:

1. **Bidik:** bingkai sudut, garis pindai pelangi bergerak, petunjuk "Place the receipt inside the frame". Tombol: tutup, senter (jika didukung perangkat), galeri, jepret, ganti kamera.
2. **Jepret:** gambar membeku dan bingkai melebar.
3. **Memindai:** garis pindai menyapu gambar dan sorotan warna muncul di area teks.
4. **Membaca:** indikator bulat dengan teks "Reading receipt…" sampai jawaban server tiba.
5. **Hasil:** sheet konfirmasi naik dari bawah.

- Gambar dari galeri, drag & drop, dan paste memakai langkah 3 sampai 5 yang sama.
- Sorotan warna muncul tepat di teks yang dibaca OCR.
- Animasi tidak boleh menambah waktu tunggu setelah hasil siap. Dengan *reduced motion*, cukup indikator statis.
- Jika izin kamera ditolak atau kamera tidak ada, tawarkan pemilih foto bawaan perangkat.
- Kamera harus mati begitu layar ditutup atau gambar sudah diambil.

### 4.3 Konfirmasi satu struk

```
┌──────────────────────────────┐
│ ↻     Confirm transaction  ✕ │
│ [ Expense ]   Income         │
│        Pop Bowl S'Ino        │
│        − Rp 10.900           │
│ [ BCA •••• 4821 ][ Food    ] │
│ Date      Dec 13, 2026       │
│ Note      Pop Bowl S'Ino     │
│ Items (3)     Split by category │
│   Pop Bowl A!      Rp 10.900 │
│   Rice                  Rp 0 │
│   Honey Garlicky        Rp 0 │
│ [          Save            ] │
└──────────────────────────────┘
```

- Semua field bisa diedit. `↻` mengulang pengambilan gambar.
- Rekening diusulkan dari 4 digit terakhir di struk jika cocok. Jika tidak, pakai rekening default yang dipakai form manual.
- Jam di struk tidak ditampilkan, karena transaksi Finrest hanya menyimpan tanggal.
- Jika tanggal tidak terbaca, isi hari ini dan tandai "Check date". Jika total tidak terbaca, nominal kosong dan Save nonaktif.
- Jika total tidak cocok dengan item, tampilkan peringatan. Total yang tercetak tetap dipakai dan pengguna boleh menyimpan.
- Jika sudah ada transaksi dengan tanggal, nominal, dan rekening sama, tampilkan peringatan tanpa memblokir.
- **[Usulan]** Simpan memakai tombol biasa, bukan geser seperti di video, supaya mudah dipakai dengan keyboard dan pembaca layar.

### 4.4 Pecah kategori

Daftar item hanya tampil saat konfirmasi dan tidak disimpan. Satu struk bisa menjadi beberapa transaksi, satu per kategori **[Diputuskan]**.

- "Split by category" memberi tiap item pilihan kategori, dengan usulan awal dari AI.
- Item berkategori sama digabung menjadi satu transaksi. Ringkasan per kategori terlihat sebelum disimpan.
- Pajak, servis, ongkir, dan diskon dibagi sebanding dengan nilai item. Hasil dibulatkan ke rupiah, dan sisa pembulatan masuk ke kelompok terbesar.
- Jumlah semua pecahan harus persis sama dengan total. Jika item tidak cocok dengan total, pengguna harus mengoreksi item atau total sebelum bisa memecah.
- Kelompok bernilai nol tidak menjadi transaksi.
- Semua pecahan memakai tanggal, rekening, dan nama toko yang sama, dan tersimpan semuanya atau tidak sama sekali.
- Contoh: item Makanan Rp60.000 dan Sabun Rp40.000 dengan diskon Rp10.000 menjadi Rp54.000 dan Rp36.000, total Rp90.000.

### 4.5 Daftar review

Dipakai jika file atau gambar berisi lebih dari satu transaksi **[Diputuskan]**.

```
┌──────────────────────────────┐
│ Review 42 transactions     ✕ │
│ Account [ BCA •••• 4821   ▾] │
│ All 42 · Needs check 3 · Duplicates 2 │
│ ☑ Dec 12  Indomaret   −45.000│
│           Groceries          │
│ ☐ Dec 12  Kopi        −28.000│
│           Possible duplicate │
│ ☐ Dec 13  ???               –│
│           Check amount       │
│ Out −1.240.000  In +500.000  │
│ [   Save 37 transactions   ] │
└──────────────────────────────┘
```

- Tiap baris bisa dicentang dan diedit: tipe, nominal, tanggal, kategori, catatan.
- Satu rekening berlaku untuk seluruh file.
- Baris valid tercentang dari awal. Baris bermasalah atau mungkin duplikat tidak tercentang.
- Baris tanpa tanggal atau nominal valid tidak bisa dicentang sebelum diperbaiki.
- Duplikat dicek terhadap transaksi yang sudah tersimpan, bukan antarbaris dalam file yang sama, karena dua pembelian identik bisa sah. Server tidak membuang baris yang sudah disetujui pengguna.
- Maksimal 500 baris sekali simpan, mengikuti batas impor saat ini. File yang lebih besar ditolak dengan saran untuk memecahnya, tidak dipotong diam-diam.

## 5. Privasi

Aturan produk **[Diputuskan]**: di semua versi, gambar hanya dikirim ke server untuk dibaca, langsung dibuang setelahnya, dan tidak pernah disimpan, termasuk di log. Aturan ini tercatat di `docs/PRD-MOBILE.md`.

- **Versi gratis:** gambar dan dokumen dibaca di browser dan tidak pernah dikirim ke server. Aset OCR disajikan dari domain Finrest sendiri, bukan CDN pihak ketiga. Poin di bawah berlaku untuk pembacaan AI saat nanti diaktifkan.
- Server memproses gambar hanya di memori selama permintaan berlangsung. Tidak ada D1, R2, KV, cache, atau antrean.
- Log hanya boleh berisi status, durasi, jenis sumber, dan ukuran. Isi gambar, teks dokumen, prompt, jawaban AI, nama toko, dan nominal dilarang, termasuk di dalam pesan error.
- Jika memakai AI Gateway, pencatatan isi permintaan harus mati.
- Excel, CSV, dan PDF dibuka di browser. Yang dikirim hanya yang diperlukan: contoh baris untuk mengenali kolom, deskripsi transaksi untuk kategori, teks PDF, atau gambar halaman hasil scan.
- Gambar diperkecil di browser sebelum dikirim, yang juga menghapus metadata lokasi.
- Pratinjau hanya ada di memori browser dan dilepas saat sheet ditutup.
- **Wajib sebelum rilis:** periksa kebijakan penyimpanan data Cloudflare untuk model yang dipilih. Pemeriksaan ini belum dilakukan. Model yang menyimpan isi permintaan tidak boleh dipakai.

## 6. Aturan pembacaan

- **Nominal:** rupiah bulat. `10.900`, `10,900`, `10.900,00`, `10,900.00`, dan `Rp 10.900` semuanya berarti 10900. Format yang ambigu diputuskan dari pola seluruh kolom; jika tetap ambigu, baris ditandai.
- **Tanggal:** menerima format Indonesia seperti `13/12/2026`, `13-12-26`, dan `13 Des 2026`, selain `YYYY-MM-DD`. Format hari dan bulan ditentukan dari seluruh kolom, dengan hari di depan sebagai default. Jika tahun tidak ada, ambil dari periode laporan; jika tidak ada juga, tandai.
- **Tipe:** dari kolom debit/kredit, penanda `DB`/`CR`, atau tanda minus. Debit di mutasi bank berarti pengeluaran.
- **Bukan transaksi:** saldo awal, saldo akhir, dan baris total diabaikan.
- **Kategori:** AI hanya boleh memilih kategori milik pengguna dengan tipe yang cocok. Jika ragu, hasilnya Uncategorized.
- **Transfer antar rekening sendiri:** ditandai "Possible transfer" dan tidak tercentang, supaya tidak terhitung sebagai pengeluaran atau pemasukan.
- **Mata uang asing:** ditandai, dan pengguna mengisi nominal rupiahnya.
- **PDF ber-password [Usulan]:** password diminta dan dipakai di browser saja, tidak dikirim maupun disimpan.

## 7. Sistem

**Alur:** browser menyiapkan file → server membaca dengan AI → kode memeriksa → browser menampilkan draft → pengguna menyetujui → server menyimpan.

- **OCR:** Tesseract.js di browser, bahasa Indonesia dan Inggris. Target: tidak ada total salah yang lolos tanpa tanda peringatan pada gambar uji.
- **AI (nonaktif):** Cloudflare Workers AI **[Diputuskan]**. Aplikasi tidak memiliki binding AI sampai fitur berbayar dibuat.
- **Hasil uji AI 2026-12-16, 20 gambar:** Gemma 4 17/20 total benar, Qwen 3.8 17/20; semua kegagalan adalah batas waktu 45 detik, bukan salah baca. Mistral 3.1 tidak selesai diuji karena kuota habis. Gemma ±$0,0005 per struk. Syarat 95% belum terpenuhi dan berlaku sebelum AI diaktifkan.
- **Kebijakan data:** [Workers AI](https://developers.cloudflare.com/workers-ai/platform/data-usage/) menyatakan tidak menyimpan isi permintaan dan tidak memakainya untuk melatih model. Belum diperiksa: apakah trace Workers merekam isi panggilan AI.
- **Model [Usulan]:** kandidat awal `@cf/google/gemma-4-26b-a4b-it`, yang menurut Cloudflare mendukung OCR dan dokumen. Nama model ada di satu tempat agar mudah diganti.
- **Uji model lebih dulu:** sebelum UI dibangun, bandingkan kandidat dengan minimal 20 struk dan screenshot Indonesia. Target: total benar pada 95% gambar yang terbaca jelas. Jika tidak ada model yang lolos, berhenti dan diskusikan lagi pilihan penyedia AI.
- **Jawaban AI tidak dipercaya mentah-mentah:** selalu divalidasi dengan Zod, dengan satu kali percobaan ulang. Teks di dalam dokumen diperlakukan sebagai data, bukan perintah.
- **Endpoint baca:** wajib login, memakai pemeriksaan origin yang ada, dan tidak menulis ke database.
- **Simpan:** memeriksa kepemilikan rekening dan kategori di server. Transaksi dan saldo harus tersimpan bersama atau gagal bersama. `importTransactionsBatch` saat ini menulis saldo di batch terpisah, jadi perlu diperbaiki.
- **Simpan ganda:** menekan Save dua kali atau mengulang setelah koneksi putus tidak boleh membuat transaksi dobel.
- **Impor di Reports** memakai pembaca dan daftar review yang sama, menggantikan pemetaan kolom lama yang salah membaca `10.900,00`.
- **Batas [Usulan]:** gambar maksimal 10 MB sebelum diperkecil, dokumen 10 MB, PDF 20 halaman, dan 10 pembacaan per menit per pengguna.
- **Biaya:** Workers AI memberi 10.000 Neurons gratis per hari, lalu $0,011 per 1.000 Neurons. Beberapa model besar menolak akun Workers Free. Pemakaian per struk dicatat saat uji model.
- **Pengembangan lokal:** Workers AI berjalan di Cloudflare, jadi perlu login Wrangler dan tetap memakai kuota.

**Kondisi gagal:**

| Kondisi | Yang dilihat pengguna |
|---|---|
| Tidak ada transaksi di gambar | "No transaction found", dengan pilihan foto ulang atau isi manual |
| AI gagal, lambat, atau kuota habis | Pesan singkat, coba lagi, atau isi manual |
| Offline | Upload memberi tahu perlu koneksi; input manual tidak berubah |
| Format tidak didukung atau file rusak | Daftar format yang diterima |
| Simpan gagal | Draft tetap ada dan tidak ada data yang tersimpan sebagian |

## 8. Pengujian

- **Unit:** nominal, tanggal, debit/kredit, pencocokan total, pemeriksaan nominal PDF, serta pembagian diskon dan pembulatan.
- **Integrasi:** isolasi antar pengguna, simpan atomik, simpan ganda, dan pecahan dengan nominal sama.
- **Privasi:** log tidak memuat isi dokumen, baik saat berhasil maupun gagal.
- **Manual:** kamera di Android Chrome dan iPhone Safari, termasuk izin ditolak; drag & drop dan paste di desktop; lebar 375px; mode terang dan gelap.
- Tes otomatis memakai AI tiruan. Uji akurasi model dijalankan terpisah.
- Struk contoh untuk tes harus dianonimkan sebelum masuk repo.

## 9. Diserahkan ke pembuat

Nama endpoint dan komponen, library PDF, isi prompt, ukuran gambar setelah diperkecil, detail animasi, serta cara mencegah simpan ganda. Jika pencegahan simpan ganda memerlukan migrasi database, migrasi ke database remote harus disetujui pemilik produk dulu.

**Urutan yang disarankan:** uji model → pembaca angka dan tanggal → penyimpanan atomik → foto dan konfirmasi → pecah kategori → dokumen dan daftar review → impor Reports.
