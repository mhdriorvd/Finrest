# DESIGN.md: Finrest v2 — Modern Clean Fintech (Ocean Blue)

## 1. Identitas & Arah Visual
Finrest v2 menggunakan arah **Modern Clean Fintech** berbasis palet **Ocean Blue** — memadukan tiga warna utama **`#023E8A`** (Deep Ocean Blue), **`#0096C7`** (Vibrant Cerulean), dan **`#90E0EF`** (Aqua Sky) di atas kanvas netral super bersih (`#F4F8FB` Light / `#050D1A` Dark), panel ringkasan **Soft Aqua-Ice** (`#E4F5FB` / `#0D1E38`), serta **Kartu ATM / Debit Virtual** sebagai pusat interaksi utama di Beranda dan halaman Kartu & Rekening.

- **Identitas Ocean Blue Terpadu:** Seluruh CTA utama, gradien kartu hero & master ATM, indikator arus kas positif, grafik pemasukan, efek `BorderGlow` & `SpotlightCard`, hingga status pencapaian menggunakan harmoni `#023E8A` → `#0096C7` → `#90E0EF` dengan kontras WCAG AA/AAA di Light maupun Dark Mode.
- **Autentikasi Day/Night Editorial (`AuthScenePanel`):** Halaman Login & Register menampilkan ilustrasi lanskap vektor bernuansa Ocean Blue yang berubah otomatis antara **Mode Siang (Aqua Sunrise)** dan **Mode Malam (Deep Ocean Starry Night)** lengkap dengan toggle `SquishSwitch`, `SoftAurora`, dan kartu preview Finrest.
- **Kartu ATM Virtual (`AtmBankCard`):** Menampilkan EMV chip metalik SVG, ikon contactless, efek `GlareHover` (`#90E0EF`), saldo `AnimatedIDR` (dengan `DecryptedText` saat Mode Privasi di-toggle), nomor rekening 4-digit terkelompok dengan salin 1-klik, dan palet warna sesuai merek bank (BCA, Mandiri, BNI, BRI, Bank Jago, SeaBank, Blu, BSI, GoPay, OVO, DANA, CIMB) dengan Master Card Finrest bergradien `#023E8A → #0068A8 → #0096C7`.

## 2. Palet Warna (WCAG AA/AAA)

### Light Mode (Ocean Blue Clean)
| Token | Nilai | Peran |
|---|---|---|
| `--bg-canvas` | `#F4F8FB` | Kanvas cool sky-tinted off-white bersih |
| `--bg-surface` | `#FFFFFF` | Kartu, sidebar, modal, dan mobile pill dock |
| `--bg-overview-tint` | `#E4F5FB` | Panel Ringkasan Keuangan (*soft aqua-ice*) |
| `--bg-subtle` | `#ECF4FA` | Latar tonal input & tombol sekunder |
| `--border-subtle` | `#D7E7F3` | Hairline border 1px presisi |
| `--text-primary` | `#031936` | Judul & nominal utama |
| `--text-secondary` | `#4E6785` | Metadata & label |
| `--brand-primary` | `#023E8A` | Deep Ocean Blue — CTA primer & tab aktif |
| `--brand-accent` | `#0096C7` | Vibrant Cerulean — link, progres, grafik, highlight |
| `--brand-sky` | `#90E0EF` | Aqua Sky — kilau kartu, aurora, border glow |
| `--status-success` | `#0077B6` | Sinyal positif / pemasukan / target tercapai |

### Dark Mode (Deep Ocean Obsidian)
| Token | Nilai | Peran |
|---|---|---|
| `--bg-canvas` | `#050D1A` | Kanvas gelap deep ocean obsidian |
| `--bg-surface` | `#0B172A` | Permukaan kartu & panel |
| `--bg-overview-tint` | `#0D1E38` | Panel Ringkasan Keuangan gelap |
| `--bg-sidebar` | `#071121` | Sidebar kiri desktop |
| `--text-primary` | `#EEF7FC` | Teks & nominal utama |
| `--text-secondary` | `#8EB4CE` | Label & metadata |
| `--brand-primary` | `#0077B6` | CTA primer & indikator aktif |
| `--brand-accent` | `#90E0EF` | Aqua Sky — highlight, link, dan status positif |
| `--brand-sky` | `#90E0EF` | Aqua Sky — kilau & efek glow |
| `--status-success` | `#90E0EF` | Sinyal positif / pemasukan / target tercapai |

## 3. Tata Letak Responsif
- **Desktop (`>= 1024px`):** Slim Left Sidebar (`248px`) dengan tombol gradien `+ Catat Transaksi` (`#023E8A → #0096C7`), navigasi tanpa background hover (hanya warna ikon & teks saat aktif), toggle `SquishSwitch` Privasi/Tema, dan Top Utility Bar minimalis.
- **Mobile & Tablet (`< 1024px`):** Floating Pill Bottom Navigation (`MobileBottomNav`) dengan tombol `+` (`Catat Transaksi`) mencolok di posisi tengah bergradien `#023E8A → #0096C7` dan kilau `#90E0EF`, serta menu tanpa hover background (cukup border ikon & warna teks saat aktif).
- **Beranda (`Dashboard`):** Sapaan personal (`Selamat pagi/siang/sore/malam`), Hero Kartu ATM interaktif dengan *card switcher*, panel Soft Aqua-Ice *Ringkasan Keuangan* 3-kolom + Skor Kesehatan (`BorderGlow`), kartu *Aksi Cepat*, galeri kartu ATM rekening, serta daftar Tabungan 1-ke-1 dan Cashflow Terbaru.
