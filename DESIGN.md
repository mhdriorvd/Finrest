# DESIGN.md: Finrest Visual Direction & Design System

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2

Design Read: Reading this as a multi-user personal finance web app (PWA) for everyday Indonesian earners managing cashflow, debt payoff, and 1-to-1 account savings, in a calm-confident emerald ledger style with purposeful data choreography, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

---

## 1. Identitas & Karakter Produk

Finrest memadukan ketenangan palet **Hijau Emerald Tua** (terinspirasi Referensi 2) dengan utilitas kartu rekening terhubung dan tombol tambah cepat `+` (terinspirasi Referensi 1). Setiap layar dirancang untuk menjawab satu keputusan finansial nyata secara cepat, bukan sekadar menampilkan kartu statistik seragam.

- **Logo (Vektor Kustom Transparan):** Wordmark **Finrest** menggunakan `Plus Jakarta Sans` bobot `800` dengan tracking ketat (`-0.03em`), didampingi monogram vektor huruf `F` berujung miring warna emerald (`#065F46` Light / `#34D399` Dark) yang dipadukan panah melingkar mint-emerald (`#059669` Light / `#A7F3D0` Dark) sebagai simbol siklus reset keuangan. Dipakai konsisten di header, halaman auth, dan favicon (`/icon.svg`).
- **Avatar Pengguna:** Lingkaran berbasis inisial 1-2 huruf dari nama asli pengguna (`#ECFDF5` dengan teks `#065F46` di Light; `#064E3B` dengan teks `#6EE7B7` di Dark). Tidak memakai foto profil stok palsu.
- **Identitas Motif Berulang:** Kartu saldo/ringkasan fokus berwarna emerald tua dengan angka Rupiah *tabular-nums* berhierarki besar dan tombol mata Mode Privasi terintegrasi langsung di samping saldo, dipadukan dengan blok kartu rekening bernomor rekening *monospace* yang siap disalin dalam 1 klik.

---

## 2. Palet Warna (Terverifikasi WCAG AA)

Seluruh pasangan warna utama telah diuji dengan rumus kontras WCAG 2.x (`>= 4.5:1` teks normal, `>= 3.0:1` teks besar dan batas komponen interaktif).

### Light Mode (Default: Pure Emerald & White + Selective Hero Glass)
| Token | Nilai | Peran & Alasan | Rasio Kontras Terverifikasi |
|---|---|---|---|
| `--bg-canvas` | `#F5F8F6` | Kanvas putih-abu tenang agar kartu putih solid menonjol bersih tanpa kabut | Dasar |
| `--bg-surface` | `#FFFFFF` | Permukaan solid bersih untuk kartu konten, navigasi, modal, dan mobile bottom bar | Dasar |
| `--bg-subtle` | `#EDF3F0` | Latar input tonal, tombol sekunder, dan baris hover | Dasar |
| `--text-primary` | `#0F172A` | Judul, angka nominal utama, isi utama | `16.89:1` pada `#F5F8F6`, `17.85:1` pada `#FFFFFF` (PASS AAA) |
| `--text-secondary` | `#475569` | Label deskriptif, tanggal, metadata transaksi | `7.32:1` pada `#FFFFFF` (PASS AAA) |
| `--brand-primary` | `#065F46` | Fokus utama: kartu saldo hero, tombol CTA primer, tab aktif | `7.68:1` teks `#FFFFFF` (PASS AAA) |
| `--brand-hover` | `#047857` | Hover CTA primer & ujung gradien kartu hero | `5.48:1` teks `#FFFFFF` (PASS AA) |
| `--brand-tint` | `#E6F7F0` | Latar item aktif, lencana status sehat | `6.93:1` teks `#065F46` (PASS AA) |
| `--status-danger` | `#B91C1C` | Pengeluaran, overbudget (>=100%), terlambat | `5.91:1` pada `#FEF2F2` (PASS AA) |
| `--status-warning` | `#854D0E` | Peringatan budget (80-99%), jatuh tempo dekat | `6.54:1` pada `#FEF9C3` (PASS AA) |

### Dark Mode (Toggle Penuh - R-21 & R-34)
| Token | Nilai | Peran & Alasan | Rasio Kontras Terverifikasi |
|---|---|---|---|
| `--bg-canvas` | `#0A100E` | Kanvas gelap tenang bernuansa emerald lembut | Dasar |
| `--bg-surface` | `#111B17` | Permukaan solid kartu, navigasi, modal, dan dock | Dasar |
| `--bg-subtle` | `#192722` | Latar input tonal dan elemen sekunder | Dasar |
| `--text-primary` | `#F1F5F3` | Teks utama dan nominal Rupiah | `17.45:1` pada `#0A100E`, `16.01:1` pada `#111B17` (PASS AAA) |
| `--text-secondary` | `#9CB0A8` | Label, subjudul, tanggal transaksi | `7.75:1` pada `#111B17` (PASS AAA) |
| `--brand-hero` | `#056045` | Kartu saldo fokus dengan kotak frosted glass di dalamnya | `7.59:1` teks `#FFFFFF` (PASS AAA) |
| `--brand-accent` | `#34D399` | Tombol CTA primer, tautan aktif, grafik positif | `7.69:1` teks `#052E22` (PASS AAA) |
| `--status-danger` | `#FCA5A5` | Pengeluaran, overbudget, overdue | `8.93:1` pada `#111B17` (PASS AAA) |
| `--status-warning` | `#FDE047` | Peringatan budget 80%, jatuh tempo dekat | `11.75:1` pada `#111B17` (PASS AAA) |

---

## 3. Tipografi (R-06)

- **UI & Display Font:** `Plus Jakarta Sans` (dimuat via Google Fonts dengan fallback sistem `system-ui, -apple-system, sans-serif`). Alasan pemilihan: proporsi geometris-humanisnya sangat jernih membaca teks Bahasa Indonesia yang relatif panjang serta memiliki angka bersih untuk nominal Rupiah.
- **Angka Moneter:** Wajib menggunakan `font-variant-numeric: tabular-nums` agar nominal Rupiah pada daftar transaksi, tabel amortisasi hutang, dan ringkasan kas selalu sejajar vertikal.
- **Nomor Rekening & Virtual Account:** `IBM Plex Mono` ukuran kecil-menengah (`0.8125rem` - `0.875rem`) khusus untuk nomor rekening/VA dan badge kode agar digit mudah diperiksa satu per satu saat transfer. Tidak dipakai sebagai judul besar dekoratif.
- **Skala Responsif (Mobile ke Desktop):**
  - Hero Nominal Saldo: `clamp(1.75rem, 4vw, 2.35rem)`, weight `700`, tight tracking (`-0.02em`).
  - Judul Halaman (`h1`): `clamp(1.375rem, 2.5vw, 1.75rem)`, weight `700`.
  - Judul Bagian (`h2`): `1.0625rem` - `1.125rem`, weight `600`.
  - Teks Tubuh: `0.9375rem` (15px) dengan `line-height: 1.55`.
  - Metadata / Label: `0.8125rem` (13px), minimum tidak lebih kecil dari `12px` agar tetap nyaman di 200% zoom.

---

## 4. Aturan Purpose-Gate (Alasan Tertulis Setiap Teknik Visual)

1. **Gradien Terbatas (R-01):** Gradien halus (`135deg`, `#065F46` ke `#047857` di Light; `#056045` ke `#064E3B` di Dark) hanya digunakan pada **kartu saldo/fokus utama** dan kartu **Skor Kesehatan Finansial**. Alasan: memisahkan titik fokus utama layar dari kartu data sekunder yang matte.
2. **Hierarki Border Radius (R-11):**
   - `26px`: Kartu fokus utama (Hero Saldo / Skor Kesehatan) dan dialog modal.
   - `22px`: Kartu konten standar modern tanpa garis kasar (rekening, hutang, pos tabungan, transaksi, dan Floating Mobile Bottom Dock).
   - `14px`: Input form tonal, tombol ikon aksi ringkas, dan ubin `CategoryAvatar` / `BankMonogramBadge`.
   - `9999px`: Tombol CTA primer pill, tab navigasi atas yang meluncur, chip status, tombol aksi cepat melingkar, dan tombol `+` melayang di dock bawah mobile.
3. **Elevasi & Glassmorphism Selektif (R-10 Patuh Penuh):** Seluruh kartu konten, top bar, modal, form, dan mobile bottom bar memakai permukaan solid putih/obsidian bersih dengan bayangan ambient lembut (`--shadow-card`) agar angka Rupiah terbaca tajam. Efek frosted glass (`.hero-glass-tile`, `.hero-glass-btn`) digunakan secara selektif **hanya di dalam Kartu Hero Emerald** (kotak Total Saldo, Sisa Cicilan, Surplus, badge DTI, tombol mata privasi, pilar skor analitik, serta kartu fitur di halaman Auth) untuk memberi kesan premium tepat di area fokus utama.
4. **Ikon (R-04):** Menggunakan set ikon SVG inline kustom yang dirancang seragam (stroke `1.8px`, bentuk tegas relevan dengan domain finansial: dompet, kartu bank, salin, mata privasi, panah arus kas, kalender jatuh tempo, perisai dana darurat, ceklis payday). Tanpa emoji dekoratif di judul, tombol, atau label.
5. **Gerakan / Motion (R-19, R-39):** Dial `MOTION 2` (Seimbang & Elegan), terbagi jelas per peran tanpa tumpang tindih:
   - **Lenis (`lenis`):** *Smooth inertial scroll* khusus perangkat desktop pointer-fine (`(pointer: fine)`), disinkronkan dengan `gsap.ticker` dan `ScrollTrigger.update`, otomatis nonaktif pada layar sentuh HP, di dalam modal/drawer (`data-lenis-prevent`), serta saat `prefers-reduced-motion: reduce`. Alasan UX: membuat perpindahan antar bagian analitik dan daftar transaksi panjang di desktop terasa tenang tanpa membajak scroll sentuh mobile atau modal.
   - **GSAP (`gsap` + `ScrollTrigger`):** Digunakan untuk koreografi angka & data: counter naik nominal Net Worth/saldo hero (`0.55s power2.out`), animasi pengisian ring Skor Kesehatan Finansial dan progress bar tabungan/anggaran, serta *scroll-reveal* halus (`y: 14 -> 0`, `opacity: 0 -> 1`, sekali tampil) pada blok konten utama. Alasan UX: memusatkan perhatian pengguna pada perubahan angka finansial dan progres tujuan.
   - **Motion (`motion/react` dengan `<MotionConfig reducedMotion="user">`):** Digunakan untuk transisi komponen reaktif React: buka/tutup modal dan mobile drawer via `AnimatePresence`, indikator tab aktif yang bergeser mulus (`layoutId`) di sidebar, tipe transaksi, perbandingan strategi hutang, dan rentang analitik 6/12 bulan, serta feedback transisi item selesai pada Payday Transfer Checklist. Alasan UX: memberi kontinuitas spasial saat konteks tampilan berubah.
   - **Larangan Mutlak:** Tanpa animasi loop/pulse tanpa henti, tanpa kombinasi template bertumpuk (Fade Up + Floating + Scale + Bounce sekaligus), dan 100% nonaktif otomatis di bawah `@media (prefers-reduced-motion: reduce)`.
6. **Aksesibilitas & Affordance (R-32, R-39):**
   - Base CSS menetapkan `cursor: pointer` pada semua elemen interaktif aktif dan `cursor: not-allowed` pada kontrol `disabled`.
   - Indikator `:focus-visible` berupa ring `2px solid` berkontras tinggi (`#065F46` Light / `#34D399` Dark) dengan `outline-offset: 2px`.
   - Semua tombol ikon (Salin, Privasi, Tema, Tutup Dialog, Menu) wajib memiliki `aria-label` jelas dan `aria-hidden="true"` pada SVG-nya.
   - Seluruh sinyal status (Budget 80%, Overbudget, Overdue, Sehat) selalu memadukan warna + teks label eksplisit (bukan warna saja).

---

## 5. Tata Letak Responsif 3 Rentang Layar (R-03)

1. **Mobile (`< 640px`):**
   - Satu kolom mengalir vertikal tanpa overflow horizontal.
   - Header atas ringkas (`.fintech-topbar` kaca halus tunggal): tombol `Menu`, logo `Finrest`, tombol Mode Privasi melingkar, dan toggle Tema melingkar.
   - **Precision Center-Cradle Mobile Bottom Bar** (`MobileBottomNav`, tinggi `66px` + safe area, kaca frosted full-width): hanya tombol `+` (`54px`) di tengah yang menonjol dalam lekukan busur lingkaran presisi (radius `34px` konsentris dengan jarak seragam `7px` dan transisi bahu tangen `r = 16px`), diapit dua pasang menu kiri (`Beranda`, `Cashflow`) dan kanan (`Payday`, `Rekening`). `pb-32` menjaga konten terbawah tidak pernah tertutup.
   - Semua target sentuh minimum `44px x 44px`.
2. **Tablet (`640px - 1023px`):**
   - Grid 2 kolom lega dengan tombol `Menu` membuka drawer samping (`AnimatePresence`), menutup dengan `Escape`, dan mengembalikan fokus ke pemicu.
3. **Desktop (`>= 1024px`):**
   - **Floating Top Navigation Bar** modern (bukan sidebar admin): logo `Finrest` di kiri, pill navigasi utama dengan indikator `layoutId` bergeser di tengah (`Beranda`, `Transaksi`, `Rekening`, `Anggaran`, `Hutang`, `Tabungan`, `Payday`, plus dropdown `Lainnya`), serta tombol Privasi, Tema, CTA pill `+ Catat`, dan menu Avatar inisial di kanan.
   - Konten utama terpusat `max-w-[1160px]` dengan kartu bersih tanpa border kasar (`rounded-[22px] - [26px]`, bayangan ambient lembut, dan `CategoryAvatar` pastel).
