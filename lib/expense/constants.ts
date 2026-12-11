import type { ExpenseStatus, LpjStatus, ReceiptStatus } from "@/app/(types)/types/expense-types";

export const EXPENSE_STATUS_LABEL: Record<ExpenseStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Pending",
  NEED_REVISION: "Needs revision",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  DISBURSED: "Disbursed funds",
  IN_USE: "In use",
  LPJ_SUBMITTED: "LPJ submitted",
  LPJ_REVISION: "LPJ revision",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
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
  DRAFT: "Draft",
  SUBMITTED: "Pending verification",
  REVISION: "Needs revision",
  APPROVED: "Approved",
};

export const RECEIPT_STATUS_LABEL: Record<ReceiptStatus, string> = {
  PENDING: "Pending",
  VALID: "Validated",
  NEED_FIX: "Needs fix",
};

export const RECEIPT_STATUS_STYLE: Record<ReceiptStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  VALID: "bg-emerald-50 text-emerald-700",
  NEED_FIX: "bg-red-50 text-red-700",
};

export const EXPENSE_CHECKLIST = [
  "Total receipts equal the disbursed funds",
  "Every receipt has a note",
  "Change has been deposited and proven",
  "No expenses outside the request purpose",
] as const;

export const EXPENSE_CATEGORIES = ["Operations", "Maintenance", "Office Supplies", "Events", "Transport", "Other"] as const;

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
