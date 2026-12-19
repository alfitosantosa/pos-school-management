/** Format a numeric or Decimal-like value as Rupiah (id-ID). */
export function formatRupiah(
  value: string | number | null | undefined,
): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

/** Parse "1.250.000", "Rp 1.250.000", or 1250000 into a number. Returns 0 for empty. */
export function parseRupiahInput(
  value: string | number | null | undefined,
): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (!value) return 0;
  const digits = value.replace(/[^\d-]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

/** Round to 2 decimals, avoiding float artefacts on money math. */
export function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
