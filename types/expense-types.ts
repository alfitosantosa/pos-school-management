// Shared types for the Pengeluaran Dana (cost expense) module.

export type ExpenseStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "NEED_REVISION"
  | "APPROVED"
  | "REJECTED"
  | "DISBURSED"
  | "IN_USE"
  | "LPJ_SUBMITTED"
  | "LPJ_REVISION"
  | "COMPLETED"
  | "CANCELLED";

export type ExpenseDecision = "APPROVED" | "REJECTED" | "REVISION";
export type ReceiptStatus = "PENDING" | "VALID" | "NEED_FIX";
export type LpjStatus = "DRAFT" | "SUBMITTED" | "REVISION" | "APPROVED";
export type SettlementType = "RETURN_CHANGE" | "SHORTFALL";
export type AttachmentKind =
  "SUPPORT" | "QUOTATION" | "TRANSFER" | "RECEIPT" | "RETURN";

export interface ExpenseRegister {
  id: string;
  number: string;
  createdAt: string;
}

export interface ExpenseUser {
  id: string;
  name: string;
  role: string;
}

export interface ExpenseItem {
  id: string;
  budgetItemId?: string | null;
  name: string;
  qty: number;
  unitPrice: string;
  subtotal: string;
}

export interface ExpenseAttachment {
  id: string;
  kind: AttachmentKind;
  key: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  createdAt: string;
}

export interface ExpenseApproval {
  id: string;
  approverId: string;
  approverName: string;
  approverRole: string;
  decision: ExpenseDecision;
  note: string | null;
  createdAt: string;
}

export interface ExpenseDisbursement {
  id: string;
  amount: string;
  transferDate: string;
  bank: string;
  accountName: string;
  accountNumber: string;
  recordedById: string;
  recordedByName: string;
  createdAt: string;
  attachments: ExpenseAttachment[];
}

export interface ExpenseReceipt {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: string;
  vendor: string | null;
  status: ReceiptStatus;
  note: string | null;
  createdAt: string;
  attachments: ExpenseAttachment[];
}

export interface ExpenseSettlement {
  id: string;
  type: SettlementType;
  amount: string;
  date: string;
  method: string | null;
  createdAt: string;
  attachments: ExpenseAttachment[];
}

export interface ExpenseLpj {
  id: string;
  status: LpjStatus;
  totalDisbursed: string;
  totalReceipts: string;
  totalChange: string;
  difference: string;
  checklist: string[];
  note: string | null;
  submittedAt: string | null;
  verifiedById: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
}

export interface ExpenseTotals {
  requested: string;
  approved: string;
  disbursed: string;
  receipts: string;
  change: string;
  shortfall: string;
  remaining: string;
}

export interface ExpenseTimelineEntry {
  label: string;
  at: string;
  by: string;
  note?: string | null;
}

export interface ExpenseRequestDetail {
  id: string;
  number: string;
  name: string;
  purpose: string | null;
  category: string;
  unit: string;
  neededDate: string;
  totalRequested: string;
  totalApproved: string | null;
  status: ExpenseStatus;
  lpjDueDate: string | null;
  treasurerId: string;
  treasurerName: string;
  createdAt: string;
  updatedAt: string;
  items: ExpenseItem[];
  approvals: ExpenseApproval[];
  disbursements: ExpenseDisbursement[];
  receipts: ExpenseReceipt[];
  settlements: ExpenseSettlement[];
  lpj: ExpenseLpj | null;
  attachments: ExpenseAttachment[];
  totals: ExpenseTotals;
  timeline: ExpenseTimelineEntry[];
}

export interface ExpenseRequestRow {
  id: string;
  number: string;
  name: string;
  purpose: string | null;
  category: string;
  unit: string;
  treasurerName: string;
  neededDate: string;
  totalRequested: string;
  totalApproved: string | null;
  disbursed: string;
  receipts: string;
  change: string;
  lpjStatus: LpjStatus | null;
  status: ExpenseStatus;
  lpjDueDate: string | null;
  createdAt: string;
}

export type ExpenseListResponse =
  import("@/lib/api/pagination").PaginationResponse<ExpenseRequestRow> & {
    summary?: ExpenseSummary;
  };

export interface ExpenseInputItem {
  budgetItemId?: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface ExpenseAttachmentInput {
  kind: AttachmentKind;
  key: string;
  fileName: string;
  mimeType: string;
  size: number;
}

export interface ExpenseRequestInput {
  budgetAccountId?: string;
  name?: string;
  purpose?: string;
  category?: string;
  unit?: string;
  neededDate: string;
  items: ExpenseInputItem[];
  attachments?: ExpenseAttachmentInput[];
  submit?: boolean;
}

export interface ExpenseDecisionInput {
  decision: ExpenseDecision;
  note?: string;
  totalApproved?: number;
}

export interface ExpenseDisbursementInput {
  amount: number;
  transferDate: string;
  bank: string;
  accountName: string;
  accountNumber: string;
  attachment?: ExpenseAttachmentInput;
}

export interface ExpenseReceiptInput {
  date: string;
  description: string;
  category: string;
  amount: number;
  vendor?: string;
  attachment: ExpenseAttachmentInput;
}

export interface ExpenseSettlementInput {
  type: SettlementType;
  amount: number;
  date: string;
  method?: string;
  attachment?: ExpenseAttachmentInput;
}

export interface ExpenseLpjInput {
  totalChange: number;
  checklist: string[];
  note?: string;
  submit: boolean;
}

export interface ExpenseSummary {
  totalRequested: string;
  totalDisbursed: string;
  totalReceipts: string;
  totalUnaccounted: string;
  overdueLpj: number;
  pendingApprovals: number;
  needsVerification: number;
  counts: Record<string, number>;
}

export interface ExpenseUploadResult {
  key: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
}

export interface ExpenseSettings {
  approvalThreshold: number;
  lpjDueDays: number;
  blockOnOverdueLpj: boolean;
  categories: string[];
  openingDate: string | null;
  closingDate: string | null;
}

export interface ExpenseReportRow {
  id: string;
  number: string;
  name: string;
  category: string;
  unit: string;
  treasurerName: string;
  status: string;
  createdAt: string;
  budget: number;
  requested: number;
  approved: number;
  disbursed: number;
  receipts: number;
  change: number;
  remaining: number;
}

export interface ExpenseReportResult {
  rows: ExpenseReportRow[];
  summary: {
    count: number;
    budget: number;
    requested: number;
    approved: number;
    disbursed: number;
    receipts: number;
    change: number;
    remaining: number;
  };
  filters: {
    from: string | null;
    to: string | null;
    unit: string | null;
    category: string | null;
  };
}

export interface ExpenseReportFilters {
  from?: string;
  to?: string;
  unit?: string;
  category?: string;
  search?: string;
  status?: string;
}

export interface ExpenseDashboardMonthRow {
  year: number;
  month: number;
  requested: number;
  disbursed: number;
  receipts: number;
  count: number;
}

export interface ExpenseDashboardUnitRow {
  unit: string;
  budget: number;
  requested: number;
  disbursed: number;
  receipts: number;
  count: number;
}

export interface ExpenseDashboardUnitMonthRow {
  unit: string;
  year: number;
  month: number;
  requested: number;
}

export interface ExpenseDashboardRequestRow {
  id: string;
  number: string;
  name: string;
  unit: string;
  status: string;
  createdAt: string;
  budget: number;
  requested: number;
  receipts: number;
}

export interface ExpenseDashboardResult {
  summary: {
    requested: number;
    approved: number;
    disbursed: number;
    receipts: number;
    count: number;
    budget: number;
    unaccounted: number;
  };
  byMonth: ExpenseDashboardMonthRow[];
  byUnit: ExpenseDashboardUnitRow[];
  byUnitMonthly: ExpenseDashboardUnitMonthRow[];
  requests: ExpenseDashboardRequestRow[];
  pending: { requests: number; budgets: number };
}

// ---------------------------------------------------------------------------
// Anggaran (PRD §5 R08, §6 FR-A1..A5)
// ---------------------------------------------------------------------------

export type BudgetStatus = "DISUSUN" | "DIANGGARKAN";

export interface ExpenseBudgetItem {
  id: string;
  position: number;
  name: string;
  qty: number;
  unitPrice: string;
  subtotal: string;
}

export interface ExpenseBudgetAccount {
  id: string;
  name: string;
  description: string | null;
  category: string;
  unit: string;
  academicYear: string;
  academicYearId: string | null;
  pjUserId: string | null;
  pjUserName: string | null;
  startDate: string | null;
  endDate: string | null;
  amount: string;
  items: ExpenseBudgetItem[];
  status: BudgetStatus;
  reviewNote: string | null;
  submittedById: string | null;
  submittedByName: string | null;
  submittedAt: string | null;
  endorsedById: string | null;
  endorsedByName: string | null;
  endorsedAt: string | null;
  createdById: string;
  createdByName: string;
  /** Anggaran − Σ pengajuan aktif (Draf..LPJ) milik akun ini. */
  remaining: string;
  requested: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseBudgetItemInput {
  name: string;
  qty: number;
  unitPrice: number;
}

export interface ExpenseBudgetInput {
  name: string;
  description?: string;
  category: string;
  unit: string;
  majorId?: string;
  academicYear: string;
  /** Diabaikan bila items diisi: amount selalu dihitung dari rincian item. */
  amount?: number;
  items?: ExpenseBudgetItemInput[];
  startDate?: string;
  endDate?: string;
  pjUserId?: string;
  pjUserName?: string;
}

export interface ExpenseUnitCap {
  unit: string;
  majorId?: string | null;
  academicYear: string;
  amount: string;
}
