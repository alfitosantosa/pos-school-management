import type { ExpenseStatus, LpjStatus, ReceiptStatus } from "@/app/(types)/types/expense-types";

export const EXPENSE_STATUS_LABEL: Record<ExpenseStatus, string> = {
  DRAFT: "Draf",
  SUBMITTED: "Menunggu",
  NEED_REVISION: "Perlu revisi",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  DISBURSED: "Dana dicairkan",
  IN_USE: "Sedang dipakai",
  LPJ_SUBMITTED: "LPJ diajukan",
  LPJ_REVISION: "Revisi LPJ",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const EXPENSE_STATUS_STYLE: Record<ExpenseStatus, string> = {
  DRAFT: "bg-zinc-100 text-zinc-700",
  SUBMITTED: "bg-amber-50 text-amber-700",
  NEED_REVISION: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  DISBURSED: "bg-emerald-50 text-emerald-700",
  IN_USE: "bg-sky-50 text-sky-700",
  LPJ_SUBMITTED: "bg-amber-50 text-amber-700",
  LPJ_REVISION: "bg-amber-50 text-amber-700",
  COMPLETED: "bg-zinc-900 text-zinc-50",
  CANCELLED: "bg-red-50 text-red-700",
};

export const LPJ_STATUS_LABEL: Record<LpjStatus, string> = {
  DRAFT: "Draf",
  SUBMITTED: "Menunggu verifikasi",
  REVISION: "Perlu revisi",
  APPROVED: "Disetujui",
};

export const RECEIPT_STATUS_LABEL: Record<ReceiptStatus, string> = {
  PENDING: "Menunggu",
  VALID: "Valid",
  NEED_FIX: "Perlu diperbaiki",
};

export const RECEIPT_STATUS_STYLE: Record<ReceiptStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  VALID: "bg-emerald-50 text-emerald-700",
  NEED_FIX: "bg-red-50 text-red-700",
};

export const EXPENSE_CHECKLIST = [
  "Total bon sama dengan dana yang dicairkan",
  "Setiap bon punya nota",
  "Sisa dana sudah disetor dan buktinya ada",
  "Tidak ada pengeluaran di luar tujuan pengajuan",
] as const;

export const EXPENSE_CATEGORIES = ["Operations", "Maintenance", "Office Supplies", "Events", "Transport", "Other"] as const;

/** Display labels for the default (stored) category values. Custom values fall back to the raw value. */
const EXPENSE_CATEGORY_LABEL: Record<string, string> = {
  Operations: "Operasional",
  Maintenance: "Perawatan",
  "Office Supplies": "Alat tulis kantor",
  Events: "Acara",
  Transport: "Transportasi",
  Other: "Lainnya",
};

export const categoryLabel = (value: string) => EXPENSE_CATEGORY_LABEL[value] ?? value;

export const EXPENSE_UNITS = ["SDIT Rahmaniyah", "SMPIT Rahmaniyah", "SMAIT Rahmaniyah", "Yayasan"] as const;


export const EXPENSE_TREASURER_ROLES = ["bendahara", "treasurer"];
export const EXPENSE_APPROVER_ROLES = ["admin", "admin bendahara", "super admin", "head of school", "direktur", "director"];
export const EXPENSE_ADMIN_ROLES = ["admin", "admin bendahara", "super admin"];

export const hasExpenseRole = (role: string | undefined | null, roles: string[]) => roles.includes((role ?? "").trim().toLowerCase());

/** Which roles may open each module page. */
export const EXPENSE_PAGE_ROLES = {
  pengajuan: [...EXPENSE_TREASURER_ROLES, ...EXPENSE_APPROVER_ROLES],
  persetujuan: EXPENSE_APPROVER_ROLES,
  pencairan: EXPENSE_ADMIN_ROLES,
  bon: EXPENSE_TREASURER_ROLES,
  lpj: EXPENSE_TREASURER_ROLES,
  verifikasi: EXPENSE_APPROVER_ROLES,
  laporan: [...EXPENSE_TREASURER_ROLES, ...EXPENSE_APPROVER_ROLES],
  pengaturan: EXPENSE_ADMIN_ROLES,
} as const;

export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024; // 10 MB, PRD §10
export const ALLOWED_ATTACHMENT_TYPES = ["image/jpeg", "image/png", "application/pdf"];
