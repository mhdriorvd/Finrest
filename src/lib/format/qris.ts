const QRIS_PREFIX_RE = /^\s*\[QRIS\]\s*/i;

export function parseQrisNote(note: string | null | undefined): {
  isQris: boolean;
  cleanNote: string;
} {
  const raw = (note ?? "").trim();
  if (QRIS_PREFIX_RE.test(raw)) {
    return {
      isQris: true,
      cleanNote: raw.replace(QRIS_PREFIX_RE, "").trim(),
    };
  }
  return {
    isQris: false,
    cleanNote: raw,
  };
}

export function formatQrisNote(note: string, isQris: boolean): string {
  const cleaned = note.replace(QRIS_PREFIX_RE, "").trim();
  if (!isQris) return cleaned;
  return cleaned ? `[QRIS] ${cleaned}` : "[QRIS]";
}
