/** Status vocabulary shared by the parent portal and bendahara verification UI. */
export const PARENT_PAYMENT_STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "Menunggu Pembayaran",
  awaiting_verification: "Menunggu Verifikasi",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

export const PARENT_PAYMENT_STATUS_STYLE: Record<string, string> = {
  awaiting_payment: "bg-amber-100 text-amber-800",
  awaiting_verification: "bg-blue-100 text-blue-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-zinc-100 text-zinc-700",
  expired: "bg-zinc-100 text-zinc-700",
};

export const PARENT_PAYMENT_OPEN_STATUSES = [
  "awaiting_payment",
  "awaiting_verification",
] as const;

export const PARENT_PAYMENT_EXPIRY_MS = 24 * 60 * 60 * 1000;
