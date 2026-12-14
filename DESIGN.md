# DESIGN.md: Finrest v2 — Modern Clean Fintech Visual System

## 1. Identitas & Arah Visual
Finrest v2 menggunakan arah **Modern Clean Fintech** — perpaduan kanvas netral super bersih (`#F5F7FA` Light / `#090D16` Dark), aksen **Midnight Navy** (`#0D1B35`) dan **Cobalt Blue** (`#2563EB` / `#60A5FA`), panel ringkasan **Soft Ice-Blue** (`#EBF2FC` / `#131E33`), serta **Kartu ATM / Debit Virtual** sebagai pusat interaksi utama di Beranda dan halaman Kartu & Rekening.

- **Sinyal Finansial Terpisah:** Hijau emerald (`#059669` / `#34D399`) hanya digunakan sebagai sinyal bermakna untuk arus kas positif, status sehat, dan pencapaian target — bukan lagi warna latar dominan di semua halaman.
- **Autentikasi Day/Night Editorial (`AuthScenePanel`):** Halaman Login & Register menampilkan ilustrasi lanskap vektor yang berubah otomatis antara **Mode Siang (Sunrise)** dan **Mode Malam (Starry Crescent Moon)** lengkap dengan toggle `SquishSwitch` dan kartu preview Finrest.
- **Kartu ATM Virtual (`AtmBankCard`):** Menampilkan EMV chip metalik SVG, ikon contactless, efek `GlareHover`, saldo `AnimatedIDR` (dengan `DecryptedText` saat Mode Privasi di-toggle), nomor rekening 4-digit terkelompok dengan salin 1-klik, dan palet warna sesuai merek bank (BCA, Mandiri, BNI, BRI, Bank Jago, SeaBank, Blu, BSI, GoPay, OVO, DANA, CIMB).

## 2. Palet Warna (WCAG AA/AAA)

### Light Mode (Modern Clean Fintech)
| Token | Nilai | Peran |
|---|---|---|
| `--bg-canvas` | `#F5F7FA` | Kanvas cool off-white bersih |
| `--bg-surface` | `#FFFFFF` | Kartu, sidebar, modal, dan mobile pill dock |
| `--bg-overview-tint` | `#EBF2FC` | Panel Ringkasan Keuangan (*soft ice-blue*) |
| `--bg-subtle` | `#EEF2F7` | Latar tonal input & tombol sekunder |
| `--border-subtle` | `#E5E9F0` | Hairline border 1px presisi |
| `--text-primary` | `#0B1526` | Judul & nominal utama |
| `--text-secondary` | `#5A6B82` | Metadata & label |
| `--brand-primary` | `#0D1B35` | Midnight Navy CTA primer & tab aktif |
| `--brand-accent` | `#2563EB` | Aksen cobalt untuk link, progres, dan highlight |

### Dark Mode (Midnight Obsidian)
| Token | Nilai | Peran |
|---|---|---|
| `--bg-canvas` | `#090D16` | Kanvas gelap midnight obsidian |
| `--bg-surface` | `#101726` | Permukaan kartu & panel |
| `--bg-overview-tint` | `#131E33` | Panel Ringkasan Keuangan gelap |
| `--bg-sidebar` | `#0D1320` | Sidebar kiri desktop |
| `--text-primary` | `#F1F5F9` | Teks & nominal utama |
| `--text-secondary` | `#94A3B8` | Label & metadata |
| `--brand-primary` | `#3B82F6` | CTA primer & indikator aktif |
| `--brand-accent` | `#60A5FA` | Aksen highlight & link |

## 3. Tata Letak Responsif
- **Desktop (`>= 1024px`):** Slim Left Sidebar (`248px`) dengan tombol `+ Catat Transaksi`, navigasi terkelompok (`Utama`, `Atur Keuangan`, `Laporan & Akun`), toggle `SquishSwitch` Privasi/Tema, dan Top Utility Bar minimalis.
- **Mobile (`< 640px`):** Floating Pill Bottom Navigation (`MobileBottomNav`) tanpa notch melingkar — tab aktif melebar menjadi pill Midnight Navy (`Beranda`, `Cashflow`, `Payday`, `Kartu`) berdampingan dengan tombol `+` ringkas.
- **Beranda (`Dashboard`):** Sapaan personal (`Selamat pagi/siang/sore/malam`), Hero Kartu ATM interaktif dengan *card switcher*, panel Soft Ice-Blue *Ringkasan Keuangan* 3-kolom + Skor Kesehatan, kartu *Aksi Cepat*, galeri kartu ATM rekening, serta daftar Tabungan 1-ke-1 dan Cashflow Terbaru.
