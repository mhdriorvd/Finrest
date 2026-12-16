import { parseAmount, parseDate } from "./parse";
import type { RawTransaction } from "./types";

/**
 * Turns OCR text of one receipt or payment screenshot into a raw transaction.
 * OCR misreads digits, so a total is only trusted when two independent places in the
 * document lead to the same value, for example the TOTAL line and cash minus change.
 */
export interface ReceiptReading {
  transaction: RawTransaction;
  totalConfirmed: boolean;
}

/** Grouped amounts, or 3 to 7 plain digits. Longer runs are phone, card or reference numbers. */
const MONEY =
  /(?<![\d.,#-])(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|[1-9]\d{2,6}(?:[.,]\d{2})?)(?![\d-]|[.,]\d)/g;
const MIN_TOTAL = 1_000;
/** Above this, Tesseract is reading clean print such as a payment screenshot. */
const CLEAR_PRINT = 90;

const SUBTOTAL = /\b(sub\s*total|harga\s*jual|total\s*(gross|item))\b/i;
const NOT_TOTAL =
  /\b(sub\s*total|total\s*(item|disc\w*|diskon|qty|gross|penghematan|hemat|penjual\w*)|hemat|penghematan|tanpa\s*subsidi|ppn|dpp|poin|point|cashback)\b/i;
const STRONG_TOTAL =
  /\b(grand\s*total|total\s*(bayar|pembayaran|belanja|harga|nett?o?|tagihan|paid|payment|amount)|dibayar\s*konsumen|kamu\s*membayar|jumlah\s*(bayar|total)|amount)\b/i;
const TOTAL = /\b(total|jumlah|tarif|ongkos)\b/i;
const CASH = /\b(tunai|cash|bayar|pembayaran|payment|debit|debet|kartu|qris|non\s*tunai)\b/i;
const CHANGE = /\b(kembali|kembalian|change|sisa)\b/i;
const DISCOUNT = /\b(disc\w*|diskon|potongan|voucher|promo|hemat)\b/i;
const CHARGE =
  /\b(pajak|tax|pb1|ppn|service|servis|layanan|ongkir|delivery|biaya\s*(admin|kirim|layanan)|platform\s*fee|pembulatan|rounding)\b/i;
const INCOME =
  /\b(uang\s*masuk|dana\s*masuk|transfer\s*masuk|diterima\s*dari|received\s*from|money\s*received)\b/i;
const META =
  /\b(jl|jalan|telp?|hp|npwp|kasir|cashier|operator|shift|trans|trx|no|nota|faktur|invoice|order|bill|member|pelanggan|channel|tanggal|tgl|waktu|date|time|pulau|pompa|liter|volume|plat|odometer|ref|reference|terminal|status|kode|rincian|detail|details|tiket|www|email|sms)\b/i;
const DATE_LABEL = /\b(tanggal|tgl|waktu|date|time|picked\s*up)\b/i;
const CURRENCY =
  /\b(CHF|USD|EUR|SGD|MYR|AUD|GBP|JPY|THB|CNY|HKD|SAR)\b\s*\d|[\d.,]\s*\b(CHF|USD|EUR|SGD|MYR|AUD|GBP|JPY|THB|CNY|HKD|SAR)\b|([$€£¥])\s?\d+[.,]\d{2}\b/;

/** A postal code at the end of an address looks like a price. */
const ADDRESS = /\b(jl|jln|jalan|kec|kecamatan|kel|kelurahan|kab|kabupaten|rt|rw)\b/i;
/** Receipts print deductions as "(10,000)". */
const IN_PARENTHESES = /\([\d.,]+\)\s*$/;

/** Labels that OCR leaves in front of a name are not part of it. */
const LABEL_LINE = /\b(metode|pembayaran|payment|receipt|issued?|operator|uperator|nama?|name)\b/i;

const BRANDS = [
  "Pertamina", "Indomaret", "Alfamart", "Alfamidi", "BreadTalk", "Grab", "Gojek", "ShopeePay",
  "Shopee", "Tokopedia", "Starbucks", "McDonald", "KFC", "Kereta Api", "KAI", "Superindo",
  "Hypermart", "Transmart", "Lawson", "FamilyMart", "Shell", "Telkomsel", "PLN",
];

const KEYWORDS = [
  "total", "subtotal", "tunai", "kembali", "kembalian", "harga", "liter", "volume", "jumlah",
  "pembayaran", "belanja", "tanggal", "waktu", "kasir", "diskon", "cash",
];

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[b.length];
}

const LOOKALIKES: Record<string, string> = {
  "0": "o", "1": "l", "!": "l", ")": "l", "]": "l", "|": "l", "5": "s", "$": "s",
};

/** "Tora)" and "Tote!" are still the word that tells us where the total is. */
function repairWord(word: string): string {
  const core = word.replace(/^[^\w$]+|[:.,]+$/g, "");
  if (core.length < 4 || (core.match(/[a-z]/gi)?.length ?? 0) < 3) return word;
  const normal = core.toLowerCase().replace(/[01!)\]|5$]/g, (c) => LOOKALIKES[c]);
  const match = KEYWORDS.find(
    (k) => k === normal || (k.length >= 5 && editDistance(normal, k) <= (k.length >= 8 ? 2 : 1))
  );
  return match ?? word;
}

/** Repairs the OCR slips that are safe to fix because of their surroundings. */
export function cleanOcrLine(line: string): string {
  return line
    .replace(/\d[\d.,]*[oOcCQ¢][\d.,oOcCQ¢]*(?![a-z])/g, (n) => n.replace(/[oOcCQ¢]/g, "0"))
    .replace(/(?<=\d)\s*([.,])\s*(?=\d{3}(?!\d))/g, "$1")
    .split(/\s+/)
    .map(repairWord)
    .join(" ")
    .replace(/[|¦]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function moneyIn(line: string): number[] {
  return [...line.matchAll(MONEY)].flatMap((match) => {
    const value = parseAmount(match[0])?.value;
    return value ? [value] : [];
  });
}

const lastMoney = (line: string): number | null => moneyIn(line).at(-1) ?? null;

class Candidates {
  private readonly sources = new Map<number, Set<string>>();
  private readonly weights = new Map<number, number>();

  add(value: number | null, source: string, weight: number) {
    if (value === null || value < MIN_TOTAL) return;
    const known = this.sources.get(value) ?? new Set<string>();
    known.add(source);
    this.sources.set(value, known);
    this.weights.set(value, Math.max(this.weights.get(value) ?? 0, weight));
  }

  best(): { value: number; confirmed: boolean } | null {
    const ranked = [...this.sources.entries()]
      .map(([value, sources]) => ({
        value,
        count: sources.size,
        weight: this.weights.get(value) ?? 0,
      }))
      .filter((c) => c.weight > 0)
      .sort((a, b) => Number(b.count > 1) - Number(a.count > 1) || b.weight - a.weight || b.count - a.count);
    const first = ranked[0];
    if (!first) return null;
    // Another printed total with at least as much authority means one of them is wrong.
    const contested = ranked.some(
      (c) =>
        c !== first &&
        ((c.weight >= 2 && c.weight >= first.weight) ||
          (c.weight === first.weight && c.count >= first.count))
    );
    return { value: first.value, confirmed: first.count > 1 && !contested };
  }
}

export interface TextLine {
  text: string;
  /** 0 to 100. */
  confidence: number;
}

interface Line extends TextLine {
  money: number | null;
}

function findItems(lines: Line[], end: number): RawTransaction["items"] {
  const items: RawTransaction["items"] = [];
  let pendingName = "";
  for (const { text, money } of lines.slice(0, end)) {
    if (META.test(text) || SUBTOTAL.test(text) || ADDRESS.test(text) || parseDate(text)) {
      pendingName = "";
      continue;
    }
    if (DISCOUNT.test(text) || IN_PARENTHESES.test(text) || CHARGE.test(text)) continue;
    const name = text
      .replace(/^\d{1,3}\s*(x|pcs|bks|btl|pak|bh)?\s+/i, "")
      .replace(/\s+\d{1,4}\s*(x|@)?\s*(rp\.?\s*)?\d[\d.,]*.*$/i, "")
      .replace(/\s*(rp\.?\s*)?\d[\d.,]*\s*$/i, "")
      .trim();
    const hasName = (name.match(/[a-z]/gi)?.length ?? 0) >= 3;
    if (money === null) {
      pendingName = hasName ? name : pendingName;
      continue;
    }
    const label = hasName ? name : pendingName;
    if (!label) continue;
    const quantity = Number(/(?:^|\s)(\d{1,3})\s*(?:x|@|\s)\s*(?:rp\.?\s*)?\d/i.exec(text)?.[1] ?? 1);
    items.push({
      name: label.slice(0, 80),
      quantity: quantity > 0 ? quantity : 1,
      amountText: String(money),
      categoryId: null,
    });
    pendingName = "";
  }
  return items;
}

function findCharges(lines: Line[]): RawTransaction["charges"] {
  return lines.flatMap(({ text, money }) => {
    const isDiscount = DISCOUNT.test(text) || IN_PARENTHESES.test(text);
    if (money === null || TOTAL.test(text) || (!isDiscount && !CHARGE.test(text))) return [];
    // A DPP line breaks down tax that the prices already include.
    if (/\b(dpp|incl|termasuk|hemat)\b/i.test(text)) return [];
    const label = text.replace(/[\d.,()\-:]+/g, " ").replace(/\s+/g, " ").trim();
    return [{ label: label.slice(0, 60), amountText: String(money), isDiscount }];
  });
}

const sumItems = (items: RawTransaction["items"]) =>
  items.reduce((sum, item) => sum + Number(item.amountText), 0);
const sumCharges = (charges: RawTransaction["charges"]) =>
  charges.reduce((sum, c) => sum + (c.isDiscount ? -1 : 1) * Number(c.amountText), 0);

function findTotal(lines: Line[], items: RawTransaction["items"], charges: RawTransaction["charges"]) {
  const candidates = new Candidates();
  let cash: number | null = null;
  let change: number | null = null;
  let subtotal: number | null = null;
  let prominent = false;

  lines.forEach(({ text, money, confidence }, index) => {
    // A label can sit on its own line with the amount right below it.
    const below = lines[index + 1];
    const value =
      money ?? (below && !/[a-z]{4,}/i.test(below.text.replace(/rp/i, "")) ? below.money : null);

    if (SUBTOTAL.test(text)) subtotal = value ?? subtotal;
    if (CHANGE.test(text)) change = value ?? (/\b0\b/.test(text) ? 0 : change);
    else if (!NOT_TOTAL.test(text)) {
      if (STRONG_TOTAL.test(text)) {
        candidates.add(value, `total-${index}`, 3);
        if (confidence >= CLEAR_PRINT) candidates.add(money, "clear", 3);
      }
      else if (TOTAL.test(text)) candidates.add(value, `total-${index}`, 2);
      else if (CASH.test(text) && money !== null) cash = money;
    }
    if (!prominent && /(^|\W)r?p\.?\s*\d/i.test(text) && money !== null && !META.test(text)) {
      const onlyAmount = text.replace(/[^a-z]/gi, "").length <= 4;
      if (onlyAmount) {
        candidates.add(money, "prominent", 1);
        prominent = true;
      }
    }
  });

  if (cash !== null) {
    if (change) candidates.add(cash - change, "cash-change", 1);
    else candidates.add(cash, "cash", 1);
  }
  if (subtotal !== null) candidates.add(subtotal + sumCharges(charges), "subtotal", 1);
  if (items.length > 0) {
    const itemSum = sumItems(items);
    candidates.add(itemSum + sumCharges(charges), "items", 0);
    candidates.add(itemSum, "items", 0);
  }

  // Fuel receipts print a unit price and a volume instead of items.
  const joined = lines.map((l) => l.text).join("\n");
  const price = /harga\s*\/?\s*liter\D*([\d.,]+)/i.exec(joined)?.[1];
  const volume = /volume[^\d\n]*([\d]+[.,]\d{1,3})/i.exec(joined)?.[1];
  if (price && volume) {
    const expected = (parseAmount(price)?.value ?? 0) * Number(volume.replace(",", "."));
    for (const { text, money } of lines) {
      if (money && TOTAL.test(text) && Math.abs(money - expected) <= money * 0.005) {
        candidates.add(money, "fuel", 1);
      }
    }
  }
  return candidates.best();
}

function findDate(lines: Line[]): string | null {
  const dated = lines.filter(({ text }) => {
    const iso = parseDate(text);
    return iso !== null && iso >= "2000-01-01";
  });
  return (dated.find(({ text }) => DATE_LABEL.test(text)) ?? dated[0])?.text ?? null;
}

function findMerchant(lines: Line[]): string {
  const payee = lines
    .map(({ text }) => /^(?:bayar\s*ke|ke|to|kepada|penerima|merchant)\s*:?\s+(.{3,})$/i.exec(text.replace(/^\W+/, ""))?.[1])
    .find(Boolean);
  // Logos next to the name come out as stray short lowercase words.
  if (payee) return payee.replace(/^(?:[^A-Za-z0-9]+|[a-z]{1,2}\s+)+/, "").trim().slice(0, 60);

  const head = lines.slice(0, 12).map((l) => l.text).join(" ");
  const words = head.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 7);
  const brand = BRANDS.find(
    (b) =>
      new RegExp(`\\b${b}\\b`, "i").test(head) ||
      (b.length >= 8 && words.some((w) => editDistance(w, b.toLowerCase()) <= 2))
  );
  if (brand) return brand;
  // The logo is often unreadable while the website at the bottom is not.
  const all = lines.map((l) => l.text).join("\n");
  const website = BRANDS.find((b) => new RegExp(`\\b${b}\\s*\\.\\s*co\\b`, "i").test(all));
  if (website) return website;
  const firstName = lines.slice(0, 8).find(({ text, money, confidence }) => {
    const letters = text.match(/[a-z]/gi)?.length ?? 0;
    return (
      money === null && confidence >= 65 && letters >= 4 && letters / text.length > 0.6 && !META.test(text) && !LABEL_LINE.test(text)
    );
  });
  return firstName?.text.replace(/^\W+|\W+$/g, "").slice(0, 60) ?? "";
}

export function readReceiptLines(rawLines: TextLine[]): ReceiptReading {
  const lines: Line[] = rawLines
    .map(({ text, confidence }) => ({ text: cleanOcrLine(text), confidence }))
    .filter((line) => line.text !== "")
    .map((line) => ({ ...line, money: lastMoney(line.text) }));
  const text = lines.map((l) => l.text).join("\n");

  const firstTotal = lines.findIndex((l) => TOTAL.test(l.text) && l.money !== null);
  const isFuel = /harga\s*\/?\s*liter/i.test(text);
  const items = firstTotal < 0 || isFuel ? [] : findItems(lines, firstTotal);
  const charges = findCharges(lines);
  const total = findTotal(lines, items, charges);
  const currency = CURRENCY.exec(text);
  const hasRupiah = /\b(rp|idr)\b/i.test(text) || /\brp\.?\d/i.test(text);

  return {
    totalConfirmed: total?.confirmed ?? false,
    transaction: {
      type: INCOME.test(text) ? "income" : "expense",
      merchant: findMerchant(lines),
      note: "",
      totalText: total ? String(total.value) : "",
      dateText: findDate(lines),
      currency: hasRupiah ? null : (currency?.[1] ?? currency?.[2] ?? currency?.[3] ?? null),
      accountDigits: /(?:[*x•.]{2,}\s*)(\d{4})\b/i.exec(text)?.[1] ?? null,
      categoryId: null,
      items,
      charges,
    },
  };
}

/** Picks the better of several OCR passes over the same image. */
export function pickReading(readings: ReceiptReading[]): ReceiptReading {
  const confirmed = readings.filter((r) => r.totalConfirmed);
  const values = new Set(confirmed.map((r) => r.transaction.totalText));
  const best =
    confirmed[0] ?? readings.find((r) => r.transaction.totalText !== "") ?? readings[0];
  const dateText = best.transaction.dateText ?? readings.find((r) => r.transaction.dateText)?.transaction.dateText ?? null;
  const merchant = best.transaction.merchant || (readings.find((r) => r.transaction.merchant)?.transaction.merchant ?? "");
  return {
    totalConfirmed: values.size === 1,
    transaction: { ...best.transaction, dateText, merchant },
  };
}
