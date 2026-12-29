const ID_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** Bill months are stored as either Indonesian names or "1".."12". */
export function formatPaymentMonth(month?: string | null): string {
  if (!month) return "";
  if (!/^\d+$/.test(month)) return month;
  return ID_MONTHS[Number(month) - 1] ?? month;
}

export function formatPaymentPeriod(
  month?: string | null,
  year?: string | number | null,
): string {
  return [formatPaymentMonth(month), year ? String(year) : ""]
    .filter(Boolean)
    .join(" ");
}
