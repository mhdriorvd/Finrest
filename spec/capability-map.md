# Capability Map: Finrest V1.1 (Multi-User on Cloudflare Workers + D1)

Dokumen ini memetakan batas modul, arah dependensi satu arah (tanpa siklus), dan urutan pembangunan aplikasi **Finrest V1.1** sesuai [PRD.md](../docs/PRD.md).

| Module ID | Tanggung Jawab | Dependensi |
|---|---|---|
| `auth` | Registrasi multi-user, login, sesi cookie HttpOnly di Cloudflare D1, hashing Web Crypto API (`PBKDF2-SHA256`), ganti/reset password, proteksi rate-limit, profil, dan enforcement isolasi `user_id` | Tidak ada |
| `accounts` | Manajemen rekening bank/e-wallet/kas per user, nomor rekening, salin cepat 1-klik, masking, saldo berjalan, transfer antar rekening | `auth` |
| `transactions` | Pencatatan arus kas (`income`, `expense`, `transfer`, `debt_payment`, `saving_contribution`), kategori (`is_essential`), pencarian/filter, rekalkulasi saldo atomik (`D1.batch`) | `accounts` |
| `budgets` | Batas anggaran bulanan per kategori, pelacakan realisasi, salin bulan lalu, peringatan 80% & 100% | `transactions` |
| `debts` | Daftar hutang, rekening/VA tujuan bayar, mesin strategi pelunasan (Avalanche, Snowball, Custom), simulasi extra payment & rollover, pencatatan cicilan | `accounts`, `transactions` |
| `savings` | Pos tabungan ketat 1-ke-1 ke nomor rekening terpisah (Partial Unique Index D1), strategi alokasi (50/30/20, Pay Yourself First, Target-Based), Kalkulator Dana Darurat otomatis | `accounts`, `transactions` |
| `recurring` | Jadwal transaksi berulang (gaji, tagihan rutin) dan pengingat jatuh tempo tagihan & cicilan hutang | `accounts`, `transactions`, `debts` |
| `planner` | Mesin Smart Split (optimasi surplus antara Dana Darurat, Hutang, dan Tabungan) serta Payday Transfer Checklist eksekusi atomik (`D1.batch`) | `accounts`, `transactions`, `debts`, `savings` |
| `analytics` | Dashboard Net Worth, arus kas, DTI, Savings Rate, Burn Rate, tren 6-12 bulan, Skor Kesehatan Finansial (0-100), dan Mode Privasi 1-klik | `accounts`, `transactions`, `budgets`, `debts`, `savings`, `recurring` |
| `data-portability` | Export/Import CSV & Excel (dengan deteksi duplikat), Backup/Restore JSON berversi per user, dan Laporan Bulanan PDF | `accounts`, `transactions`, `budgets`, `debts`, `savings`, `recurring`, `analytics` |

## Urutan Pembangunan (Build Order)

```text
auth
 -> accounts
 -> transactions
 -> [budgets, debts, savings]
 -> [recurring, planner]
 -> analytics
 -> data-portability
```

## Aturan Batas Modul & Isolasi Multi-User (Cloudflare D1)
- Setiap modul memiliki kontrak antarmuka (tipe TypeScript, skema Zod, dan repository/service) di `src/modules/<module-id>/`.
- Modul yang lebih rendah dalam grafik dependensi tidak boleh mengimpor modul di atasnya.
- **Tenant-Scoped Repository:** Seluruh fungsi akses D1 wajib menerima `userId` dari sesi terverifikasi dan menyertakan `WHERE user_id = ?` serta validasi kepemilikan seluruh foreign key sebelum menulis data.
- **Atomic Batch Ledger:** Seluruh operasi yang mengubah saldo rekening (`transactions`, `debts`, `savings`, `planner`, `recurring`) wajib dieksekusi lewat `D1Database.batch()` agar konsistensi buku besar tetap terjaga secara atomik.
