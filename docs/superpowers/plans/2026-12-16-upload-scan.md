# Upload & Scan Transaksi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambah tab Upload di sheet transaksi yang membaca struk, screenshot, PDF, dan Excel/CSV menjadi draft transaksi yang disetujui pengguna sebelum disimpan.

**Architecture:** Browser menyiapkan file (memperkecil gambar, membuka PDF dan spreadsheet), lalu endpoint `/api/scan/*` memanggil Workers AI tanpa menyimpan apa pun. AI mengembalikan nominal dan tanggal sebagai teks apa adanya; kode biasa yang mengubahnya menjadi angka dan memeriksanya. Draft yang disetujui disimpan lewat satu batch D1 atomik dengan ID dari browser, sehingga pengulangan tidak membuat transaksi dobel dan tidak perlu migrasi.

**Tech Stack:** vinext/React 19, Cloudflare Workers AI, D1, Zod 3, motion, Vitest 5, `read-excel-file`, `pdfjs-dist` (dependensi baru).

**Spec:** `docs/superpowers/specs/2026-12-16-upload-scan-design.md`

## Revisi 2026-12-16: OCR di perangkat

Pengguna menyetujui OCR gratis sebagai dasar dan AI sebagai fitur berbayar nanti. Yang berubah dari tugas di bawah:

- **Task 2:** kode Gemma disimpan tetapi tidak dipakai aplikasi. Uji AI memakai `wrangler.eval.jsonc`. Gerbang 95% berlaku sebelum AI diaktifkan, bukan untuk Task 3 sampai 9.
- **Tidak dibuat:** `src/modules/scan/http.ts` dan semua `/api/scan/*`. Semua pembacaan terjadi di browser.
- **Task 4:** `src/modules/scan/receipt-text.ts` mengubah baris OCR menjadi `RawScan`; `categorize.ts` menebak kategori dari kata kunci; `src/lib/scan/ocr.ts` menjalankan Tesseract.js dengan aset dari `/ocr/`. Teks privasi: `Read on this device. Never uploaded.`
- **Task 4, uji akurasi:** `npm run ocr:eval` pada gambar privat. Lolos jika tidak ada total salah tanpa flag `check_amount`.
- **Task 6:** kolom dikenali dari nama header dan isi kolom oleh kode. Jika gagal, pengguna memilih kolom sendiri.
- **Task 7:** `statement-text.ts` menyusun baris mutasi dari teks PDF. Semua baris dari PDF hasil scan mendapat `needs_check`.

## Status 2026-12-16

Task 1 sampai 9 selesai di branch `feat/upload-scan`, belum di-push dan belum di-deploy.

**Belum dilakukan:** uji kamera di perangkat asli, yaitu Android Chrome dan iPhone Safari lewat HTTPS (Task 5 Step 4). Kamera baru diuji dengan kamera tiruan Chromium. PDF baru diuji dengan contoh buatan, belum dengan mutasi asli dari bank.

## Global Constraints

- Gambar hanya dikirim ke server untuk dibaca, langsung dibuang setelahnya, dan tidak pernah disimpan, termasuk di log.
- Log hanya berisi status, durasi, jenis sumber, dan ukuran. Dilarang: isi dokumen, prompt, jawaban AI, nama toko, nominal.
- Tidak ada transaksi yang tersimpan tanpa persetujuan pengguna.
- Uang selalu bilangan bulat rupiah.
- Batas: gambar 10 MB sebelum diperkecil, dokumen 10 MB, PDF 20 halaman, 500 transaksi sekali simpan, 10 pembacaan per menit per pengguna.
- Teks antarmuka berbahasa Inggris. Gaya mengikuti `DESIGN.md` dan variabel CSS yang ada. Font input minimal 16px.
- Semua query terikat ke user dari sesi. Semua endpoint memakai `requireApiSession`.
- Tanpa migrasi database. Jika ternyata perlu, berhenti dan tanya pemilik produk.
- Tes otomatis memakai AI tiruan. Struk asli tidak boleh masuk git.
- Kerja di branch `feat/upload-scan`.

## Review Focus

1. **CSV dengan pemisah titik koma** (umum dari Excel berlokal Indonesia): kolom tetap terpisah benar. Tes di Task 6.
2. **AI melewatkan baris mutasi:** jika saldo awal + masuk − keluar tidak sama dengan saldo akhir, tampil peringatan. Tes di Task 7.
3. **Tahun salah baca (tanggal di masa depan):** tanggal ditandai, tidak langsung diterima. Tes di Task 1.
4. **Sel angka Excel berdesimal seperti `3333.333`:** terbaca 3333, bukan 3333333. Tes di Task 6.
5. **Sheet ditutup atau diulang saat AI masih membaca:** hasil yang terlambat diabaikan. Tes di Task 4.

## Struktur File

| File | Tanggung jawab |
|---|---|
| `src/modules/scan/parse.ts` | Teks nominal dan tanggal menjadi nilai |
| `src/modules/scan/types.ts` | Skema Zod dan tipe bersama browser/server |
| `src/modules/scan/drafts.ts` | Jawaban AI menjadi draft dengan tanda peringatan |
| `src/modules/scan/split.ts` | Pemecahan struk per kategori |
| `src/modules/scan/table.ts` | Baris spreadsheet menjadi draft |
| `src/modules/scan/model.ts` | Nama model, prompt, pemanggilan AI |
| `src/modules/scan/http.ts` | Binding, batas pemakaian, log aman, error endpoint scan |
| `app/api/scan/{image,text,table,categories}/route.ts` | Endpoint baca |
| `src/modules/transactions/batch.ts` | Simpan atomik dan cek duplikat |
| `app/api/transactions/{batch,duplicates}/route.ts` | Endpoint simpan dan duplikat |
| `src/lib/scan/{image,pdf}.ts` | Persiapan file di browser |
| `src/components/upload/*` | Alur dan tampilan upload |

---

### Task 1: Pembaca nominal dan tanggal

**Files:**
- Create: `src/modules/scan/parse.ts`
- Test: `tests/unit/scan-parse.test.ts`

**Interfaces — Produces:**

```ts
type AmountStyle = "dot_thousand" | "comma_thousand" | "unknown";
type DateOrder = "dmy" | "mdy";
interface ParsedAmount { value: number; sign: -1 | 1 | null; ambiguous: boolean } // value >= 0
function detectAmountStyle(values: string[]): AmountStyle;
function parseAmount(text: string, style?: AmountStyle): ParsedAmount | null;
function detectDateOrder(values: string[]): DateOrder;
function parseDate(text: string, opts?: { order?: DateOrder; fallbackYear?: number }): string | null; // YYYY-MM-DD
function isSuspiciousDate(iso: string, todayIso: string): boolean;
```

- [ ] **Step 1: Buat branch dan commit dokumen yang sudah disetujui**

```bash
git switch -c feat/upload-scan
printf '\n# Private references and receipt samples\nRio/\ntests/eval/private/\n' >> .gitignore
git add .gitignore docs/PRD-MOBILE.md docs/superpowers
git commit -m "docs: add upload scan design and plan"
```

- [ ] **Step 2: Tulis tes yang gagal**

```ts
it.each(["10.900", "10,900", "10.900,00", "10,900.00", "Rp 10.900", "10900", "Rp10.900,-"])(
  "reads %s as 10900", (t) => expect(parseAmount(t)?.value).toBe(10900));
it("reads signs", () => {
  expect(parseAmount("-45.000")).toMatchObject({ value: 45000, sign: -1 });
  expect(parseAmount("(45.000)")?.sign).toBe(-1);
  expect(parseAmount("45.000 DB")?.sign).toBe(-1);
  expect(parseAmount("45.000 CR")?.sign).toBe(1);
  expect(parseAmount("45.000")?.sign).toBeNull();
});
it("flags a value that contradicts its column", () => {
  const style = detectAmountStyle(["1.000,50", "2.500,00"]);
  expect(style).toBe("dot_thousand");
  expect(parseAmount("10,900", style)?.ambiguous).toBe(true);
});
it("returns null without digits", () => expect(parseAmount("TOTAL")).toBeNull());
it.each(["2026-12-13", "13/12/2026", "13-12-26", "13 Des 2026", "13 Desember 2026", "13 Dec 2026"])(
  "reads date %s", (t) => expect(parseDate(t)).toBe("2026-12-13"));
it("handles order, missing year, and invalid dates", () => {
  expect(detectDateOrder(["12/13/2026", "01/02/2026"])).toBe("mdy");
  expect(detectDateOrder(["01/02/2026"])).toBe("dmy");
  expect(parseDate("13/12", { fallbackYear: 2026 })).toBe("2026-12-13");
  expect(parseDate("13/12")).toBeNull();
  expect(parseDate("31/02/2026")).toBeNull();
});
it("treats future dates as suspicious", () => {
  expect(isSuspiciousDate("2062-12-13", "2026-12-16")).toBe(true);
  expect(isSuspiciousDate("2026-12-16", "2026-12-16")).toBe(false);
});
```

- [ ] **Step 3:** Run `npx vitest run tests/unit/scan-parse.test.ts`. Expected: FAIL, modul tidak ditemukan.
- [ ] **Step 4: Implementasikan kelima fungsi.** Aturan pemisah: jika ada titik dan koma, yang terakhir adalah desimal; jika hanya satu jenis dan diikuti tepat tiga digit, itu ribuan; jika diikuti satu atau dua digit di akhir, itu desimal. Desimal dibulatkan. Nama bulan: Indonesia dan Inggris, singkat dan penuh.
- [ ] **Step 5:** Jalankan ulang perintah Step 3. Expected: PASS.
- [ ] **Step 6: Commit** `feat(scan): parse Indonesian amounts and dates`

---

### Task 2: Pembaca gambar dan uji model

**Gerbang keputusan:** Task 3 dan seterusnya tidak dimulai sebelum Step 8 lolos.

**Files:**
- Create: `src/modules/scan/types.ts`, `src/modules/scan/model.ts`, `src/modules/scan/drafts.ts`
- Create: `tests/eval/receipts.eval.ts`, `vitest.eval.config.ts`
- Modify: `wrangler.jsonc`, `worker-configuration.d.ts` (hasil `npm run cf:types`), `package.json`
- Test: `tests/unit/scan-drafts.test.ts`, `tests/unit/scan-model.test.ts`

**Interfaces — Consumes:** Task 1. **Produces:**

```ts
// types.ts: RawScan adalah bentuk jawaban AI; semua nilai "…Text" disalin persis dari dokumen
interface RawTransaction {
  type: "income" | "expense"; merchant: string; note: string;
  totalText: string; dateText: string | null; currency: string | null;
  accountDigits: string | null; categoryId: string | null;
  items: { name: string; quantity: number; amountText: string; categoryId: string | null }[];
  charges: { label: string; amountText: string; isDiscount: boolean }[];
}
interface RawScan {
  transactions: RawTransaction[]; periodYear: number | null;
  openingText: string | null; closingText: string | null;
}
const rawScanSchema: z.ZodType<RawScan>;
type ScanFlag = "check_amount" | "check_date" | "total_mismatch" | "possible_transfer"
  | "foreign_currency" | "possible_duplicate" | "needs_check";
interface ScanItem { id: string; name: string; quantity: number; amount: number; categoryId: string | null }
interface ScanDraft {
  id: string; type: "income" | "expense"; amount: number | null; date: string | null;
  merchant: string; note: string; categoryId: string | null; accountDigits: string | null;
  items: ScanItem[]; flags: ScanFlag[];
}
interface ScanResult { drafts: ScanDraft[]; balanceMismatch: boolean }
interface ScanCategory { id: string; name: string; type: "income" | "expense"; parentName: string | null }
interface OwnAccount { id: string; accountNumber: string; accountHolder: string }

// drafts.ts
interface DraftContext { categories: ScanCategory[]; accounts: OwnAccount[]; todayIso: string }
function buildDrafts(raw: RawScan, ctx: DraftContext): ScanResult;

// model.ts
const SCAN_MODEL: string; // "@cf/google/gemma-4-26b-a4b-it"
interface AiRunner { run(model: string, input: unknown): Promise<unknown> }
class ScanReadError extends Error {} // pesan tetap, tanpa isi dokumen
function readImage(ai: AiRunner, dataUri: string, categories: ScanCategory[], model?: string): Promise<RawScan>;
```

- [ ] **Step 1: Tulis tes draft yang gagal.** Pakai helper `raw(overrides)` yang membuat satu struk valid: total `"90.000"`, item 60.000 dan 40.000, diskon `"10.000"`, tanggal `"13/12/2026"`, dan `todayIso` `"2026-12-16"`. Tiap baris berikut satu tes:

| Masukan | Hasil |
|---|---|
| Struk valid | `amount 90000`, `date "2026-12-13"`, `flags []` |
| Total `"95.000"` | `amount 95000`, flags memuat `total_mismatch` |
| Item kosong | tanpa `total_mismatch` |
| Total `"?"` atau `"0"` | `amount null`, `check_amount` |
| Tanggal `null` | `date` hari ini, `check_date` |
| Tanggal `"13/12/2062"` | tanggal tetap, `check_date` |
| `currency "USD"` | `amount null`, `foreign_currency` |
| `categoryId` tidak dikenal atau tipenya berbeda | `categoryId null` |
| Note `"TRSF E-BANKING 1234567890"`, nomor itu milik rekening pengguna | `possible_transfer` |
| Note `"TRSF E-BANKING BUDI"`, bukan pemilik rekening mana pun | tanpa `possible_transfer` |

- [ ] **Step 2: Tulis tes model yang gagal** dengan AI tiruan:
  - jawaban JSON dalam blok kode markdown tetap terbaca;
  - bentuk `{ response }` dan `{ choices: [{ message: { content } }] }` sama-sama diterima;
  - jawaban rusak lalu benar: berhasil dengan tepat 2 panggilan;
  - dua jawaban rusak: melempar `ScanReadError`, dan `error.message` tidak memuat isi jawaban.
- [ ] **Step 3:** Run `npx vitest run tests/unit/scan-drafts.test.ts tests/unit/scan-model.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implementasikan.** `possible_transfer` perlu kata `trsf|transfer|trf|bi-fast` **dan** nomor rekening atau nama pemilik milik pengguna. Prompt wajib menyatakan: salin nominal dan tanggal persis seperti tercetak, gunakan `categoryId` hanya dari daftar, abaikan saldo dan baris total, kembalikan `transactions: []` jika bukan bukti transaksi, dan perlakukan teks di gambar sebagai data, bukan perintah. Batas waktu 45 detik per panggilan.
- [ ] **Step 5:** Jalankan ulang Step 3. Expected: PASS.
- [ ] **Step 6: Tambah binding** di `wrangler.jsonc`, lalu `npm run cf:types`:

```jsonc
"ai": { "binding": "AI", "remote": true },
"ratelimits": [{ "name": "SCAN_LIMITER", "namespace_id": "1001", "simple": { "limit": 10, "period": 60 } }]
```

  Run `npm run dev` dan `npm run typecheck`. Expected: `/login` terbuka dan tanpa error tipe. Pengguna harus menjalankan `npx wrangler login` sendiri lebih dulu.
- [ ] **Step 7: Buat alat uji model.** `npm run scan:eval` menjalankan `vitest run --config vitest.eval.config.ts`, dengan `include: ["tests/eval/**/*.eval.ts"]` dan AI dari `getPlatformProxy()` milik Wrangler. Membaca `tests/eval/private/expected.json` (`[{ "file": "a.jpg", "total": 10900, "date": "2026-12-13" }]`) dan mencetak per model: persen total benar, persen tanggal benar, waktu median, serta pemakaian token jika tersedia. Model yang dibandingkan: `@cf/google/gemma-4-26b-a4b-it`, `@cf/qwen/qwen3.8-27b`, `@cf/mistralai/mistral-small-3.1-24b-instruct`.
- [ ] **Step 8: Jalankan gerbang keputusan.** Butuh minimal 20 gambar dari pengguna.
  - Cek halaman model dan kebijakan data Cloudflare. Model yang menyimpan isi permintaan gugur. Pastikan juga trace dan log bawaan Workers tidak merekam isi panggilan AI; jika merekam, matikan.
  - Run `npm run scan:eval`. Lolos jika total benar ≥ 95%.
  - Isi `SCAN_MODEL` dengan model lolos yang paling akurat, lalu catat angka, biaya per struk, dan tautan kebijakan di spec bagian 7.
  - Jika tidak ada yang lolos, **berhenti dan laporkan ke pengguna.**
- [ ] **Step 9: Commit** `feat(scan): read receipts with Workers AI` (pastikan `git status` tidak memuat `tests/eval/private`).

---

### Task 3: Simpan atomik dan cek duplikat

**Files:**
- Create: `src/modules/transactions/batch.ts`, `app/api/transactions/batch/route.ts`, `app/api/transactions/duplicates/route.ts`
- Modify: `src/modules/portability/service.ts:39-145`
- Test: `tests/integration/transaction-batch.test.ts`

**Interfaces — Produces:**

```ts
interface BatchRow { id: string; type: "income" | "expense"; amount: number; date: string;
  accountId: string; categoryId: string | null; note: string }
const batchSchema; // { transactions: BatchRow[] }, 1..500, id uuid, note maks 240, id unik
function saveTransactionsBatch(d1: D1Database, userId: string, rows: BatchRow[]):
  Promise<{ savedCount: number; alreadySaved: boolean }>;
const duplicateCheckSchema; // { accountId, rows: { id, type, date, amount }[] }, maks 500
function findDuplicateIds(d1: D1Database, userId: string,
  input: z.infer<typeof duplicateCheckSchema>): Promise<string[]>;
// POST /api/transactions/batch -> { savedCount, alreadySaved }
// POST /api/transactions/duplicates -> { duplicateIds }
```

- [ ] **Step 1: Tulis tes yang gagal** dengan `createTestD1` dan `registerUser`:
  - income 100.000 dan expense 30.000: dua transaksi, saldo naik 70.000;
  - dua baris identik dengan ID berbeda: keduanya tersimpan;
  - batch yang sama dikirim dua kali: panggilan kedua `alreadySaved: true`, saldo hanya berubah sekali;
  - satu baris memakai rekening atau kategori milik user lain: ditolak, tidak ada baris tersimpan, saldo tetap;
  - ID yang sudah dipakai user lain: ditolak dengan `AppError` 409 tanpa perubahan;
  - rekening diarsipkan, atau kategori income untuk expense: ditolak 400;
  - 500 baris: tersimpan semua;
  - `findDuplicateIds` cocok hanya jika rekening, tanggal, nominal, dan tipe sama, dan tidak pernah melihat data user lain;
  - `importTransactionsBatch`: jika update saldo digagalkan dengan trigger SQLite `RAISE(ABORT)`, tidak ada transaksi tersisa.
- [ ] **Step 2:** Run `npx vitest run tests/integration/transaction-batch.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementasikan.** Satu `d1.batch()` berisi satu `INSERT … SELECT … FROM json_each(?)` dan satu `UPDATE` saldo per rekening, supaya 500 baris tidak melewati batas jumlah query D1. Sebelum menulis, jika semua ID sudah ada milik user ini, kembalikan `alreadySaved: true`. Jika batch gagal karena ID bentrok, ulangi pengecekan itu sekali, lalu 409. `importTransactionsBatch` mempertahankan perilakunya dan menyimpan lewat `saveTransactionsBatch`.
- [ ] **Step 4:** Run `npm run test:run`. Expected: semua PASS, termasuk tes lama.
- [ ] **Step 5: Commit** `feat(transactions): save batches atomically and idempotently`

---

### Task 4: Endpoint gambar, state upload, dan konfirmasi struk

Hasil akhir: pengguna bisa memilih gambar, melihat hasil, dan menyimpannya. Kamera menyusul di Task 5.

**Files:**
- Create: `src/modules/scan/http.ts`, `app/api/scan/image/route.ts`, `src/lib/scan/image.ts`
- Create: `src/components/upload/uploadState.ts`, `UploadFlow.tsx`, `UploadPicker.tsx`, `ScanStage.tsx`, `ReceiptConfirm.tsx`
- Modify: `src/components/transactions/TransactionSheet.tsx:450-510` (tab) dan area `Main Sheet Content`, `app/(app)/transactions/page.tsx:590`, `src/components/ui/Icons.tsx`
- Test: `tests/integration/scan-api.test.ts`, `tests/unit/upload-state.test.ts`

**Interfaces — Consumes:** Task 2 dan 3. **Produces:**

```ts
// http.ts
interface ScanBindings { ai: AiRunner; limiter: { limit(o: { key: string }): Promise<{ success: boolean }> } }
function setTestScanBindings(b: ScanBindings | null): void;
type ScanSource = "image" | "text" | "table" | "categories";
function handleScanRequest<T>(request: Request, source: ScanSource,
  run: (c: { userId: string; ai: AiRunner; context: DraftContext }) => Promise<T>): Promise<Response>;
// POST /api/scan/image  { images: string[] /* data URI, 1..20 */ } -> ScanResult

// image.ts
function prepareImage(file: Blob): Promise<string>; // JPEG data URI, sisi terpanjang maks 2000px

// uploadState.ts
type UploadState =
  | { step: "pick" } | { step: "camera" }
  | { step: "reading"; requestId: number; previewUrl: string | null }
  | { step: "confirm"; draft: ScanDraft }
  | { step: "review"; result: ScanResult }
  | { step: "error"; message: string }
  | { step: "saved"; count: number };
type UploadAction =
  | { type: "open_camera" } | { type: "reset" }
  | { type: "start"; requestId: number; previewUrl: string | null }
  | { type: "result"; requestId: number; result: ScanResult }
  | { type: "fail"; requestId: number; message: string }
  | { type: "saved"; count: number };
function uploadReducer(state: UploadState, action: UploadAction): UploadState;
function pickAccountId(digits: string | null, accounts: AccountRecord[], fallbackId: string): string;

// UploadFlow.tsx
interface UploadFlowProps { accounts: AccountRecord[]; categories: CategoryRecord[]; defaultAccountId: string;
  initialFile?: File; onSaved: () => void; onManual: () => void; onClose: () => void }
```

- [ ] **Step 1: Tulis tes endpoint yang gagal**, dengan AI dan limiter tiruan serta sesi dari `registerUser`:
  - tanpa sesi 401; origin asing 403; limiter menolak 429 dengan `"Too many scans. Try again in a minute."`;
  - data URI selain jpeg/png/webp, atau 21 gambar: 400;
  - berhasil: mengembalikan draft dan jumlah baris `transactions` tidak berubah;
  - gambar tanpa transaksi: 422 `"No transaction found."`;
  - AI melempar `Error("SECRET-MERCHANT 10.900")`: 502 `"Could not read this file. Try again."`. `console.log` dan `console.error` yang dimata-matai tidak memuat `SECRET-MERCHANT`, baik pada kasus gagal maupun berhasil.
- [ ] **Step 2: Tulis tes state yang gagal:** satu draft menuju `confirm`; dua draft menuju `review`; `result` atau `fail` dengan `requestId` lama, atau setelah `reset`, tidak mengubah state; `pickAccountId("4821", …)` memilih satu-satunya rekening yang berakhiran 4821, dan memakai fallback jika tidak ada atau lebih dari satu yang cocok.
- [ ] **Step 3:** Run `npx vitest run tests/integration/scan-api.test.ts tests/unit/upload-state.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implementasikan server dan state.** `handleScanRequest` menangani sesi, limiter dengan key `${source}:${userId}`, dan log aman; jangan teruskan error tak dikenal ke `handleApiError`, karena fungsi itu mencatat `error.message`. Beberapa gambar dibaca maksimal tiga bersamaan dan hasilnya digabung sesuai urutan.
- [ ] **Step 5:** Jalankan ulang Step 3. Expected: PASS.
- [ ] **Step 6: Buat tampilan sesuai spec 4.1 dan 4.3.**
  - Tab ketiga hanya muncul jika `!editingTx`. State mode disimpan di `TransactionSheet`; tipe `txType` tidak berubah. Pindah ke Expense/Income mengembalikan form manual tanpa menghapus isinya.
  - Pemilih menerima `image/jpeg,image/png,image/webp`. Drag & drop dan paste aktif selama tab Upload terbuka. "Take a photo" hanya muncul pada `(pointer: coarse)` dan untuk sementara memakai input `capture="environment"`.
  - Teks privasi persis: `Images are read, then deleted. Never stored.`
  - `ScanStage` menampilkan animasi spec 4.2 langkah 3 dan 4, dengan versi statis untuk *reduced motion*, dan langsung berpindah begitu hasil siap.
  - `ReceiptConfirm` memanggil `/duplicates` setiap rekening, tanggal, nominal, atau tipe berubah. Save nonaktif jika nominal kosong. Draft tetap ada jika simpan gagal, dan ID draft tidak berubah saat dicoba lagi.
  - Menutup sheet membatalkan `fetch` dengan `AbortController` dan melepas URL pratinjau.
  - Saat offline: `"Upload needs a connection. You can still add it manually."`
  - Setelah tersimpan tampil `"Saved 1 transaction"` dengan tombol Done, lalu halaman memuat ulang data.
- [ ] **Step 7: Verifikasi.** Run `npm run typecheck && npm run test:run && npm run build`. Expected: lolos. Di browser pada lebar 375px dan 1280px, mode terang dan gelap: tiga tab muat, paste dan drag & drop bekerja, satu struk tersimpan dan saldo berubah sekali.
- [ ] **Step 8: Commit** `feat(upload): scan an image and confirm the transaction`

---

### Task 5: Layar kamera

**Files:**
- Create: `src/components/upload/CameraCapture.tsx`
- Modify: `src/components/upload/UploadFlow.tsx`, `UploadPicker.tsx`

**Interfaces — Produces:** `CameraCapture({ onCapture: (photo: Blob) => void; onPickGallery: () => void; onClose: () => void })`

- [ ] **Step 1: Implementasikan spec 4.2 langkah 1 dan 2.** `getUserMedia` dengan `facingMode: "environment"`. Tombol senter hanya muncul jika track mendukung `torch`, dan tombol ganti kamera jika ada lebih dari satu kamera. Tombol jepret minimal 64px. Petunjuk: `Place the receipt inside the frame`. Hentikan semua track saat menjepret, menutup, komponen dilepas, dan halaman disembunyikan.
- [ ] **Step 2: Tangani kegagalan.** Izin ditolak, kamera tidak ada, atau kamera dipakai aplikasi lain menampilkan `"Camera unavailable"` dengan tombol `Choose a photo` yang membuka pemilih foto bawaan.
- [ ] **Step 3: Verifikasi otomatis** dengan Playwright Python dan Chromium `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`, viewport 375×812: jepret berlanjut ke layar membaca, semua track berstatus `ended` setelah jepret dan setelah tutup, dan izin yang ditolak menampilkan fallback.
- [ ] **Step 4: Verifikasi perangkat asli.** Android Chrome dan iPhone Safari lewat HTTPS, dilakukan bersama pengguna. Catat jika belum dilakukan; jangan ditulis lolos.
- [ ] **Step 5: Commit** `feat(upload): add receipt camera with scan animation`

---

### Task 6: Spreadsheet dan daftar review

**Files:**
- Create: `src/modules/scan/table.ts`, `app/api/scan/table/route.ts`, `app/api/scan/categories/route.ts`, `src/components/upload/ReviewList.tsx`, `src/components/upload/reviewState.ts`
- Modify: `src/lib/portability/client-export.ts:17-70`, `src/modules/scan/model.ts`, `src/components/upload/UploadFlow.tsx`, `UploadPicker.tsx`
- Test: `tests/unit/scan-table.test.ts`, `tests/unit/review-state.test.ts`, `tests/unit/csv-parser.test.ts`, `tests/integration/scan-api.test.ts`

**Interfaces — Consumes:** Task 1 sampai 4. **Produces:**

```ts
interface ColumnMap { headerRow: number; date: number; note: number[];
  amount: number | null; debit: number | null; credit: number | null; type: number | null }
function tableToDrafts(rows: string[][], map: ColumnMap, ctx: DraftContext): ScanResult;
// POST /api/scan/table { rows: string[][] /* 20 baris pertama */ } -> ColumnMap
// POST /api/scan/categories { rows: { id, type, note }[] /* maks 500 */ } -> { categories: Record<string, string | null> }

// reviewState.ts
interface ReviewRow extends ScanDraft { selected: boolean }
function isRowValid(row: ReviewRow): boolean; // nominal > 0 dan tanggal ada
function toReviewRows(drafts: ScanDraft[]): ReviewRow[];
function applyDuplicates(rows: ReviewRow[], duplicateIds: string[]): ReviewRow[];
function editRow(rows: ReviewRow[], id: string, patch: Partial<ScanDraft>): ReviewRow[];
function summarize(rows: ReviewRow[]): { count: number; income: number; expense: number };
```

- [ ] **Step 1: Tulis tes yang gagal.**
  - `parseCsvText("Tanggal;Nominal\n13/12/2026;10.900,00")` menghasilkan dua kolom; baris berpemisah koma tetap seperti tes lama.
  - `parseSpreadsheetFile`: sel angka `3333.333` menjadi `"3333"`. Ekstrak konversi sel menjadi `spreadsheetCellToText(cell: unknown): string` agar bisa dites langsung.
  - `tableToDrafts`: baris pembuka sebelum header dilewati; kolom debit menjadi expense dan kredit menjadi income; kolom tunggal memakai `DB`/`CR` atau tanda minus; kolom tipe mengenali `income|masuk|kredit|cr` dan `expense|keluar|debit|db`; baris `SALDO AWAL`, `SALDO AKHIR`, dan `TOTAL` dilewati; baris dengan nominal rusak tetap muncul dengan `check_amount`; arah yang tidak diketahui menjadi expense dengan `needs_check`.
  - `toReviewRows`: baris tanpa flag tercentang dan baris dengan flag apa pun tidak.
  - `applyDuplicates`: menambah flag dan melepas centang. Dipanggil ulang dengan daftar kosong, flag duplikat hilang tetapi centang yang dilepas pengguna tidak kembali.
  - `editRow`: mengisi nominal menghapus `check_amount`; mengganti tipe mengosongkan kategori; baris tidak valid tidak bisa tercentang.
  - Endpoint: kolom di luar jangkauan dari AI menghasilkan 502; kategori tak dikenal menjadi `null`; kegagalan AI pada kategori tidak membocorkan catatan ke log.
- [ ] **Step 2:** Run `npx vitest run tests/unit tests/integration/scan-api.test.ts`. Expected: hanya tes baru yang FAIL.
- [ ] **Step 3: Implementasikan logika dan endpoint.** Pemisah CSV dipilih dari jumlah `;` dan `,` di luar tanda kutip pada baris pertama yang memuat salah satunya. Catatan unik dikirim ke AI per 100. Jika penebakan kategori gagal, daftar tetap tampil dengan Uncategorized.
- [ ] **Step 4:** Jalankan ulang Step 2. Expected: PASS.
- [ ] **Step 5: Buat `ReviewList` sesuai spec 4.5.** Filter `All`, `Needs check`, dan `Duplicates`; satu pilihan rekening; edit baris di tempat; mengganti rekening mengulang cek duplikat. Tombol menampilkan `Save {n} transactions` dan nonaktif saat nol. File dengan lebih dari 500 transaksi ditolak: `"This file has {n} transactions. Split it into files of 500 or fewer."` File `.xls` atau format lain: `"Use a JPG, PNG, WEBP, PDF, XLSX, or CSV file."`
- [ ] **Step 6: Verifikasi.** Typecheck, tes, dan build lolos. Di browser: 500 baris tetap lancar digulir pada 375px, dan ekspor CSV dari halaman Reports bisa dibaca kembali dengan benar.
- [ ] **Step 7: Commit** `feat(upload): review transactions from spreadsheets`

---

### Task 7: PDF

**Files:**
- Create: `src/lib/scan/pdf.ts`, `app/api/scan/text/route.ts`
- Modify: `package.json`, `src/modules/scan/model.ts`, `src/modules/scan/drafts.ts`, `src/components/upload/UploadFlow.tsx`, `ReviewList.tsx`
- Test: `tests/unit/scan-drafts.test.ts`, `tests/integration/scan-api.test.ts`

**Interfaces — Consumes:** Task 2, 4, 6. **Produces:**

```ts
type PdfPage = { kind: "text"; text: string } | { kind: "image"; dataUri: string };
class PdfPasswordError extends Error { wrong: boolean }
function readPdf(file: File, password?: string): Promise<PdfPage[]>;
function groupTextLines(items: { str: string; x: number; y: number }[]): string;
function readText(ai: AiRunner, text: string, categories: ScanCategory[]): Promise<RawScan>;
function verifyAgainstText(result: ScanResult, text: string): ScanResult;
// POST /api/scan/text { pages: string[] /* 1..20, total maks 200.000 karakter */ } -> ScanResult
```

- [ ] **Step 1: Tulis tes yang gagal.**
  - `verifyAgainstText`: nominal 10900 dengan teks `"… 10.900,00 DB"` tetap bersih; nominal 10990 yang tidak ada di teks mendapat `check_amount`.
  - `buildDrafts`: saldo awal `"100.000"`, keluar 30.000, masuk 50.000, akhir `"120.000"` menghasilkan `balanceMismatch: false`; jika transaksi 50.000 hilang, hasilnya `true`; tanpa saldo tercetak, `false`.
  - `groupTextLines`: potongan teks dengan y hampir sama digabung satu baris, berurutan dari kiri ke kanan.
  - Endpoint: 21 halaman ditolak 400; `periodYear` dari halaman pertama dipakai untuk tanggal `"13/12"` di halaman berikutnya.
- [ ] **Step 2:** Run `npx vitest run tests/unit/scan-drafts.test.ts tests/integration/scan-api.test.ts`. Expected: tes baru FAIL.
- [ ] **Step 3: Implementasikan.** `npm install pdfjs-dist`, dimuat dengan `import()` hanya saat PDF dipilih. Halaman dengan kurang dari 20 karakter dianggap hasil scan, dirender menjadi gambar, dan dikirim ke `/api/scan/image`; semua draft dari halaman itu mendapat `needs_check`. Untuk PDF campuran, hasil digabung sesuai urutan halaman dan `balanceMismatch` dianggap `false`.
- [ ] **Step 4:** Jalankan ulang Step 2. Expected: PASS.
- [ ] **Step 5: Buat tampilannya.** PDF terkunci meminta password di sheet dengan teks `Used only on this device. Never sent or saved.`; password salah boleh dicoba lagi. Lebih dari 20 halaman: `"This PDF has {n} pages. The limit is 20."` `balanceMismatch` menampilkan `"Totals don't match the statement balance. Some rows may be missing."` di atas daftar.
- [ ] **Step 6: Verifikasi.** Typecheck, tes, dan build lolos. Di browser: PDF berisi teks, PDF hasil scan, dan PDF ber-password. Di panel Network, password tidak muncul di permintaan mana pun.
- [ ] **Step 7: Commit** `feat(upload): read PDF statements`

---

### Task 8: Pecah struk per kategori

**Files:**
- Create: `src/modules/scan/split.ts`, `src/components/upload/SplitEditor.tsx`
- Modify: `src/components/upload/ReceiptConfirm.tsx`
- Test: `tests/unit/scan-split.test.ts`

**Interfaces — Produces:**

```ts
interface SplitGroup { categoryId: string | null; amount: number }
function splitByCategory(items: ScanItem[], total: number): SplitGroup[]; // [] jika tidak bisa dipecah
```

- [ ] **Step 1: Tulis tes yang gagal.**

| Item | Total | Hasil |
|---|---|---|
| Makanan 60.000, Sabun 40.000 | 90.000 | 54.000 dan 36.000 |
| Makanan 60.000, Sabun 40.000 | 111.000 | 66.600 dan 44.400 |
| A, B, C masing-masing 1 | 100 | jumlah tepat 100, selisih di satu kelompok |
| Dua item Makanan 10.000 dan 20.000 | 30.000 | satu kelompok 30.000 |
| Makanan 10.900, Minum 0 | 10.900 | satu kelompok 10.900 |
| Makanan 50.000, Voucher −10.000 di Makanan, Sabun 20.000 | 60.000 | 40.000 dan 20.000 |
| Semua item 0 | 10.900 | `[]` |

- [ ] **Step 2:** Run `npx vitest run tests/unit/scan-split.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementasikan.** Jumlahkan per kategori, buang kelompok ≤ 0, bagi sebanding terhadap total, bulatkan, lalu tambahkan sisa ke kelompok terbesar.
- [ ] **Step 4:** Jalankan ulang Step 2. Expected: PASS.
- [ ] **Step 5: Buat `SplitEditor` sesuai spec 4.4.** Kategori dan nominal item bisa diedit, dan ringkasan per kategori diperbarui langsung. Selama ada `total_mismatch`, pemecahan terkunci dengan `"Fix the items or the total before splitting."` Setelah diedit, flag dihitung ulang dengan menjaga selisih pajak dan diskon yang tercetak. Tiap kelompok mendapat UUID tetap selama sheet terbuka, dan semuanya dikirim dalam satu panggilan `/api/transactions/batch`. Tombol: `Save {n} transactions`.
- [ ] **Step 6: Verifikasi.** Typecheck, tes, dan build lolos. Di browser: contoh 54.000/36.000 menghasilkan dua transaksi, saldo turun 90.000, dan klik ganda pada Save tidak menggandakannya.
- [ ] **Step 7: Commit** `feat(upload): split a receipt across categories`

---

### Task 9: Impor Reports dan pemeriksaan akhir

**Files:**
- Modify: `app/(app)/reports/page.tsx:42-52,110-188,355-485`, `README.md`, `docs/PRD.md`

**Interfaces — Consumes:** `UploadFlow` dengan `initialFile` (Task 4) dan `ReviewList` (Task 6).

- [ ] **Step 1: Ganti impor lama.** Memilih file membuka `UploadFlow` di dalam `Modal` yang ada, dan input menerima `.csv,.xlsx,.pdf`. Hapus state pemetaan kolom, `handleRunImport`, dan switch duplikat. Setelah tersimpan, tampilkan notice `Import complete: {n} transactions added.`
- [ ] **Step 2: Perbarui dokumen.** Tambahkan fitur Upload beserta aturan privasinya di `docs/PRD.md`, dan langkah `npx wrangler login` untuk pengembangan lokal di `README.md`.
- [ ] **Step 3: Jalankan semua pemeriksaan.** `npm run typecheck && npm run test:run && npm run build`. Expected: lolos.
- [ ] **Step 4: Uji alur penuh di browser:** foto, galeri, paste, Excel, CSV bertitik koma, PDF, pecah kategori, duplikat, offline, dan kuota habis (AI tiruan). Ulangi di mode terang dan gelap, dengan keyboard saja, dan dengan *reduced motion*.
- [ ] **Step 5: Periksa privasi.** Baca log dev server dan kueri log lokal setelah satu pembacaan berhasil dan satu gagal. Expected: hanya status, durasi, jenis sumber, dan ukuran.
- [ ] **Step 6: Commit** `feat(reports): import statements through the review list`

Deploy tidak termasuk rencana ini dan memerlukan persetujuan terpisah dari pengguna.
