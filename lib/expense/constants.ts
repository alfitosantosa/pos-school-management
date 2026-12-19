import type {
  BudgetStatus,
  ExpenseStatus,
  LpjStatus,
  ReceiptStatus,
} from "@/app/(types)/types/expense-types";

export const EXPENSE_STATUS_LABEL: Record<ExpenseStatus, string> = {
  DRAFT: "Draf",
  SUBMITTED: "Diajukan",
  NEED_REVISION: "Perlu revisi",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  DISBURSED: "Pelaksanaan",
  IN_USE: "Pelaksanaan",
  LPJ_SUBMITTED: "LPJ diajukan",
  LPJ_REVISION: "LPJ revisi",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const EXPENSE_STATUS_STYLE: Record<ExpenseStatus, string> = {
  DRAFT: "bg-zinc-100 text-zinc-700",
  SUBMITTED: "bg-amber-50 text-amber-700",
  NEED_REVISION: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  DISBURSED: "bg-sky-50 text-sky-700",
  IN_USE: "bg-sky-50 text-sky-700",
  LPJ_SUBMITTED: "bg-amber-50 text-amber-700",
  LPJ_REVISION: "bg-amber-50 text-amber-700",
  COMPLETED: "bg-zinc-900 text-zinc-50",
  CANCELLED: "bg-red-50 text-red-700",
};

export const BUDGET_STATUS_LABEL: Record<BudgetStatus, string> = {
  DISUSUN: "Disusun",
  DIANGGARKAN: "Dianggarkan",
};

export const BUDGET_STATUS_STYLE: Record<BudgetStatus, string> = {
  DISUSUN: "bg-zinc-100 text-zinc-700",
  DIANGGARKAN: "bg-emerald-50 text-emerald-700",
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

export const EXPENSE_CATEGORIES = [
  "Operations",
  "Maintenance",
  "Office Supplies",
  "Events",
  "Transport",
  "Other",
] as const;

/** Display labels for the default (stored) category values. Custom values fall back to the raw value. */
const EXPENSE_CATEGORY_LABEL: Record<string, string> = {
  Operations: "Operasional",
  Maintenance: "Perawatan",
  "Office Supplies": "Alat tulis kantor",
  Events: "Acara",
  Transport: "Transportasi",
  Other: "Lainnya",
};

export const categoryLabel = (value: string) =>
  EXPENSE_CATEGORY_LABEL[value] ?? value;

export const EXPENSE_UNITS = [
  "SDIT Rahmaniyah",
  "SMPIT Rahmaniyah",
  "SMAIT Rahmaniyah",
  "Yayasan",
] as const;

// ---------------------------------------------------------------------------
// Roles — PRD §3. Legacy names stay accepted so existing accounts keep working.
// ---------------------------------------------------------------------------

export const EXPENSE_TREASURER_ROLES = [
  "bendahara",
  "bendahara pengeluaran",
  "treasurer",
];
export const EXPENSE_KEPSEK_ROLES = [
  "kepala sekolah",
  "kepsek",
  "head of school",
];
export const EXPENSE_DIRECTOR_ROLES = ["direktur", "director"];
export const EXPENSE_FINANCE_ADMIN_ROLES = [
  "admin keuangan",
  "admin bendahara",
];
export const EXPENSE_ADMIN_ROLES = ["admin", "super admin"];

/** Anyone who may review: Kepala Sekolah, Direktur, Admin Keuangan, Admin. */
export const EXPENSE_APPROVER_ROLES = [
  ...EXPENSE_KEPSEK_ROLES,
  ...EXPENSE_DIRECTOR_ROLES,
  ...EXPENSE_FINANCE_ADMIN_ROLES,
  ...EXPENSE_ADMIN_ROLES,
];

export const hasExpenseRole = (
  role: string | undefined | null,
  roles: readonly string[],
) => roles.includes((role ?? "").trim().toLowerCase());

/** Which roles may open each module page. */
export const EXPENSE_PAGE_ROLES = {
  pengajuan: [...EXPENSE_TREASURER_ROLES, ...EXPENSE_APPROVER_ROLES],
  anggaran: [...EXPENSE_TREASURER_ROLES, ...EXPENSE_APPROVER_ROLES],
  persetujuan: [...EXPENSE_KEPSEK_ROLES, ...EXPENSE_DIRECTOR_ROLES],
  pencairan: [
    ...EXPENSE_FINANCE_ADMIN_ROLES,
    ...EXPENSE_ADMIN_ROLES,
    ...EXPENSE_DIRECTOR_ROLES,
  ],
  bon: [...EXPENSE_TREASURER_ROLES, ...EXPENSE_APPROVER_ROLES],
  lpj: [...EXPENSE_TREASURER_ROLES, ...EXPENSE_APPROVER_ROLES],
  verifikasi: [...EXPENSE_FINANCE_ADMIN_ROLES, ...EXPENSE_ADMIN_ROLES],
  laporan: [...EXPENSE_TREASURER_ROLES, ...EXPENSE_APPROVER_ROLES],
  pengaturan: EXPENSE_ADMIN_ROLES,
} as const;

// File server nginx menolak >1 MB (413). Naikkan bersama client_max_body_size di server.
export const MAX_ATTACHMENT_SIZE = 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
];
