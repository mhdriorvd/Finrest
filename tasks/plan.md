# Implementation Plan: Finrest V1.1 (Multi-User Financial Manager on Cloudflare)

Source spec: [docs/PRD.md](../docs/PRD.md) & [spec/capability-map.md](../spec/capability-map.md)
Task list target: [tasks/todo.md](./todo.md)

## Overview

Kita membangun **Finrest V1.1**, aplikasi web responsif (PWA) multi-user dengan isolasi data independen per akun di atas ekosistem **Cloudflare Workers + Cloudflare D1**. Aplikasi mencakup pencatatan arus kas (uang masuk, uang keluar, transfer), manajemen rekening lengkap nomor rekening + salin 1-klik, budgeting bulanan dengan peringatan 80%/100%, mesin strategi pelunasan hutang (Avalanche, Snowball, Custom dengan rollover), strategi menabung ketat 1-ke-1 per nomor rekening + Kalkulator Dana Darurat, pengingat jatuh tempo & transaksi berulang, Smart Split & Payday Transfer Checklist, Dashboard + Analitik 6-12 bulan + Skor Kesehatan Finansial + Mode Privasi 1-klik, serta Export/Import CSV/Excel, Backup/Restore JSON, dan Laporan Bulanan PDF.

## Architecture Decisions

1. **Next.js App Router di Cloudflare Workers via `vinext`:**
   - Mengikuti panduan resmi Cloudflare terbaru (`nextjs-on-cloudflare`), proyek baru dibangun dengan `vinext` (Vite + Next.js API surface + runtime `workerd` lokal).
   - Akses binding D1 langsung melalui `import { env } from "cloudflare:workers"`.
   - `wrangler.jsonc` dikonfigurasi dengan `compatibility_date` terbaru, `compatibility_flags: ["nodejs_compat"]`, `observability.enabled = true`, `observability.traces.enabled = true`, serta binding tipe otomatis lewat `wrangler types` (tanpa menulis ulang `interface Env` secara manual).
2. **Cloudflare D1 (SQLite) + Drizzle ORM + Transaksi Atomik `D1.batch()`:**
   - Seluruh nilai uang IDR disimpan sebagai `INTEGER` 64-bit (satuan Rupiah bulat, tanpa `REAL`/`FLOAT`).
   - Seluruh mutasi keuangan lintas tabel (catat/edit/hapus transaksi, transfer, bayar hutang, setor tabungan dari Payday Checklist) dibungkus dalam satu panggilan `D1Database.batch()` agar bersifat 100% atomik (rollback otomatis jika ada pernyataan gagal).
   - Aturan ketat **1 Pos Tabungan = 1 Nomor Rekening Terpisah** ditegakkan langsung di level database melalui Partial Unique Index:
     `CREATE UNIQUE INDEX idx_savings_goals_active_account ON savings_goals(user_id, account_id) WHERE status = 'active';`
3. **Autentikasi Multi-User & Isolasi Tenant Ketat (Tanpa Vendor Lock-In):**
   - Password di-hash menggunakan Web Crypto API (`PBKDF2-SHA256`, random salt 16-byte per user, >= 100.000 iterasi, perbandingan konstan waktu) agar 100% berjalan murni di V8 Cloudflare Workers.
   - Sesi disimpan dalam tabel `sessions` di D1 (token acak kriptografis disimpan sebagai SHA-256 hash), dikirim via cookie `HttpOnly`, `Secure` (di produksi), `SameSite=Lax`.
   - Reset password V1 menggunakan mekanisme ganti password di dalam akun + alur token reset lokal/dev (belum membutuhkan penyedia email pihak ketiga).
   - **Pola Tenant-Scoped Repository:** Setiap fungsi akses database mewajibkan parameter `userId` dari sesi terverifikasi, memakai klausa `WHERE user_id = ?`, dan memverifikasi kepemilikan seluruh foreign key (`account_id`, `category_id`, `debt_id`, `savings_goal_id`) sebelum setiap operasi tulis untuk mencegah IDOR.
4. **Mesin Perhitungan Finansial Murni (Pure Functions):**
   - Kalkulasi saldo buku besar, Debt Avalanche/Snowball/Custom + rollover, Kalkulator Dana Darurat, Smart Split 3 fase, dan Skor Kesehatan Finansial (4 pilar, 0-100) diletakkan di `src/lib/finance/` sebagai fungsi TypeScript murni tanpa dependensi DB/UI sehingga mudah diuji dengan cakupan tinggi (`>= 90%`).
5. **Portabilitas Data & Laporan PDF di Client dari Data Terautentikasi:**
   - Ekspor/Impor `.csv`/`.xlsx` (dengan pemetaan kolom & deteksi duplikat) serta pembuatan Laporan Bulanan PDF diproses dengan pustaka pure-JS (`xlsx`/CSV parser, `jspdf` + `jspdf-autotable`) agar tidak terbentur batas memori/CPU Workers dan memberikan unduhan instan.
6. **Arah Desain Visual (`DESIGN.md`):**
   - Sebelum implementasi UI (Task 6), arah desain (`DESIGN.md`) dan mode filter `antislop` akan dikonfirmasi lebih dahulu bersama pengguna agar seluruh antarmuka konsisten, responsif mobile-first, aksesibel (keyboard & WCAG AA), dan bebas tampilan generik.

## Dependency Graph & Build Order

```text
Phase 1: Foundation & Auth
  [Task 1: vinext + Wrangler + Test Setup]
      -> [Task 2: Drizzle Schema + D1 Migrations + Atomic Batch Helper]
      -> [Task 3: Web Crypto Password & Session Utils]
      -> [Task 4: Auth Register/Login/Logout + Auto-Seed Categories + Route Guard]
      -> [Task 5: Profile, Change Password & Dev Reset Token Flow]
  ==> Checkpoint 1

Phase 2: App Shell, Accounts & Transactions
  [Task 6: DESIGN.md + Responsive App Shell + 1-Click Privacy Mode]
      -> [Task 7: Accounts CRUD + Copy Account Number + Masking + Archive]
      -> [Task 8: Inter-Account Transfer + Optional Admin Fee (D1.batch)]
      -> [Task 9: Categories (is_essential) + Income/Expense CRUD + Search/Filter]
  ==> Checkpoint 2

Phase 3: Budgets, Debt Engine & 1-to-1 Savings
  [Task 10: Monthly Budgets + Copy Last Month + 80%/100% Warnings]          \
  [Task 11: Pure Debt Strategy Engine (Avalanche/Snowball/Custom + Rollover)] -> [Task 12: Debts CRUD + Strategy Simulator UI + Atomic Payment]
  [Task 13: 1-to-1 Savings Goals + Inline New Account + Emergency Fund Calc] /
  ==> Checkpoint 3

Phase 4: Recurring, Reminders, Smart Split & Payday Checklist
  [Task 14: Recurring Rules + Combined Due-Date Reminders + Quick Pay]      \
  [Task 15: Pure Smart Split Engine (3-Phase Surplus Optimizer)]             -> [Task 16: Smart Split UI + Payday Transfer Checklist (D1.batch)]
  ==> Checkpoint 4

Phase 5: Dashboard & Analytics
  [Task 17: Pure Analytics & Financial Health Score Engine (0-100)]
      -> [Task 18: Dashboard Overview + 6-12 Month Trends + Health Score UI]
  ==> Checkpoint 5

Phase 6: Data Portability, PDF & Release Verification
  [Task 19: CSV/XLSX Export & 3-Step Import with Duplicate Detection]       \
  [Task 20: Versioned JSON Backup/Restore + Monthly PDF Report Generator]   /
      -> [Task 21: Multi-User E2E Tests, Mobile/A11y Audit & Cloudflare Deploy Guide]
  ==> Checkpoint 6
```

## Task List Summary

Rincian penuh setiap tugas (Acceptance Criteria, Verification, Dependencies, Files likely touched, Estimated scope) dicatat di [tasks/todo.md](./todo.md):

### Phase 1: Foundation & Multi-User Auth
- [x] Task 1: Inisialisasi proyek `vinext` + Cloudflare Workers (`wrangler.jsonc`) + Vitest + PWA Manifest
- [x] Task 2: Skema Drizzle ORM, migrasi SQL awal Cloudflare D1, dan helper `D1.batch()`
- [x] Task 3: Utilitas kriptografi Web Crypto (`PBKDF2-SHA256`, token sesi, constant-time compare)
- [x] Task 4: Modul `auth` inti (Register + auto-seed kategori, Login + rate limit, Session cookie, Logout, Route guard)
- [x] Task 5: Pengaturan profil, ganti password, dan alur reset password lokal/dev
- [x] **Checkpoint 1: Fondasi & Auth terverifikasi**

### Phase 2: App Shell, Privacy Mode, Accounts & Cashflow
- [x] Task 6: Arah desain (`DESIGN.md`), App Shell mobile-first, dan Mode Privasi 1-Klik (`Shift + P`)
- [x] Task 7: Modul `accounts` (CRUD rekening + nomor rekening, salin 1-klik, masking, arsip)
- [x] Task 8: Fitur Transfer Antar Rekening atomik (`D1.batch()`) + biaya admin opsional
- [x] Task 9: Modul `transactions` (CRUD kategori `is_essential`, catat/edit/hapus arus kas atomik, pencarian & filter)
- [x] **Checkpoint 2: Rekening & Arus Kas terverifikasi**

### Phase 3: Budgets, Debt Strategy & 1-to-1 Savings
- [x] Task 10: Modul `budgets` (batas bulanan per kategori, salin bulan lalu, peringatan 80% & 100%)
- [x] Task 11: Mesin kalkulasi strategi hutang murni (Avalanche, Snowball, Custom, rollover, efektif/flat/0%)
- [x] Task 12: Modul `debts` (CRUD hutang + rekening/VA bayar, halaman simulasi perbandingan, bayar cicilan atomik)
- [x] Task 13: Modul `savings` (pos tabungan ketat 1-ke-1 + buat rekening baru seketika + strategi alokasi + Kalkulator Dana Darurat)
- [x] **Checkpoint 3: Budget, Hutang & Tabungan 1-ke-1 terverifikasi**

### Phase 4: Recurring, Reminders, Smart Split & Payday Checklist
- [x] Task 14: Modul `recurring` (jadwal rutin gaji/tagihan + agregator pengingat jatuh tempo H-3/H-1/Overdue + bayar cepat)
- [x] Task 15: Mesin Smart Split murni 3 fase (Dana Darurat Awal vs Hutang Bunga Tinggi vs Akselerasi Tabungan)
- [x] Task 16: Modul `planner` (UI Smart Split interaktif + Payday Transfer Checklist eksekusi atomik per nomor rekening)
- [x] **Checkpoint 4: Otomasi & Alur Hari Gajian terverifikasi**

### Phase 5: Dashboard & Analytics
- [x] Task 17: Mesin analitik tren 6-12 bulan, Burn Rate/Runway, dan Skor Kesehatan Finansial (0-100)
- [x] Task 18: Halaman Dashboard Ringkasan & Halaman Analitik (Recharts + dukungan penuh Mode Privasi)
- [x] **Checkpoint 5: Dashboard & Analitik terverifikasi**

### Phase 6: Data Portability, PDF & Release Readiness
- [x] Task 19: Export & Import CSV/Excel (`.xlsx`) 3 langkah dengan pemetaan kolom & deteksi duplikat
- [x] Task 20: Backup/Restore JSON berversi per user & Generator Laporan Bulanan PDF
- [x] Task 21: Verifikasi E2E multi-user, audit responsivitas & aksesibilitas, serta kesiapan deploy Cloudflare D1/Workers
- [x] **Checkpoint 6: Release V1.1 siap digunakan**

## Risks and Mitigations

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kebocoran data lintas user (IDOR) karena D1 tidak punya RLS bawaan | Tinggi | Wajibkan pola *tenant-scoped repository* (`userId` wajib), ownership check semua foreign key sebelum write, dan integration test khusus isolasi multi-user pada setiap modul |
| Ketidakkonsistenan saldo rekening / sisa hutang saat mutasi parsial gagal | Tinggi | Seluruh mutasi lintas tabel wajib menggunakan `D1Database.batch()` atomik; tulis integration test rollback dan rekalkulasi saldo |
| Eksekusi `npm.ps1` terblokir Windows PowerShell ExecutionPolicy | Rendah | Gunakan `npm.cmd` dan `npx.cmd` pada perintah otomasi lokal Windows |
| Perbedaan kompatibilitas pustaka Node di runtime V8 Cloudflare Workers | Sedang | Aktifkan `nodejs_compat`, gunakan Web Crypto API murni untuk auth, serta proses ekspor XLSX/PDF dengan pustaka pure-JS |
| Batas waktu/CPU Workers saat import CSV/Excel berukuran besar | Sedang | Batasi ukuran batch import (chunking per 100 baris di `D1.batch()`) dan validasi ukuran file maksimal di client & server |
| Ambiguitas bunga hutang (anuitas/efektif vs flat vs 0%) atau amortisasi negatif | Sedang | Sediakan pilihan jenis bunga eksplisit, pisahkan fungsi hitung murni per jenis, deteksi jika cicilan minimum <= bunga bulanan dengan peringatan jelas, dan uji unit test menyeluruh |

## Open Questions

- Mode penggunaan filter `antislop` (Mode 1: Selama pengerjaan vs Mode 2: Audit setelah selesai) dan arah visual (`DESIGN.md`) perlu dikonfirmasi sebelum memulai pengerjaan UI.
- Nama database Cloudflare D1 remote (default usulan: `finrest-db`) dan apakah deployment langsung ke akun Cloudflare akan dilakukan di akhir atau cukup siap dijalankan lokal dulu.
